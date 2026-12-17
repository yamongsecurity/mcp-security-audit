import fs from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { parse, scanner } from './cli.mjs'
import { corpus, sha256 } from './corpus.mjs'
import { measureResources } from './resources.mjs'
import { scan } from './scan.mjs'
import { masking, score } from './score.mjs'

function benchmark() {
  const probes = []
  const results = {}
  let snapshot
  for (const split of ['regression', 'evaluation', 'coverage']) {
    const { cases, digest } = corpus(split)
    const rows = []
    const coverage = {}
    for (const item of cases) {
      // Diagnostics name a reviewed case, never input fragments or scanner output.
      let row
      try {
        row = scan(item, probes)
      } catch (error) {
        const reason = error.constructor === Error ? error.message : 'Malformed scanner result or unreadable input'
        throw new Error(split + '/' + item.id + ' — ' + reason)
      }
      if (row.snapshot) {
        if (snapshot && !isDeepStrictEqual(snapshot, row.snapshot)) throw new Error('Inconsistent advisory snapshots')
        snapshot = row.snapshot
      }
      coverage[item.status] = (coverage[item.status] ?? 0) + 1
      rows.push(row)
    }
    results[split] = split === 'coverage' ? { digest, cases: cases.length, statuses: coverage }
      : { digest, servers: cases.reduce((sum, item) => sum + item.servers, 0), ...score(rows) }
  }
  results.masking = masking(probes)
  return {
    benchmarkVersion: 1, scannerSha256: sha256(fs.readFileSync(scanner)), snapshot, results,
  }
}

const percent = n => n == null ? 'n/a' : (100 * n).toFixed(2) + '%'

function print({ results, snapshot, resources }) {
  for (const name of ['regression', 'evaluation']) {
    const split = results[name]
    console.log(name + ' | ' + split.exact + '/' + split.cases + ' exact | ' + split.servers + ' servers')
    console.log('  TP ' + split.tp + '  FP ' + split.fp + '  FN ' + split.fn +
      ' | precision ' + percent(split.precision) + ' | recall ' + percent(split.recall))
    console.log('  False alarms on controls ' + split.falseAlarms + '/' + split.clean +
      ' (' + percent(split.falseAlarmRate) + ')')
    for (const { id, extra, missing } of split.differences)
      console.log('  ' + id + ' | extra ' + (extra.join(', ') || '—') + ' | missing ' + (missing.join(', ') || '—'))
  }
  const { masking, coverage } = results
  console.log('Coverage controls passed ' + coverage.cases + ' | advisory snapshot ' + snapshot.status)
  console.log('Masking failures ' + masking.failures.length + '/' + masking.checked + ' (' + percent(masking.failureRate) + ')')
  for (const { id, format } of masking.failures) console.log('  ' + id + ' | ' + format)
  if (resources) {
    console.log(resources.environment)
    console.table(resources.results.map(r => ({
      servers: r.servers, samples: r.samples, p50Ms: r.wallMs.p50, p95Ms: r.wallMs.p95,
      p95PeakRSSKiB: r.peakChildRssKiB.p95, maxPeakRSSKiB: r.peakChildRssKiB.max,
    })))
  }
}

function main(flags) {
  if (flags.some(flag => !['--json', '--performance', '--check'].includes(flag)))
    throw new Error('Usage: node benchmark/run.mjs [--json] [--performance] [--check]')
  const report = benchmark()
  if (flags.includes('--performance')) report.resources = measureResources()
  if (flags.includes('--json')) console.log(JSON.stringify(report, null, 2))
  else print(report)

  if (report.results.masking.failures.length) throw new Error('Private marker exposed')
  if (flags.includes('--check')) {
    const saved = parse(fs.readFileSync(new URL('./reference.json', import.meta.url)))
    if (report.benchmarkVersion !== saved.benchmarkVersion) throw new Error('Benchmark version changed')
    for (const [split, value] of Object.entries(report.results)) {
      if (!isDeepStrictEqual(value, saved.results[split]))
        throw new Error(split + ' results or inputs changed. Review case labels and differences against reference.json.')
    }
  }
}

try {
  main(process.argv.slice(2))
} catch (error) {
  console.error(error.constructor === Error ? error.message : 'Benchmark failed. Check inputs and scanner availability.')
  process.exitCode = 1
}
