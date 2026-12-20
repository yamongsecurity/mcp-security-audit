import { allExcept, digest, isDigest, readOnlyGrant, type Baseline, type Current, type Permission, type State } from './baseline'
import { inputError } from './inputs'
import { isMap, type Finding, type TargetReview } from './model'
import type { Scan } from './report'

const newTarget = 'New server target or additional instance.'
const messages = {
  NEW_SERVER: newTarget + ' Review its source and permissions.',
  PERMISSION_EXPANSION: 'Declared access has increased. Confirm the additional permissions are required.',
  AMBIGUOUS_SERVER: 'Cannot safely match this launch. Review duplicate targets or use an explicit entry point.',
}
type Rule = keyof typeof messages
type Exemptible = Exclude<Rule, 'AMBIGUOUS_SERVER'>
interface Change {
  rule: Rule | 'SERVER_REMOVED'
  location: string
  permissions: Permission[]
  changeId?: string
  exception?: number
}
interface Exception {
  index: number
  rule: Exemptible
  expires: string
  status: 'APPLIED' | 'EXPIRED' | 'UNUSED'
}
export interface Policy {
  rules: Partial<Record<Rule, 'WARN' | 'HIGH'>>
  exceptions: Map<string, Exception>
}

export function parsePolicy(doc: unknown): Policy {
  if (!isMap(doc) || doc.policyVersion !== 1 ||
    Object.keys(doc).some(k => !['policyVersion', 'rules', 'exceptions'].includes(k))) inputError('INVALID_POLICY')
  const { rules = {}, exceptions = [] } = doc
  if (!isMap(rules) || !Array.isArray(exceptions) || exceptions.length > 1000) inputError('INVALID_POLICY')
  const policy: Policy = { rules: {}, exceptions: new Map() }
  for (const [key, value] of Object.entries(rules)) {
    if (!Object.hasOwn(messages, key) || (value !== 'HIGH' && value !== 'WARN')) inputError('INVALID_POLICY')
    policy.rules[key as Rule] = value
  }
  const today = new Date().toISOString().slice(0, 10)
  exceptions.forEach((entry: unknown, i) => {
    if (!isMap(entry) || Object.keys(entry).length !== 4) inputError('INVALID_POLICY')
    const { rule, changeId, expires, reason } = entry
    if ((rule !== 'NEW_SERVER' && rule !== 'PERMISSION_EXPANSION') || !isDigest(changeId) ||
      policy.exceptions.has(changeId) || typeof reason !== 'string' || !reason.trim() ||
      reason.length > 1024 || [...reason].length > 512 ||
      typeof expires !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(expires) || !Number.isFinite(Date.parse(expires)) ||
      new Date(expires).toISOString().slice(0, 10) !== expires) inputError('INVALID_POLICY')
    policy.exceptions.set(changeId, { index: i + 1, rule, expires, status: today >= expires ? 'EXPIRED' : 'UNUSED' })
  })
  return policy
}

export interface Comparison {
  status: 'COMPARED' | 'INCOMPLETE'
  added: number
  removed: number
  expanded: number
  ambiguous: number
  exceptionsApplied: number
  exceptionsExpired: number
  changes: Change[]
  exceptions: Exception[]
}

export function incomplete(): Comparison {
  return {
    status: 'INCOMPLETE', added: 0, removed: 0, expanded: 0, ambiguous: 0,
    exceptionsApplied: 0, exceptionsExpired: 0, changes: [], exceptions: [],
  }
}

// Finite lists name grants. Open-ended sets name the exceptions instead.
// Opening a finite set or removing an exception points to the new default.
function wider(before: string[], openBefore: boolean, after: string[], openAfter: boolean, fallback: string) {
  if (openAfter) {
    if (!openBefore) return fallback
    const excluded = new Set(after)
    return before.some(k => !excluded.has(k)) ? fallback : undefined
  }
  const old = new Set(before)
  return after.find(k => openBefore ? old.has(k) : !old.has(k))
}

