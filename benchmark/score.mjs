export const ratio = (n, d) => d ? Number((n / d).toFixed(6)) : null
const counts = () => ({ tp: 0, fp: 0, fn: 0 })

export function metrics({ tp, fp, fn }) {
  return { tp, fp, fn, precision: ratio(tp, tp + fp), recall: ratio(tp, tp + fn) }
}

export function match(expected, actual, count) {
  const missing = [...expected]
  const extra = []
  for (const label of actual) {
    const index = missing.indexOf(label)
    if (index < 0) {
      count(label, 'fp')
      extra.push(label)
    } else {
      count(label, 'tp')
      missing.splice(index, 1)
    }
  }
  for (const label of missing) count(label, 'fn')
  return { extra: extra.sort(), missing: missing.sort() }
}

// The scoring unit is one occurrence of (case, rule, severity). A prediction
// can satisfy at most one label. Never pool matches across configurations.
export function score(rows) {
  if (!rows.length) throw new Error('Empty split')
  const total = counts()
  const rules = new Map()
  const severities = { HIGH: counts(), WARN: counts(), INFO: counts() }
  const differences = []
  let clean = 0
  let falseAlarms = 0
  function count(label, outcome) {
    const [rule, severity] = label.split(':')
    severities[severity][outcome]++
    if (!rules.has(rule)) rules.set(rule, counts())
    rules.get(rule)[outcome]++
    total[outcome]++
  }
  for (const { id, expected, actual } of rows) {
    if (!expected.length) {
      clean++
      if (actual.length) falseAlarms++
    }
    const { extra, missing } = match(expected, actual, count)
    if (extra.length || missing.length) differences.push({ id, extra, missing })
  }
  return {
    cases: rows.length, exact: rows.length - differences.length,
    clean, falseAlarms, falseAlarmRate: ratio(falseAlarms, clean), ...metrics(total),
    bySeverity: Object.fromEntries(Object.entries(severities).map(([name, tally]) => [name, metrics(tally)])),
    byRule: Object.fromEntries([...rules.keys()].sort().map(rule => [rule, metrics(rules.get(rule))])),
    differences,
  }
}

export function masking(probes) {
  const byFormat = {}
  const failures = []
  for (const { id, format, leaked } of probes) {
    const row = byFormat[format] ??= { checked: 0, failures: 0 }
    row.checked++
    if (leaked) {
      row.failures++
      failures.push({ id, format })
    }
  }
  return { checked: probes.length, failureRate: ratio(failures.length, probes.length), byFormat, failures }
}
