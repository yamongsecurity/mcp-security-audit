import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { readCandidate, writeCandidate } from '../scripts/candidate.mjs'
import { createSbom } from '../scripts/sbom.mjs'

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

function bundle() {
  const entry = (name, byte) => ({
    version: '1.2.3', resolved: 'https://registry.npmjs.org/' + name + '/-/' + name + '-1.2.3.tgz',
    integrity: 'sha512-' + Buffer.alloc(64, byte).toString('base64'), license: 'ISC',
  })
  const lockfile = { lockfileVersion: 3, packages: {
    '': { name: '@example/scanner', version: identity.version, license: 'MIT' },
    'node_modules/used': { ...entry('used', 3), dependencies: { helper: '1.2.3' } },
    'node_modules/helper': entry('helper', 4),
    'node_modules/unused': entry('unused', 5),
  } }
  const advisories = Buffer.from(JSON.stringify({ source: 'github/advisory-database', revision: 'b'.repeat(40), asOf: '2026-12-17' }))
  const manifest = { ...identity, name: '@example/scanner', repository: 'github:example/scanner',
    files: { 'scanner.mjs': hash(files['scanner.mjs']), 'scanner.tgz': hash(files['scanner.tgz']) } }
  const metafile = { outputs: { 'scanner.mjs': { inputs: {
    'scanner/src/cli.ts': { bytesInOutput: 50 }, 'scanner/src/advisories.json': { bytesInOutput: 100 },
    'node_modules/used/index.js': { bytesInOutput: 10 }, 'node_modules/used/a.js': { bytesInOutput: 4 },
    'node_modules/helper/index.js': { bytesInOutput: 1 }, 'node_modules/unused/index.js': { bytesInOutput: 0 },
  } } } }
  return { metafile, manifest, lockfile, advisories, runUrl: 'https://ci.example/run/42' }
}

test('SBOM binds shipped libraries, source data and both products to the build', () => {
  const input = bundle()
  const bom = createSbom(input)
  assert.match(bom.serialNumber, /^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  assert.notEqual(createSbom(input).serialNumber, bom.serialNumber)
  assert.deepEqual(bom.components.map(c => c.name), ['helper', 'used', 'Selected MCP advisory ranges'])
  const [helper, used, data] = bom.components
  assert.equal(used.externalReferences[0].hashes[0].content, Buffer.alloc(64, 3).toString('hex'))
  assert.equal(data.externalReferences[1].hashes[0].content, hash(input.advisories))
  assert.deepEqual(bom.dependencies.find(d => d.ref === used['bom-ref']).dependsOn, [helper['bom-ref']])
  const refs = bom.metadata.component.externalReferences
  assert.equal(refs.find(r => r.type === 'vcs').url, 'https://github.com/example/scanner/tree/' + identity.revision)
  assert.equal(refs.find(r => r.type === 'build-system').url, input.runUrl)
  for (const name of names) assert.equal(refs.find(r => r.comment === name).hashes[0].content, hash(files[name]))
})

test('SBOM rejects missing or ambiguous evidence instead of guessing a version', () => {
  const inputs = value => value.metafile.outputs['scanner.mjs'].inputs
  for (const [invalidate, message] of [
    [v => delete v.lockfile.packages['node_modules/used'], /absent from lockfile/],
    [v => { v.lockfile.packages['node_modules/used'].integrity = 'sha512-YQ==' }, /SHA-512/],
    [v => { inputs(v)['node_modules/used/node_modules/helper/pkg.js'] = { bytesInOutput: 3 } }, /Unresolved/],
    [v => delete inputs(v)['scanner/src/advisories.json'], /advisory data/],
    [v => delete v.manifest.files['scanner.tgz'], /scanner and tarball/],
  ]) {
    const input = bundle()
    invalidate(input)
    assert.throws(() => createSbom(input), message)
  }
})
