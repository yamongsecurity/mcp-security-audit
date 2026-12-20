import test from 'node:test'
import assert from 'node:assert/strict'
import { areas, corpusV2, inputKey, parents, prepareV2 } from '../benchmark/v2/corpus.mjs'
import { checkControl, evaluate } from '../benchmark/v2/score.mjs'
import { corpusV3, prepareV3 } from '../benchmark/v3/corpus.mjs'
import { assess, evaluateV3 } from '../benchmark/v3/score.mjs'
import { checkViews } from '../benchmark/v3/views.mjs'
import { corpus, prepare } from '../benchmark/corpus.mjs'
import { checkSarif, observations, probe, scan } from '../benchmark/scan.mjs'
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

test('v2 rejects inconsistent labels, unsafe options and duplicate inputs across sets before measurement', () => {
  const row = { id: 'case-alpha', config: { servers: { demo: { command: 'demo' } } }, why: 'Local binary.', expected: [] }
  for (const patch of [
    { expected: ['TYPO:HIGH'] }, { contexts: ['UNPINNED_WRITE'] }, { contexts: ['unknown'] },
    { contexts: ['UNPINNED_WRITE', 'UNPINNED_WRITE'], expected: ['UNPINNED:WARN'] },
    { client: '--workspace' }, { client: '../client' }, { status: 'PARTIAL' }, { flags: [] },
  ]) assert.throws(() => prepareV2({ access: [{ ...row, ...patch }] }))
  assert.throws(() => prepareV2({ supply: [row] }), /package/)
  assert.throws(() => prepareV2({ access: [row], runtime: [{ ...row, id: 'other' }] }), /Duplicate input/)
  assert.throws(() => prepareV2({ access: [row], runtime: [{ ...row, client: 'cursor' }] }), /Duplicate case/)
  const list = { id: 'list', why: 'Two responses.', lists: [{ tools: [] }, { tools: [] }], tools: 0, expected: [] }
  for (const patch of [{ client: 'codex' }, { previous: {} }, { lists: [] }, { tools: -1 }, { config: {} }])
    assert.throws(() => prepareV2({ tools: [{ ...list, ...patch }] }), /tool input/)
})

test('supplement adds distinct cases for sparse rules and exercises every context with and without its trigger', () => {
  const original = corpusV2().cases
  const previous = [...corpus('evaluation').cases, ...original]
  const ids = new Set(previous.map(item => item.id))
  const inputs = new Set(previous.map(inputKey))
  const extra = corpusV2(true).cases
  for (const item of extra) {
    assert.ok(!ids.has(item.id) && !inputs.has(inputKey(item)), item.id)
  }
  const positive = rule => item => item.expected.some(label => label.startsWith(rule + ':'))
  for (const rule of Object.values(areas).flat()) {
    if (original.filter(positive(rule)).length <= 2) assert.ok(extra.some(positive(rule)), rule)
  }
  for (const [code, parent] of Object.entries(parents)) {
    assert.ok(extra.some(item => item.contexts.includes(code)), code)
    assert.ok(extra.some(item => positive(parent)(item) && !item.contexts.includes(code)), parent)
  }
})

