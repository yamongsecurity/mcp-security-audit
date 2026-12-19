import path from 'node:path'

export const maxGrants = 30_000
export const maxAncestors = 100_000

export function normalizePosixPath(input: string) {
  return path.posix.normalize(input.replaceAll('\\', '/')).replace(/\/+$/, '')
}

// Compare lexical subdirectories across platforms without resolving host paths.
export function directoryPath(value: string) {
  if (value.length > 4096) return
  const drive = /^[a-z]:(?=[\\/])/i.test(value) ? value.slice(0, 2).toUpperCase() : ''
  const root = drive + normalizePosixPath(value.slice(drive.length)) || '/'
  const parents: string[] = []
  for (let p = root; p !== '..' && path.posix.dirname(p) !== p;) {
    // A drive, home or variable reference is not a child of the working directory.
    if (p === drive || (!p.includes('/') && /^[~$%]/.test(p))) break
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
export function filesystemAccess(args: string[], start: number): FilesystemAccess {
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
    const dir = directoryPath(value)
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
