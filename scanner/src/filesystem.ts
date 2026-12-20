import path from 'node:path'
import type { Layout } from './clients'
import type { Origin } from './model'

export type PathSyntax = 'editor' | 'portable' | 'gemini' | 'opencode' | undefined

// The same JSON map can be used by clients with incompatible substitutions.
// Editor-managed VS Code files and portable Copilot maps also differ.
export function pathSyntax(origin: Origin, layout: Layout | undefined, group: string): PathSyntax {
  const client = origin.client ?? origin.clientHint
  if (layout === 'opencode' && (group === 'mcp' || group === 'mcp.servers')) return 'opencode'
  if (layout === 'copilot-project' || (layout === 'shared-mcp' && group === 'mcpServers')) return 'portable'
  if (client === 'VS Code' && ['servers', 'mcp.servers', '["mcp.servers"]'].includes(group)) return 'editor'
  if (client === 'Claude Code' && group === 'managedMcpServers') return 'portable'
  if (group !== 'mcpServers') return
  if (client === 'Cursor') return 'editor'
  if (client === 'Gemini CLI') return 'gemini'
  if (client === 'Claude Code' || client === 'GitHub Copilot CLI' ||
    (client === 'VS Code' && layout === 'standard' && origin.clientHint !== 'VS Code')) return 'portable'
}

const xdgRoot = {
  editor: '${env:XDG_CONFIG_HOME}',
  portable: '${XDG_CONFIG_HOME}',
  opencode: '{env:XDG_CONFIG_HOME}',
  gemini: '${XDG_CONFIG_HOME}',
}

// Match declarations even when scanning on another OS. Never substitute host values.
export function xdgGitPath(value: string, syntax: PathSyntax, envField = false) {
  if (!syntax) return false
  const slash = value.search(/[\\/]/)
  if (slash < 0) return false
  const root = value.slice(0, slash)
  const supported = root === xdgRoot[syntax] ||
    (syntax === 'gemini' && (root === '$XDG_CONFIG_HOME' || (envField && root === '%XDG_CONFIG_HOME%')))
  if (!supported) return false
  const normalized = normalizePosixPath(value)
  return normalized === root + '/git' || normalized === root + '/git/credentials'
}

// A drive or variable prefix can contain the first colon in a path list or volume spec.
export function pathPrefixColon(before: string, after: string, syntax: PathSyntax) {
  return (/^[a-z]$/i.test(before) && /^[\\/]/.test(after)) || /^\$\{?env$/i.test(before) ||
    (syntax === 'opencode' && before === '{env' && /^[A-Za-z_]\w*\}/.test(after))
}

export const scopeEnvKey = /^(?:ALLOWED_(?:DIRECTORIES|PATHS|ROOTS)|ROOT_(?:DIR|PATH)|WORKSPACE(?:_DIR|_ROOT)?|BASE_DIR)$/i
export function splitScopePaths(value: string, syntax: PathSyntax): string[] {
  const paths: string[] = []
  let start = 0
  for (let i = 0; i < value.length; i++) {
    if (!',;:'.includes(value[i])) continue
    const part = value.slice(start, i).trim()
    if (value[i] === ':' && pathPrefixColon(part, value.slice(i + 1), syntax)) continue
    paths.push(part)
    start = i + 1
  }
  paths.push(value.slice(start).trim())
  return paths.filter(Boolean)
}

export const maxGrants = 30_000
export const maxAncestors = 100_000

export function normalizePosixPath(input: string) {
  return path.posix.normalize(input.replaceAll('\\', '/')).replace(/\/+$/, '')
}

// Compare lexical subdirectories across platforms without resolving host paths.
export function directoryPath(value: string, syntax: PathSyntax) {
  if (value.length > 4096) return
  const drive = /^[a-z]:(?=[\\/])/i.test(value) ? value.slice(0, 2).toUpperCase() : ''
  const root = drive + normalizePosixPath(value.slice(drive.length)) || '/'
  const parents: string[] = []
  for (let p = root; p !== '..' && path.posix.dirname(p) !== p;) {
    // A drive, home or variable reference is not a child of the working directory.
    if (p === drive || (!p.includes('/') && (/^[~$%]/.test(p) ||
      (syntax === 'opencode' && /^\{env:[A-Za-z_]\w*\}$/.test(p))))) break
    if (parents.length >= 64) return
    p = path.posix.dirname(p)
    parents.push(p)
  }
  return { root, parents }
}

interface Directory {
  root: string
  parents: string[]
  index: number
  restricted: boolean
}

export type FilesystemAccess = {
  directories: Directory[]
  writable: Set<string>
  protectedRoots: Set<string>
} | 'INVALID_PERMISSIONS' | 'COMPARISON_LIMIT'

// Share the same effective root boundaries between contextual advice and
// baseline comparison. Only comparison rejects an unrepresentable grant.
export function filesystemAccess(args: string[], start: number, syntax: PathSyntax): FilesystemAccess {
  let options = true, readOnly = false, ancestors = 0
  const directories: Directory[] = []
  const roots = new Map<string, boolean>()
  for (let i = start; i < args.length; i++) {
    const arg = args[i]
    const restricted = options && arg === '--read-only-dir'
    if (restricted) {
      if (!args[++i]) return 'INVALID_PERMISSIONS'
    } else if (options && arg === '--') {
      options = false
      continue
    } else if (options && arg === '--read-only') {
      readOnly = true
      continue
    } else if (options && arg === '--transport') {
      i++
      continue
    } else if (options && arg.startsWith('-') && !arg.startsWith('--dir=')) continue
    const value = options && !restricted ? arg.replace(/^--dir=/, '') : args[i]
    if (!value) continue
    const dir = directoryPath(value, syntax)
    if (!dir || directories.length >= maxGrants || (ancestors += dir.parents.length) > maxAncestors)
      return 'COMPARISON_LIMIT'
    directories.push({ ...dir, index: i, restricted })
    roots.set(dir.root, restricted || roots.get(dir.root) === true)
  }

  // A protected parent also protects every explicitly listed child, in
  // either argument order. Only the outermost boundaries affect access.
  const writable = new Set<string>()
  const protectedRoots = new Set<string>()
  for (const dir of directories) {
    const { root, parents } = dir
    dir.restricted = readOnly || !!roots.get(root) || parents.some(p => roots.get(p))
    if (dir.restricted) {
      if (!parents.some(p => readOnly ? roots.has(p) : roots.get(p))) protectedRoots.add(root)
    } else if (!parents.some(p => roots.has(p))) writable.add(root)
  }
  return { directories, writable, protectedRoots }
}
