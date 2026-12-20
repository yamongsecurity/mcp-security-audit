import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'

const hash = (alg, content) => ({ alg, content })

function bundledLibraries(metafile, packages) {
  const outputs = Object.values(metafile.outputs)
  assert.equal(outputs.length, 1, 'Expected a single scanner bundle')
  const { inputs } = outputs[0]
  assert.ok(inputs['scanner/src/advisories.json']?.bytesInOutput > 0, 'Missing bundled advisory data')
  const names = new Set()
  for (const [file, { bytesInOutput }] of Object.entries(inputs)) {
    if (!bytesInOutput) continue
    if (file.startsWith('scanner/src/') && !file.includes('/node_modules/')) continue
    // A nested copy can have a different version from the root dependency.
    const name = /^node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(file)?.[1]
    assert.ok(name && !file.includes('/node_modules/'), 'Unresolved bundle input: ' + file)
    names.add(name)
  }
  assert.ok(names.size, 'Bundle contains no identifiable npm libraries')
  return [...names].sort().map(name => {
    const entry = packages['node_modules/' + name]
    assert.ok(entry, 'Bundled dependency is absent from lockfile: ' + name)
    assert.ok(entry.version && entry.license && entry.resolved?.startsWith('https://registry.npmjs.org/'),
      'Missing public package evidence for ' + name)
    assert.match(entry.integrity ?? '', /^sha512-[A-Za-z0-9+/]{86}==$/, 'Missing SHA-512 integrity for ' + name)
    const digest = Buffer.from(entry.integrity.slice(7), 'base64').toString('hex')
    const purl = 'pkg:npm/' + name.replace(/^@/, '%40') + '@' + entry.version
    return {
      type: 'library', 'bom-ref': purl, name, version: entry.version, purl,
      licenses: [{ license: { id: entry.license } }],
      externalReferences: [{ type: 'distribution', url: entry.resolved, hashes: [hash('SHA-512', digest)] }],
    }
  })
}

export function createSbom({ metafile, manifest, lockfile, advisories, runUrl }) {
  assert.equal(lockfile.lockfileVersion, 3, 'Expected npm lockfile v3')
  const { packages } = lockfile
  const libraries = bundledLibraries(metafile, packages)
  const root = packages['']
  assert.equal(root.name, manifest.name)
  assert.equal(root.version, manifest.version)
  assert.ok(root.license)
  assert.match(manifest.repository, /^github:[\w.-]+\/[\w.-]+$/)
  assert.match(manifest.revision, /^[a-f0-9]{40}$/)
  const tree = manifest.repository.replace(/^github:/, 'https://github.com/') + '/tree/' + manifest.revision
  const names = Object.keys(manifest.files).sort()
  assert.ok(names.length === 2 && names.some(n => n.endsWith('.mjs')) && names.some(n => n.endsWith('.tgz')),
    'Expected the scanner and tarball')
  // A CI build has no published release URL. Bind each output directly to its content.
  const distributions = names.map(name => {
    const digest = manifest.files[name]
    assert.match(digest, /^[a-f0-9]{64}$/)
    return { type: 'distribution', url: 'urn:sha256:' + digest, comment: name, hashes: [hash('SHA-256', digest)] }
  })
  const component = {
    type: 'application', 'bom-ref': 'scanner', group: manifest.name.split('/')[0], name: manifest.name.split('/').at(-1),
    version: manifest.version, licenses: [{ license: { id: root.license } }],
    description: 'Standalone scanner, bundled libraries and advisory data. Excludes Node.js, build tools and the research harness.',
    externalReferences: [
      { type: 'vcs', url: tree },
      ...(runUrl ? [{ type: 'build-system', url: runUrl }] : []),
      ...distributions,
    ],
  }
  const data = JSON.parse(advisories.toString('utf8'))
  assert.equal(data.source, 'github/advisory-database')
  assert.match(data.revision, /^[a-f0-9]{40}$/)
  assert.match(data.asOf, /^\d{4}-\d{2}-\d{2}$/)
  const components = [...libraries, {
    type: 'data', 'bom-ref': 'advisories', name: 'Selected MCP advisory ranges', version: data.asOf,
    licenses: [{ license: { id: 'CC-BY-4.0' } }],
    externalReferences: [
      { type: 'vcs', url: 'https://github.com/github/advisory-database/tree/' + data.revision },
      { type: 'distribution', url: tree.replace('/tree/', '/blob/') + '/scanner/src/advisories.json',
        hashes: [hash('SHA-256', createHash('sha256').update(advisories).digest('hex'))] },
    ],
  }]
  const refs = new Map(libraries.map(lib => [lib.name, lib['bom-ref']]))
  const dependencies = libraries.map(lib => {
    const entry = packages['node_modules/' + lib.name]
    const included = Object.keys(entry.dependencies ?? {}).filter(name => refs.has(name)).sort()
    return { ref: lib['bom-ref'], dependsOn: included.map(name => refs.get(name)) }
  })
  return {
    $schema: 'http://cyclonedx.org/schema/bom-1.6.schema.json', bomFormat: 'CycloneDX', specVersion: '1.6', version: 1,
    // actions/attest requires a document identity even though CycloneDX makes it optional.
    serialNumber: 'urn:uuid:' + randomUUID(),
    metadata: { component }, components,
    dependencies: [
      { ref: 'scanner', dependsOn: components.map(c => c['bom-ref']) },
      ...dependencies, { ref: 'advisories', dependsOn: [] },
    ],
  }
}
