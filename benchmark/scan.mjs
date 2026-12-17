import fs from 'node:fs'
import path from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { invoke, isolated, parse } from './cli.mjs'
import { label } from './corpus.mjs'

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
    report.servers !== item.servers || report.inventory.length !== item.servers ||
    !isDeepStrictEqual(report.errors.map(e => e.code), item.errors) ||
    (item.baseline && report.comparison?.status !== 'COMPARED') ||
    (item.supplyChain && !['FRESH', 'EXPIRED'].includes(report.supplyChain?.snapshot?.status)))
    throw new Error('Unexpected coverage, inventory or evidence')
  const actual = report.findings.map(f => f.rule + ':' + f.severity)
  if (!actual.every(value => label(value) && !marker.test(value))) throw new Error('Invalid finding label')
  const expectedExit = report.errors.length ? 2 : report.findings.some(f => f.severity === 'HIGH') ? 1 : 0
  if (exit !== expectedExit) throw new Error('Inconsistent CLI exit')
  return actual
}

export function scan(item, probes) {
  return isolated(dir => {
    const { id, config, format, baseline, lockfile } = item
    const write = (name, text) => fs.writeFileSync(path.join(dir, name), text, { mode: 0o600 })
    const args = item.workspace ? ['--workspace', '.'] : ['--path', 'input.' + format]
    if (!item.workspace) write(args[1], config)
    if (baseline) {
      const before = 'before.' + format
      write(before, baseline)
      const saved = invoke(dir, ['--path', before, '--emit-baseline'])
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

    const input = [config, baseline, lockfile].join('\n')
    const child = invoke(dir, [...args, '--inventory', '--json'])
    probe(probes, id, 'json', input, child)
    const report = parse(child.stdout)
    const actual = observations(item, report, child.exit)
    if (marker.test(input)) {
      const text = invoke(dir, [...args, '--inventory'])
      const sarif = invoke(dir, [...args, '--sarif', '--repository-root', '.'])
      probe(probes, id, 'text', input, text)
      probe(probes, id, 'sarif', input, sarif)
      const [run] = parse(sarif.stdout).runs
      if (!text.stdout.includes('Coverage: ' + item.status) || text.exit !== child.exit ||
        sarif.exit !== child.exit || run.properties.coverage.status !== item.status ||
        run.results.length !== actual.length) throw new Error('Missing or inconsistent output for privacy probe')
    }
    return { id, expected: item.expected, actual, snapshot: report.supplyChain?.snapshot }
  })
}
