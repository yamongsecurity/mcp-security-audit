import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const digest = bytes => createHash('sha256').update(bytes).digest('hex')

export function writeCandidate(directory, identity, files, npm) {
  const hashes = Object.fromEntries(Object.entries(files).map(([name, bytes]) => [name, digest(bytes)]))
  const manifest = JSON.stringify({ schemaVersion: 1, ...identity, node: process.version, npm, files: hashes }, null, 2) + '\n'
  fs.mkdirSync(directory)
  for (const [name, bytes] of Object.entries(files)) fs.writeFileSync(path.join(directory, name), bytes)
  fs.writeFileSync(path.join(directory, 'candidate.json'), manifest)
  return digest(manifest)
}

export function readCandidate(directory, expectedDigest, identity, names) {
  assert.match(expectedDigest, /^[a-f0-9]{64}$/, 'Expected a SHA-256 digest from the build')
  const read = name => {
    const filename = path.join(directory, name)
    const stat = fs.lstatSync(filename)
    assert.ok(stat.isFile() && stat.size <= 8 * 1024 * 1024, 'Invalid candidate file: ' + name)
    return fs.readFileSync(filename)
  }
  assert.deepEqual(fs.readdirSync(directory).sort(), ['candidate.json', ...names].sort(), 'Unexpected candidate contents')
  const bytes = read('candidate.json')
  assert.equal(digest(bytes), expectedDigest, 'SHA-256 mismatch for candidate.json')
  const manifest = JSON.parse(bytes)
  assert.equal(manifest.schemaVersion, 1)
  for (const [key, value] of Object.entries(identity)) {
    assert.equal(manifest[key], value, 'Candidate does not match the checkout: ' + key)
  }
  // Only open paths selected by the checkout. Install from the bytes checked here.
  assert.deepEqual(Object.keys(manifest.files).sort(), [...names].sort(), 'Unexpected files in candidate.json')
  return Object.fromEntries(names.map(name => {
    const content = read(name)
    assert.equal(digest(content), manifest.files[name], 'SHA-256 mismatch for ' + name)
    return [name, content]
  }))
}
