import { isDeepStrictEqual as equal } from 'node:util'
import { score } from '../score.mjs'
import { resolve } from './corpus.mjs'

const byLocation = f => [f.label, f.location]
const identity = f => JSON.stringify([...byLocation(f), f.advisory, f.dependencyPath])
const sorted = (list, key) => list.map(key).sort()
const same = (a, b, key) => equal(sorted(a, key), sorted(b, key))
const contextual = list => list.filter(f => f.context !== undefined)
const withEvidence = list => list.filter(f => f.advisory !== undefined || f.dependencyPath !== undefined)

function groups(actions, findings) {
  return actions.map(action => {
    const { addresses, related } = resolve(action, findings)
    return { ...action, key: JSON.stringify([action.action, sorted(addresses, identity), sorted(related, identity)]) }
  })
}

// Probe only the message attached to the intended evidence, even if another
// declaration has the same label or advice. Never return free text.
function guidance(expected, actual, key) {
  const probes = expected.filter(e => e.mentions || e.avoids)
  if (!probes.length) return
  const unused = [...actual]
  return probes.every(e => {
    const i = unused.findIndex(a => key(a) === key(e) &&
      (e.mentions ?? []).every(s => a.message.includes(s)) && !(e.avoids ?? []).some(s => a.message.includes(s)))
    if (i < 0) return false
    unused.splice(i, 1)
    return true
  })
}

export function assess(expected, report) {
  const findings = report.findings.map(f => ({ ...f, label: f.rule + ':' + f.severity, context: f.riskContext }))
  const planned = groups(expected.actions, expected.findings)
  const actual = groups(report.priorities ?? [], findings)
  const key = g => g.key
  const checks = {
    attribution: same(expected.findings, findings, f => JSON.stringify(byLocation(f))),
    context: same(contextual(expected.findings), contextual(findings), f => JSON.stringify([...byLocation(f), f.context])),
    [planned.length ? 'actions' : 'noAction']: same(planned, actual, key),
  }
  if (planned.length > 1) checks.order = equal(planned.map(key), actual.map(key))
  if (expected.reviews) {
    const reviews = report.supplyChain.entries.map(e => e.dependencyReview?.status)
    checks.dependencies = equal(expected.reviews, reviews) &&
      same(withEvidence(expected.findings), withEvidence(findings), identity)
  }
  if (expected.delta) {
    const { added, changed, removed } = report.toolLists.comparison
    checks.toolChanges = equal(expected.delta, [added, changed, removed])
  }
  const messages = guidance(expected.findings, findings, identity)
  const advice = guidance(planned, actual, key)
  if (messages !== undefined) checks.findingGuidance = messages
  if (advice !== undefined) checks.actionGuidance = advice
  return checks
}

export function evaluateV3(rows) {
  const evaluation = score(rows)
  const axes = {}
  const differences = []
  for (const row of rows) {
    const failed = []
    for (const [axis, pass] of Object.entries(row.review)) {
      const stats = axes[axis] ??= { cases: 0, matched: 0 }
      stats.cases++
      if (pass) stats.matched++
      else failed.push(axis)
    }
    if (failed.length) differences.push({ id: row.id, failed })
  }
  // Attribution includes every occurrence of the underlying rule/severity pair.
  return { evaluation, review: { cases: rows.length, exact: rows.length - differences.length, axes, differences } }
}
