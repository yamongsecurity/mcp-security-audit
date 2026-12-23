import { clients, llamaCpp, llamaServer, type Convention, type Directory, type Layout } from './clients'
import { parseYaml } from './yaml'
import fs from 'node:fs'
import path from 'node:path'
import { parse as parseToml } from 'smol-toml'
import { indexJson, SourceLines, type Mark } from './source-lines'
import { indexToml } from './toml-lines'
import type { Environment, Origin } from './model'

export interface Input {
  source: string
  file: string
  origin: Origin
  shared?: boolean
  layout?: Layout
  allowImport?: boolean
  configuredJson?: boolean
}
export type ScanError = { source: string, code: string, message: string }
export type WalkLimit = 'DEPTH_LIMIT' | 'DIRECTORY_LIMIT'

export const MAX_BYTES = 8 * 1024 * 1024
const MAX_WALK_DIRS = 2000
const MAX_WALK_DEPTH = 5
const MAX_DISCOVERY_ENTRIES = 512
const skippedWalkDirs = new Set([
  '.git',
  'node_modules',
  '.next',
  'dist',
  'build',
  'out',
  'target',
  'vendor',
  '.venv',
  'venv',
  '__pycache__',
])

// Resolve only fixed path components. Variable names are matched in exactly
// one directory, never interpolated from config data or expanded as globs.
type Candidate = Input & { directory?: Directory | 'exports' }

const templates = clients.flatMap(profile => {
  if (!Array.isArray(profile.paths)) return []
  const patterns = profile.paths.map(p => typeof p === 'string' ? { root: p, directory: undefined } : p)
  return patterns.map(pattern => {
    const [base, ...parts] = pattern.root.split('/')
    const scope = base === '.' ? 'project' : 'user'
    const sameScope = patterns.filter(p => p.root.startsWith('./') === (scope === 'project'))
    const suffix = sameScope.length > 1 ? ' #' + (sameScope.indexOf(pattern) + 1) : ''
    const input: Omit<Candidate, 'file'> = {
      source: profile.name + ' ' + scope + suffix,
      origin: { client: profile.name, scope },
      layout: profile.layout, shared: profile.shared, directory: pattern.directory,
    }
    return { base, parts, input }
  })
})
const projects = templates.filter(t => t.base === '.')
const exportProfiles = new Map(clients.map(client => [client.id, client]))
const sharedProjectLabel = 'Claude Code / VS Code'
const vscodeProfile = /^-?[0-9a-f]{1,8}$/
const qwenPawCards = ['workspaces', 'default', 'drivers', 'mcp']

function exportsDirectory(root: string, scope: 'project' | 'user', join: typeof path.join): Candidate {
  return {
    source: 'Client exports ' + scope, file: join(root, '.mcp-security-audit', 'clients'),
    origin: { client: null, scope }, directory: 'exports',
  }
}

// Keep public client labels separate from private filesystem paths.
function projectInputs(root: string, join: typeof path.join) {
  const project = (source: string, client: string, file: string, shared = false): Input =>
    ({ source, file, origin: { client, scope: 'project' }, shared })
  const convention = (name: Convention, source: string, client: string, layout?: Layout): Input =>
    ({ ...project(source, client, join(root, name)), layout })
  return {
    root: convention('.mcp.json', 'Claude Code project', sharedProjectLabel, 'shared-mcp'),
    mcp: convention('mcp.json', 'Shared project mcp.json', 'Shared MCP project', 'either'),
    servers: convention('mcp_servers.json', 'Shared project mcp_servers.json', 'Shared MCP project', 'project-servers'),
    cursor: project('Cursor project', 'Cursor', join(root, '.cursor', 'mcp.json')),
    vscode: project('VS Code project', 'VS Code', join(root, '.vscode', 'mcp.json')),
    gemini: project('Gemini CLI project', 'Gemini CLI', join(root, '.gemini', 'settings.json'), true),
    settings: project('VS Code workspace settings', 'VS Code', join(root, '.vscode', 'settings.json'), true),
    codex: project('Codex project', 'Codex', join(root, '.codex', 'config.toml'), true),
  }
}

