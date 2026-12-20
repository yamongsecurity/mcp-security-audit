import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { build } from 'esbuild-wasm'
import { createSbom } from './sbom.mjs'

const [mode, directory, ...extra] = process.argv.slice(2)
assert.ok(mode === undefined || (mode === '--distribution' && directory && !extra.length),
  'Usage: npm run build -- [--distribution NEW_DIR]')
const { outputFiles, metafile } = await build({
  write: false,
  metafile: Boolean(directory),
  entryPoints: ['scanner/src/cli.ts'],
  outfile: 'scanner/check-mcp-posture.mjs',
  platform: 'node',
  format: 'esm',
  target: 'node18',
  bundle: true,
  // The bundled range parser must never log untrusted lockfile data to stderr.
  define: { 'process.env.NODE_DEBUG': 'undefined' },
  alias: { yaml: './node_modules/yaml/browser/index.js' },
  banner: { js: '// Generated from scanner/src/cli.ts by npm run build. Node.js 18+, no packages to install.' },
})
const [script] = outputFiles
if (!directory) {
  writeFileSync(script.path, script.contents, { mode: 0o755 })
} else {
  assert.ok(readFileSync(script.path).equals(script.contents), 'Rebuild and commit the standalone scanner first')
  const candidate = path.resolve(directory, 'candidate')
  const evidence = path.resolve(directory, 'evidence')
  mkdirSync(directory)
  execFileSync(process.execPath, ['scripts/verify-package.mjs', '--output', candidate], { stdio: 'inherit' })
  const manifestBytes = readFileSync(path.join(candidate, 'candidate.json'))
  const manifest = JSON.parse(manifestBytes)
  const env = process.env
  let runUrl
  if (env.GITHUB_ACTIONS === 'true') {
    assert.equal(manifest.revision, env.GITHUB_SHA, 'Checkout differs from the workflow revision')
    runUrl = env.GITHUB_SERVER_URL + '/' + env.GITHUB_REPOSITORY + '/actions/runs/' + env.GITHUB_RUN_ID
  }
  const sbom = createSbom({
    metafile, manifest, runUrl,
    lockfile: JSON.parse(readFileSync('package-lock.json', 'utf8')),
    advisories: readFileSync('scanner/src/advisories.json'),
  })
  // Keep the three-file candidate intact for offline verification on every platform.
  const files = { LICENSE: readFileSync('LICENSE'), 'sbom.cdx.json': JSON.stringify(sbom, null, 2) + '\n' }
  mkdirSync(evidence)
  for (const [name, bytes] of Object.entries(files)) writeFileSync(path.join(evidence, name), bytes)
  const hashes = { ...manifest.files }
  for (const [name, bytes] of Object.entries({ ...files, 'candidate.json': manifestBytes })) {
    hashes[name] = createHash('sha256').update(bytes).digest('hex')
  }
  const sums = Object.keys(hashes).sort().map(name => hashes[name] + '  ' + name + '\n')
  writeFileSync(path.join(evidence, 'SHA256SUMS'), sums.join(''))
}
