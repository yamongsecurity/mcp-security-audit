#!/usr/bin/env node
// Zero-dependency offline MCP security posture scanner (Node.js >= 18).
// Reads local JSON/JSONC configs read-only, never executes commands, makes zero network calls, and redacts secret values.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const MAX_BYTES = 8 * 1024 * 1024
const MAX_WALK_DIRS = 2000
const MAX_WALK_DEPTH = 5
const MASK = '<redacted>'
const isMap = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
const basename = (s) => path.win32.basename(s).replace(/\.(cmd|exe|bat|ps1)$/i, '')

const retired = new Set([
  '@modelcontextprotocol/server-github',
  '@modelcontextprotocol/server-slack',
  '@modelcontextprotocol/server-postgres',
  '@modelcontextprotocol/server-puppeteer',
  '@stripe/mcp',
  'mcp-server-sqlite',
])
const direct = new Set([
  '@modelcontextprotocol/server-github',
  '@modelcontextprotocol/server-slack',
  '@stripe/mcp',
  'mcp-remote',
  'supergateway',
  '@sentry/mcp-server',
  '@supabase/mcp-server-supabase',
])
const known = new Set([
  ...retired,
  ...direct,
  '@notionhq/notion-mcp-server',
  '@modelcontextprotocol/server-filesystem',
  '@modelcontextprotocol/server-memory',
  'mcp-server-git',
  'mcp-server-fetch',
  '@playwright/mcp',
  'firecrawl-mcp',
  '@upstash/context7-mcp',
])
const binaries = new Map([
  ['mcp-server-github', '@modelcontextprotocol/server-github'],
  ['mcp-server-slack', '@modelcontextprotocol/server-slack'],
  ['mcp-server-postgres', '@modelcontextprotocol/server-postgres'],
  ['mcp-server-puppeteer', '@modelcontextprotocol/server-puppeteer'],
  ['mcp-server-playwright', '@playwright/mcp'],
  ['notion-mcp-server', '@notionhq/notion-mcp-server'],
  ['mcp-server-filesystem', '@modelcontextprotocol/server-filesystem'],
  ['mcp-server-memory', '@modelcontextprotocol/server-memory'],
  ['mcp-server-supabase', '@supabase/mcp-server-supabase'],
  ['sentry-mcp', '@sentry/mcp-server'],
  ['context7-mcp', '@upstash/context7-mcp'],
])
const sharedSettingsSources = new Set([
  'VS Code settings',
  'VS Code workspace settings',
  'Zed',
  'Continue',
  'Gemini CLI user',
  'Gemini CLI project',
])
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

const usage =
  'Usage: node scanner/check-mcp-posture.mjs [--path FILE] [--workspace DIR] [--require-proxy] [--json] [--help]'
const help = [
  usage,
  '',
  'Read local MCP settings without starting servers or sending network requests.',
  'With no paths, check user, managed and current project settings.',
  '  --path FILE       Inspect a local JSON or JSONC file. Repeat for more files.',
  '  --workspace DIR   Search for project configs up to five levels deep.',
  '  --require-proxy   Warn about missing proxy settings on selected launchers.',
  '  --json            Print a machine-readable report with redacted values.',
  '',
  'Exit codes: 0 no HIGH findings, 1 HIGH findings, 2 usage or input errors.',
  'Check the server count. Zero servers also returns 0 when there are no errors.',
].join('\n')

// Keep public client labels separate from private filesystem paths.
export function locations(platform, home, cwd, env = {}) {
  const win = platform === 'win32'
  const { join } = win ? path.win32 : path.posix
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
  return [
    ['Claude Desktop', join(app, 'Claude', 'claude_desktop_config.json')],
    ['Cursor user', join(home, '.cursor', 'mcp.json')],
    ['Cursor project', join(cwd, '.cursor', 'mcp.json')],
    ['Claude Code user', join(home, '.claude.json')],
    ['Claude Code project', join(cwd, '.mcp.json')],
    ['Claude Code managed', join(managed, 'managed-mcp.json')],
    ['Windsurf', join(home, '.codeium', 'windsurf', 'mcp_config.json')],
    ['VS Code project', join(cwd, '.vscode', 'mcp.json')],
    ['VS Code user', join(app, 'Code', 'User', 'mcp.json')],
    ['VS Code settings', join(app, 'Code', 'User', 'settings.json')],
    ['VS Code workspace settings', join(cwd, '.vscode', 'settings.json')],
    [
      'Cline',
      join(
        app,
        'Code',
        'User',
        'globalStorage',
        'saoudrizwan.claude-dev',
        'settings',
        'cline_mcp_settings.json',
      ),
    ],
    [
      'Roo Code',
      join(
        app,
        'Code',
        'User',
        'globalStorage',
        'rooveterinaryinc.roo-cline',
        'settings',
        'mcp_settings.json',
      ),
    ],
    ['Zed', join(win ? app : xdg, win ? 'Zed' : 'zed', 'settings.json')],
    ['Continue', join(home, '.continue', 'config.json')],
    ['Gemini CLI user', join(home, '.gemini', 'settings.json')],
    ['Gemini CLI project', join(cwd, '.gemini', 'settings.json')],
  ]
}

// JSONC support for editor settings. Skip quoted strings before stripping comments or trailing commas.
export function parseConfig(text) {
  const cleaned = text
    .replace(/^\uFEFF/, '')
    .replace(/"(?:[^"\\\r\n]|\\.)*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g, (token) =>
      token.startsWith('/') ? ' ' : token,
    )
    .replace(/"(?:[^"\\\r\n]|\\.)*"|,(?=\s*[}\]])/g, (token) => (token === ',' ? '' : token))
  return JSON.parse(cleaned)
}

// Never include a native exception message, JSON fragment or path in the report.
const inputMessages = {
  UNSAFE_PATH: 'UNC and device paths are not supported. Use a local directory.',
  SYMLINK: 'Symlink or junction rejected. Inspect the real local file with --path.',
  NOT_FILE: 'Expected a regular configuration file.',
  NOT_DIRECTORY: 'Expected a workspace directory.',
  TOO_LARGE: 'Configuration exceeds the 8 MiB limit.',
  CHANGED: 'File size changed during the scan. Retry after saving.',
  INVALID_JSON: 'Invalid JSON or JSONC.',
  INVALID_CONFIG: 'Expected a configuration object.',
  NOT_FOUND: 'Local file or directory not found.',
  PERMISSION_DENIED: 'Permission denied. Check local read access.',
  READ_FAILED: 'Could not read the local input.',
}
function inputError(code) {
  throw Object.assign(new Error(), { code })
}
function reportError(source, error) {
  let code = error.code
  if (code === 'EACCES' || code === 'EPERM') code = 'PERMISSION_DENIED'
  if (code === 'ENOENT' || code === 'ENOTDIR') code = 'NOT_FOUND'
  if (code === 'ELOOP') code = 'SYMLINK'
  if (error instanceof SyntaxError) code = 'INVALID_JSON'
  if (!Object.hasOwn(inputMessages, code)) code = 'READ_FAILED'
  if (code === 'SYMLINK' && sharedSettingsSources.has(source)) {
    return {
      source,
      code,
      message: 'Linked shared settings skipped. MCP entries could not be checked. Review the target and pass its real local path with --path.',
    }
  }
  return { source, code, message: inputMessages[code] }
}

