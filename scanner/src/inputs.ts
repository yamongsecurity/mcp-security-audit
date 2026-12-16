import fs from 'node:fs'
import path from 'node:path'
import type { Environment } from './model'

export type Input = [source: string, file: string]
export type ScanError = { source: string, code: string, message: string }
export type WalkLimit = 'DEPTH_LIMIT' | 'DIRECTORY_LIMIT'

const MAX_BYTES = 8 * 1024 * 1024
const MAX_WALK_DIRS = 2000
const MAX_WALK_DEPTH = 5
export const sharedSettingsSources = new Set([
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

// Keep public client labels separate from private filesystem paths.
export function locations(platform: string, home: string, cwd: string, env: Environment = {}): Input[] {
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
export function parseConfig(text: string): unknown {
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
export function inputError(code: keyof typeof inputMessages): never {
  throw Object.assign(new Error(), { code })
}
export function errorCode(error: unknown): string {
  return error instanceof Error && 'code' in error && typeof error.code === 'string' ? error.code : ''
}

function knownError(code: string): code is keyof typeof inputMessages {
  return Object.hasOwn(inputMessages, code)
}

export function reportError(source: string, error: unknown): ScanError {
  let code = errorCode(error)
  if (code === 'EACCES' || code === 'EPERM') code = 'PERMISSION_DENIED'
  if (code === 'ENOENT' || code === 'ENOTDIR') code = 'NOT_FOUND'
  if (code === 'ELOOP') code = 'SYMLINK'
  if (error instanceof SyntaxError) code = 'INVALID_JSON'
  if (!knownError(code)) return { source, code: 'READ_FAILED', message: inputMessages.READ_FAILED }
  if (code === 'SYMLINK' && sharedSettingsSources.has(source)) {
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

export function readLocal(full: string) {
  // Reject UNC/device paths, symlinks, junctions and FIFOs. Never open paths derived from untrusted config values.
  assertSafeChain(full)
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

export function discoverWorkspaceConfigs(rootDir: string, onError: (error: unknown) => void) {
  const fullRoot = resolveLocalPath(rootDir)
  assertSafeChain(fullRoot, true)
  const found: string[] = []
  const limits = new Set<WalkLimit>()
  let visited = 0
  function walk(dir: string, depth: number) {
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
        found.push(candidate)
      } catch (error) {
        if (!['ENOENT', 'ENOTDIR', 'SYMLINK'].includes(errorCode(error))) onError(error)
      }
    }
    let entries = []
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch (error) {
      onError(error)
      return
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
      walk(path.join(dir, entry.name), depth + 1)
    }
  }
  walk(fullRoot, 0)
  return { found, limits }
}
