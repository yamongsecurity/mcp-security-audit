import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Ajv from 'ajv'

const root = fileURLToPath(new URL('../', import.meta.url))
const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-package-')))
const read = filename => JSON.parse(fs.readFileSync(filename, 'utf8'))

function run(command, args, cwd, expected, env) {
  const result = spawnSync(command, args, { cwd, env, encoding: 'utf8', timeout: 60_000 })
  assert.ifError(result.error)
  assert.equal(result.status, expected, path.basename(command) + ' exited ' + result.status + '. ' + result.stderr)
  return result
}

function npm(args, cwd) {
  const flags = ['--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--cache', path.join(temp, 'cache')]
  const cli = process.env.npm_execpath
  const command = cli ? process.execPath : 'npm'
  return run(command, [...(cli ? [cli] : []), ...args, ...flags], cwd, 0).stdout
}

try {
  const bin = 'check-mcp-posture'
  const script = 'scanner/check-mcp-posture.mjs'
  const [packed] = JSON.parse(npm(['pack', '--json', '--pack-destination', temp], root))
  assert.deepEqual(packed.files.map(f => f.path).sort(), [
    'CHANGELOG.md', 'LICENSE', 'README.md', 'SECURITY.md', 'docs/reporting.md', 'docs/rules.md', 'docs/supply-chain.md',
    'docs/policy.md', 'package.json', 'schemas/report-v1.json', 'schemas/baseline-v1.json', 'schemas/policy-v1.json', script,
  ].sort(), 'Unexpected package contents')

  const install = path.join(temp, 'install')
  const standalone = path.join(temp, 'standalone')
  fs.mkdirSync(install)
  fs.mkdirSync(standalone)
  npm(['install', '--prefix', install, '--no-package-lock', path.join(temp, packed.filename)], install)
  const modules = path.join(install, 'node_modules')
  const pkg = path.join(modules, packed.name)
  const manifest = read(path.join(pkg, 'package.json'))
  for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
    assert.deepEqual(Object.keys(manifest[field] ?? {}), [], 'Unexpected ' + field)
  }
  const installed = path.join(modules, '.bin', bin)
  assert.equal(fs.realpathSync(installed), path.join(pkg, script))
  const copy = path.join(standalone, path.basename(script))
  fs.copyFileSync(path.join(root, script), copy)
  assert.deepEqual(fs.readFileSync(path.join(pkg, script)), fs.readFileSync(copy))

  const ajv = new Ajv({ strict: true })
  const validate = ajv.compile(read(path.join(pkg, 'schemas/report-v1.json')))
  const env = { PATH: process.env.PATH, HOME: temp, USERPROFILE: temp }
  const baseline = path.join(temp, 'baseline.json')
  const policy = path.join(temp, 'policy.json')
  const saved = run(installed, ['--path', path.join(root, 'tests/fixtures/codex.toml'), '--emit-baseline'], install, 0, env)
  fs.writeFileSync(baseline, saved.stdout)
  fs.writeFileSync(policy, JSON.stringify({
    policyVersion: 1, rules: { NEW_SERVER: 'HIGH' },
    exceptions: [{ rule: 'NEW_SERVER', changeId: '0'.repeat(64), expires: '2000-01-01', reason: 'Expired example' }],
  }))
  for (const [kind, file] of [['baseline', baseline], ['policy', policy]]) {
    const check = ajv.compile(read(path.join(pkg, 'schemas/' + kind + '-v1.json')))
    assert.ok(check(read(file)), ajv.errorsText(check.errors))
  }
  const lockfile = path.join(temp, 'npm-evidence.json')
  fs.copyFileSync(path.join(root, 'tests/fixtures/npm-evidence.json'), lockfile)
  for (const [file, code, options = []] of [
    ['codex.toml', 0], ['risky.json', 1], ['absent.json', 2],
    ['hardened.json', 1, ['--baseline', baseline, '--policy', policy]],
    ['supply-chain.json', 1, ['--supply-chain', '--lockfile', lockfile]],
  ]) {
    const input = path.join(temp, file)
    if (code !== 2) fs.copyFileSync(path.join(root, 'tests/fixtures', file), input)
    for (const format of [['--json'], ['--json', '--inventory'], ['--sarif'], ['--sarif', '--repository-root', temp]]) {
      const args = ['--path', input, ...options, ...format]
      const local = run(process.execPath, [copy, ...args], standalone, code, env)
      const packaged = run(installed, args, install, code, env)
      assert.equal(packaged.stdout, local.stdout, 'Installed and standalone reports differ for ' + file)
      assert.equal(packaged.stderr, '')
      assert.equal(local.stderr, '')
      const report = JSON.parse(packaged.stdout)
      if (format[0] === '--json') {
        assert.ok(validate(report), ajv.errorsText(validate.errors))
        assert.equal(report.schemaVersion, 1)
        if (options.includes('--baseline')) {
          assert.equal(report.comparison.status, 'COMPARED')
          assert.equal(report.comparison.exceptionsExpired, 1)
          assert.ok(report.comparison.added > 0)
        }
        assert.equal(report.coverage.status, code === 2 ? 'ERROR' : 'COMPLETE')
      } else {
        assert.equal(report.version, '2.1.0')
        assert.equal(report.runs[0].invocations[0].exitCode, code)
        if (code === 1) {
          const rule = options.includes('--baseline') ? 'NEW_SERVER' : file === 'risky.json' ? 'DB_PASSWORD' : 'PACKAGE_ADVISORY'
          const finding = report.runs[0].results.find(f => (f.properties?.rule ?? f.ruleId) === rule && f.level === 'error')
          assert.ok(finding)
          if (format.includes('--repository-root'))
            assert.equal(finding.locations[0].physicalLocation.artifactLocation.uri, file)
        }
      }
    }
  }
  console.log('Verified the offline npm install, standalone scanner and packaged report schema.')
} finally {
  fs.rmSync(temp, { recursive: true, force: true })
}
