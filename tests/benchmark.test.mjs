import test from 'node:test'
import assert from 'node:assert/strict'
import { prepare } from '../benchmark/corpus.mjs'
import { observations, probe, scan } from '../benchmark/scan.mjs'
import { masking, score } from '../benchmark/score.mjs'

test('benchmark matches each finding once, within its case and at the expected severity', () => {
  const high = 'AUTO_APPROVE:HIGH'
  const warn = 'AUTO_APPROVE:WARN'
  const result = score([
    { id: 'repeated', expected: [high, high, warn], actual: [warn, high] },
    { id: 'extra', expected: [high], actual: [high, high] },
    { id: 'severity', expected: [warn], actual: [high] },
    { id: 'false-alarm', expected: [], actual: ['GIT_SCOPE:HIGH', 'GIT_SCOPE:HIGH'] },
    { id: 'clean', expected: [], actual: [] },
  ])
  assert.deepEqual([result.tp, result.fp, result.fn, result.exact], [3, 4, 2, 1])
  assert.equal(result.precision, 0.428571)
  assert.equal(result.recall, 0.6)
  assert.equal(result.falseAlarmRate, 0.5)
  assert.deepEqual(result.byRule.AUTO_APPROVE, { tp: 3, fp: 2, fn: 2, precision: 0.6, recall: 0.6 })
  assert.equal(result.byRule.GIT_SCOPE.recall, null)
  assert.deepEqual(result.bySeverity.WARN, { tp: 1, fp: 0, fn: 1, precision: 1, recall: 0.5 })
  assert.equal(result.bySeverity.INFO.precision, null)
  assert.deepEqual(result.differences[2], { id: 'severity', extra: [high], missing: [warn] })
  const missed = score([{ id: 'miss', expected: [high], actual: [] }])
  assert.equal(missed.precision, null)
  assert.equal(missed.falseAlarmRate, null)
  assert.equal(missed.recall, 0)
})

test('benchmark rejects duplicate inputs, malformed labels and arbitrary fixture paths before scanning', () => {
  const valid = { id: 'valid', why: 'Direct local launch.', config: { servers: { app: { command: 'demo' } } }, expected: [] }
  assert.throws(() => prepare([valid, { ...valid, id: 'copy' }], 'evaluation'), /Duplicate input/)
  assert.throws(() => prepare([valid, valid], 'evaluation'), /duplicate case ID/)
  for (const patch of [
    { expected: ['PROXY_REVIEW'] }, { expected: null }, { format: 'toml' }, { flags: ['--help'] },
    { lockfile: {} }, { format: '../../other' }, { servers: 0 },
  ]) assert.throws(() => prepare([{ ...valid, ...patch }], 'evaluation'))
  assert.throws(() => prepare([{ id: 'escape', fixture: '../test.json', expected: [], why: 'Bad path.' }], 'regression'))
})

test('benchmark cannot count incomplete coverage, missing servers or a broken CLI as clean', () => {
  const item = { status: 'COMPLETE', servers: 1, errors: [] }
  const report = {
    schemaVersion: 1, coverage: { status: 'COMPLETE' }, servers: 1, inventory: [{}], errors: [], findings: [],
  }
  for (const patch of [
    { coverage: { status: 'PARTIAL' } }, { servers: 0 }, { inventory: [] },
    { errors: [{ code: 'INVALID_ENTRY' }] }, { findings: [{ rule: 'AUTO_APPROVE' }] },
  ]) assert.throws(() => observations(item, { ...report, ...patch }, 0))
  assert.throws(() => observations(item, report, 2))
  assert.throws(() => observations({ ...item, baseline: '{}' }, report, 0))
  assert.throws(() => observations({ ...item, supplyChain: true }, report, 0))
})

test('a marker confined to the previous config exercises export and all three comparison outputs', () => {
  const [item] = prepare([{
    id: 'previous', why: 'Only the alias changes.', expected: [],
    baseline: { servers: { BENCH_ALIAS_PRIVATE: { command: 'demo' } } },
    config: { servers: { renamed: { command: 'demo' } } },
  }], 'evaluation')
  const probes = []
  assert.deepEqual(scan(item, probes).actual, [])
  assert.deepEqual(probes.map(p => p.format).sort(), ['baseline', 'json', 'sarif', 'text'])
  assert.deepEqual(masking(probes).failures, [])
})

test('masking counts only marked invocations, catches stderr leaks and keeps values out of diagnostics', () => {
  const probes = []
  const canary = 'BENCH_VALUE_PRIVATE'
  const clean = { stdout: 'redacted', stderr: '' }
  probe(probes, 'ignored', 'json', 'unmarked', clean)
  probe(probes, 'clean', 'json', canary, clean)
  probe(probes, 'first', 'text', canary, { ...clean, stderr: canary })
  probe(probes, 'second', 'json', canary, { stdout: canary.toLowerCase(), stderr: canary })
  const result = masking(probes)
  assert.equal(result.checked, 3)
  assert.equal(result.failureRate, 0.666667)
  assert.deepEqual(result.byFormat.json, { checked: 2, failures: 1 })
  assert.deepEqual(result.failures, [{ id: 'first', format: 'text' }, { id: 'second', format: 'json' }])
  assert.ok(!JSON.stringify(result).includes(canary))
})
