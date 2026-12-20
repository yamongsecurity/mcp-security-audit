import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readCandidate, writeCandidate } from './candidate.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = filename => JSON.parse(fs.readFileSync(filename, 'utf8'))
const { repository, name, version } = read(path.join(root, 'package.json'))
const bin = 'check-mcp-posture'
const script = 'scanner/' + bin + '.mjs'
const single = path.basename(script)
const archive = name.replace(/^@/, '').replace('/', '-') + '-' + version + '.tgz'
const contents = [
  'CHANGELOG.md', 'LICENSE', 'README.md', 'SECURITY.md', 'package.json', script,
  'docs/README.md', 'docs/scanning.md', 'docs/clients.md', 'docs/reporting.md', 'docs/rules.md', 'docs/supply-chain.md', 'docs/policy.md',
  ...['ko', 'ja', 'zh-CN', 'es'].flatMap(lang => ['docs/' + lang + '/README.md', 'docs/' + lang + '/rules.md']),
  'schemas/report-v1.json', 'schemas/baseline-v1.json', 'schemas/policy-v1.json',
]
const [mode, directory, expectedDigest, ...extra] = process.argv.slice(2)
const consumer = mode === '--candidate'
assert.ok(!extra.length && (mode === undefined || (consumer && directory && expectedDigest)
  || (mode === '--output' && directory && expectedDigest === undefined)),
  'Usage: npm run verify:package -- [--output NEW_DIR | --candidate DIR SHA256]')
const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mcp package-')))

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

function checkout() {
  const git = args => run('git', args, root, 0).stdout.trim()
  const inputs = [...contents, 'package-lock.json', 'tsconfig.json', 'scanner/src', 'scripts']
  git(['ls-files', '--error-unmatch', '--', ...inputs])
  assert.equal(git(['--no-optional-locks', 'status', '--porcelain', '--', ...inputs]), '', 'Commit candidate inputs first')
  return { repository, revision: git(['rev-parse', 'HEAD']), name, version }
}

function pack() {
  const [packed] = JSON.parse(npm(['pack', '--json', '--pack-destination', temp], root))
  assert.equal(packed.filename, archive)
  assert.equal(packed.name, name)
  assert.equal(packed.version, version)
  assert.deepEqual(packed.files.map(f => f.path).sort(), [...contents].sort(), 'Unexpected package contents')
  const bytes = fs.readFileSync(path.join(temp, archive))
  assert.equal(packed.integrity, 'sha512-' + createHash('sha512').update(bytes).digest('base64'))
  return { [archive]: bytes, [single]: fs.readFileSync(path.join(root, script)) }
}

