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
if (process.argv[2]) {
  const replay = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
  // Connection pools can vary. Compare the route and outcome separately from exact counts.
  const behavior = (r) => [
    r.run,
    r.package,
    r.version,
    r.tool,
    r.response,
    !!r.CONNECT,
    !!r.connect443,
    !!r.ENETUNREACH,
  ]
  assert.deepEqual(replay.map(behavior), rows.map(behavior))
  console.log('All replay routes and outcomes match.')
}
