import { createHash } from 'node:crypto'
import data from './advisories.json'
import { inputError, readLocalJson } from './inputs'
import type { Launch, PackageSpec } from './launch'
import { isMap, type Finding } from './model'
import { DependencyScan, lockPackage, numericVersion, type DependencyReview } from './npm-lock'
import { known } from './packages'
import type { Cause } from './priorities'
import type { Locate, SourceLines } from './source-lines'

/*! Selected version ranges adapted from GitHub Advisory Database
 * https://github.com/github/advisory-database (CC BY 4.0)
 * https://creativecommons.org/licenses/by/4.0/ */
// Hash the compact JSON including dates and upstream revision. A digest guards
// against accidental drift. The trust boundary is the reviewed scanner itself.
const pin = 'f67a005e46221e0ba15a811cbb4d2f75460567d18fd1033921d5f054217b9626'

export function advisorySnapshot(now = new Date()) {
  const sha256 = createHash('sha256').update(JSON.stringify(data)).digest('hex')
  const today = now.toISOString().slice(0, 10)
  if (sha256 !== pin || today < data.asOf) {
    return { status: 'INVALID' as const, asOf: null, expires: null, revision: null, source: null, sha256: null }
  }
  const { source, revision, asOf, expires } = data
  const status = today >= expires ? 'EXPIRED' as const : 'FRESH' as const
  return { source, revision, asOf, expires, sha256, status }
}

type Snapshot = ReturnType<typeof advisorySnapshot>
type Advisory = typeof data.advisories[number]
type Status = 'MATCH' | 'NO_MATCH' | 'EXPIRED' | 'INVALID' | 'NO_DATA' | 'UNKNOWN_VERSION' |
  'UNSUPPORTED' | 'NOT_PROVIDED' | 'MISSING'
interface Evidence {
  status: Status
  version: string | null
  advisories?: string[]
}
interface Locked extends Evidence {
  integrity: 'RECORDED' | 'MISSING' | 'UNRECOGNIZED' | null
}
export interface SupplyInputs {
  snapshot: Snapshot
  lines?: SourceLines
  // undefined means no lock requested. null means the requested file failed.
  lock?: Record<string, unknown> | null
}
export interface SupplyEntry {
  location: string
  ecosystem: PackageSpec['ecosystem'] | null
  package: string | null
  declared: Evidence
  locked: Locked
  conflict: boolean
  dependencyReview?: DependencyReview
}

export function lockPackages(file: string, lines?: SourceLines) {
  const doc = readLocalJson(file, lines, 'index')
  if (!isMap(doc) || (doc.lockfileVersion !== 2 && doc.lockfileVersion !== 3) || !isMap(doc.packages))
    inputError('INVALID_LOCKFILE')
  return doc.packages
}

function compare(a: string, b: string) {
  const [x, y, z] = a.split('.').map(Number)
  const [u, v, w] = b.split('.').map(Number)
  return x - u || y - v || z - w
}

function affected(version: string, advisory: Advisory) {
  return advisory.ranges.some(range =>
    (range.introduced === '0' || compare(version, range.introduced) >= 0) &&
    (range.fixed ? compare(version, range.fixed) < 0 :
      range.last_affected && compare(version, range.last_affected) <= 0))
}

type RequestLock = ReturnType<typeof lockPackage>
function lockedEvidence(lock: SupplyInputs['lock'], pkg?: RequestLock): Locked {
  const absent = (status: Status): Locked => ({ status, version: null, integrity: null })
  if (lock === undefined) return absent('NOT_PROVIDED')
  if (lock === null) return absent('INVALID')
  if (!pkg) return absent('UNSUPPORTED')
  if ('status' in pkg) return absent(pkg.status)
  const sri = pkg.record.integrity
  const integrity = sri === undefined ? 'MISSING' :
    typeof sri === 'string' && /^(?:sha512-[A-Za-z0-9+/]{86}==|sha1-[A-Za-z0-9+/]{27}=)$/.test(sri)
      ? 'RECORDED' : 'UNRECOGNIZED'
  return { version: pkg.version, integrity, status: 'NO_DATA' }
}

function advisoryAdvice(entry: SupplyEntry, inConfig: boolean, inLock: boolean) {
  if (inConfig && inLock) return entry.conflict
    ? 'Both versions are affected and differ. Update the request and reconcile the lockfile.'
    : 'Update the request and refresh the lockfile together. Verify which copy the launcher uses.'
  if (inConfig) return entry.conflict
    ? 'Update the launch request first. The different locked version does not override it.'
    : 'Review the advisory and update the launch request.'
  return entry.conflict
    ? 'Lockfile only. The request specifies a different version. Verify the selected project and update its affected dependency.'
    : 'Lockfile only. Resolve the launch version before deciding which request or dependency to update.'
}

