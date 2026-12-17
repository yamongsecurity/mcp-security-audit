import { clients, type Layout } from './clients'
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
}
export type ScanError = { source: string, code: string, message: string }
export type WalkLimit = 'DEPTH_LIMIT' | 'DIRECTORY_LIMIT'

export const MAX_BYTES = 8 * 1024 * 1024
const MAX_WALK_DIRS = 2000
const MAX_WALK_DEPTH = 5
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

// Only static, product-specific paths belong in discovery. Selected profiles
// without a path describe an import or an export supplied by the user.
const templates = clients.flatMap(profile => (profile.paths ?? []).map(pattern => {
  const [base, ...parts] = pattern.split('/')
  const scope: Origin['scope'] = base === '.' ? 'project' : 'user'
  const sameScope = profile.paths?.filter(p => p.startsWith('./') === (scope === 'project')) ?? []
  const suffix = sameScope.length > 1 ? ' #' + (sameScope.indexOf(pattern) + 1) : ''
  return {
    base, parts,
    input: {
      source: profile.name + ' ' + scope + suffix,
      origin: { client: profile.name, scope },
      layout: profile.layout, shared: profile.shared,
    },
  }
}))
const projects = templates.filter(t => t.base === '.')

// Keep public client labels separate from private filesystem paths.
function projectInputs(root: string, join: typeof path.join) {
  const project = (source: string, client: string, file: string, shared = false): Input =>
    ({ source, file, origin: { client, scope: 'project' }, shared })
  return {
    root: project('Claude Code project', 'Claude Code / VS Code', join(root, '.mcp.json')),
    cursor: project('Cursor project', 'Cursor', join(root, '.cursor', 'mcp.json')),
    vscode: project('VS Code project', 'VS Code', join(root, '.vscode', 'mcp.json')),
    gemini: project('Gemini CLI project', 'Gemini CLI', join(root, '.gemini', 'settings.json'), true),
    settings: project('VS Code workspace settings', 'VS Code', join(root, '.vscode', 'settings.json'), true),
    codex: project('Codex project', 'Codex', join(root, '.codex', 'config.toml'), true),
  }
}

export function explicitInput(source: string, file: string): Input {
  const client = file.toLowerCase().endsWith('.toml') ? 'Codex' : null
  return { source, file, origin: { client, scope: 'unknown' } }
}

export function automaticInputs(platform: string, home: string, cwd: string, env: Environment): Input[] {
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
  const managed = win
    ? join(env.ProgramFiles || env.PROGRAMFILES || 'C:\\Program Files', 'ClaudeCode')
    : platform === 'darwin'
      ? '/Library/Application Support/ClaudeCode'
      : '/etc/claude-code'
  const user = (source: string, file: string, client = source, shared = false): Input =>
    ({ source, file, origin: { client, scope: 'user' }, shared })
  const extension = (id: string, name: string) =>
    join(app, 'Code', 'User', 'globalStorage', id, 'settings', name)
  const { root, cursor, vscode, codex, gemini, settings } = projectInputs(cwd, join)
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
    user('Continue', join(home, '.continue', 'config.json'), 'Continue', true),
    user('Gemini CLI user', join(home, '.gemini', 'settings.json'), 'Gemini CLI', true),
    gemini,
    user('Codex user', join(env.CODEX_HOME || join(home, '.codex'), 'config.toml'), 'Codex', true),
    codex,
    user('VS Code Copilot', join(env.COPILOT_HOME || join(home, '.copilot'), 'mcp-config.json'), 'GitHub Copilot CLI'),
    user('Cline CLI', env.CLINE_MCP_SETTINGS_PATH || join(home, '.cline', 'data', 'settings', 'cline_mcp_settings.json'), 'Cline'),
    { ...user('Continue YAML', join(home, '.continue', 'config.yaml'), 'Continue', true), layout: 'mcpServers[]' },
    ...templates.map(({ input, base, parts }) => {
      const file = win && base === '~' && parts[0] === '.gitlab'
        ? join(app, 'GitLab', ...parts.slice(1))
        : join(base === '.' ? cwd : base === '$config' ? xdg : home, ...parts)
      return { ...input, file }
    }),
  ]
}

