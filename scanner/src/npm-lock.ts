import satisfies from 'semver/functions/satisfies'
import { npmSpec } from './launch'
import { isMap } from './model'

type Lock = Record<string, unknown>
type Package = { name: string, version: string, record: Lock }
type Rejected = { status: 'UNKNOWN_VERSION' | 'MISSING' | 'UNSUPPORTED', message: string }
export type DependencyReview = {
  status: 'TRACED' | 'INCOMPLETE' | 'UNLINKED' | 'LIMIT'
  message: string
}

// Only the common stable three-component subset of npm and PyPI versions.
// Ignore free-form labels and ranges, even for an otherwise public package.
export function numericVersion(raw: unknown) {
  if (typeof raw !== 'string' || !/^v?(?:0|[1-9]\d{0,8})(?:\.(?:0|[1-9]\d{0,8})){2}$/.test(raw)) return null
  return raw.replace(/^v/, '')
}

// Apply the same package identity and source checks at every hop.
export function lockPackage(lock: Lock, key: string, name: string, alias?: string): Package | Rejected {
  if (!Object.hasOwn(lock, key)) return { status: 'MISSING', message: alias
    ? 'No top-level entry for the requested alias. Check its installation name.'
    : 'No matching top-level entry. Select the lockfile for this project.' }
  const record = lock[key]
  if (!isMap(record) || record.link)
    return { status: 'UNSUPPORTED', message: 'A link or invalid record cannot establish a registry package.' }
  if ((alias || record.name !== undefined) && record.name !== name)
    return { status: 'UNSUPPORTED', message: 'The entry does not identify the requested registry package.' }
  const version = numericVersion(record.version)
  if (!version) return { status: 'UNKNOWN_VERSION', message: 'The lock entry lacks a comparable exact version.' }
  // npm can omit registry URLs. Do not follow local paths, git sources or mirrors.
  const tarball = 'https://registry.npmjs.org/' + name + '/-/' + name.split('/').pop() + '-' + version + '.tgz'
  if (record.resolved !== undefined && record.resolved !== tarball)
    return { status: 'UNSUPPORTED', message: 'The lock entry has an unsupported source. Verify its registry.' }
  return { name, version, record }
}

// Reject path components and non-registry specs before constructing any lookup keys.
// Ignore tags and unsupported syntax even if a package of that name is present.
function dependency(install: string, raw: unknown) {
  if (install.length > 214 || !/^(?:@[a-zA-Z0-9-][\w.-]*\/)?[a-zA-Z0-9-][\w.-]*$/.test(install) ||
    typeof raw !== 'string' || !raw.trim() || raw.length > 512) return
  const spec = npmSpec(install + '@' + raw, 0, true)
  if (!spec || !spec.version || spec.version.split('||').some(part => !part.trim())) return
  return spec
}

function nearest(lock: Lock, parent: string, install: string) {
  // A nearer record shadows outer copies even when it fails validation.
  // Walk installation directories, keeping scoped names together.
  const suffix = 'node_modules/' + install
  while (parent) {
    const key = parent + '/' + suffix
    if (Object.hasOwn(lock, key)) return key
    const end = parent.lastIndexOf('/node_modules/')
    if (end < 0) break
    parent = parent.slice(0, end)
  }
  return suffix
}

// A matching top-level entry can be hoisted. If the project also specifies
// this installation, conflicting source or version evidence prevents tracing.
function consistentRoot(lock: Lock, install: string, root: Package) {
  const project = lock['']
  if (project === undefined) return true
  if (!isMap(project)) return false
  for (const field of ['optionalDependencies', 'dependencies', 'devDependencies']) {
    const deps = project[field]
    if (deps === undefined) continue
    if (!isMap(deps)) return false
    if (!Object.hasOwn(deps, install)) continue
    const spec = dependency(install, deps[install])
    return spec?.name === root.name && satisfies(root.version, spec.version)
  }
  return true
}

const maxDepth = 16
const reviewLimit: DependencyReview = {
  status: 'LIMIT', message: 'Dependency review reached its limit. Review remaining paths separately.',
}

// A single input can declare the same launcher many times. Share the work
// budget across all requests and retain matches found before either limit.
export class DependencyScan {
  private remaining = 50_000

  constructor(private readonly lock: Lock) {}

  trace(install: string, root: Package, match: (pkg: Package, steps: string[]) => void): DependencyReview {
    if (--this.remaining < 0) return reviewLimit
    if (!consistentRoot(this.lock, install, root))
      return { status: 'UNLINKED', message: 'Check the project dependency source and range against the top-level entry.' }
    const key = 'node_modules/' + install
    const seen = new Set([key])
    const queue = [{ key, record: root.record, steps: [] as string[] }]
    let incomplete = false, limited = false
    // Breadth first gives one shortest path per installation, including cycles
    // and packages shared by several branches. Keep aliases out of the path.
    for (const parent of queue) {
      for (const field of ['dependencies', 'optionalDependencies']) {
        const deps = parent.record[field]
        if (deps === undefined) continue
        const optional = parent.record.optionalDependencies
        if (!isMap(deps) || (optional !== undefined && !isMap(optional))) {
          incomplete = true
          continue
        }
        let index = 0
        for (const name in deps) {
          if (!Object.hasOwn(deps, name)) continue
          if (--this.remaining < 0) return reviewLimit
          index++
          if (field === 'dependencies' && optional && Object.hasOwn(optional, name)) continue
          if (parent.steps.length >= maxDepth) {
            limited = true
            break
          }
          const spec = dependency(name, deps[name])
          if (!spec) {
            incomplete = true
            continue
          }
          const key = nearest(this.lock, parent.key, name)
          const child = lockPackage(this.lock, key, spec.name, spec.alias)
          if ('status' in child || !satisfies(child.version, spec.version)) {
            incomplete = true
            continue
          }
          if (seen.has(key)) continue
          seen.add(key)
          const steps = [...parent.steps, field + '[' + index + ']']
          match(child, steps)
          queue.push({ key, record: child.record, steps })
        }
      }
    }
    if (limited) return reviewLimit
    if (incomplete) return {
      status: 'INCOMPLETE', message: 'Some dependency paths could not be verified. Check missing or incompatible records.',
    }
    return {
      status: 'TRACED',
      message: install === root.name
        ? 'The requested version matches the top-level entry. Verify which copy the launcher uses.'
        : 'The alias entry matches the requested package and version. Verify which copy the launcher uses.',
    }
  }
}

/*!
Bundled semver parser
The ISC License

Copyright (c) Isaac Z. Schlueter and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR
IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
*/