function expandedWrite(old: Set<string>, { ancestors, writable }: Current, salt: string) {
  if (!writable) return
  const protectedAt = (key: string, n = 0) => old.has(digest(salt, 'DIRECTORY', readOnlyGrant(key, n)))
  for (const [root, exclusions] of writable) {
    if (protectedAt(root) || ancestors.get(root)!.some(p => protectedAt(p))) return root
    if (!protectedAt(root, 1)) continue
    // A new exclusion can cover several old subtrees. Count only those
    // still covered, so moving a restriction to a sibling cannot hide a loss.
    let covered = 0
    for (const key of exclusions) {
      if (protectedAt(key)) covered++
      else {
        let n = 0
        while (protectedAt(key, n + 1)) n++
        covered += n
      }
    }
    if (protectedAt(root, covered + 1)) return root
  }
}

function expansions(previous: State, current: Current, salt: string) {
  const { state, toolPermission } = current
  const changes = new Map<Permission, string>()
  if (!previous.enabled && state.enabled) changes.set('ENABLEMENT', 'ENABLEMENT')
  function added(kind: Permission, before: string[], after: string[]) {
    const old = new Set(before)
    const item = after.find(k => !old.has(k))
    if (item) changes.set(kind, item)
  }
  const wildcard = digest(salt, 'AUTO_APPROVE', '*')
  const except = digest(salt, 'AUTO_APPROVE', allExcept)
  if (!previous.approvals.includes(wildcard)) {
    const scope = (values: string[]) => values.filter(v => v !== except)
    const approval = state.approvals.includes(wildcard) ? wildcard :
      wider(scope(previous.approvals), previous.approvals.includes(except),
        scope(state.approvals), state.approvals.includes(except), except)
    if (approval) changes.set('AUTO_APPROVE', approval)
  }
  added('FORWARDED_ENV', previous.forwarded, state.forwarded)
  const oldRoots = new Set(previous.roots)
  const write = expandedWrite(oldRoots, current, salt)
  // Only actual grants have ancestor lists. New restrictions cannot add access.
  const newRoot = (key: string) => {
    const parents = current.ancestors.get(key)
    return parents && !oldRoots.has(key) && !parents.some(p => oldRoots.has(p))
  }
  const directory = write ?? state.roots.find(newRoot)
  if (directory) changes.set('DIRECTORY', directory)
  added('CAPABILITY', previous.capabilities, state.capabilities)

  if (toolPermission) {
    const tool = wider(previous.tools, !previous.restricted, state.tools, !state.restricted, toolPermission)
    if (tool) changes.set(toolPermission, tool)
  }
  const bindWrite = directory !== undefined && current.writableBinds.some(newRoot)
  return { changes, write, bindWrite }
}

function explainTarget(finding: Finding, review: TargetReview) {
  if (review.sources.length) {
    // Only the unsuppressed finding reaches this point. It shares the
    // transport evidence without treating a TLS change as baseline approval.
    if (review.transportFinding) review.related.push(finding)
    finding.riskContext = 'NEW_TARGET_CREDENTIAL'
    finding.message = newTarget
    if (review.transport === 'http') finding.message += ' Switch to HTTPS first.'
    if (review.transport === 'ws') finding.message += ' Switch to WSS first.'
    if (review.transport === 'unverified') finding.message += ' Restore certificate verification first.'
    finding.message += ' Review the source and permissions. Verify the ' + review.destination +
      ' is an intended recipient of the configured credentials (' + review.sources.join(', ') + ').'
  }
  if (review.oauth) finding.message += ' Check the OAuth client, authorization server and token endpoint separately.'
  if (review.listenerKey) finding.message += ' Review the listener key separately for inbound access.'
}

function expansionAdvice({ changes: grants, write, bindWrite }: ReturnType<typeof expansions>) {
  let message = write
    ? 'Declared write access now includes a previously read-only directory. Review --read-only and --read-only-dir.'
    : messages.PERMISSION_EXPANSION
  if (bindWrite)
    message += ' A host bind gained write access. Use :ro or readonly to limit host changes.'
  if (grants.has('MCP_TOOLS') || grants.has('CODEX_TOOLS'))
    message += ' Restore tool filters to limit which tools can be called.'
  if (grants.has('AUTO_APPROVE'))
    message += ' Require confirmation to limit unattended calls.'
  if (grants.has('AUTO_APPROVE') && (grants.has('DIRECTORY') || grants.has('CAPABILITY')))
    message += ' Review server permissions separately. Prompts do not limit process access.'
  return message
}

