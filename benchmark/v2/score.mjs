import { isDeepStrictEqual } from 'node:util'
import { match, metrics, ratio, score } from '../score.mjs'
import { areas, parents } from './corpus.mjs'

function aggregate(rows) {
  const total = { tp: 0, fp: 0, fn: 0 }
  for (const row of rows) {
    total.tp += row.tp
    total.fp += row.fp
    total.fn += row.fn
  }
  return metrics(total)
}

// Count explanations independently of their parent alerts. A negative control
// for an explanation still needs to exercise the underlying rule.
function contextScores(rows) {
  const totals = Object.fromEntries(Object.keys(parents).map(code =>
    [code, { tp: 0, fp: 0, fn: 0, positiveCases: 0, parentControls: 0, falseAlarms: 0 }]))
  const differences = []
  for (const { id, expected, expectedContexts, contexts } of rows) {
    const actual = contexts.map(({ code, rule }) => {
      if (typeof code !== 'string' || !Object.hasOwn(parents, code) || parents[code] !== rule)
        throw new Error('Invalid context or parent in ' + id)
      return code
    })
    for (const [code, parent] of Object.entries(parents)) {
      if (expectedContexts.includes(code)) totals[code].positiveCases++
      else if (expected.some(v => v.startsWith(parent + ':'))) {
        totals[code].parentControls++
        if (actual.includes(code)) totals[code].falseAlarms++
      }
    }
    const diff = match(expectedContexts, actual, (code, outcome) => totals[code][outcome]++)
    if (diff.extra.length || diff.missing.length) differences.push({ id, ...diff })
  }
  const byContext = {}
  for (const [key, value] of Object.entries(totals))
    byContext[key] = { ...value, ...metrics(value), falseAlarmRate: ratio(value.falseAlarms, value.parentControls) }
  return { ...aggregate(Object.values(totals)), byContext, differences }
}

export function evaluate(rows) {
  const evaluation = score(rows)
  const byArea = {}
  for (const [name, rules] of Object.entries(areas)) {
    const members = rules.map(rule => evaluation.byRule[rule]).filter(Boolean)
    byArea[name] = aggregate(members)
  }
  for (const [rule, tally] of Object.entries(evaluation.byRule))
    tally.positiveCases = rows.filter(row => row.expected.some(v => v.startsWith(rule + ':'))).length

  const packages = rows.filter(row => row.packageMatches !== undefined)
  const differences = packages.filter(row => !row.packageMatches).map(row => row.id)
  const matched = packages.length - differences.length
  return {
    evaluation: { ...evaluation, byArea },
    contexts: contextScores(rows),
    packages: {
      cases: packages.length, known: packages.filter(row => row.expectedPackage !== null).length,
      matched, accuracy: ratio(matched, packages.length), differences,
    },
  }
}

export function checkControl(item, row) {
  // Coverage counts/status, error codes and CLI exit have already been checked.
  if (!isDeepStrictEqual([...item.expected].sort(), [...row.actual].sort()) ||
    !isDeepStrictEqual(item.contexts, row.contexts.map(c => c.code)))
    throw new Error('Unexpected retained findings in control ' + item.id)
}