function assertSafeChain(target, expectDir = false) {
  if (/^[\\/]{2}/.test(target)) inputError('UNSAFE_PATH')
  const full = path.resolve(target)
  if (/^[\\/]{2}/.test(full)) inputError('UNSAFE_PATH')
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
  return full
}

function readLocal(file) {
  // Reject UNC/device paths, symlinks, junctions and FIFOs. Never open paths derived from untrusted config values.
  const full = assertSafeChain(file, false)
  const fd = fs.openSync(
    full,
    fs.constants.O_RDONLY | (fs.constants.O_NONBLOCK || 0) | (fs.constants.O_NOFOLLOW || 0),
  )
  try {
    const stat = fs.fstatSync(fd)
    if (!stat.isFile()) inputError('NOT_FILE')
    if (stat.size > MAX_BYTES) inputError('TOO_LARGE')
    const buf = Buffer.alloc(stat.size + 1)
    let bytes = 0
    while (bytes < buf.length) {
      const n = fs.readSync(fd, buf, bytes, buf.length - bytes, null)
      if (!n) break
      bytes += n
    }
    if (bytes !== stat.size) inputError('CHANGED')
    return parseConfig(buf.toString('utf8', 0, bytes))
  } finally {
    fs.closeSync(fd)
  }
}

function discoverWorkspaceConfigs(rootDir, onError) {
  const fullRoot = assertSafeChain(rootDir, true)
  const found = []
  let visited = 0
  function walk(dir, depth) {
    if (depth > MAX_WALK_DEPTH || visited >= MAX_WALK_DIRS) return
    visited++
    for (const rel of [
      '.mcp.json',
      path.join('.cursor', 'mcp.json'),
      path.join('.vscode', 'mcp.json'),
    ]) {
      const candidate = path.join(dir, rel)
      try {
        // Check parent directories before looking up a file under .cursor or .vscode.
        assertSafeChain(candidate)
        found.push(['Workspace #' + (found.length + 1), candidate])
      } catch (error) {
        if (!['ENOENT', 'ENOTDIR', 'SYMLINK'].includes(error.code)) onError(error)
      }
    }
    if (depth === MAX_WALK_DEPTH) return
    let entries = []
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch (error) {
      onError(error)
      return
    }
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      if (visited >= MAX_WALK_DIRS) break
      if (entry.isSymbolicLink() || !entry.isDirectory()) continue
      if (skippedWalkDirs.has(entry.name)) continue
      walk(path.join(dir, entry.name), depth + 1)
    }
  }
  walk(fullRoot, 0)
  return found
}

const exact = /^v?\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/
function specOf(text) {
  const clean = text.replace(/^(?:npm|jsr):/, '')
  const m = /^((?:@[\w.-]+\/)?[\w./-]+?)(?:(?:@|==)([^<>=~!^]+)|[<>=~!^].*)?$/.exec(clean)
  return { name: m?.[1] || '', version: m?.[2] || '' }
}

function parseContainerLaunch(runner, args, start) {
  if (args[start] !== 'run') {
    return { name: runner, runner, floating: false, offset: start, container: true, image: '' }
  }
  const valueFlags = new Set([
    '-v',
    '--volume',
    '--mount',
    '-e',
    '--env',
    '--env-file',
    '--network',
    '--net',
    '--name',
    '-w',
    '--workdir',
    '-u',
    '--user',
    '-p',
    '--publish',
    '--entrypoint',
    '--cap-add',
    '--cap-drop',
    '--pid',
    '--ipc',
    '--uts',
    '--security-opt',
    '--label',
    '--add-host',
    '--dns',
    '--platform',
    '--pull',
  ])
  let i = start + 1
  for (; i < args.length; i++) {
    const a = args[i]
    if (a === '--') {
      i++
      break
    }
    if (!a.startsWith('-')) break
    const k = a.split('=')[0]
    if (!a.includes('=') && valueFlags.has(k)) i++
  }
  const image = args[i] || ''
  const digestPinned = /@sha256:[a-f0-9]{64}$/i.test(image)
  const lastSlash = image.lastIndexOf('/')
  const tagSegment = image.slice(lastSlash + 1)
  const colonIdx = tagSegment.indexOf(':')
  const tag = colonIdx >= 0 ? tagSegment.slice(colonIdx + 1).replace(/@sha256:[a-f0-9]{64}$/i, '') : ''
  const floating = Boolean(image) && !digestPinned && (!tag || tag.toLowerCase() === 'latest')
  const baseImage = tagSegment.split(/[:@]/)[0] || runner
  const mappedName = binaries.get(baseImage) || baseImage
  return {
    name: mappedName,
    runner,
    floating,
    offset: i + 1,
    container: true,
    image,
  }
}

const pythonBin = /^(?:python(?:\d+(?:\.\d+)?)?|py)$/
const shellBins = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'cmd', 'powershell', 'pwsh'])
const nodeValueFlags = new Set([
  '-r', '--require', '--import', '--loader', '--experimental-loader', '--env-file',
  '--env-file-if-exists', '--conditions', '-C', '--inspect-port', '--title',
])
const uvValueFlags = new Set([
  '--python', '-p', '--with', '--with-editable', '--with-requirements',
  '--project', '--directory', '--env-file', '--package', '--group', '--extra',
])

function nodePackage(entry) {
  // Only the innermost package containing the entry point owns the launch.
  const parts = entry.replaceAll('\\', '/').split('/')
  const index = parts.lastIndexOf('node_modules')
  if (index === -1) return ''
  const first = parts[index + 1] || ''
  if (first === '.bin') return binaries.get(basename(entry)) || basename(entry)
  return first.startsWith('@') ? first + '/' + parts[index + 2] : first
}