function reviewDependencies(
  scan: DependencyScan, spec: PackageSpec, root: RequestLock, entry: SupplyEntry, findings: Finding[],
  { lines, causes }: Review,
): DependencyReview {
  const unlinked = (message: string): DependencyReview => ({ status: 'UNLINKED', message })
  if ('status' in root) return unlinked(root.message)
  if (known.get(spec.name) !== 'npm') return unlinked('This package name is known in a different ecosystem.')
  if (entry.conflict) return unlinked('Reconcile the requested and locked versions before attributing dependencies.')
  if (!entry.declared.version) return unlinked('Confirm an exact launch version before attributing dependencies.')

  const reported = new Set<string>()
  return scan.trace(spec.alias ?? spec.name, root, (child, steps) => {
    const start = findings.length
    for (const advisory of data.advisories) {
      if (advisory.ecosystem !== 'npm' || advisory.name !== child.name || !affected(child.version, advisory)) continue
      const { id, cve } = advisory
      const key = id + '@' + child.version
      if (reported.has(key)) continue
      reported.add(key)
      // Only public request and advisory identities may leave this boundary.
      const dependencyPath = [spec.name + '@' + root.version, ...steps, advisory.name + '@' + child.version]
      findings.push({
        severity: 'WARN', rule: 'PACKAGE_ADVISORY', location: entry.location, package: advisory.name,
        advisory: id, dependencyPath, ...(lines && { point: lines.get(child.record, 'version') }),
        message: id + ' (' + cve + ') matches a locked npm dependency via ' + dependencyPath.join(' -> ') +
          '. Review the parent requirement and update the affected dependency. Verify which copy the launcher uses.',
      })
    }
    if (findings.length - start > 1)
      causes?.push({ action: 'UPDATE_DEPENDENCY', addresses: findings.slice(start), related: [] })
  })
}

function recordMatch(evidence: Evidence, id: string) {
  evidence.status = 'MATCH'
  evidence.advisories ??= []
  evidence.advisories.push(id)
}

interface Review extends SupplyInputs {
  causes?: Cause[]
  dependencies?: DependencyScan
}

function assess(
  spec: PackageSpec | undefined, location: string, review: Review,
  findings: Finding[], locate?: Locate,
): SupplyEntry {
  const { snapshot, lock, lines, dependencies, causes } = review
  const name = spec?.name ?? null
  const ecosystem = spec?.ecosystem ?? null
  const version = numericVersion(spec?.version)
  const declared: Evidence = { version, status: !name ? 'UNSUPPORTED' : version ? 'NO_DATA' : 'UNKNOWN_VERSION' }
  const lockKey = spec?.ecosystem === 'npm' ? 'node_modules/' + (spec.alias ?? spec.name) : undefined
  const root = lock && lockKey && spec ? lockPackage(lock, lockKey, spec.name, spec.alias) : undefined
  const locked = lockedEvidence(lock, root)
  const conflict = Boolean(version && locked.version && version !== locked.version)
  const entry: SupplyEntry = { location, ecosystem, package: name, declared, locked, conflict }
  if (!name) return entry
  if (snapshot.status === 'INVALID') {
    for (const evidence of [declared, locked]) if (evidence.version) evidence.status = 'INVALID'
    return entry
  }
  const records = data.advisories.filter(a => a.ecosystem === ecosystem && a.name === name)
  for (const evidence of [declared, locked]) {
    if (records.length && evidence.version) evidence.status = snapshot.status === 'EXPIRED' ? 'EXPIRED' : 'NO_MATCH'
  }
  const requested: Finding[] = []
  const lockOnly: Finding[] = []
  for (const advisory of records) {
    const inConfig = declared.version !== null && affected(declared.version, advisory)
    const inLock = locked.version !== null && affected(locked.version, advisory)
    if (!inConfig && !inLock) continue
    if (inConfig) recordMatch(declared, advisory.id)
    if (inLock) recordMatch(locked, advisory.id)
    const sources = [
      inConfig && 'declared ' + declared.version,
      inLock && 'locked ' + locked.version,
    ].filter(Boolean).join(' and ')
    // The supplied lock is corroborating project evidence. It cannot establish
    // the version an MCP client will run, even when the versions agree.
    const { id, cve, severity } = advisory
    const finding: Finding = {
      severity: inConfig && (severity === 'CRITICAL' || severity === 'HIGH') ? 'HIGH' : 'WARN',
      rule: 'PACKAGE_ADVISORY', location, package: name, advisory: id,
      ...(locate && { point: inConfig
        ? locate('.args', spec?.index)
        : lines?.get(lockKey && lock?.[lockKey], 'version') }),
      message: id + ' (' + cve + ') matches ' + ecosystem + ' ' + name + ' (' + sources +
        '). ' + advisoryAdvice(entry, inConfig, inLock),
    }
    findings.push(finding)
    if (inConfig) requested.push(finding)
    else lockOnly.push(finding)
  }
  if (requested.length > 1) causes?.push({ action: 'UPDATE_REQUEST', addresses: requested, related: [] })
  if (lockOnly.length > 1) causes?.push({ action: 'UPDATE_LOCK', addresses: lockOnly, related: [] })
  if (root && spec && dependencies)
    entry.dependencyReview = reviewDependencies(dependencies, spec, root, entry, findings, review)
  return entry
}

export function supplyScan(inputs: SupplyInputs, causes?: Cause[]) {
  const review: Review = { ...inputs, causes, dependencies: inputs.lock ? new DependencyScan(inputs.lock) : undefined }
  const entries: SupplyEntry[] = []
  function check(launch: Launch, location: string, findings: Finding[], locate?: Locate) {
    // Different install names can supply different evidence in a selected lock.
    const seen = new Set<string>()
    for (const spec of launch.packages ?? []) {
      if (!known.has(spec.name)) continue
      const key = JSON.stringify([spec.name, numericVersion(spec.version), inputs.lock && spec.alias])
      if (seen.has(key)) continue
      seen.add(key)
      entries.push(assess(spec, location, review, findings, locate))
    }
    if (!seen.size) entries.push(assess(undefined, location, review, findings))
  }
  return { entries, check }
}