export function explicitInput(source: string, file: string): Input {
  const client = file.toLowerCase().endsWith('.toml') ? 'Codex' : null
  const normalized = path.resolve(file)
  const name = path.basename(normalized)
  const directory = path.dirname(normalized)
  const parent = path.basename(directory)
  const project = name === '.mcp.json' || (name === 'mcp.json' && parent === '.github')
  // Apply client rules at conventional paths without changing the
  // inventory label or the identity used by existing file baselines.
  const profile = vscodeProfile.test(parent) && path.basename(path.dirname(directory)) === 'profiles'
  const user = profile ? path.dirname(path.dirname(directory)) : directory
  const editor = parent === '.vscode' || (path.basename(user) === 'User' &&
    ['Code', 'Code - Insiders'].includes(path.basename(path.dirname(user))))
  const owner = path.basename(path.dirname(directory))
  const clientHint = name === 'mcp.json' && parent === '.cursor' ? 'Cursor' :
    (name === 'mcp.json' || name === 'settings.json') && editor ? 'VS Code' :
    name === '.claude.json' || name === 'managed-mcp.json' ? 'Claude Code' :
    name === 'mcp-config.json' && parent === '.copilot' ? 'GitHub Copilot CLI' :
    name === 'settings.json' && parent === '.gemini' ? 'Gemini CLI' :
    name === 'settings.json' && parent === '.qwen' ? 'Qwen Code' :
    name === 'mcp.json' && parent === 'settings' && owner === '.kiro' ? 'Kiro' :
    name === 'mcp.json' && parent === '.roo' ? 'Roo Code' :
    name === 'mcp_settings.json' && parent === 'settings' && owner === 'rooveterinaryinc.roo-cline' ? 'Roo Code' :
    name === 'librechat.yaml' ? 'LibreChat' : undefined
  const layout = project ? 'shared-mcp' : name === 'opencode.json' || name === 'opencode.jsonc' ? 'opencode' : undefined
  return { source, file, origin: { client, scope: 'unknown', clientHint }, layout }
}

