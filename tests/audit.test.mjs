import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const verify = fileURLToPath(new URL('../audit/verify.mjs', import.meta.url))
const rows = JSON.parse(fs.readFileSync(new URL('../audit/derived/matrix.json', import.meta.url)))
const fixture = rows.filter((row) => row.network === 'fixture')
function compare(t, data, ...flags) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-matrix-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'matrix.json')
  fs.writeFileSync(file, JSON.stringify(data))
  const p = spawnSync(process.execPath, [verify, ...flags, file], { encoding: 'utf8', timeout: 15000 })
  assert.ifError(p.error)
  return p
}

test('verify both replay sizes by run ID, allowing timing and pool sizes to vary', (t) => {
  for (const [sample, mode] of [[rows, 'live'], [fixture, 'fixture']]) {
    const changed = sample.map((r) => ({
      ...r,
      callMs: 1,
      CONNECT: r.CONNECT * 2,
      targets: [r.targets, r.targets].filter(Boolean).join(' '),
      connect443: r.connect443 * 2,
      SO_ERROR_0: r.SO_ERROR_0 * 2,
      ENETUNREACH: r.ENETUNREACH * 2,
    })).reverse()
    for (const flags of [[], ['--' + mode]]) {
      const p = compare(t, changed, ...flags)
      assert.equal(p.status, 0, p.stderr)
      assert.ok(p.stdout.includes('Matched ' + sample.length + ' ' + mode + ' runs'))
    }
  }
})

test('reject partial, duplicate, mismatched or malformed records and wrong replay modes', (t) => {
  const [first, ...rest] = fixture
  for (const [data, ...flags] of [
    [rest],
    [rows.slice(1)],
    [rows.slice(0, 12)],
    [[rest[0], ...rest]],
    [[{ ...first, response: 'different' }, ...rest]],
    [[{ ...first, CONNECT: 1 }, ...rest]],
    [[{ ...first, CONNECT: '0' }, ...rest]],
    [[{ ...first, flag: 'on' }, ...rest]],
    [[{ ...first, SO_ERROR_0: 0 }, ...rest]],
    [fixture.map((r) => r.CONNECT ? { ...r, targets: r.targets.replace('fixture.test', 'other.invalid') } : r)],
    [[{ ...first, deadline: '3' }, ...rest]],
    [fixture, '--live'],
    [rows, '--fixture'],
    [fixture, '--unknown'],
  ]) {
    const p = compare(t, data, ...flags)
    assert.match(p.stdout, /Verified 65 hashes/)
    assert.notEqual(p.status, 0)
    assert.doesNotMatch(p.stdout, /Matched/)
  }
})
