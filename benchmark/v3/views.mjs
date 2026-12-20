import { isDeepStrictEqual as equal } from 'node:util'
import { resolve } from './corpus.mjs'

function checkText({ findings, priorities = [] }, text) {
  const lines = text.split(/\r?\n/)
  const titles = lines.filter(line => line.startsWith('[PRIORITY '))
  if (titles.length !== Math.min(5, priorities.length) ||
    (priorities.length > 5) !== lines.includes('See --json for all shared actions.'))
    throw new Error('Unexpected text priority count')
  for (const [i, title] of titles.entries()) {
    const group = priorities[i]
    const summary = lines[lines.indexOf(title) + 1]
    if (title !== '[PRIORITY ' + (i + 1) + '] ' + group.location + ' | ' + group.message ||
      !summary?.startsWith('  Addresses ' + group.addresses.length + ' (') ||
      Number(/\| Related (\d+) /.exec(summary)?.[1] ?? 0) !== group.related.length)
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
  for (const field of ['priorities', 'toolLists', 'supplyChain']) {
    if (!equal(report[field], run.properties[field])) throw new Error('Inconsistent SARIF evidence')
  }
  if (report.supplyChain?.entries.some((e, i) => e.location !== report.inventory[i]?.location))
    throw new Error('Inconsistent package attribution')
  checkText(report, text)
}