function candidates(platform: string, home: string, cwd: string, env: Environment): Candidate[] {
  const win = platform === 'win32'
  const paths = win ? path.win32 : path.posix
  // Preserve network prefixes for rejection before path normalization.
  const join = (base: string, ...parts: string[]) =>
    /^[\\/]{2}/.test(base) ? base : paths.join(base, ...parts)
  const app = win
    ? env.APPDATA || join(home, 'AppData', 'Roaming')
    : platform === 'darwin'
      ? join(home, 'Library', 'Application Support')
      : env.XDG_CONFIG_HOME || join(home, '.config')
  const xdg = win ? app : env.XDG_CONFIG_HOME || join(home, '.config')
  const bases: Record<string, string> = {
    '.': cwd, '~': home, $config: xdg, $app: app,
    $local: win ? env.LOCALAPPDATA || join(home, 'AppData', 'Local') : xdg,
    $data: win || platform === 'darwin' ? app : env.XDG_DATA_HOME || join(home, '.local', 'share'),
  }
  const managed = win
    ? join(env.ProgramFiles || env.PROGRAMFILES || 'C:\\Program Files', 'ClaudeCode')
    : platform === 'darwin'
      ? '/Library/Application Support/ClaudeCode'
      : '/etc/claude-code'
  const user = (source: string, file: string, client = source, shared = false): Input =>
    ({ source, file, origin: { client, scope: 'user' }, shared })
  const extension = (id: string, name: string) =>
    join(app, 'Code', 'User', 'globalStorage', id, 'settings', name)
  const continueHome = env.CONTINUE_GLOBAL_DIR || join(home, '.continue')
  const { root, cursor, vscode, codex, gemini, settings, mcp, servers } = projectInputs(cwd, join)
  // llama-server reads these paths from its launch environment. A missing
  // configured file is an input error, unlike an absent conventional path.
  const deployment: Candidate[] = []
  if (env.LLAMA_ARG_MCP_SERVERS_CONFIG) deployment.push({
    ...user(llamaServer, env.LLAMA_ARG_MCP_SERVERS_CONFIG), layout: 'llama-server', configuredJson: true,
  })
  if (env.LLAMA_ARG_UI_CONFIG_FILE) deployment.push({
    ...user('llama.cpp UI defaults', env.LLAMA_ARG_UI_CONFIG_FILE, llamaCpp.name, true),
    layout: 'llama-ui', configuredJson: true,
  })
  return [
    user('Claude Desktop', join(app, 'Claude', 'claude_desktop_config.json')),
    user('Cursor user', join(home, '.cursor', 'mcp.json'), 'Cursor'),
    cursor,
    user('Claude Code user', join(home, '.claude.json'), 'Claude Code', true),
    root,
    { source: 'Claude Code managed', file: join(managed, 'managed-mcp.json'), origin: { client: 'Claude Code', scope: 'managed' } },
    user('Windsurf', join(home, '.codeium', 'windsurf', 'mcp_config.json')),
    vscode,
    user('VS Code user', join(app, 'Code', 'User', 'mcp.json'), 'VS Code'),
    user('VS Code settings', join(app, 'Code', 'User', 'settings.json'), 'VS Code', true),
    settings,
    user('Cline', extension('saoudrizwan.claude-dev', 'cline_mcp_settings.json')),
    user('Roo Code', extension('rooveterinaryinc.roo-cline', 'mcp_settings.json')),
    user('Zed', join(win ? app : xdg, win ? 'Zed' : 'zed', 'settings.json'), 'Zed', true),
    user('Continue', join(continueHome, 'config.json'), 'Continue', true),
    user('Gemini CLI user', join(home, '.gemini', 'settings.json'), 'Gemini CLI', true),
    gemini,
    user('Codex user', join(env.CODEX_HOME || join(home, '.codex'), 'config.toml'), 'Codex', true),
    codex,
    user('VS Code Copilot', join(env.COPILOT_HOME || join(home, '.copilot'), 'mcp-config.json'), 'GitHub Copilot CLI'),
    user('Cline CLI', env.CLINE_MCP_SETTINGS_PATH || join(home, '.cline', 'data', 'settings', 'cline_mcp_settings.json'), 'Cline'),
    { ...user('Continue YAML', join(continueHome, 'config.yaml'), 'Continue', true), layout: 'mcpServers[]' },
    mcp, servers,
    { ...user('Continue user', join(continueHome, 'mcpServers'), 'Continue'), directory: 'continue', layout: 'continue' },
    { ...user('VS Code profile', join(app, 'Code', 'User', 'profiles'), 'VS Code'), directory: 'vscode' },
    user('VS Code Insiders user', join(app, 'Code - Insiders', 'User', 'mcp.json'), 'VS Code'),
    { ...user('VS Code Insiders profile', join(app, 'Code - Insiders', 'User', 'profiles'), 'VS Code'), directory: 'vscode' },
    exportsDirectory(home, 'user', join), exportsDirectory(cwd, 'project', join),
    ...templates.map(({ input, base, parts }) => {
      const file = win && base === '~' && parts[0] === '.gitlab'
        ? join(app, 'GitLab', ...parts.slice(1))
        : join(bases[base], ...parts)
      return { ...input, file }
    }),
    // A launch variable must not hide an existing project's declarations.
    ...deployment,
  ]
}

// Preserve the exported label/path tuples for callers that enumerate locations.
export function locations(platform: string, home: string, cwd: string, env: Environment = {}) {
  return candidates(platform, home, cwd, env).filter(input => !input.directory).map(({ source, file }) => [source, file] as const)
}

// Use the discovery templates with placeholders. Help must never expand a
// user's paths, read environment overrides or enumerate profile directories.
export function defaultLocations(platform: string, client: string) {
  const { join, sep } = platform === 'win32' ? path.win32 : path.posix
  const patterns: Record<Directory, string> = {
    studio: 'AndroidStudio[Preview]<version>/mcp.json',
    vscode: '<profile>/mcp.json',
    continue: '**/*.{json,yaml,yml}',
    archon: '*.json',
    openakita: '<server>/SERVER_METADATA.json',
    qwenpaw: join(...qwenPawCards, '*.{yaml,yml}'),
  }
  const includeShared = client === 'Claude Code' || client === 'VS Code' || client === 'GitHub Copilot CLI'
  return candidates(platform, '~', '.', {}).flatMap(({ file, directory, origin }) => {
    if (directory === 'exports' || (origin.client !== client && !(includeShared && origin.client === sharedProjectLabel)))
      return []
    const target = directory ? join(file, patterns[directory]) : file
    return [origin.scope === 'project' ? '.' + sep + target : target]
  })
}

