import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { readCandidate, writeCandidate } from '../scripts/candidate.mjs'

const identity = { repository: 'example', name: 'scanner', version: '0.1.1', revision: 'a'.repeat(40) }
const files = { 'scanner.mjs': Buffer.from('example'), 'scanner.tgz': Buffer.from([0, 255, 1]) }
const names = Object.keys(files)
const hash = bytes => createHash('sha256').update(bytes).digest('hex')

function fixture(t) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'candidate-'))
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }))
  const directory = path.join(temp, 'candidate')
  const checksum = writeCandidate(directory, identity, files, '11.0.0')
  return { directory, checksum, read: () => readCandidate(directory, checksum, identity, names) }
}

test('candidate verification binds both files to the build digest and checkout', t => {
  const { directory, checksum, read } = fixture(t)
  assert.deepEqual(read(), files)
  assert.throws(() => readCandidate(directory, checksum, { ...identity, revision: 'b'.repeat(40) }, names), /revision/)
  for (const name of names) {
    const filename = path.join(directory, name)
    fs.appendFileSync(filename, 'changed')
    assert.throws(read, /SHA-256 mismatch/)
    fs.writeFileSync(filename, files[name])
  }
  const manifest = path.join(directory, 'candidate.json')
  fs.writeFileSync(manifest, '{')
  assert.throws(read, /SHA-256 mismatch for candidate.json/)
})

test('candidate verification rejects unexpected paths even with a matching digest', t => {
  const { directory, read } = fixture(t)
  const extra = path.join(directory, 'extra')
  fs.writeFileSync(extra, '')
  assert.throws(read, /Unexpected candidate contents/)
  fs.unlinkSync(extra)
  const manifest = path.join(directory, 'candidate.json')
  const data = JSON.parse(fs.readFileSync(manifest, 'utf8'))
  data.files['../scanner.mjs'] = data.files['scanner.mjs']
  delete data.files['scanner.mjs']
  const bytes = JSON.stringify(data)
  fs.writeFileSync(manifest, bytes)
  assert.throws(() => readCandidate(directory, hash(bytes), identity, names), /Unexpected files in candidate.json/)
})
