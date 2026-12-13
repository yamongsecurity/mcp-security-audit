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

function assertSafeChain(target, expectDir = false) {
  if (/^[\\/]{2}/.test(target)) throw new Error()
  const full = path.resolve(target)
  if (/^[\\/]{2}/.test(full)) throw new Error()
  const root = path.parse(full).root
  const parts = full.slice(root.length).split(path.sep).filter(Boolean)
  let current = root
  for (let idx = 0; idx < parts.length - 1; idx++) {
    current = path.join(current, parts[idx])
    // Allow top-level macOS system symlinks (/tmp, /var, /etc) while rejecting nested directory symlinks.
    if (process.platform === 'darwin' && idx === 0 && ['tmp', 'var', 'etc'].includes(parts[0])) continue
    if (fs.lstatSync(current).isSymbolicLink()) throw new Error()
  }
  const st = fs.lstatSync(full)
  if (st.isSymbolicLink() || (expectDir ? !st.isDirectory() : !st.isFile())) throw new Error()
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
    if (!stat.isFile() || stat.size > MAX_BYTES) throw new Error()
    const buf = Buffer.alloc(stat.size + 1)
    let bytes = 0
    while (bytes < buf.length) {
      const n = fs.readSync(fd, buf, bytes, buf.length - bytes, null)
      if (!n) break
      bytes += n
    }
    if (bytes !== stat.size) throw new Error()
    return parseConfig(buf.toString('utf8', 0, bytes))
  } finally {
    fs.closeSync(fd)
  }
}

function discoverWorkspaceConfigs(rootDir) {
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
      } catch {
        // Skip missing or unsafe candidates during workspace discovery.
      }
    }
    if (depth === MAX_WALK_DEPTH) return
    let entries = []
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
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

// Parse runner options separately so a package-like value after a tool flag cannot spoof rule selection.
function launch(command, args) {
  let bin = basename(command)
  let start = 0
  if (bin.toLowerCase() === 'cmd' && args[0]?.toLowerCase() === '/c' && args[1]) {
    const nextBin = basename(args[1]).toLowerCase()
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
        'uvx',
        'uv',
        'pipx',
        'docker',
        'podman',
        'deno',
        'go',
      ].includes(nextBin)
    ) {
      bin = basename(args[1])
      start = 2
    }
  }
  const runner = bin.toLowerCase()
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
    return { name: pkg || 'go', runner, floating, offset: i + 1 }
  }
  if (runner === 'deno' && args[start] === 'run') {
    let i = start + 1
    while (i < args.length && args[i].startsWith('-')) i++
    const target = args[i] || ''
    const dynamicDeno = /^(?:npm|jsr):/.test(target) || /^https?:\/\//i.test(target)
    const parsed = dynamicDeno && !/^https?:\/\//i.test(target) ? specOf(target) : { name: '', version: '' }
    const floating =
      /^https?:\/\//i.test(target) ? !/@v?\d+\.\d+\.\d+/i.test(target) : dynamicDeno && !exact.test(parsed.version)
    return { name: parsed.name || 'deno', runner, floating, offset: i + 1 }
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
    if (['--from', '--package', '-p', '--spec'].includes(k)) specs.push(val())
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
  const source = specs.length ? specs : args[i] ? [args[i]] : []
  const parsed = source.map(specOf)
  const { name = '' } = parsed.find((p) => known.has(p.name)) || parsed[0] || {}
  const floating = parsed.some((p) => !exact.test(version || p.version))
  return { name, runner, floating, offset: i + 1 }
}

function normalizePosixPath(input) {
  return path.posix.normalize(input.replaceAll('\\', '/')).replace(/\/+$/, '')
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
  const v = normalizePosixPath(trimmed)
  const lower = v.toLowerCase()
  if (
    /^\/(?:etc|root|var\/run\/docker\.sock)(?:\/|$)/.test(lower) ||
    /^[a-z]:\/windows\/system32(?:\/|$)/i.test(v) ||
    /(?:^|\/)\.(?:ssh|aws|gnupg|kube)(?:\/|$)/.test(lower) ||
    /(?:^|\/)\.config\/gcloud(?:\/|$)/.test(lower) ||
    /(?:^|\/)\.azure(?:\/|$)/.test(lower)
  ) {
    return true
  }
  if (home) {
    const h = normalizePosixPath(home).toLowerCase()
    for (const sub of ['.ssh', '.aws', '.gnupg', '.kube', '.config/gcloud', '.azure']) {
      if (lower === h + '/' + sub || lower.startsWith(h + '/' + sub + '/')) return true
    }
  }
  return false
}