export function compare(scan: Scan, baseline: Baseline, current: Current[], policy: Policy): Comparison {
  const exceptions = [...policy.exceptions.values()]
  const result: Comparison = {
    ...incomplete(), status: 'COMPARED', exceptions,
    exceptionsExpired: exceptions.filter(e => e.status === 'EXPIRED').length,
  }
  const inventory = new Map(scan.inventory?.map(item => [item.location, item]))
  const occurrences = new Map<string, number>()
  function report(rule: Rule, item: Current, previous?: State, grants = new Map<Permission, string>(), message = messages[rule]) {
    const { location, state, points } = item
    const change: Change = { rule, location, permissions: [...grants.keys()] }
    result.changes.push(change)
    if (rule === 'AMBIGUOUS_SERVER') result.ambiguous++
    else {
      if (rule === 'NEW_SERVER') result.added++
      else result.expanded++
      // Bind each exception to one occurrence with exactly these grants.
      const key = digest(baseline.salt, rule, previous, state)
      const ordinal = (occurrences.get(key) ?? 0) + 1
      occurrences.set(key, ordinal)
      change.changeId = digest(key, ordinal)
      const exception = policy.exceptions.get(change.changeId)
      if (exception?.rule === rule && exception.status === 'UNUSED') {
        change.exception = exception.index
        exception.status = 'APPLIED'
        result.exceptionsApplied++
        return
      }
    }
    const severity = policy.rules[rule] ?? 'WARN'
    const point = points.get(grants.values().next().value ?? 'server') ?? points.get('server')
    const finding: Finding = { severity, rule, location, message, ...(point && { point }) }
    if (rule === 'NEW_SERVER' && item.targetReview) explainTarget(finding, item.targetReview)
    scan.findings.push(finding)
    scan.counts[severity]++
    const entry = inventory.get(location)
    if (entry) entry.findingCount++
  }

  type Prior = { state: State, index: number }
  type Group = { profiles: Map<string, Prior[]>, unmatched: Current[] }
  const groups = new Map<string, Group>()
  function group(target: string) {
    let row = groups.get(target)
    if (!row) {
      row = { profiles: new Map(), unmatched: [] }
      groups.set(target, row)
    }
    return row
  }
  baseline.servers.forEach((state, index) => {
    if (!state.target) return
    const { profiles } = group(state.target)
    const key = digest(state)
    if (!profiles.has(key)) profiles.set(key, [])
    profiles.get(key)!.push({ state, index })
  })
  for (const item of current) {
    if (!item.state.target) {
      report('AMBIGUOUS_SERVER', item)
      continue
    }
    const { profiles, unmatched } = group(item.state.target)
    if (!profiles.get(digest(item.state))?.pop()) unmatched.push(item)
  }
  // Cancel identical profiles as a multiset before comparing the remainder.
  // Never pair by alias, ordinal or a best guess at which grants look similar.
  for (const { profiles, unmatched } of groups.values()) {
    const prior = [...profiles.values()].flat()
    if (!prior.length) {
      for (const item of unmatched) report('NEW_SERVER', item)
    } else if (!unmatched.length) {
      for (const { index } of prior) {
        result.removed++
        result.changes.push({ rule: 'SERVER_REMOVED', location: 'Baseline #' + (index + 1), permissions: [] })
      }
    } else if (prior.length === 1 && unmatched.length === 1) {
      const before = prior[0].state
      const expansion = expansions(before, unmatched[0], baseline.salt)
      if (expansion.changes.size)
        report('PERMISSION_EXPANSION', unmatched[0], before, expansion.changes, expansionAdvice(expansion))
    } else {
      for (const item of unmatched) report('AMBIGUOUS_SERVER', item)
    }
  }
  return result
}