async function verify(files) {
  const install = path.join(temp, 'install')
  const standalone = path.join(temp, 'standalone')
  fs.mkdirSync(install)
  fs.mkdirSync(standalone)
  const copy = path.join(standalone, single)
  fs.writeFileSync(copy, files[single])
  if (consumer) fs.writeFileSync(path.join(temp, archive), files[archive])
  npm(['install', '--prefix', install, '--no-package-lock', path.join(temp, archive)], install)
  const modules = path.join(install, 'node_modules')
  const pkg = path.join(modules, name)
  const manifest = read(path.join(pkg, 'package.json'))
  for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
    assert.deepEqual(Object.keys(manifest[field] ?? {}), [], 'Unexpected ' + field)
  }
  for (const file of contents) {
    assert.ok(fs.readFileSync(path.join(pkg, file)).equals(fs.readFileSync(path.join(root, file))),
      'Installed file differs from checkout: ' + file)
  }
  assert.ok(files[single].equals(fs.readFileSync(path.join(pkg, script))), 'Standalone scanner differs from package')

  const windows = process.platform === 'win32'
  const installed = path.join('node_modules', '.bin', bin + (windows ? '.cmd' : ''))
  const env = { PATH: path.dirname(process.execPath), HOME: temp, USERPROFILE: temp }
  if (windows) {
    env.SystemRoot = process.env.SystemRoot
    env.PATHEXT = process.env.PATHEXT
    assert.ok(fs.statSync(path.join(install, installed)).isFile())
  } else {
    assert.equal(fs.realpathSync(path.join(install, installed)), path.join(pkg, script))
  }
  function runInstalled(args, code) {
    if (!windows) return run(path.join(install, installed), args, install, code, env)
    // npm generates a .cmd shim. Keep all shell arguments fixed and relative to the installation.
    for (const arg of args) assert.match(arg, /^[a-zA-Z0-9./_-]+$/)
    return run(path.join(env.SystemRoot, 'System32', 'cmd.exe'), ['/d', '/c', installed, ...args], install, code, env)
  }

  // Only the build job has development packages. Other platforms run the same candidate directly.
  let ajv
  if (!consumer) {
    const { default: Ajv } = await import('ajv')
    ajv = new Ajv({ strict: true })
  }
  const validate = ajv?.compile(read(path.join(pkg, 'schemas/report-v1.json')))
  for (const file of ['codex.toml', 'risky.json', 'hardened.json', 'supply-chain.json', 'npm-evidence.json',
    'dependency-request.json', 'dependency-lock.json', 'tools-list.json']) {
    fs.copyFileSync(path.join(root, 'tests/fixtures', file), path.join(temp, file))
  }
  fs.writeFileSync(path.join(temp, 'goose.yaml'), 'extensions:\n  example:\n    type: stdio\n    cmd: node\n    args: [server.js]\n')
  const guide = ['--client-info', 'cherry-studio']
  const installedGuide = runInstalled(guide, 0)
  assert.equal(installedGuide.stdout, run(process.execPath, [copy, ...guide], standalone, 0, env).stdout)
  assert.match(installedGuide.stdout, /--client cherry-studio --path /)
  const tools = ['--tools-list', '../tools-list.json', '--json']
  const toolOutput = runInstalled(tools, 0).stdout
  assert.equal(toolOutput, run(process.execPath, [copy, ...tools], standalone, 0, env).stdout)
  const toolReport = JSON.parse(toolOutput)
  if (validate) assert.ok(validate(toolReport), ajv.errorsText(validate.errors))
  assert.equal(toolReport.toolLists.tools, 1)
  assert.deepEqual(toolReport.findings.map(f => f.rule), ['TOOL_INSTRUCTION', 'TOOL_HEADER_EXPOSURE'])
  const saved = runInstalled(['--path', '../codex.toml', '--emit-baseline'], 0)
  fs.writeFileSync(path.join(temp, 'baseline.json'), saved.stdout)
  fs.writeFileSync(path.join(temp, 'policy.json'), JSON.stringify({
    policyVersion: 1, rules: { NEW_SERVER: 'HIGH' },
    exceptions: [{ rule: 'NEW_SERVER', changeId: '0'.repeat(64), expires: '2000-01-01', reason: 'Expired example' }],
  }))
  if (ajv) {
    for (const kind of ['baseline', 'policy']) {
      const check = ajv.compile(read(path.join(pkg, 'schemas/' + kind + '-v1.json')))
      assert.ok(check(read(path.join(temp, kind + '.json'))), ajv.errorsText(check.errors))
    }
  }
  for (const [file, code, options = []] of [
    ['goose.yaml', 0, ['--client', 'goose']],
    ['codex.toml', 0], ['risky.json', 1], ['absent.json', 2],
    ['hardened.json', 1, ['--baseline', '../baseline.json', '--policy', '../policy.json']],
    ['supply-chain.json', 1, ['--supply-chain', '--lockfile', '../npm-evidence.json']],
    ['dependency-request.json', 0, ['--supply-chain', '--lockfile', '../dependency-lock.json']],
  ]) {
    for (const format of [['--json'], ['--json', '--inventory'], ['--sarif'], ['--sarif', '--repository-root', '..']]) {
      const args = ['--path', '../' + file, ...options, ...format]
      const local = run(process.execPath, [copy, ...args], standalone, code, env)
      const packaged = runInstalled(args, code)
      assert.equal(packaged.stdout, local.stdout, 'Installed and standalone reports differ for ' + file)
      assert.equal(packaged.stderr, '')
      assert.equal(local.stderr, '')
      const report = JSON.parse(packaged.stdout)
      if (format[0] === '--json') {
        if (validate) assert.ok(validate(report), ajv.errorsText(validate.errors))
        assert.equal(report.schemaVersion, 1)
        if (file === 'dependency-request.json')
          assert.ok(report.findings.some(f => f.dependencyPath && f.severity === 'WARN'))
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
}

try {
  const identity = mode && checkout()
  const files = consumer ? readCandidate(directory, expectedDigest, identity, [archive, single]) : pack()
  await verify(files)
  console.log('Verified the offline npm install and standalone scanner with ' + process.version + ' on ' + process.platform + '.')
  if (mode === '--output') {
    const checksum = writeCandidate(directory, identity, files, npm(['--version'], root).trim())
    console.log('candidate.json SHA-256 ' + checksum)
  }
} finally {
  fs.rmSync(temp, { recursive: true, force: true })
}