// JSONC support for editor settings. Skip quoted strings before stripping comments or trailing commas.
export function parseConfig(text: string): unknown {
  return parseJsonConfig(text)
}

function parseJsonConfig(text: string, mark?: Mark): unknown {
  const cleaned = text
    .replace(/^\uFEFF/, '')
    .replace(/"(?:[^"\\\r\n]|\\.)*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g, (token) =>
      token.startsWith('/') ? (mark ? token.replace(/[^\r\n]+/g, ' ') : ' ') : token,
    )
    .replace(/"(?:[^"\\\r\n]|\\.)*"|,(?=\s*[}\]])/g, (token) => (token === ',' ? '' : token))
  const doc: unknown = JSON.parse(cleaned)
  if (mark) indexJson(cleaned, doc, mark)
  return doc
}

// Never include a native exception message, JSON fragment or path in the report.
const inputMessages = {
  OUTSIDE_REPOSITORY: 'Use a safe file or directory inside the selected repository.',
  LOCATION_LIMIT: 'Source location indexing exceeded the input limits.',
  UNKNOWN_LOCATION: 'Could not map all findings to source lines.',
  UNSAFE_PATH: 'UNC and device paths are not supported. Use a local directory.',
  SYMLINK: 'Symlink or junction rejected. Inspect the real local file with --path.',
  NOT_FILE: 'Expected a regular configuration file.',
  NOT_DIRECTORY: 'Expected a configuration or workspace directory.',
  DISCOVERY_LIMIT: 'Directory size or depth exceeded the discovery limit. Select individual files with --path.',
  TOO_LARGE: 'Configuration exceeds the 8 MiB limit.',
  CHANGED: 'File size changed during the scan. Retry after saving.',
  INVALID_BASELINE: 'Invalid baseline version, scope or server evidence. Export a new baseline for this input.',
  INVALID_POLICY: 'Invalid policy version, rule, exception scope or expiry date.',
  INVALID_PERMISSIONS: 'Unsupported permission declaration. Check tool lists, directory restrictions and enablement settings.',
  COMPARISON_LIMIT: 'Baseline comparison exceeded the server, grant or size limit.',
  INCOMPLETE_COMPARISON: 'Comparison requires a complete configuration or a recognized empty server list.',
  INVALID_LOCKFILE: 'Expected an npm lockfile with lockfileVersion 2 or 3 and a packages object.',
  INVALID_YAML: 'Invalid or unsupported YAML. Use simple mappings and sequences without tags or aliases.',
  YAML_TOO_LARGE: 'YAML exceeds the 512 KiB limit.',
  INVALID_TOML: 'Invalid or unsupported TOML.',
  INVALID_JSON: 'Invalid JSON or JSONC.',
  DUPLICATE_KEY: 'Tool list contains duplicate JSON object keys. Export an unambiguous response.',
  UNSAFE_NUMBER: 'Tool list contains a non-finite number or an integer outside the safe range.',
  INVALID_TOOL_LIST: 'Expected a tools/list result or response with a tools array.',
  INVALID_TOOL: 'Invalid tool entry. Check the name, schemas, annotations and header mappings.',
  TOOL_LIST_PAGE: 'More pages may exist. Supply the complete tools/list result without a next cursor.',
  TOOL_LIST_LIMIT: 'Tool count exceeds the 10,000 entry limit.',
  AMBIGUOUS_TOOLS: 'Comparison requires unique tool names within each list.',
  INVALID_CONFIG: 'Expected a configuration object.',
  NOT_FOUND: 'Local file or directory not found.',
  PERMISSION_DENIED: 'Permission denied. Check local read access.',
  READ_FAILED: 'Could not read the local input.',
}
export function inputFailure(code: keyof typeof inputMessages) {
  return Object.assign(new Error(), { code })
}
export function inputError(code: keyof typeof inputMessages): never {
  throw inputFailure(code)
}
export function errorCode(error: unknown): string {
  return error instanceof Error && 'code' in error && typeof error.code === 'string' ? error.code : ''
}

function knownError(code: string): code is keyof typeof inputMessages {
  return Object.hasOwn(inputMessages, code)
}