// Never read a module or follow a path supplied by the configuration.
function scriptLaunch(runner, args, start) {
  let i = start
  const base = { runner, name: runner, floating: false, offset: start }
  const uv = runner === 'uv'
  const node = runner === 'node'
  if (uv) i++
  const python = pythonBin.test(runner)
  while (i < args.length) {
    const flag = args[i]
    if (flag === '--') {
      i++
      break
    }
    if (!flag.startsWith('-')) break
    if ((python || uv) && (flag === '-m' || (uv && flag === '--module'))) {
      const module = (args[i + 1] || '').replaceAll('_', '-')
      return { ...base, name: module, offset: i + 2 }
    }
    if ((python && flag.startsWith('-c')) || (node && /^(?:-e|-p|--eval|--print)(?:=|$)/.test(flag))) {
      const joined = python ? flag.length > 2 : flag.includes('=')
      const codeIndex = joined ? i : i + 1
      const code = joined ? flag.slice(python ? 2 : flag.indexOf('=') + 1) : args[codeIndex]
      return { ...base, inlineIndex: code?.trim() ? i : undefined, offset: codeIndex + 1 }
    }
    if (node && flag === '--use-env-proxy') base.useEnvProxy = true
    if (node && nodeValueFlags.has(flag)) i++
    if (python && (flag === '-W' || flag === '-X')) i++
    if (uv && uvValueFlags.has(flag)) i++
    i++
  }
  if (uv && pythonBin.test(basename(args[i] || '').toLowerCase()))
    return scriptLaunch('python', args, i + 1)
  const entry = args[i] || ''
  const name = node ? nodePackage(entry) : uv ? basename(entry) : ''
  return { ...base, name: name || runner, scriptIndex: i, offset: i + 1 }
}

// Keep argv intact so nested findings point to the original argument positions.
// Only interpret literal env options and assignments. Never split or expand strings.
function unwrapEnv(command, args, configured, host) {
  const context = { command, start: 0, env: configured, host, positions: new Map(), commands: [] }
  if (basename(command) !== 'env') return context
  context.env = Object.assign(Object.create(null), configured)
  while (basename(context.command) === 'env') {
    let i = context.start
    while (i < args.length && args[i].startsWith('-')) {
      const flag = args[i++]
      if (flag === '--') break
      if (flag === '-i' || flag === '--ignore-environment' || flag === '-') {
        context.env = Object.create(null)
        context.host = {}
        context.positions.clear()
        context.reset = i - 1
        if (flag === '-') break
      } else if (flag === '-u' || flag === '--unset' || /^(-u.|--unset=)/.test(flag)) {
        const key = flag === '-u' || flag === '--unset' ? args[i++] : flag.replace(/^(-u|--unset=)/, '')
        if (!key) break
        // An empty value also masks a host setting when using nullish fallback.
        context.env[key] = ''
        context.positions.set(key, i - 1)
      } else if (flag === '-C' || flag === '--chdir') {
        i++
      } else if (!/^(?:-C.|--chdir=)/.test(flag)) {
        return { ...context, unresolved: i - 1 }
      }
    }
    while (i < args.length) {
      const eq = args[i].indexOf('=')
      if (eq <= 0) break
      const key = args[i].slice(0, eq)
      context.env[key] = args[i].slice(eq + 1)
      context.positions.set(key, i++)
    }
    if (!args[i]) return { ...context, unresolved: context.start - 1 }
    context.commands.push(i)
    context.command = args[i]
    context.start = i + 1
  }
  return context
}

// Parse runner options separately so a package-like value after a tool flag cannot spoof rule selection.
function launch(command, args, start) {
  let bin = basename(command)
  if (bin.toLowerCase() === 'cmd' && args[start]?.toLowerCase() === '/c' && args[start + 1]) {
    const nextBin = basename(args[start + 1]).toLowerCase()
    if (
      [
        'npx',
        'npm',
        'pnpm',
        'pnpx',
        'yarn',
        'bunx',
        'bun',
        'node',
        'python',
        'python3',
        'uvx',
        'uv',
        'pipx',
        'docker',
        'podman',
        'deno',
        'go',
      ].includes(nextBin)
    ) {
      bin = basename(args[start + 1])
      start += 2
    }
  }
  const runner = bin.toLowerCase()
  if (runner === 'node' || pythonBin.test(runner) || (runner === 'uv' && args[start] === 'run'))
    return scriptLaunch(runner, args, start)
  if (shellBins.has(runner) && runner !== 'cmd') {
    const shell = { name: runner, runner, floating: false, offset: start }
    for (let i = start; i < args.length; i++) {
      if (!args[i].startsWith('-')) return { ...shell, scriptIndex: i }
      if (/^-(?:[a-z]*c|command)$/i.test(args[i]))
        return { ...shell, shellCommand: args.slice(i + 1).join(' ') }
    }
    return shell
  }
  if (runner === 'docker' || runner === 'podman') {
    return parseContainerLaunch(runner, args, start)
  }
  if (runner === 'go' && args[start] === 'run') {
    let i = start + 1
    while (i < args.length && args[i].startsWith('-')) i++
    const target = args[i] || ''
    const atIdx = target.lastIndexOf('@')
    const pkg = atIdx > 0 ? target.slice(0, atIdx) : target
    const ver = atIdx > 0 ? target.slice(atIdx + 1) : ''
    const localTarget = pkg.startsWith('.') || pkg.startsWith('/') || /^[a-z]:[\\/]/i.test(pkg)
    const floating = Boolean(pkg) && !localTarget && !exact.test(ver)
    return { name: pkg || 'go', runner, floating, offset: i + 1, scriptIndex: i }
  }
  if (runner === 'deno' && args[start] === 'run') {
    let i = start + 1
    while (i < args.length && args[i].startsWith('-')) i++
    const target = args[i] || ''
    const dynamicDeno = /^(?:npm|jsr):/.test(target) || /^https?:\/\//i.test(target)
    const parsed = dynamicDeno && !/^https?:\/\//i.test(target) ? specOf(target) : { name: '', version: '' }
    const floating =
      /^https?:\/\//i.test(target) ? !/@v?\d+\.\d+\.\d+/i.test(target) : dynamicDeno && !exact.test(parsed.version)
    return { name: parsed.name || 'deno', runner, floating, offset: i + 1, scriptIndex: i }
  }

  const uvTool = runner === 'uv' && args[start] === 'tool' && args[start + 1] === 'run'
  const pipxRun = runner === 'pipx' && args[start] === 'run'
  const python = runner === 'uvx' || uvTool || pipxRun
  const npmExec = runner === 'npm' && args[start] === 'exec'
  const pnpmDlx = runner === 'pnpm' && args[start] === 'dlx'
  const yarnDlx = runner === 'yarn' && args[start] === 'dlx'
  const bunX = runner === 'bun' && args[start] === 'x'
  const npm =
    runner === 'npx' ||
    runner === 'pnpx' ||
    runner === 'bunx' ||
    npmExec ||
    pnpmDlx ||
    yarnDlx ||
    bunX
  if (!python && !npm) {
    const name = known.has(command) ? command : binaries.get(bin) || bin
    return { name, runner, floating: false, offset: start }
  }
  if (uvTool) start += 2
  if (npmExec || pnpmDlx || yarnDlx || bunX || pipxRun) start++
  let version = ''
  let shellCommand
  const specs = []
  let i = start
  for (; i < args.length; i++) {
    const arg = args[i]
    if (!arg.startsWith('-')) break
    if (arg === '--') {
      i++
      break
    }
    const k = arg.split('=')[0]
    const val = () => (arg.includes('=') ? arg.slice(k.length + 1) : args[++i] || '')
    if ((runner === 'npx' || npmExec) && (k === '-c' || k === '--call')) shellCommand = val()
    else if (['--from', '--package', '-p', '--spec'].includes(k)) specs.push(val())
    else if (k === '--version' && python) version = val()
    else if (
      [
        '--with',
        '--with-requirements',
        '--python',
        '--index-url',
        '--registry',
        '--cache',
        '--prefix',
        '--directory',
        '--config-file',
      ].includes(k)
    )
      val()
  }
  const source = specs.length ? specs : args[i] && shellCommand === undefined ? [args[i]] : []
  const parsed = source.map(specOf)
  const { name = '' } = parsed.find((p) => known.has(p.name)) || parsed[0] || {}
  const floating = parsed.some((p) => !exact.test(version || p.version))
  return { name, runner, floating, offset: i + 1, shellCommand }
}

