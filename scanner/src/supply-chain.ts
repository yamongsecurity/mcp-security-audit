import { createHash } from 'node:crypto'
import data from './advisories.json'
import { inputError, readLocalJson } from './inputs'
import type { Launch, PackageSpec } from './launch'
import { isMap, type Finding } from './model'
import { known } from './packages'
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
}

export function lockPackages(file: string, lines?: SourceLines) {
  const doc = readLocalJson(file, lines, 'index')
  if (!isMap(doc) || (doc.lockfileVersion !== 2 && doc.lockfileVersion !== 3) || !isMap(doc.packages))
    inputError('INVALID_LOCKFILE')
  return doc.packages
}

// Only the common stable three-component subset of npm and PyPI versions.
// Ignore free-form labels and ranges, even for an otherwise public package.
function numericVersion(raw: unknown) {
  if (typeof raw !== 'string' || !/^v?(?:0|[1-9]\d{0,8})(?:\.(?:0|[1-9]\d{0,8})){2}$/.test(raw)) return null
  return raw.replace(/^v/, '')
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

function lockedEvidence(lock: SupplyInputs['lock'], spec: PackageSpec | undefined, key: string | undefined): Locked {
  const absent = (status: Status): Locked => ({ status, version: null, integrity: null })
  if (lock === undefined) return absent('NOT_PROVIDED')
  if (lock === null) return absent('INVALID')
  if (!spec || !key) return absent('UNSUPPORTED')
  const { name, alias } = spec
  if (!Object.hasOwn(lock, key)) return absent('MISSING')
  const record = lock[key]
  if (!isMap(record) || record.link) return absent('UNSUPPORTED')
  // An alias names the install directory. Its lock entry must identify the package.
  if ((alias || record.name !== undefined) && record.name !== name) return absent('UNSUPPORTED')
  const version = numericVersion(record.version)
  if (!version) return absent('UNKNOWN_VERSION')
  // Exclude local files, git sources and mirrors we cannot attribute.
  // npm also supports omitting registry URLs entirely.
  const tarball = 'https://registry.npmjs.org/' + name + '/-/' + name.split('/').pop() + '-' + version + '.tgz'
  if (record.resolved !== undefined && record.resolved !== tarball) return absent('UNSUPPORTED')
  const sri = record.integrity
  const integrity = sri === undefined ? 'MISSING' :
    typeof sri === 'string' && /^(?:sha512-[A-Za-z0-9+/]{86}==|sha1-[A-Za-z0-9+/]{27}=)$/.test(sri)
      ? 'RECORDED' : 'UNRECOGNIZED'
  return { version, integrity, status: 'NO_DATA' }
}

function recordMatch(evidence: Evidence, id: string) {
  evidence.status = 'MATCH'
  evidence.advisories ??= []
  evidence.advisories.push(id)
}

function assess(
  spec: PackageSpec | undefined, location: string, { snapshot, lock, lines }: SupplyInputs, findings: Finding[],
  locate?: Locate,
): SupplyEntry {
  const name = spec?.name ?? null
  const ecosystem = spec?.ecosystem ?? null
  const version = numericVersion(spec?.version)
  const declared: Evidence = { version, status: !name ? 'UNSUPPORTED' : version ? 'NO_DATA' : 'UNKNOWN_VERSION' }
  const lockKey = spec?.ecosystem === 'npm' ? 'node_modules/' + (spec.alias ?? spec.name) : undefined
  const locked = lockedEvidence(lock, spec, lockKey)
  const conflict = Boolean(version && locked.version && version !== locked.version)
  const entry = { location, ecosystem, package: name, declared, locked, conflict }
  if (!name) return entry
  if (snapshot.status === 'INVALID') {
    for (const evidence of [declared, locked]) if (evidence.version) evidence.status = 'INVALID'
    return entry
  }
  const records = data.advisories.filter(a => a.ecosystem === ecosystem && a.name === name)
  if (!records.length) return entry
  for (const evidence of [declared, locked]) {
    if (evidence.version) evidence.status = snapshot.status === 'EXPIRED' ? 'EXPIRED' : 'NO_MATCH'
  }
  for (const advisory of records) {
    const inConfig = declared.version && affected(declared.version, advisory)
    const inLock = locked.version && affected(locked.version, advisory)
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
    findings.push({
      severity: inConfig && (severity === 'CRITICAL' || severity === 'HIGH') ? 'HIGH' : 'WARN',
      rule: 'PACKAGE_ADVISORY', location, package: name, advisory: id,
      ...(locate && { point: inConfig
        ? locate('.args', spec?.index)
        : lines?.get(lockKey && lock?.[lockKey], 'version') }),
      message: id + ' (' + cve + ') matches ' + ecosystem + ' ' + name + ' (' + sources +
        '). Review the advisory and update affected versions.',
    })
  }
  return entry
}

export function checkSupplyChain(
  launch: Launch, location: string, inputs: SupplyInputs, findings: Finding[], entries: SupplyEntry[],
  locate?: Locate,
) {
  // Different install names can supply different evidence in a selected lock.
  const seen = new Set<string>()
  for (const spec of launch.packages ?? []) {
    if (!known.has(spec.name)) continue
    const key = JSON.stringify([spec.name, numericVersion(spec.version), inputs.lock && spec.alias])
    if (seen.has(key)) continue
    seen.add(key)
    entries.push(assess(spec, location, inputs, findings, locate))
  }
  if (!seen.size) entries.push(assess(undefined, location, inputs, findings))
}