export function reportError(source: string, error: unknown, shared = false): ScanError {
  let code = errorCode(error)
  if (code === 'EACCES' || code === 'EPERM') code = 'PERMISSION_DENIED'
  if (code === 'ENOENT' || code === 'ENOTDIR') code = 'NOT_FOUND'
  if (code === 'ELOOP') code = 'SYMLINK'
  if (error instanceof SyntaxError) code = 'INVALID_JSON'
  if (!knownError(code)) return { source, code: 'READ_FAILED', message: inputMessages.READ_FAILED }
  if (code === 'SYMLINK' && shared) {
    return {
      source,
      code,
      message: 'Linked shared settings skipped. MCP entries could not be checked. Review the target and pass its real local path with --path.',
    }
  }
  return { source, code, message: inputMessages[code] }
}

export function resolveLocalPath(target: string) {
  if (/^[\\/]{2}/.test(target)) inputError('UNSAFE_PATH')
  const full = path.resolve(target)
  if (/^[\\/]{2}/.test(full)) inputError('UNSAFE_PATH')
  return full
}

function assertSafeChain(full: string, expectDir = false) {
  const root = path.parse(full).root
  const parts = full.slice(root.length).split(path.sep).filter(Boolean)
  let current = root
  for (let idx = 0; idx < parts.length - 1; idx++) {
    current = path.join(current, parts[idx])
    // Allow top-level macOS system symlinks (/tmp, /var, /etc) while rejecting nested directory symlinks.
    if (process.platform === 'darwin' && idx === 0 && ['tmp', 'var', 'etc'].includes(parts[0])) continue
    if (fs.lstatSync(current).isSymbolicLink()) inputError('SYMLINK')
  }
  const st = fs.lstatSync(full)
  if (st.isSymbolicLink()) inputError('SYMLINK')
  if (expectDir ? !st.isDirectory() : !st.isFile()) inputError(expectDir ? 'NOT_DIRECTORY' : 'NOT_FILE')
}

function boundedEntries(dir: string, remaining: number) {
  assertSafeChain(dir, true)
  const entries: fs.Dirent[] = []
  const handle = fs.opendirSync(dir)
  try {
    for (let entry = handle.readSync(); entry; entry = handle.readSync()) {
      if (entries.length >= remaining) inputError('DISCOVERY_LIMIT')
      entries.push(entry)
    }
  } finally {
    handle.closeSync()
  }
  return entries.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
}

function expandDirectory(input: Candidate, onError: (error: unknown) => void, lines?: SourceLines): Input[] {
  const dir = resolveLocalPath(input.file)
  lines?.relative(dir)
  const found: Input[] = []
  const { source, origin, layout } = input
  // Continue loads nested blocks. Charge all descendants to one budget
  // and discard the listing on overflow, including already visited files.
  if (input.directory === 'continue') {
    let remaining = MAX_DISCOVERY_ENTRIES
    function walk(root: string, depth: number) {
      const entries = boundedEntries(root, remaining)
      remaining -= entries.length
      for (const entry of entries) {
        if ((entry.name.startsWith('.') && entry.name !== '.mcp.json') || skippedWalkDirs.has(entry.name)) continue
        const file = path.join(root, entry.name)
        if (entry.isSymbolicLink()) {
          onError(inputFailure('SYMLINK'))
        } else if (entry.isDirectory()) {
          if (depth >= MAX_WALK_DEPTH) inputError('DISCOVERY_LIMIT')
          try {
            walk(file, depth + 1)
          } catch (error) {
            const code = errorCode(error)
            if (code === 'DISCOVERY_LIMIT') throw error
            onError(code === 'ENOENT' || code === 'ENOTDIR' ? inputFailure('NOT_FOUND') : error)
          }
        } else if (/\.(json|ya?ml)$/.test(entry.name)) {
          found.push({ source: source + ' #' + (found.length + 1), origin, file,
            layout: entry.name.endsWith('.json') ? layout : 'mcpServers[]' })
        }
      }
    }
    walk(dir, 0)
    return found
  }
  for (const { name } of boundedEntries(dir, MAX_DISCOVERY_ENTRIES)) {
    if (input.directory === 'exports') {
      const id = /^([a-z0-9-]+)\.(jsonc?|ya?ml|toml)$/.exec(name)
      const profile = id && exportProfiles.get(id[1])
      if (!profile) continue
      found.push({
        source: profile.name + ' ' + origin.scope + ' export (' + id[2] + ')',
        origin: { client: profile.name, scope: origin.scope },
        layout: profile.layout, allowImport: true, file: path.join(dir, name),
      })
      continue
    }
    let file: string
    if (input.directory === 'studio' && /^AndroidStudio(?:Preview)?[0-9]{4}\.[0-9]{1,2}(?:\.[0-9]{1,2})?$/.test(name))
      file = path.join(dir, name, 'mcp.json')
    else if (input.directory === 'vscode' && vscodeProfile.test(name))
      file = path.join(dir, name, 'mcp.json')
    else if (input.directory === 'archon' && /^[^.].*\.json$/.test(name))
      file = path.join(dir, name)
    else if (input.directory === 'qwenpaw' && /^[^.\\/:][^\\/:]*\.ya?ml$/i.test(name))
      file = path.join(dir, name)
    else if (input.directory === 'openakita' && /^[^.][^\\/:]*$/.test(name))
      file = path.join(dir, name, 'SERVER_METADATA.json')
    else continue
    found.push({ source: source + ' #' + (found.length + 1), file, origin, layout })
  }
  return found
}