function isTempOrDownloadsPath(value, home) {
  const trimmed = value.trim()
  if (!trimmed || /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return false
  const lower = normalizePosixPath(trimmed).toLowerCase()
  if (
    /^(?:\/(?:tmp|var\/tmp|dev\/shm)|%temp%)\//.test(lower) ||
    /(?:^|\/)appdata\/local\/temp\//.test(lower) ||
    /^(?:~|\$home|%userprofile%)\/downloads\//.test(lower)
  ) {
    return true
  }
  if (home) {
    const dl = normalizePosixPath(home).toLowerCase() + '/downloads/'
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
  /^--(?:[\w-]+-)?(?:api[-_]?key|key|token|pat|secret|password|passwd|credential|authorization|bearer)(?:=(.*))?$/i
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

function inspectShellAndContainer(command, args, runner, home, add) {
  const shellBins = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'cmd', 'powershell', 'pwsh'])
  if (isTempOrDownloadsPath(command, home)) {
    add(
      'HIGH',
      'TEMP_EXECUTABLE',
      '.command',
      'Executable resides in a temporary or Downloads directory. Move verified binaries to a protected path.',
    )
  }
  for (let i = 0; i < args.length; i++) {
    if (isTempOrDownloadsPath(args[i], home)) {
      add(
        'HIGH',
        'TEMP_EXECUTABLE',
        '.args[' + i + ']',
        'Script argument resides in a temporary or Downloads directory. Use a protected, versioned path.',
      )
    }
  }
  const rawBin = basename(command).toLowerCase()
  if (shellBins.has(rawBin)) {
    const flagIdx = args.findIndex((a) => /^-(?:c|command)$/i.test(a) || a.toLowerCase() === '/c')
    const script = flagIdx >= 0 ? args.slice(flagIdx + 1).join(' ') : ''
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
    } else if (flagIdx >= 0 && !(rawBin === 'cmd' && runner !== 'cmd')) {
      add(
        'WARN',
        'SHELL_WRAPPER',
        '.args',
        'Inline shell wrapper obscures the executed binary and arguments. Invoke the server directly.',
      )
    }
  }

  if (runner === 'docker' || runner === 'podman') {
    for (let i = 0; i < args.length; i++) {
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
function checkServer(server, location, host, home, findings, options = {}) {
  const env = server.env || {}
  const args = server.args || []
  const command = server.command || ''
  const headers = isMap(server.headers) ? server.headers : {}
  const { name, runner, floating, offset } = command
    ? launch(command, args)
    : { name: '', runner: '', floating: false, offset: 0 }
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
    inspectShellAndContainer(command, args, runner, home, add)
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
      const assignment = /^(?:--)?[\w-]*(?:TOKEN|SECRET|PASSWORD|API_KEY)=.+/i.test(a)
      const inline = /(?:^|\s)--(?:[\w-]+-)?(?:api[-_]?key|token|pat|secret|password)(?:=|\s+)\S/i.test(
        a,
      )
      const rawToken = knownTokenLiteral.test(a)
      const nextVal = match && match[1] === undefined ? args[i + 1] : match?.[1]
      const flagHasSecret = Boolean(match && nextVal)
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
    toolArgs.forEach((a, i) => {
      if (!a || a.startsWith('-') || /^[a-z][a-z0-9+.-]*:\/\//i.test(a)) return
      const isBroad = broadDirectory(a, home) || (env.HOME && broadDirectory(a, env.HOME))
      const isSens = sensitiveHostPath(a, home) || (env.HOME && sensitiveHostPath(a, env.HOME))
      if (isBroad || isSens) {
        add(
          'HIGH',
          'FILESYSTEM_SCOPE',
          '.args[' + (offset + i) + ']',
          'Root, home, or credential directory exposed. Limit access to a dedicated project folder.',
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
        '.env',
        'Directory scope variable grants root, home, or credential directory access.',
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
      'HIGH',
      'BROWSER_SCOPE',
      '.args',
      'Review browser_run_code_unsafe and plaintext snapshots. Restrict tools and isolate the browser profile.',
    )
  }
  if (
    name === '@modelcontextprotocol/server-memory' &&
    !(env.MEMORY_FILE_PATH ?? host.MEMORY_FILE_PATH)?.trim()
  )
    add(
      'HIGH',
      'MEMORY_PATH',
      '.env',
      'Choose a private MEMORY_FILE_PATH. The tested default stored plaintext in the package directory.',
    )

  // Universal TLS verification checks
  if (
    env.NODE_TLS_REJECT_UNAUTHORIZED === '0' ||
    env.PYTHONHTTPSVERIFY === '0' ||
    /^(?:1|true)$/i.test(env.GIT_SSL_NO_VERIFY || '') ||
    args.some((a) => a === '--insecure' || a === '--no-check-certificate')
  ) {
    add(
      'HIGH',
      'TLS_DISABLED',
      env.NODE_TLS_REJECT_UNAUTHORIZED === '0' ||
        env.PYTHONHTTPSVERIFY === '0' ||
        /^(?:1|true)$/i.test(env.GIT_SSL_NO_VERIFY || '')
        ? '.env'
        : '.args',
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

  const proxy = ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy'].some((k) =>
    (env[k] ?? host[k])?.trim(),
  )
  const wildcardNoProxy = ['NO_PROXY', 'no_proxy'].some((k) => (env[k] ?? host[k])?.trim() === '*')
  const script = args.findIndex((a) => !a.startsWith('-'))
  const nodeFlags = script < 0 ? args : args.slice(0, script)
  const nodeEnabled =
    (env.NODE_USE_ENV_PROXY ?? host.NODE_USE_ENV_PROXY) === '1' ||
    (env.NODE_OPTIONS ?? host.NODE_OPTIONS ?? '').split(/\s+/).includes('--use-env-proxy') ||
    (runner === 'node' && nodeFlags.includes('--use-env-proxy'))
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
    add('WARN', 'PROXY_REVIEW', '.env', 'NO_PROXY=* disables proxy routing for all destinations.')
  } else if (options.requireProxy && !proxy && (direct.has(name) || unknownNode)) {
    add('WARN', 'PROXY_REVIEW', '.env', 'No HTTP_PROXY or HTTPS_PROXY found. Check the launch environment.')
  } else if ((direct.has(name) || (proxy && unknownNode)) && !nodeEnabled && !bridgeEnabled) {
    add(
      'WARN',
      'PROXY_REVIEW',
      '.env',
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

  const vars = Object.keys(env).filter((k) => sensitive.test(k) && env[k].trim())
  if (vars.length) {
    const values = new Set([...Object.values(env), ...args, command])
    const keys = vars.map((k) =>
      !values.has(k) && /^[a-zA-Z_][a-zA-Z_0-9]{0,63}$/.test(k) ? k : MASK,
    )
    const literalCount = vars.filter((k) => !reference.test(env[k].trim())).length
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

  if (!isMap(doc)) throw new Error()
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
      console.log(usage)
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
      try {
        paths.push(...discoverWorkspaceConfigs(workspaces[w]))
      } catch {
        report.errors.push({
          source: 'Workspace #' + (w + 1),
          message: 'Cannot scan workspace directory (must be a local non-symlinked directory).',
        })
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
        report.errors.push({ source, message: 'Some server entries have an invalid shape.' })
      for (const f of result.findings) {
        counts[f.severity]++
        report.findings.push(f)
      }
    } catch (e) {
      if (!explicitFiles.has(file) && (e.code === 'ENOENT' || e.code === 'ENOTDIR')) continue
      report.errors.push({
        source,
        message: 'Cannot read a regular local JSON/JSONC config (8 MiB limit).',
      })
    }
  }
  console.log(json ? JSON.stringify(report, null, 2) : render(report))
  process.exitCode = report.errors.length ? 2 : counts.HIGH ? 1 : 0
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    main(process.argv.slice(2))
  } catch {
    console.error('Unable to inspect local configuration.')
    process.exitCode = 2
  }
}
