import fs from 'node:fs'
import path from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { invoke, isolated, parse } from './cli.mjs'
import { label } from './corpus.mjs'
import { assess } from './v3/score.mjs'
import { checkViews } from './v3/views.mjs'

const marker = /(?:BENCH|DEMO)_[A-Z0-9_]+_PRIVATE/i

// Count a marked invocation once even if several values or both streams leak.
// Keep the report limited to the case ID and output format.
export function probe(probes, id, format, input, child) {
  if (!marker.test(input)) return
  const leaked = marker.test(child.stdout) || marker.test(child.stderr)
  probes.push({ id, format, leaked })
}

export function observations(item, report, exit) {
  if (report.schemaVersion !== 1 || report.coverage.status !== item.status ||
    report.servers !== item.servers || (!item.lists && report.inventory.length !== item.servers) ||
    (item.lists && (report.files !== item.files || report.toolLists?.tools !== item.tools ||
      (item.previous && report.toolLists?.comparison?.status !== (item.errors.length ? 'INCOMPLETE' : 'COMPARED')))) ||
    !isDeepStrictEqual(report.errors.map(e => e.code), item.errors) ||
    (item.baseline && report.comparison?.status !== 'COMPARED') ||
    (item.supplyChain && !['FRESH', 'EXPIRED'].includes(report.supplyChain?.snapshot?.status)))
    throw new Error('Unexpected coverage, inventory or evidence')
  const actual = report.findings.map(f => f.rule + ':' + f.severity)
  if (!actual.every(value => label(value) && !marker.test(value))) throw new Error('Invalid finding label')
  if (item.contexts) {
    for (const level of ['HIGH', 'WARN', 'INFO'])
      if (report.counts[level] !== report.findings.filter(f => f.severity === level).length)
        throw new Error('Inconsistent severity counts')
  }
  const expectedExit = report.errors.length ? 2 : report.findings.some(f => f.severity === 'HIGH') ? 1 : 0
  if (exit !== expectedExit) throw new Error('Inconsistent CLI exit')
  return actual
}

export function checkSarif(report, run, ordered = false) {
  // v3 references results by ordinal. Earlier datasets compare unordered labels.
  const key = (fields, path, message) => JSON.stringify(ordered ? [...fields, path, message] : fields)
  const json = report.findings.map(f => key([f.rule, f.severity, f.location, f.riskContext, f.advisory],
    f.dependencyPath, f.message))
  const sarif = run.results.map(result => {
    const [location] = result.locations
    const { rule, riskContext, advisory } = result.properties
    const line = location.physicalLocation?.region?.startLine
    const severity = { error: 'HIGH', warning: 'WARN', note: 'INFO' }[result.level]
    if (!Number.isSafeInteger(line) || line < 1 ||
      result.ruleId !== [rule, advisory, severity].filter(Boolean).join('/'))
      throw new Error('Invalid SARIF rule or location')
    return key([rule, severity, location.logicalLocations[0].fullyQualifiedName, riskContext, advisory],
      result.properties.dependencyPath, result.message?.text)
  })
  if (!ordered) {
    json.sort()
    sarif.sort()
  }
  if (!isDeepStrictEqual(json, sarif)) throw new Error('SARIF disagrees with JSON')
}

function inputs(dir, item, probes) {
  const { id, config, format, baseline, lockfile, lists, previous } = item
  const write = (name, text) => fs.writeFileSync(path.join(dir, name), text, { mode: 0o600 })
  if (lists) {
    const args = []
    lists.forEach((list, i) => {
      const name = 'tools-' + i + '.json'
      write(name, list)
      args.push('--tools-list', name)
    })
    if (previous) {
      write('previous.json', previous)
      args.push('--previous-tools-list', 'previous.json')
    }
    return { args, input: [...lists, previous].join('\n') }
  }

  const profile = item.client ? ['--client', item.client] : []
  const args = item.workspace ? ['--workspace', '.'] : ['--path', 'input.' + format, ...profile]
  if (!item.workspace) write(args[1], config)
  if (baseline) {
    const before = 'before.' + format
    write(before, baseline)
    const saved = invoke(dir, ['--path', before, ...profile, '--emit-baseline'])
    probe(probes, id, 'baseline', baseline, saved)
    if (saved.exit === 2 || parse(saved.stdout).baselineVersion !== 1) throw new Error('Baseline export failed')
    write('baseline.json', saved.stdout)
    args.push('--baseline', 'baseline.json')
  }
  if (item.requireProxy) args.push('--require-proxy')
  if (item.supplyChain) args.push('--supply-chain')
  if (lockfile) {
    write('evidence.json', lockfile)
    args.push('--lockfile', 'evidence.json')
  }
  return { args, input: [config, baseline, lockfile].join('\n') }
}

export function scan(item, probes) {
  return isolated(dir => {
    const { id } = item
    const { args, input } = inputs(dir, item, probes)
    const flags = item.lists ? args : [...args, '--inventory']
    const child = invoke(dir, [...flags, '--json'])
    probe(probes, id, 'json', input, child)
    const report = parse(child.stdout)
    const actual = observations(item, report, child.exit)
    const marked = marker.test(input)
    let text
    if (marked || item.review) {
      text = invoke(dir, flags)
      probe(probes, id, 'text', input, text)
      if (!text.stdout.includes('Coverage: ' + item.status) || text.exit !== child.exit)
        throw new Error('Inconsistent text report')
    }
    // v1 runs SARIF for marked inputs. v2 also checks unmarked cases, including
    // previous list locations, without treating those as redaction probes.
    if (marked || item.contexts) {
      const sarif = invoke(dir, [...args, '--sarif', '--repository-root', '.'])
      probe(probes, id, 'sarif', input, sarif)
      const [run] = parse(sarif.stdout).runs
      if (sarif.exit !== child.exit || run.properties.coverage.status !== item.status ||
        run.results.length !== actual.length) throw new Error('Inconsistent SARIF report')
      if (item.contexts) checkSarif(report, run, Boolean(item.review))
      if (item.review) checkViews(report, run, text.stdout)
    }
    return {
      id, expected: item.expected, actual, snapshot: report.supplyChain?.snapshot,
      review: item.review && assess(item.review, report),
      // Never include an observed package name or a scanner message in diagnostics.
      packageMatches: item.package === undefined ? undefined : item.package === report.inventory[0].package,
      contexts: report.findings.flatMap(f => f.riskContext === undefined ? [] : [{ rule: f.rule, code: f.riskContext }]),
    }
  })
}