test('v2 separates context and package mismatches from rule counts, including hard negatives', () => {
  const code = 'UNPINNED_WRITE'
  const parent = { rule: 'UNPINNED', code }
  const item = { expected: ['UNPINNED:WARN'], actual: ['UNPINNED:WARN'], expectedContexts: [code], contexts: [parent] }
  const result = evaluate([
    { id: 'duplicate', ...item, contexts: [parent, parent], expectedPackage: 'public', packageMatches: true },
    { id: 'missing', ...item, contexts: [], expectedPackage: null, packageMatches: false },
    { id: 'read-only', ...item, expectedContexts: [] },
    { id: 'clean', expected: [], actual: [], contexts: [], expectedContexts: [] },
  ])
  assert.deepEqual(result.evaluation.byArea.supply, { tp: 3, fp: 0, fn: 0, precision: 1, recall: 1 })
  assert.equal(result.evaluation.exact, 4)
  assert.equal(result.evaluation.byRule.UNPINNED.positiveCases, 3)
  assert.deepEqual(result.contexts.byContext[code], {
    tp: 1, fp: 2, fn: 1, precision: 0.333333, recall: 0.5,
    positiveCases: 2, parentControls: 1, falseAlarms: 1, falseAlarmRate: 1,
  })
  assert.deepEqual(result.packages, { cases: 2, known: 1, matched: 1, accuracy: 0.5, differences: ['missing'] })
  assert.throws(() => evaluate([{ ...item, contexts: [{ rule: 'AUTO_APPROVE', code }] }]), /parent/)
})

test('v2 tool controls retain findings but reject incomplete comparisons or dropped tools as clean scans', () => {
  const [item] = prepareV2({ controls: [{
    id: 'incomplete-list', why: 'A cursor means the list is incomplete.', tools: 1, files: 1,
    lists: [{ tools: [{ name: 'BENCH_NAME_PRIVATE', inputSchema: { type: 'object' } }], nextCursor: 'cursor' }],
    previous: { tools: [] }, status: 'PARTIAL', errors: ['TOOL_LIST_PAGE'], expected: [],
  }] }).controls
  const probes = []
  const row = scan(item, probes)
  checkControl(item, row)
  assert.deepEqual(probes.map(p => [p.format, p.leaked]), [['json', false], ['text', false], ['sarif', false]])
  assert.throws(() => checkControl({ ...item, expected: ['TOOL_NAME_COLLISION:WARN'] }, row), /retained/)
  const report = { schemaVersion: 1, coverage: { status: 'PARTIAL' }, servers: 0, files: 1, errors: [{ code: 'TOOL_LIST_PAGE' }] }
  for (const toolLists of [{ tools: 1, comparison: { status: 'COMPARED' } }, { tools: 0, comparison: { status: 'INCOMPLETE' } }])
    assert.throws(() => observations(item, { ...report, toolLists }, 2), /coverage/)
})

test('v2 SARIF parity includes severity, location, parent and risk context without requiring output order', () => {
  const rule = 'UNPINNED'
  const riskContext = 'UNPINNED_WRITE'
  const report = { findings: [
    { rule, severity: 'WARN', location: 'one', riskContext },
    { rule, severity: 'WARN', location: 'two' },
  ] }
  const result = name => ({
    ruleId: 'UNPINNED/WARN', properties: { rule }, level: 'warning',
    locations: [{ logicalLocations: [{ fullyQualifiedName: name }], physicalLocation: { region: { startLine: 1 } } }],
  })
  const one = result('one')
  one.properties.riskContext = riskContext
  const two = result('two')
  checkSarif(report, { results: [two, one] })
  assert.throws(() => checkSarif(report, { results: [two, one] }, true), /SARIF/)
  assert.throws(() => checkSarif(report, { results: [one, { ...two, message: { text: 'wrong' } }] }, true), /SARIF/)
  for (const patch of [{ level: 'error' }, { properties: { rule } }, { locations: two.locations }])
    assert.throws(() => checkSarif(report, { results: [two, { ...one, ...patch }] }), /SARIF/)
})

