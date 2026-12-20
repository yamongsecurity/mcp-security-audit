import { isDeepStrictEqual as equal } from 'node:util'
import { resolve } from './corpus.mjs'

function matchesRole(ids, count, labels, findings) {
  if (!ids.length) return count === undefined
  const rules = new Set(ids.map(id => findings[id - 1].rule))
  return Number(count) === ids.length && equal(labels.split(', ').sort(), [...rules].sort())
}

function checkText({ findings, priorities = [] }, text) {
  const lines = text.split(/\r?\n/)
  const titles = lines.filter(line => line.startsWith('[PRIORITY '))
  if (titles.length !== Math.min(5, priorities.length) ||
    (priorities.length > 5) !== lines.includes('See --json for all shared actions.'))
    throw new Error('Unexpected text priority count')
  for (const [i, title] of titles.entries()) {
    const group = priorities[i]
    const summary = /^  Addresses (\d+) \(([^)]+)\)(?: \| Related (\d+) \(([^)]+)\))?$/.exec(lines[lines.indexOf(title) + 1])
    if (title !== '[PRIORITY ' + (i + 1) + '] ' + group.location + ' | ' + group.message ||
      !summary || !matchesRole(group.addresses, summary[1], summary[2], findings) ||
      !matchesRole(group.related, summary[3], summary[4], findings))
      throw new Error('Inconsistent text priority')
  }
  const starts = lines.flatMap((line, i) => /^\[(HIGH|WARN|INFO)\] /.test(line) ? [i] : [])
  if (starts.length !== findings.length || starts.some((line, i) => {
    const f = findings[i]
    const header = '[' + f.severity + '] ' + f.rule + ' | ' + f.location
    return lines[line].split(' | ', 2).join(' | ') !== header || !lines[line + 1]?.startsWith('  ' + f.message)
  })) throw new Error('Inconsistent text findings')
}

export function checkViews(report, run, text) {
  const { findings, priorities } = report
  if (priorities !== undefined && (!Array.isArray(priorities) || !priorities.length))
    throw new Error('Invalid priority list')
  for (const group of priorities ?? []) {
    const { addresses } = resolve(group, findings)
    if (group.location !== addresses[0].location || !group.action || !group.message)
      throw new Error('Invalid priority evidence')
  }
  for (const field of ['priorities', 'toolLists', 'supplyChain', 'counts']) {
    if (!equal(report[field], run.properties[field])) throw new Error('Inconsistent SARIF evidence')
  }
  if (report.supplyChain?.entries.some((e, i) => e.location !== report.inventory[i]?.location))
    throw new Error('Inconsistent package attribution')
  checkText(report, text)
}