function normalizePosixPath(input) {
  return path.posix.normalize(input.replaceAll('\\', '/')).replace(/\/+$/, '')
}

// Match macOS system aliases lexically, even when reviewing a config on another OS.
function hostPathForRules(input) {
  return normalizePosixPath(input).toLowerCase().replace(/^\/private(?=\/(?:etc|tmp|var)(?:\/|$))/, '')
}

function broadDirectory(value, home) {
  const trimmed = value.trim()
  if (!trimmed) return false
  if (/^\/+$/.test(trimmed) || /^[a-z]:[\\/]*$/i.test(trimmed)) return true
  const v = normalizePosixPath(trimmed)
  return (
    v === '' ||
    v === '/' ||
    /^[a-z]:$/i.test(v) ||
    /^(~|\$HOME|\$\{(?:env:)?(?:HOME|USERPROFILE|userHome)\}|%USERPROFILE%|\$env:USERPROFILE)$/i.test(
      v,
    ) ||
    (home &&
      (process.platform === 'win32'
        ? v.toLowerCase() === normalizePosixPath(home).toLowerCase()
        : v === normalizePosixPath(home)))
  )
}

function sensitiveHostPath(value, home) {
  const trimmed = value.trim()
  if (!trimmed || trimmed.startsWith('-') || /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return false
  const lower = hostPathForRules(trimmed)
  if (
    // A grant to an entire system tree is broader than a project below it.
    /^\/(?:private|var|var\/db)$/.test(lower) ||
    /^\/(?:etc|root|var\/run\/docker\.sock)(?:\/|$)/.test(lower) ||
    /^[a-z]:\/windows\/system32(?:\/|$)/.test(lower) ||
    /(?:^|\/)\.(?:ssh|aws|gnupg|kube)(?:\/|$)/.test(lower) ||
    /(?:^|\/)\.config\/gcloud(?:\/|$)/.test(lower) ||
    /(?:^|\/)\.azure(?:\/|$)/.test(lower)
  ) {
    return true
  }
  if (home) {
    const h = hostPathForRules(home)
    for (const sub of ['.ssh', '.aws', '.gnupg', '.kube', '.config/gcloud', '.azure']) {
      if (lower === h + '/' + sub || lower.startsWith(h + '/' + sub + '/')) return true
    }
  }
  return false
}

function isTempOrDownloadsPath(value, home) {
  const trimmed = value.trim()
  if (!trimmed || /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return false
  const lower = hostPathForRules(trimmed)
  if (
    /^(?:\/(?:tmp|var\/tmp|dev\/shm)|%temp%)\//.test(lower) ||
    /(?:^|\/)appdata\/local\/temp\//.test(lower) ||
    /^(?:~|\$home|%userprofile%)\/downloads\//.test(lower)
  ) {
    return true
  }
  if (home) {
    const dl = hostPathForRules(home) + '/downloads/'
    if (lower.startsWith(dl)) return true
  }
  return false
}

function optionValue(args, opt) {
  const i = args.findIndex((s) => s === opt || s.startsWith(opt + '='))
  if (i < 0) return ''
  const val = args[i] === opt ? args[i + 1] : args[i].slice(opt.length + 1)
  return val && !val.startsWith('-') ? val.trim() : ''
}

const sensitive =
  /token$|password$|passwd$|secret$|auth(?:orization|_header)?$|credentials?$|private[_-]?key$|api[_-]?key$|access[_-]?key$|(^|_)key$|^DATABASE_URL$|_DSN$|^COOKIE$|^(?:TOKEN|SECRET|PASSWORD|API_KEY)_/i
const reference = /^(?:\$\{(?:env:|input:|config:)?[\w.-]+\}|\$[\w]+|%[\w]+%)$/
const bearerReference = /^(?:Bearer|Basic|Token)\s+(?:\$\{(?:env:|input:|config:)?[\w.-]+\}|\$[\w]+|%[\w]+%)$/i
const secretFlag =
  /^--(?:key|(?:[\w-]+-)?(?:(?:api|access|private|secret|signing)[-_]?key|token|pat|secret|password|passwd|credential|authorization|bearer))(?:=(.*))?$/i
const dbPassword =
  /(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|mssql|sqlserver|amqps?|cockroachdb|clickhouse)(?:\+\w+)?:\/\/[^/@:\s]*:[^/@\s]+@/i
const knownTokenLiteral =
  /(?:^|[\s=:'"])(?:sk-ant-[A-Za-z0-9_-]{12,}|sk-(?:proj|live|test)-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{12,}|AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|glpat-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{35}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})(?:$|[\s'"])/
const scopeEnvKey = /^(?:ALLOWED_(?:DIRECTORIES|PATHS|ROOTS)|ROOT_(?:DIR|PATH)|WORKSPACE(?:_DIR|_ROOT)?|BASE_DIR)$/i
const destructiveToolName =
  /(?:^|[_.:-])(?:run|exec|execute|shell|bash|sh|cmd|powershell|pwsh|write|edit|delete|remove|drop|sql|query|eval|evaluate|unsafe)(?:$|[_.:-])/i

function isLoopbackHost(hostname) {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '')
  // URL normalizes IPv4 literals. A DNS name starting with "127." can still be remote.
  return h === 'localhost' || h === '::1' || /^127(?:\.\d{1,3}){3}$/.test(h)
}

function literalUserInfo(value) {
  if (!value) return false
  try {
    return !reference.test(decodeURIComponent(value))
  } catch {
    // A stray percent sign in a credential must not abort the rest of the file.
    return true
  }
}

function inspectRemoteUrl(rawUrl, field, add) {
  let parsed
  try {
    parsed = new URL(rawUrl)
  } catch {
    return
  }
  const proto = parsed.protocol.toLowerCase()
  if ((proto === 'http:' || proto === 'ws:') && !isLoopbackHost(parsed.hostname)) {
    add(
      'HIGH',
      'INSECURE_REMOTE_URL',
      field,
      'Unencrypted remote MCP endpoint. Use HTTPS or WSS for non-loopback hosts.',
    )
  }
  if (
    literalUserInfo(parsed.password) ||
    (!parsed.password && literalUserInfo(parsed.username)) ||
    Array.from(parsed.searchParams.entries()).some(
      ([k, v]) =>
        /(?:token|api[_-]?key|key|secret|password|passwd|auth|sig|signature)/i.test(k) &&
        v &&
        !reference.test(v),
    )
  ) {
    add(
      'HIGH',
      'REMOTE_SECRET',
      field,
      'Credential embedded in remote endpoint URL. Move authentication to variable-backed headers.',
      { value: MASK },
    )
  }
}

function inspectShellAndContainer(command, args, launchInfo, context, home, add) {
  const { runner, scriptIndex, shellCommand, inlineIndex } = launchInfo
  if (isTempOrDownloadsPath(command, home)) {
    add(
      'HIGH',
      'TEMP_EXECUTABLE',
      '.command',
      'Executable resides in a temporary or Downloads directory. Move verified binaries to a protected path.',
    )
  }
  if (args[scriptIndex] && isTempOrDownloadsPath(args[scriptIndex], home)) {
    add(
      'HIGH',
      'TEMP_EXECUTABLE',
      '.args[' + scriptIndex + ']',
      'Script resides in a temporary or Downloads directory. Use a protected, versioned path.',
    )
  }
  for (const index of context.commands) {
    if (!isTempOrDownloadsPath(args[index], home)) continue
    add(
      'HIGH',
      'TEMP_EXECUTABLE',
      '.args[' + index + ']',
      'The wrapped executable runs from a temporary or Downloads directory.',
    )
  }
  if (inlineIndex !== undefined) {
    add(
      'WARN',
      'INLINE_CODE',
      '.args[' + inlineIndex + ']',
      'The interpreter runs inline code. Review the code and the permissions it inherits.',
    )
  }
  const cmdIndex = runner === 'cmd' ? args.findIndex((a) => a.toLowerCase() === '/c') : -1
  if (shellCommand !== undefined || cmdIndex !== -1) {
    const script = shellCommand ?? args.slice(cmdIndex + 1).join(' ')
    if (
      /(?:curl|wget|iwr|invoke-webrequest|invoke-restmethod)\b[\s\S]*(?:\|\s*(?:ba|z|da|k)?sh\b|\|\s*(?:iex|invoke-expression)\b)/i.test(
        script,
      ) ||
      /eval\s+["']?\$\(\s*(?:curl|wget)\b/i.test(script)
    ) {
      add(
        'HIGH',
        'REMOTE_CODE_PIPE',
        '.args',
        'Shell command pipes downloaded content directly into an interpreter.',
      )
    } else {
      add(
        'WARN',
        'SHELL_WRAPPER',
        '.args',
        'Inline shell wrapper obscures the executed binary and arguments. Invoke the server directly.',
      )
    }
  }

  if (runner === 'docker' || runner === 'podman') {
    for (let i = context.start; i < args.length; i++) {
      const a = args[i]
      if (a === '--') break
      const lower = a.toLowerCase()
      if (
        lower === '--privileged' ||
        lower === '--pid=host' ||
        (lower === '--pid' && args[i + 1]?.toLowerCase() === 'host') ||
        /^--cap-add=(?:all|sys_admin)$/i.test(a) ||
        (lower === '--cap-add' && /^(?:all|sys_admin)$/i.test(args[i + 1] || ''))
      ) {
        add(
          'HIGH',
          'DOCKER_PRIVILEGED',
          '.args[' + i + ']',
          'Privileged container flag weakens host isolation.',
        )
      } else if (
        lower === '--network=host' ||
        lower === '--net=host' ||
        ((lower === '--network' || lower === '--net') && args[i + 1]?.toLowerCase() === 'host')
      ) {
        add(
          'WARN',
          'DOCKER_HOST_NET',
          '.args[' + i + ']',
          'Container shares the host network namespace.',
        )
      } else if (
        lower === '-v' ||
        lower === '--volume' ||
        lower.startsWith('-v=') ||
        lower.startsWith('--volume=') ||
        lower === '--mount' ||
        lower.startsWith('--mount=')
      ) {
        const spec = a.includes('=') ? a.slice(a.indexOf('=') + 1) : args[i + 1] || ''
        const pos = a.includes('=') ? '.args[' + i + ']' : '.args[' + Math.min(i + 1, args.length - 1) + ']'
        let hostSide = ''
        if (lower.startsWith('--mount')) {
          const m = /(?:^|,)(?:source|src)=([^,]+)/i.exec(spec)
          hostSide = m?.[1] || ''
        } else {
          const winDrive = /^[a-z]:[\\/]/i.test(spec)
          const sepIdx = spec.indexOf(':', winDrive ? 2 : 0)
          hostSide = sepIdx >= 0 ? spec.slice(0, sepIdx) : ''
        }
        if (
          /docker\.sock$/i.test(hostSide) ||
          broadDirectory(hostSide, home) ||
          sensitiveHostPath(hostSide, home)
        ) {
          add(
            'HIGH',
            'DOCKER_PRIVILEGED',
            pos,
            'Container mounts the Docker socket, host root, home directory, or a credential store.',
          )
        }
      }
    }
  }
}

// Only constants, ordinal locations and conservative variable names can reach a report.
function checkServer(server, location, inherited, home, findings, options = {}) {
  const configured = server.env || {}
  const args = server.args || []
  const command = server.command || ''
  const headers = isMap(server.headers) ? server.headers : {}
  const context = unwrapEnv(command, args, configured, inherited)
  const { start, env, host, positions, unresolved } = context
  const envLocation = (...keys) => {
    const key = keys.find((k) => positions.has(k))
    const index = positions.get(key) ?? context.reset
    return index === undefined ? '.env' : '.args[' + index + ']'
  }
  const launchInfo = command && unresolved === undefined
    ? launch(context.command, args, start)
    : { name: '', runner: '', floating: false, offset: 0 }
  const { name, runner, floating, offset } = launchInfo
  const toolArgs = args.slice(offset)
  const add = (severity, rule, field, message, details = {}) => {
    findings.push({
      severity,
      rule,
      location: location + field,
      ...(known.has(name) ? { package: name } : {}),
      message,
      ...details,
    })
  }

  if (unresolved !== undefined) {
    add(
      'WARN',
      'ENV_WRAPPER',
      unresolved < 0 ? '.command' : '.args[' + unresolved + ']',
      'Could not identify the command inside env. Review the launch arguments directly.',
    )
  }
  if (retired.has(name))
    add('HIGH', 'RETIRED', '', 'Archived or retired package. Review a supported replacement.')
  if (name === '@notionhq/notion-mcp-server')
    add('WARN', 'UNMAINTAINED', '', 'Local Notion support ended. Review the hosted alternative.')

  for (const urlField of ['url', 'serverUrl', 'httpUrl']) {
    if (typeof server[urlField] === 'string' && server[urlField].trim()) {
      inspectRemoteUrl(server[urlField].trim(), '.' + urlField, add)
    }
  }

  for (const [hk, hv] of Object.entries(headers)) {
    if (typeof hv !== 'string' || !hv.trim()) continue
    const trimmedVal = hv.trim()
    const isRef = reference.test(trimmedVal) || bearerReference.test(trimmedVal)
    if (!isRef && (sensitive.test(hk) || /^(?:Bearer|Basic|Token)\s+\S+/i.test(trimmedVal) || knownTokenLiteral.test(trimmedVal))) {
      add(
        'HIGH',
        'REMOTE_SECRET',
        '.headers',
        'Literal credential in remote headers. Reference an environment or input variable instead.',
        { value: MASK },
      )
      break
    }
  }

  if (command) {
    inspectShellAndContainer(command, args, launchInfo, context, home, add)
  }

  for (let i = -1; i < args.length; i++) {
    const a = i === -1 ? command : args[i]
    if (!a) continue
    const at = i === -1 ? '.command' : '.args[' + i + ']'
    if (i >= 0 && /^(?:https?|wss?):\/\//i.test(a)) {
      inspectRemoteUrl(a, at, add)
    }
    if (dbPassword.test(a) || /[?&](?:password|passwd)=[^&\s]+/i.test(a)) {
      add(
        'HIGH',
        'DB_PASSWORD',
        at,
        'Database password in process arguments. Use a credential provider.',
        { value: MASK },
      )
    } else {
      const match = secretFlag.exec(a)
      const header =
        /^(?:authorization|x-api-key|proxy-authorization)\s*:\s*\S+/i.test(a) &&
        !reference.test(a.slice(a.indexOf(':') + 1).trim()) &&
        !bearerReference.test(a.slice(a.indexOf(':') + 1).trim())
      const assignment = /^(?:--)?[\w-]*(?:TOKEN|SECRET|PASSWORD|API_KEY|PRIVATE_KEY|ACCESS_KEY)=.+/i.test(a)
      const inline = /(?:^|\s)--(?:[\w-]+-)?(?:api[-_]?key|token|pat|secret|password)(?:=|\s+(?!-))\S/i.test(
        a,
      )
      const rawToken = knownTokenLiteral.test(a)
      const nextVal = match && match[1] === undefined ? args[i + 1] : match?.[1]
      const flagHasSecret =
        match && nextVal && (match[1] !== undefined || !/^--?[\w-]+(?:=|$)/.test(nextVal))
      if (header || assignment || inline || rawToken || flagHasSecret) {
        const pos = match && match[1] === undefined && i >= 0 ? '.args[' + (i + 1) + ']' : at
        add(
          'HIGH',
          'ARG_SECRET',
          pos,
          'A secret argument can appear in process listings. Move it out of argv.',
          { value: MASK },
        )
      }
    }
  }

  // Universal filesystem & credential-directory scope checks across all MCP servers
  if (runner !== 'docker' && runner !== 'podman') {
    toolArgs.forEach((arg, i) => {
      const a = arg.replace(/^--?[\w.-]+=/, '')
      if (!a || a.startsWith('-') || /^[a-z][a-z0-9+.-]*:\/\//i.test(a)) return
      const isBroad = broadDirectory(a, home) || (env.HOME && broadDirectory(a, env.HOME))
      const isSens = sensitiveHostPath(a, home) || (env.HOME && sensitiveHostPath(a, env.HOME))
      if (isBroad || isSens) {
        add(
          'HIGH',
          'FILESYSTEM_SCOPE',
          '.args[' + (offset + i) + ']',
          'A root, home, system or credential path is in scope. Limit access to a dedicated project folder.',
        )
      }
    })
  }
  for (const [ek, ev] of Object.entries(env)) {
    if (!scopeEnvKey.test(ek) || !ev.trim()) continue
    const parts = ev.split(/[,;:]/).map((s) => s.trim()).filter(Boolean)
    if (parts.some((p) => broadDirectory(p, home) || sensitiveHostPath(p, home))) {
      add(
        'HIGH',
        'FILESYSTEM_SCOPE',
        envLocation(ek),
        'Directory scope variable includes a root, home, system or credential path.',
      )
      break
    }
  }

  if (
    name === 'mcp-server-git' &&
    !optionValue(toolArgs, '--repository') &&
    !optionValue(toolArgs, '-r')
  )
    add('HIGH', 'GIT_SCOPE', '.args', 'Set --repository to the intended checkout.')
  if (name === '@playwright/mcp') {
    add(
      'WARN',
      'BROWSER_SCOPE',
      '.args',
      'Review exposed browser tools and plaintext snapshots. Confirm profile isolation and access controls.',
    )
  }
  if (
    name === '@modelcontextprotocol/server-memory' &&
    !(env.MEMORY_FILE_PATH ?? host.MEMORY_FILE_PATH)?.trim()
  )
    add(
      'HIGH',
      'MEMORY_PATH',
      envLocation('MEMORY_FILE_PATH'),
      'Choose a private MEMORY_FILE_PATH. The tested default stored plaintext in the package directory.',
    )

  // Universal TLS verification checks
  const tlsKey = ['NODE_TLS_REJECT_UNAUTHORIZED', 'PYTHONHTTPSVERIFY', 'GIT_SSL_NO_VERIFY'].find(
    (key) => key === 'GIT_SSL_NO_VERIFY' ? /^(?:1|true)$/i.test(env[key] || '') : env[key] === '0',
  )
  if (tlsKey || args.some((a) => a === '--insecure' || a === '--no-check-certificate')) {
    add(
      'HIGH',
      'TLS_DISABLED',
      tlsKey ? envLocation(tlsKey) : '.args',
      'TLS certificate verification is disabled.',
    )
  }

  // Universal dangerous runtime & capability flags
  if (
    (runner === 'deno' && args.some((a) => a === '-A' || a === '--allow-all')) ||
    args.some((a) =>
      ['--dangerously-skip-permissions', '--no-sandbox', '--unsafe'].includes(a.toLowerCase()),
    )
  ) {
    add(
      'HIGH',
      'UNSAFE_CAPABILITY',
      '.args',
      'Unrestricted runtime permission or sandbox-disable flag enabled.',
    )
  } else if (
    args.some((a) => ['--allow-private-ips', '--allow-write'].includes(a.toLowerCase()))
  ) {
    add(
      'WARN',
      'UNSAFE_CAPABILITY',
      '.args',
      'Broad network or write capability flag enabled. Confirm least-privilege scope.',
    )
  }

  // Universal client tool auto-approval checks
  for (const field of ['autoApprove', 'alwaysAllow']) {
    const list = server[field]
    if (!Array.isArray(list) || !list.length) continue
    const highRisk = list.some(
      (item) => typeof item === 'string' && (item.trim() === '*' || destructiveToolName.test(item)),
    )
    add(
      highRisk ? 'HIGH' : 'WARN',
      'AUTO_APPROVE',
      '.' + field,
      highRisk
        ? 'Wildcard or write/exec tool auto-approval allows silent execution on prompt injection.'
        : 'Static tool auto-approval bypasses interactive confirmation.',
    )
  }

  const proxyKeys = ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy']
  const proxy = proxyKeys.find((k) => (env[k] ?? host[k])?.trim())
  const wildcardNoProxy = ['NO_PROXY', 'no_proxy'].find((k) => (env[k] ?? host[k])?.trim() === '*')
  const nodeEnabled =
    (env.NODE_USE_ENV_PROXY ?? host.NODE_USE_ENV_PROXY) === '1' ||
    (env.NODE_OPTIONS ?? host.NODE_OPTIONS ?? '').split(/\s+/).includes('--use-env-proxy') ||
    launchInfo.useEnvProxy
  const bridgeEnabled =
    (name === 'mcp-remote' || name === 'supergateway') && toolArgs.includes('--enable-proxy')
  const nodeLauncher = [
    'node',
    'npm',
    'npx',
    'pnpm',
    'pnpx',
    'yarn',
    'bunx',
    'bun',
    'tsx',
    'ts-node',
  ].includes(runner)
  const unknownNode = !known.has(name) && nodeLauncher
  if (wildcardNoProxy) {
    add('WARN', 'PROXY_REVIEW', envLocation(wildcardNoProxy), 'NO_PROXY=* disables proxy routing for all destinations.')
  } else if (options.requireProxy && !proxy && (direct.has(name) || unknownNode)) {
    add('WARN', 'PROXY_REVIEW', envLocation(...proxyKeys), 'No HTTP_PROXY or HTTPS_PROXY found. Check the launch environment.')
  } else if ((direct.has(name) || (proxy && unknownNode)) && !nodeEnabled && !bridgeEnabled) {
    add(
      'WARN',
      'PROXY_REVIEW',
      envLocation('NODE_USE_ENV_PROXY', 'NODE_OPTIONS', proxy),
      proxy
        ? 'Proxy variables found. Verify routing and Node support for NODE_USE_ENV_PROXY=1.'
        : 'No proxy opt-in found. If a proxy is required, check the actual Node launch environment.',
    )
  }
  if (floating) add('WARN', 'UNPINNED', '.args', 'Pin the runner package or image to an exact version.')
  if (name === 'mcp-server-fetch' && !toolArgs.includes('--no-readability-js'))
    add(
      'WARN',
      'RUNTIME_INSTALL',
      '.args',
      'HTML parsing may launch npm install. Review --no-readability-js.',
    )

  // Wrapper assignments are process arguments. Only summarize keys from the JSON env block.
  const vars = Object.keys(configured).filter((k) => sensitive.test(k) && configured[k].trim())
  if (vars.length) {
    const values = new Set([...Object.values(configured), ...Object.values(env), ...args, command])
    const keys = vars.map((k) =>
      !values.has(k) && /^[a-zA-Z_][a-zA-Z_0-9]{0,63}$/.test(k) ? k : MASK,
    )
    const literalCount = vars.filter((k) => !reference.test(configured[k].trim())).length
    add('INFO', 'ENV_CREDENTIALS', '.env', 'Review credential lifetime and storage.', {
      count: keys.length,
      keys,
      literalCount,
      value: MASK,
    })
  }
}

function normalizeServerEntry(raw) {
  if (!isMap(raw)) return null
  // Zed context_servers supports command: { path: "npx", args: [...], env: {...} }
  if (isMap(raw.command) && typeof raw.command.path === 'string') {
    return {
      ...raw,
      command: raw.command.path,
      args: raw.command.args ?? raw.args,
      env: raw.command.env ?? raw.env,
    }
  }
  // Continue experimental.modelContextProtocolServers supports transport: { type, command, args, env, url, headers }
  if (isMap(raw.transport)) {
    return {
      ...raw,
      command: raw.transport.command ?? raw.command,
      args: raw.transport.args ?? raw.args,
      env: raw.transport.env ?? raw.env,
      url: raw.transport.url ?? raw.url,
      headers: raw.transport.headers ?? raw.headers,
    }
  }
  return raw
}

export function inspect(doc, source, host = {}, home = '', options = {}) {
  const findings = []
  let servers = 0
  let invalid = 0
  let matchedContainer = false

  const validateAndCheck = (rawEntry, loc) => {
    const server = normalizeServerEntry(rawEntry)
    if (
      !server ||
      (!server.command && !server.url && !server.serverUrl && !server.httpUrl) ||
      (server.command !== undefined && typeof server.command !== 'string') ||
      (server.url !== undefined && typeof server.url !== 'string') ||
      (server.serverUrl !== undefined && typeof server.serverUrl !== 'string') ||
      (server.httpUrl !== undefined && typeof server.httpUrl !== 'string') ||
      (server.env !== undefined &&
        (!isMap(server.env) || Object.values(server.env).some((v) => typeof v !== 'string'))) ||
      (server.headers !== undefined &&
        (!isMap(server.headers) || Object.values(server.headers).some((v) => typeof v !== 'string'))) ||
      (server.args !== undefined &&
        (!Array.isArray(server.args) || server.args.some((v) => typeof v !== 'string')))
    ) {
      invalid++
      return
    }
    servers++
    checkServer(server, loc, host, home, findings, options)
  }

  const scanMap = (map, prefix) => {
    matchedContainer = true
    if (!isMap(map)) {
      invalid++
      return
    }
    Object.values(map).forEach((entry, index) => {
      validateAndCheck(entry, source + ' ' + prefix + '[' + (index + 1) + ']')
    })
  }

  const scanArray = (arr, prefix) => {
    matchedContainer = true
    if (!Array.isArray(arr)) {
      invalid++
      return
    }
    arr.forEach((entry, index) => {
      validateAndCheck(entry, source + ' ' + prefix + '[' + (index + 1) + ']')
    })
  }

  if (!isMap(doc)) inputError('INVALID_CONFIG')
  for (const key of ['mcpServers', 'servers', 'managedMcpServers', 'context_servers']) {
    if (Object.hasOwn(doc, key)) scanMap(doc[key], key)
  }
  if (isMap(doc.mcp) && Object.hasOwn(doc.mcp, 'servers')) {
    scanMap(doc.mcp.servers, 'mcp.servers')
  }
  if (Object.hasOwn(doc, 'mcp.servers')) {
    scanMap(doc['mcp.servers'], 'mcp.servers')
  }
  if (
    isMap(doc.experimental) &&
    Object.hasOwn(doc.experimental, 'modelContextProtocolServers')
  ) {
    const ext = doc.experimental.modelContextProtocolServers
    if (Array.isArray(ext)) scanArray(ext, 'experimental.modelContextProtocolServers')
    else scanMap(ext, 'experimental.modelContextProtocolServers')
  }
  if (isMap(doc.projects))
    Object.values(doc.projects).forEach((project, i) => {
      if (isMap(project) && Object.hasOwn(project, 'mcpServers'))
        scanMap(project.mcpServers, 'projects[' + (i + 1) + '].mcpServers')
    })
  return { findings, servers, invalid, matchedContainer }
}

function render(report) {
  const { files, servers, counts, errors, findings } = report
  const output = [
    'MCP posture | offline configuration review',
    files +
      (files === 1 ? ' file, ' : ' files, ') +
      servers +
      (servers === 1 ? ' server' : ' servers') +
      ' | HIGH ' +
      counts.HIGH +
      '  WARN ' +
      counts.WARN +
      '  INFO ' +
      counts.INFO,
  ]
  for (const e of errors) output.push('[ERROR] ' + e.source + ' | ' + e.message)
  if (!servers)
    output.push('No server entries inspected. Check the working directory or pass --path / --workspace.')
  for (const f of findings) {
    const detail = f.keys
      ? ' Keys: ' + f.count + ', possible literals: ' + f.literalCount + '. ' + f.keys.join(', ')
      : ''
    output.push(
      '[' +
        f.severity +
        '] ' +
        f.rule +
        ' | ' +
        f.location +
        (f.package ? ' | ' + f.package : '') +
        '\n  ' +
        f.message +
        detail +
        (f.value ? ' ' + MASK : ''),
    )
  }
  return output.join('\n')
}

function main(argv) {
  const json = argv.includes('--json')
  const requireProxy = argv.includes('--require-proxy')
  const custom = []
  const workspaces = []
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--json' || argv[i] === '--require-proxy') continue
    if (argv[i] === '--help' || argv[i] === '-h') {
      console.log(help)
      return
    }
    if (argv[i] === '--path' && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      custom.push(['Custom #' + (custom.length + 1), argv[++i]])
      continue
    }
    if (argv[i] === '--workspace' && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      workspaces.push(argv[++i])
      continue
    }
    console.error(json ? JSON.stringify({ error: usage }) : usage)
    process.exitCode = 2
    return
  }

  const counts = { HIGH: 0, WARN: 0, INFO: 0 }
  const report = { files: 0, servers: 0, counts, findings: [], errors: [] }
  const paths = []

  if (custom.length || workspaces.length) {
    paths.push(...custom)
    for (let w = 0; w < workspaces.length; w++) {
      const onError = (error) => report.errors.push(reportError('Workspace #' + (w + 1), error))
      try {
        paths.push(...discoverWorkspaceConfigs(workspaces[w], onError))
      } catch (error) {
        onError(error)
      }
    }
  } else {
    paths.push(...locations(process.platform, os.homedir(), process.cwd(), process.env))
  }

  const explicitFiles = new Set(custom.map(([, f]) => f))
  const seen = new Set()
  for (const [source, file] of paths) {
    try {
      if (seen.has(file)) continue
      seen.add(file)
      const result = inspect(readLocal(file), source, process.env, os.homedir(), { requireProxy })
      if (!explicitFiles.has(file) && sharedSettingsSources.has(source) && !result.matchedContainer) {
        continue
      }
      report.files++
      report.servers += result.servers
      if (result.invalid)
        report.errors.push({ source, code: 'INVALID_ENTRY', message: 'Some server entries have an invalid shape.' })
      for (const f of result.findings) {
        counts[f.severity]++
        report.findings.push(f)
      }
    } catch (e) {
      if (!explicitFiles.has(file) && (e.code === 'ENOENT' || e.code === 'ENOTDIR')) continue
      report.errors.push(reportError(source, e))
    }
  }
  console.log(json ? JSON.stringify(report, null, 2) : render(report))
  process.exitCode = report.errors.length ? 2 : counts.HIGH ? 1 : 0
}
function isEntryPoint() {
  if (typeof import.meta.main === 'boolean') return import.meta.main
  const entry = process.argv[1]
  if (!entry) return false
  // Older Node versions resolve the module URL but leave symlinks in argv[1].
  if (pathToFileURL(entry).href === import.meta.url) return true
  try {
    return pathToFileURL(fs.realpathSync(entry)).href === import.meta.url
  } catch {
    return false
  }
}

if (isEntryPoint()) {
  try {
    main(process.argv.slice(2))
  } catch {
    console.error('Unable to inspect local configuration.')
    process.exitCode = 2
  }
}