// The legacy root wins even if it has no MCP cards. Never fall back to a
// different installation when the selected root is linked or inaccessible.
function qwenPawDirectory(defaultRoot: string, home: string, override?: string) {
  let root = defaultRoot
  if (override) {
    root = /^~(?:[\\/]|$)/.test(override) ? path.join(resolveLocalPath(home), override.slice(2)) : override
  } else {
    const legacy = path.join(resolveLocalPath(home), '.copaw')
    try {
      assertSafeChain(legacy, true)
      root = legacy
    } catch (error) {
      if (errorCode(error) !== 'ENOENT') throw error
    }
  }
  return path.join(resolveLocalPath(root), ...qwenPawCards)
}

export function automaticInputs(
  platform: string, home: string, cwd: string, env: Environment, onError: (error: ScanError) => void,
): Input[] {
  return candidates(platform, home, cwd, env).flatMap(input => {
    if (!input.directory) return [input]
    try {
      if (input.directory === 'qwenpaw')
        input.file = qwenPawDirectory(input.file, home, env.QWENPAW_WORKING_DIR)
      return expandDirectory(input, error => onError(reportError(input.source, error)))
    } catch (error) {
      if (!['ENOENT', 'ENOTDIR'].includes(errorCode(error))) onError(reportError(input.source, error))
      return []
    }
  })
}

export function repositoryLines(root: string) {
  const full = resolveLocalPath(root)
  assertSafeChain(full, true)
  if (path.parse(full).root === full) inputError('OUTSIDE_REPOSITORY')
  return new SourceLines(full)
}

function openLocal(full: string) {
  // Reject UNC/device paths, symlinks, junctions and FIFOs. Never open paths derived from untrusted config values.
  assertSafeChain(full)
  return fs.openSync(
    full,
    fs.constants.O_RDONLY | (fs.constants.O_NONBLOCK || 0) | (fs.constants.O_NOFOLLOW || 0),
  )
}

function readText(full: string, yaml = false, strict = false) {
  const fd = openLocal(full)
  try {
    const stat = fs.fstatSync(fd)
    if (!stat.isFile()) inputError('NOT_FILE')
    if (yaml && stat.size > 512 * 1024) inputError('YAML_TOO_LARGE')
    if (stat.size > MAX_BYTES) inputError('TOO_LARGE')
    const buf = Buffer.alloc(stat.size + 1)
    let bytes = 0
    while (bytes < buf.length) {
      const n = fs.readSync(fd, buf, bytes, buf.length - bytes, null)
      if (!n) break
      bytes += n
    }
    if (bytes !== stat.size) inputError('CHANGED')
    if (strict) {
      try {
        return new TextDecoder('utf-8', { fatal: true }).decode(buf.subarray(0, bytes))
      } catch {
        inputError('INVALID_JSON')
      }
    }
    return buf.toString('utf8', 0, bytes)
  } finally {
    fs.closeSync(fd)
  }
}

