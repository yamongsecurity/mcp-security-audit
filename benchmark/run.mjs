import fs from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { parse, scanner } from './cli.mjs'
import { corpus, sha256 } from './corpus.mjs'
import { measureResources } from './resources.mjs'
import { scan } from './scan.mjs'
import { masking, score } from './score.mjs'
import { corpusV2 } from './v2/corpus.mjs'
import { checkControl, evaluate } from './v2/score.mjs'
import { corpusV3 } from './v3/corpus.mjs'
import { evaluateV3 } from './v3/score.mjs'

function benchmark(version, supplement) {
  const probes = []
  const results = {}
  let snapshot
  const dataset = version === 3 ? corpusV3() : version === 2 ? corpusV2(supplement) : null
  const sets = dataset ? { evaluation: { cases: dataset.cases } }
    : { regression: corpus('regression'), evaluation: corpus('evaluation'), coverage: corpus('coverage') }
  if (dataset?.controls.length) sets.coverage = { cases: dataset.controls }
  if (dataset) results.digests = dataset.digests
  for (const [split, { cases, digest }] of Object.entries(sets)) {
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
      if (dataset && split === 'coverage') {
        if (version === 2) checkControl(item, row)
        else if (!Object.values(row.review).every(Boolean)) throw new Error('Unexpected evidence in control ' + item.id)
      }
      rows.push({ ...row, expectedContexts: item.contexts, expectedPackage: item.package })
    }
    if (split === 'coverage') {
      results.coverage = { ...(digest && { digest }), cases: cases.length, statuses: coverage }
      continue
    }
    const servers = cases.reduce((sum, item) => sum + item.servers, 0)
    if (dataset) {
      Object.assign(results, version === 3 ? evaluateV3(rows) : evaluate(rows))
      results.evaluation.servers = servers
      results.evaluation.tools = cases.reduce((sum, item) => sum + (item.tools ?? 0), 0)
    } else results[split] = { digest, servers, ...score(rows) }
  }
  results.masking = masking(probes)
  return {
    benchmarkVersion: version, ...(supplement && { dataset: 'supplement' }),
    scannerSha256: sha256(fs.readFileSync(scanner)), snapshot, results,
  }
}

const percent = n => n == null ? 'n/a' : (100 * n).toFixed(2) + '%'

function print({ results, snapshot, resources, dataset }) {
  if (dataset) console.log('Dataset | ' + dataset)
  for (const name of ['regression', 'evaluation']) {
    const split = results[name]
    if (!split) continue
    console.log(name + ' | ' + split.exact + '/' + split.cases + ' exact | ' + split.servers + ' servers' +
      (split.tools ? ' | ' + split.tools + ' tools' : ''))
    console.log('  TP ' + split.tp + '  FP ' + split.fp + '  FN ' + split.fn +
      ' | precision ' + percent(split.precision) + ' | recall ' + percent(split.recall))
    console.log('  False alarms on controls ' + split.falseAlarms + '/' + split.clean +
      ' (' + percent(split.falseAlarmRate) + ')')
    for (const { id, extra, missing } of split.differences)
      console.log('  ' + id + ' | extra ' + (extra.join(', ') || '—') + ' | missing ' + (missing.join(', ') || '—'))
  }
  if (results.contexts) {
    console.table(results.evaluation.byArea)
    const { contexts, packages } = results
    console.log('Combined risks | TP ' + contexts.tp + '  FP ' + contexts.fp + '  FN ' + contexts.fn)
    for (const { id, extra, missing } of contexts.differences)
      console.log('  ' + id + ' | extra ' + (extra.join(', ') || '—') + ' | missing ' + (missing.join(', ') || '—'))
    if (packages.cases) console.log('Inventory package matches ' + packages.matched + '/' + packages.cases)
    for (const id of packages.differences) console.log('  ' + id)
  }
  if (results.review) {
    const { exact, cases, axes, differences } = results.review
    console.log('Full agreement | ' + exact + '/' + cases + ' cases')
    console.table(axes)
    for (const { id, failed } of differences) console.log('  ' + id + ' | ' + failed.join(', '))
  }
  const { masking, coverage } = results
  if (coverage) console.log('Coverage controls passed ' + coverage.cases + ' | advisory snapshot ' + snapshot.status)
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
  const supplement = flags.includes('--supplement')
  const datasets = ['--v2', '--supplement', '--v3']
  if (datasets.filter(d => flags.includes(d)).length > 1 ||
    flags.some(flag => !['--json', '--performance', '--check', ...datasets].includes(flag)))
    throw new Error('Usage: node benchmark/run.mjs [--v2 | --supplement | --v3] [--json] [--performance] [--check]')
  const version = flags.includes('--v3') ? 3 : flags.includes('--v2') || supplement ? 2 : 1
  const report = benchmark(version, supplement)
  if (flags.includes('--performance')) report.resources = measureResources()
  if (flags.includes('--json')) console.log(JSON.stringify(report, null, 2))
  else print(report)

  if (report.results.masking.failures.length) throw new Error('Private marker exposed')
  if (flags.includes('--check')) {
    const directory = supplement ? 'supplement' : version === 1 ? '.' : 'v' + version
    const reference = './' + directory + '/reference.json'
    const saved = parse(fs.readFileSync(new URL(reference, import.meta.url)))
    if (report.benchmarkVersion !== saved.benchmarkVersion || report.dataset !== saved.dataset)
      throw new Error('Benchmark version or dataset changed')
    if (!isDeepStrictEqual(Object.keys(report.results).sort(), Object.keys(saved.results).sort()))
      throw new Error('Benchmark result sections changed')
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