// Preserve the exported label/path tuples for callers that enumerate locations.
export function locations(platform: string, home: string, cwd: string, env: Environment = {}) {
  return automaticInputs(platform, home, cwd, env).map(({ source, file }) => [source, file] as const)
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
  NOT_DIRECTORY: 'Expected a workspace directory.',
  TOO_LARGE: 'Configuration exceeds the 8 MiB limit.',
  CHANGED: 'File size changed during the scan. Retry after saving.',
  INVALID_BASELINE: 'Invalid baseline version, scope or server evidence. Export a new baseline for this input.',
  INVALID_POLICY: 'Invalid policy version, rule, exception scope or expiry date.',
  INVALID_PERMISSIONS: 'Unsupported permission declaration. Check tool lists and enablement settings.',
  COMPARISON_LIMIT: 'Baseline comparison exceeded the server, grant or size limit.',
  INCOMPLETE_COMPARISON: 'Comparison requires a complete configuration or a recognized empty server list.',
  INVALID_LOCKFILE: 'Expected an npm lockfile with lockfileVersion 2 or 3 and a packages object.',
  INVALID_YAML: 'Invalid or unsupported YAML. Use simple mappings and sequences without tags or aliases.',
  YAML_TOO_LARGE: 'YAML exceeds the 512 KiB limit.',
  INVALID_TOML: 'Invalid or unsupported TOML.',
  INVALID_JSON: 'Invalid JSON or JSONC.',
  INVALID_CONFIG: 'Expected a configuration object.',
  NOT_FOUND: 'Local file or directory not found.',
  PERMISSION_DENIED: 'Permission denied. Check local read access.',
  READ_FAILED: 'Could not read the local input.',
}
export function inputError(code: keyof typeof inputMessages): never {
  throw Object.assign(new Error(), { code })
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

export function repositoryLines(root: string) {
  const full = resolveLocalPath(root)
  assertSafeChain(full, true)
  if (path.parse(full).root === full) inputError('OUTSIDE_REPOSITORY')
  return new SourceLines(full)
}

function readText(full: string, yaml = false) {
  // Reject UNC/device paths, symlinks, junctions and FIFOs. Never open paths derived from untrusted config values.
  assertSafeChain(full)
  const fd = fs.openSync(
    full,
    fs.constants.O_RDONLY | (fs.constants.O_NONBLOCK || 0) | (fs.constants.O_NOFOLLOW || 0),
  )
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
    return buf.toString('utf8', 0, bytes)
  } finally {
    fs.closeSync(fd)
  }
}

export function readLocalJson(file: string, lines?: SourceLines, index = false) {
  const full = resolveLocalPath(file)
  const mark = index ? lines?.marker(full) : undefined
  if (!index) lines?.relative(full)
  const text = readText(full).replace(/^\uFEFF/, '')
  const doc: unknown = JSON.parse(text)
  if (mark) indexJson(text, doc, mark)
  return doc
}

export function readLocal(full: string, lines?: SourceLines) {
  const yaml = /\.ya?ml$/i.test(full)
  const isToml = /\.toml$/i.test(full)
  const mark = lines?.marker(full, isToml)
  const text = readText(full, yaml)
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
    const inputs = Object.values(projectInputs(dir, path.join))
    for (const { input, parts } of projects) {
      if (names.has(parts[0])) inputs.push({ ...input, file: path.join(dir, ...parts) })
    }
    for (const input of inputs) {
      try {
        // Check parent directories before looking up a file inside a project settings directory.
        assertSafeChain(input.file)
        found.push(input)
      } catch (error) {
        // Skipping a linked config during comparison could look like a removal.
        const code = errorCode(error)
        if (code !== 'ENOENT' && code !== 'ENOTDIR' && (code !== 'SYMLINK' || comparing)) onError(error)
      }
    }
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      if (entry.isSymbolicLink() || !entry.isDirectory()) continue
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