test('v3 keeps distinct inputs and rejects bad labels and unsupported links before measurement', () => {
  const older = [corpus('evaluation'), corpusV2(), corpusV2(true)]
  const inputs = new Set(older.flatMap(set => [...set.cases, ...(set.controls ?? [])]).map(inputKey))
  const { cases, controls } = corpusV3()
  for (const item of [...cases, ...controls]) assert.ok(!inputs.has(inputKey(item)), item.id)

  const url = { label: 'INSECURE_REMOTE_URL:HIGH', at: 'mcpServers[1].url' }
  const secret = { label: 'REMOTE_SECRET:HIGH', at: 'mcpServers[1].headers' }
  const action = { action: 'SECURE_URL', addresses: [1], related: [2] }
  const row = { id: 'transfer', why: 'Cleartext destination.', config: { mcpServers: {} },
    findings: [url, secret], actions: [action] }
  for (const patch of [
    { findings: [{ ...url, context: 'BROAD_FILE_APPROVAL' }, secret] },
    { findings: [{ ...url, mentions: [''] }, secret] },
    { findings: [url, { ...secret, at: 'mcpServers[3]' }] },
    { findings: [url, { ...secret, at: 'mcpServers[2]' }], servers: 2 },
    { expected: [] }, { actions: undefined }, { actions: [{ ...action, action: 'typo' }] },
    ...[[], [0], [1], [2, 2], [3], [1.5]].map(related => ({ actions: [{ ...action, related }] })),
  ]) assert.throws(() => prepareV3({ network: [{ ...row, ...patch }] }), /Invalid/)
  assert.throws(() => prepareV3({ network: [row], ranking: [{ ...row, id: 'another' }] }), /Duplicate input/)
})

test('v3 resolves each report independently and separates ordering, wrong links and residual risks', () => {
  const locations = ['one', 'two']
  const action = (a, b) => ({ action: 'SECURE_URL', addresses: [a], related: [b] })
  const findings = locations.flatMap(location => [
    { location, rule: 'INSECURE_REMOTE_URL', severity: 'HIGH', message: 'Use TLS' },
    { location, rule: 'REMOTE_SECRET', severity: 'HIGH', message: location + ' remaining' },
  ])
  const expected = {
    findings: locations.flatMap(location => [
      { location, label: 'INSECURE_REMOTE_URL:HIGH' },
      { location, label: 'REMOTE_SECRET:HIGH', mentions: [location + ' remaining'], avoids: ['resolved'] },
    ]),
    actions: [action(1, 2), action(3, 4)],
  }
  const reordered = [...findings].reverse()
  const priorities = [action(4, 3), action(2, 1)]
  const check = (groups, values = reordered) => assess(expected, { findings: values, priorities: groups })
  assert.ok(Object.values(check(priorities)).every(Boolean))
  const reverse = check([...priorities].reverse())
  assert.ok(reverse.actions && !reverse.order)
  for (const groups of [
    [action(4, 1), action(2, 3)], [action(3, 4), action(2, 1)], [action(4, 3), action(4, 3)],
  ]) assert.equal(check(groups).actions, false)
  assert.equal(assess({ ...expected, actions: [] }, { findings, priorities }).noAction, false)
  assert.equal(check(priorities, [{ ...reordered[0], message: 'one remaining' }, ...reordered.slice(1)]).findingGuidance, false)
  assert.equal(check(priorities, [{ ...reordered[0], message: 'two remaining resolved' }, ...reordered.slice(1)]).findingGuidance, false)
  const misplaced = check(priorities, [{ ...reordered[0], location: 'one' }, ...reordered.slice(1)])
  assert.equal(misplaced.attribution, false)
  const labels = expected.findings.map(f => f.label)
  const result = evaluateV3([{ id: 'rank', review: reverse, expected: labels, actual: labels }])
  assert.equal(result.evaluation.exact, 1)
  assert.equal(result.review.exact, 0)
  assert.deepEqual(result.review.differences, [{ id: 'rank', failed: ['order'] }])
})

