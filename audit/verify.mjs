import fs from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const read = (name) => fs.readFileSync(new URL(name, import.meta.url), 'utf8')
const json = (name) => JSON.parse(read(name))
const manifest = read('SHA256SUMS').trimEnd().split('\n')
for (const line of manifest) {
  const [, hash, name] = /^([a-f0-9]{64})  ([\w./-]+)$/.exec(line) || []
  assert.ok(name && !name.startsWith('/') && !name.includes('..'))
  assert.equal(createHash('sha256').update(read(name)).digest('hex'), hash, name)
}
const first = json('derived/phase1.json').rows
assert.equal(first.length, 10)
assert.equal(first.filter((x) => x.route === 'direct').length, 3)
assert.equal(first.filter((x) => x.route === 'proxy').length, 3)
const rows = json('derived/matrix.json')
const report = json('derived/verification.json')
const registry = json('registry/index.json')
const sockets = read('derived/transport.jsonl').trimEnd().split('\n').map(JSON.parse)
assert.equal(rows.length, 77)
assert.equal(new Set(rows.map((r) => r.run)).size, 77)
assert.equal(rows.length, report.runs)
assert.equal(rows.length, sockets.length)
const keys = Object.keys(rows[0])
const csv =
  [
    keys.join(','),
    ...rows.map((r) =>
      keys.map((k) => '"' + String(r[k] ?? '').replaceAll('"', '""') + '"').join(','),
    ),
  ].join('\n') + '\n'
assert.equal(csv, read('derived/matrix.csv'))
for (const [i, r] of rows.entries()) {
  const proof = sockets[i]
  assert.equal(proof.run, r.run)
  const direct = proof.sockets.filter((e) => e.port === '443')
  const via = proof.sockets.filter((e) => e.port === '8888')
  const completed = (e) => e.status === 'SO_ERROR=0'
  assert.equal(direct.filter(completed).length, r.SO_ERROR_0)
  assert.equal(direct.filter((e) => e.status === 'ENETUNREACH').length, r.ENETUNREACH)
  assert.equal(r.SO_ERROR_0 + r.ENETUNREACH, r.connect443)
  assert.equal(
    direct
      .filter((e) => !completed(e))
      .map((e) => e.ip)
      .join(' '),
    r.ips,
  )
  assert.ok(via.every((e) => e.ip === '127.0.0.1'))
  assert.equal(via.filter(completed).length, r.CONNECT)
  assert.equal(via.filter((e) => e.status === 'EINPROGRESS').length, r.CONNECT)
  assert.equal(proof.proxy.length, r.CONNECT)
  assert.equal(proof.proxy.map((x) => x.target).join(' '), r.targets)
  assert.notEqual(Boolean(r.CONNECT), Boolean(r.connect443))
  if (r.flag === 'on') assert.ok(rows.some((x) => x.run === r.run.replace('-on-', '-off-')))
}
assert.equal(rows.filter((r) => r.flag === 'on').length, report.matchedPairs)
assert.deepEqual(
  rows.filter((r) => r.flag === 'on' && r.connect443).map((r) => r.run),
  report.onDirect,
)
assert.deepEqual(
  rows.filter((r) => r.ENETUNREACH).map((r) => r.run),
  report.closedBlocked,
)
const total = (ids) => ids.reduce((n, id) => n + registry[id].downloads, 0)
assert.equal(total(['github', 'slack', 'stripe', 'postgres']), report.deprecatedDownloads)
assert.equal(report.deprecatedDownloads + registry.notion.downloads, report.extendedDownloads)
console.log(
  'Verified ' +
    manifest.length +
    ' hashes, 10 original servers and 77 transport records (' +
    report.matchedPairs +
    ' pairs).',
)
// A partial replay must never pass just because each row exists somewhere in the study.
function compareReplay(replay, mode) {
  assert.ok(Array.isArray(replay), 'Expected an array of replay records')
  const fixtures = rows.filter((r) => r.network === 'fixture')
  assert.equal(fixtures.length, 12)
  mode ??= replay.length === fixtures.length && replay.every((r) => r.network === 'fixture')
    ? 'fixture'
    : 'live'
  const expected = mode === 'fixture' ? fixtures : rows
  assert.equal(replay.length, expected.length, 'Wrong row count for ' + mode + ' replay')
  const actual = new Map(replay.map((r) => [r.run, r]))
  assert.equal(actual.size, replay.length, 'Duplicate run ID')
  for (const row of expected) {
    const r = actual.get(row.run)
    assert.ok(r, 'Missing run ' + row.run)
    for (const key of ['package', 'version', 'network', 'flag', 'variant', 'host', 'tool', 'response', 'deadline']) {
      assert.equal(r[key], row[key], row.run + ' differs in ' + key)
    }
    // IPs, delays and pool sizes can change. Route, success and failure must agree.
    for (const key of ['CONNECT', 'connect443', 'SO_ERROR_0', 'ENETUNREACH']) {
      assert.ok(Number.isSafeInteger(r[key]) && r[key] >= 0, row.run + ' invalid ' + key)
      assert.equal(r[key] > 0, row[key] > 0, row.run + ' differs in ' + key)
    }
    assert.equal(r.SO_ERROR_0 + r.ENETUNREACH, r.connect443, row.run + ' inconsistent 443 counts')
    const targets = r.targets === '' ? [] : r.targets.split(' ')
    assert.equal(targets.length, r.CONNECT, row.run + ' inconsistent CONNECT count')
    const expectedTargets = row.targets === '' ? [] : row.targets.split(' ')
    assert.deepEqual(new Set(targets), new Set(expectedTargets), row.run + ' differs in proxy destinations')
  }
  console.log('Matched ' + expected.length + ' ' + mode + ' runs by route and outcome.')
}

const args = process.argv.slice(2)
if (args.length) {
  const mode = ['--live', '--fixture'].includes(args[0]) ? args.shift().slice(2) : undefined
  if (args.length !== 1 || args[0].startsWith('--')) {
    console.error('Usage: node audit/verify.mjs [--fixture | --live] path/to/matrix.json')
    process.exitCode = 2
  } else {
    compareReplay(JSON.parse(fs.readFileSync(args[0], 'utf8')), mode)
  }
}