export function readLocalJson(file: string, lines?: SourceLines, mode?: 'index' | 'tools') {
  const full = resolveLocalPath(file)
  const mark = mode ? lines?.marker(full) : undefined
  if (!mode) lines?.relative(full)
  // Reject ambiguous definitions and bound schema traversal in every output format.
  const strict = mode === 'tools'
  const text = readText(full, false, strict).replace(/^\uFEFF/, '')
  const doc: unknown = JSON.parse(text)
  if (mark || strict) indexJson(text, doc, mark, strict)
  return doc
}

// Some clients create a zero-length settings file before the first server is added.
export const noSettings = Symbol('no settings')

export function readLocal(full: string, lines?: SourceLines, blankAsNoSettings = false) {
  const yaml = /\.ya?ml$/i.test(full)
  const isToml = /\.toml$/i.test(full)
  const mark = lines?.marker(full, isToml)
  const text = readText(full, yaml)
  if (blankAsNoSettings && !text.trim()) return noSettings
  if (yaml) {
    try {
      return parseYaml(text, mark)
    } catch {
      inputError('INVALID_YAML')
    }
  }
  if (!isToml) return parseJsonConfig(text, mark)
  const toml = text.replace(/^\uFEFF/, '')
  let doc
  try {
    doc = parseToml(toml, { maxDepth: 64, unsafeKeyBehaviour: 'throw' })
  } catch {
    // Parser errors include excerpts of unrelated settings and credentials.
    inputError('INVALID_TOML')
  }
  if (mark) indexToml(toml, doc, mark)
  return doc
}

export function discoverWorkspaceConfigs(
  rootDir: string, onError: (error: unknown) => void, lines?: SourceLines, comparing = false,
) {
  const fullRoot = resolveLocalPath(rootDir)
  lines?.relative(fullRoot)
  assertSafeChain(fullRoot, true)
  const found: Input[] = []
  const limits = new Set<WalkLimit>()
  let visited = 0
  function walk(dir: string, depth: number) {
    visited++
    let entries = []
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch (error) {
      onError(error)
      return
    }
    // Avoid a full filesystem lookup per product in every directory. Keep
    // checking the original candidates even on case-insensitive filesystems.
    const names = new Set(entries.map(e => e.name.toLowerCase()))
    const inputs: Candidate[] = Object.values(projectInputs(dir, path.join))
    if (names.has('.mcp-security-audit')) inputs.push(exportsDirectory(dir, 'project', path.join))
    for (const { input, parts } of projects) {
      if (names.has(parts[0].toLowerCase())) inputs.push({ ...input, file: path.join(dir, ...parts) })
    }
    function discoveryError(error: unknown) {
      // Skipping a linked config during comparison could look like a removal.
      const code = errorCode(error)
      if (code !== 'ENOENT' && code !== 'ENOTDIR' && (code !== 'SYMLINK' || comparing)) onError(error)
    }
    function collect(input: Candidate) {
      try {
        if (input.directory) {
          for (const child of expandDirectory(input, discoveryError, lines)) collect(child)
        } else {
          assertSafeChain(input.file)
          found.push(input)
        }
      } catch (error) {
        discoveryError(error)
      }
    }
    inputs.forEach(collect)
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      if (entry.isSymbolicLink() || !entry.isDirectory()) continue
      // The directory readers own these subtrees, including their limits.
      if (entry.name.toLowerCase() === 'clients' && path.basename(dir).toLowerCase() === '.mcp-security-audit') continue
      if (entry.name.toLowerCase() === 'mcpservers' && path.basename(dir).toLowerCase() === '.continue') continue
      if (skippedWalkDirs.has(entry.name)) continue
      // Reaching the boundary is harmless until a real candidate subtree is omitted.
      if (depth === MAX_WALK_DEPTH) {
        limits.add('DEPTH_LIMIT')
        break
      }
      if (visited >= MAX_WALK_DIRS) {
        limits.add('DIRECTORY_LIMIT')
        break
      }
      const child = path.join(dir, entry.name)
      try {
        lines?.relative(child)
      } catch (error) {
        onError(error)
        continue
      }
      walk(child, depth + 1)
    }
  }
  walk(fullRoot, 0)
  return { found, limits }
}