test('v3 matches advisory IDs, ordered paths, review status and edit counts independently of label totals', () => {
  const dependencyPath = ['parent@1.0.0', 'dependencies[2]', 'dependencies[1]', 'child@1.2.3']
  const evidence = { location: 'one', advisory: 'GHSA-test-case-abcd', dependencyPath }
  const expected = { findings: [{ ...evidence, label: 'PACKAGE_ADVISORY:WARN' }], actions: [], reviews: ['TRACED'] }
  const check = (patch, status = 'TRACED') => assess(expected, {
    findings: [{ rule: 'PACKAGE_ADVISORY', severity: 'WARN', ...evidence, ...patch }],
    supplyChain: { entries: [{ dependencyReview: { status } }] },
  })
  assert.ok(check({}).dependencies)
  for (const patch of [{ advisory: 'other' }, { dependencyPath: [...dependencyPath].reverse() }, { dependencyPath: undefined }])
    assert.equal(check(patch).dependencies, false)
  assert.equal(check({}, 'INCOMPLETE').dependencies, false)
  assert.equal(check({ riskContext: 'UNPINNED_WRITE' }).context, false)
  const delta = assess({ findings: [], actions: [], delta: [0, 1, 0] }, {
    findings: [], toolLists: { comparison: { added: 1, changed: 0, removed: 0 } },
  })
  assert.equal(delta.toolChanges, false)
})

test('v3 requires full machine-readable priorities and the leading five in text', () => {
  const findings = Array.from({ length: 12 }, (_, i) => ({
    rule: 'FILESYSTEM_SCOPE', location: 'root' + i, severity: 'HIGH', message: 'Narrow this root.',
  }))
  const priorities = Array.from({ length: 6 }, (_, i) => ({
    location: 'root' + i * 2, action: 'NARROW_ROOTS', addresses: [i * 2 + 1, i * 2 + 2], related: [], message: 'Restrict roots.',
  }))
  const run = { properties: { priorities } }
  const text = [
    ...priorities.slice(0, 5).map((p, i) =>
      '[PRIORITY ' + (i + 1) + '] ' + p.location + ' | Restrict roots.\n  Addresses 2 (FILESYSTEM_SCOPE)'),
    'See --json for all shared actions.',
    ...findings.map(f => '[HIGH] FILESYSTEM_SCOPE | ' + f.location + '\n  Narrow this root.'),
  ].join('\n')
  const report = { findings, priorities }
  checkViews(report, run, text)
  assert.throws(() => checkViews({ ...report, counts: { HIGH: 12 } },
    { properties: { priorities, counts: { HIGH: 11 } } }, text), /SARIF/)
  assert.throws(() => checkViews(report, { properties: { priorities: priorities.slice(0, 5) } }, text), /SARIF/)
  for (const bad of [text.replace('PRIORITY 5', 'PRIORITY 6'), text.replace('Addresses 2', 'Addresses 1'),
    text.replace('Addresses 2 (FILESYSTEM_SCOPE)', 'Addresses 2 (AUTO_APPROVE)'),
    text.replace('Narrow this root.', 'Other.'), text.replace('See --json', 'Missing')])
    assert.throws(() => checkViews(report, run, bad), /text/)
  priorities[5].addresses[1] = 13
  assert.throws(() => checkViews(report, run, text), /reference/)
})

test('v3 rejects text that swaps the rules addressed and left for separate review', () => {
  const findings = [
    { rule: 'INSECURE_REMOTE_URL', severity: 'HIGH', location: 'one.url', message: 'Encrypt.' },
    { rule: 'REMOTE_SECRET', severity: 'HIGH', location: 'one.headers', message: 'Move.' },
  ]
  const priorities = [{ action: 'SECURE_URL', location: 'one.url', message: 'Review.', addresses: [1], related: [2] }]
  const check = summary => checkViews({ findings, priorities }, { properties: { priorities } }, [
    '[PRIORITY 1] one.url | Review.', summary, '[HIGH] INSECURE_REMOTE_URL | one.url', '  Encrypt.',
    '[HIGH] REMOTE_SECRET | one.headers', '  Move.',
  ].join('\n'))
  check('  Addresses 1 (INSECURE_REMOTE_URL) | Related 1 (REMOTE_SECRET)')
  assert.throws(() => check('  Addresses 1 (REMOTE_SECRET) | Related 1 (INSECURE_REMOTE_URL)'), /text/)
})
