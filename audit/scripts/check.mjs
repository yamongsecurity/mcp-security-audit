import fs from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
const read = (p) => fs.readFileSync(p, 'utf8'),
  json = (p) => JSON.parse(read(p))
const lines = (p) => read(p).split('\n').filter(Boolean),
  jlines = (p) => lines(p).map((l) => JSON.parse(l))
const write = (p, x) =>
  fs.writeFileSync('derived/' + p, typeof x === 'string' ? x : JSON.stringify(x, null, 2) + '\n')
const rows = [],
  registry = json('registry/index.json')
const count = (a, f) => a.filter(f).length
for (const [id, m] of Object.entries(registry)) {
  const { start, end, downloads, package: name } = json('registry/' + id + '.downloads.json')
  const r = json('registry/releases.json')[id],
    v = r.latest
  assert.deepEqual(
    [start, end, downloads, name, v, r.published, r.deprecated || null],
    ['2026-12-03', '2026-12-09', m.downloads, m.pkg, m.version, m.date, m.deprecated],
  )
  const path = 'installs/' + id + '/package-lock.json'
  if (fs.existsSync(path)) {
    const d = json(path).packages['node_modules/' + name]
    assert.equal(d.integrity, r.integrity)
    assert.equal(d.version, v)
  }
}
for (const name of fs.readdirSync('runs').sort()) {
  try {
    const dir = 'runs/' + name + '/',
      r = json(dir + 'result.json'),
      env = json(dir + 'runtime.json'),
      proc = json(dir + 'proc.json')
    const { id, version, flag, network, variant } = r,
      pkg = id.split('-')[0]
    assert.equal(name, [id, flag, network, variant].join('-'))
    assert.equal(registry[pkg].version, version)
    assert.equal(env.node, 'v22.24.0')
    assert.deepEqual(proc.argv, env.command)
    assert.ok(proc.canary && proc.proxies.includes('HTTPS_PROXY=http://127.0.0.1:8888'))
    assert.equal(proc.proxies.includes('NODE_USE_ENV_PROXY=1'), flag === 'on')
    assert.equal(proc.proxies.length, (variant === 'upper' ? 1 : 4) + (flag === 'on' ? 1 : 0))
    assert.equal(jlines(dir + 'self-check.log').at(-1).status, 200)
    const trace = lines(dir + 'strace.log')
    const con = trace.filter((l) => l.includes('connect(') && l.includes('htons('))
    const direct = con.filter((l) => l.includes('htons(443)')),
      via = con.filter((l) => l.includes('htons(8888)'))
    assert.deepEqual(direct, r.connect443)
    assert.deepEqual(via, r.localProxy)
    const ips = direct.map((l) => l.match(/inet_addr\("([^"]+)"/)[1])
    assert.ok(via.every((l) => l.includes('127.0.0.1')))
    const sockets = trace.map((l, i) => {
      if (!l.includes('SO_ERROR') || !l.includes('<unfinished')) return l
      const pid = l.split(' ')[0]
      const tail = trace
        .slice(i + 1)
        .find((t) => t.startsWith(pid + ' ') && t.includes('<... getsockopt resumed>'))
      assert.ok(tail)
      return l.split('<unfinished')[0].trimEnd() + ' ' + tail.split('resumed>')[1]
    })
    const ok = sockets.filter((l) => l.includes('SO_ERROR, [0]') && l.includes(':443]'))
    assert.equal(
      sockets.filter((l) => l.includes('SO_ERROR, [0]') && l.includes(':8888]')).length,
      via.length,
    )
    const unreachable = direct.filter((l) => l.includes('ENETUNREACH')).length
    const hits = jlines(dir + 'proxy-hits.log')
    assert.deepEqual(hits, r.hits)
    const targets = hits.filter((x) => x.kind === 'CONNECT').map((x) => x.target)
    assert.ok(!targets.includes('control.invalid:443'))
    assert.equal(via.length, targets.length)
    const source = network === 'closed' ? jlines(dir + 'gateway.log') : hits
    const upstream = source.filter((x) => x.kind === 'upstream')
    assert.deepEqual(upstream.map((x) => x.target).sort(), [...targets].sort())
    assert.equal(direct.length, ok.length + unreachable)
    assert.ok(direct.length > 0 !== via.length > 0)
    assert.ok(
      con.every((l) => /htons\((0|53|443|8888)\)/.test(l)),
      con.join('\n'),
    )
    if (network !== 'open') assert.deepEqual(Object.keys(env.interfaces), ['lo'])
    const stderr = read(dir + 'stderr.log')
    const stdout = jlines(dir + 'stdout.jsonl')
    const answer = stdout.find((x) => x.id === 3)
    assert.deepEqual(answer, r.answer)
    const events = jlines(dir + 'events.jsonl')
    const code = events.find((x) => 'code' in x)?.code
    let response = ''
    if (unreachable) {
      assert.equal(network, 'closed')
      assert.equal(unreachable, direct.length)
      assert.match(stderr + JSON.stringify(answer), /fetch failed|ENETUNREACH/)
      response = 'ENETUNREACH'
    } else if (variant === 'nodefetch') {
      assert.equal(stdout[0].body, 'health-ok')
      assert.equal(stdout[0].status, 200)
      response = 'node-fetch 200'
    } else if (network === 'fixture' || variant.startsWith('docs')) {
      const fixture = network === 'fixture'
      assert.ok(answer?.result && !answer.result.isError)
      assert.match(
        answer.result.content[0].text,
        fixture ? /fixture-ok/ : /developers\.cloudflare\.com/,
      )
      assert.ok(r.tools.includes(r.tool))
      if (fixture)
        assert.ok(jlines(dir + 'origin.jsonl').some((x) => x.message.method === 'tools/call'))
      response = fixture ? 'echo OK' : 'Cloudflare search OK'
    } else if (id.endsWith('-sse')) {
      assert.match(stderr, /404/)
      assert.doesNotMatch(stderr, /send initialize/)
      response = '404 on GET'
    } else if (['remote', 'stripe', 'sdk', 'client'].includes(pkg)) {
      assert.match(stderr, /invalid_api_key/)
      assert.match(stderr, /401/)
      response = '401 invalid_api_key'
    } else {
      const hint = {
        github: 'Bad credentials',
        slack: 'invalid_auth',
        notion: 'unauthorized',
        sentry: 'Authorization Expired',
        context7: 'Invalid API key',
        supabase: 'Unauthorized',
        firecrawl: 'status code 401',
      }[pkg]
      assert.ok(answer && JSON.stringify(answer).includes(hint))
      response = hint
    }
    const calls = events.filter((x) => x.sent)
    const t0 = calls.at(-1)?.ts,
      t1 = events.find((x) => x.received === 3)?.ts
    const diag = lines(dir + 'stderr.log')
      .filter((x) => x.startsWith('OBS '))
      .map((x) => JSON.parse(x.slice(4)))
      .filter((x) => x.status)
      .map((x) => [x.origin || x.host, x.path, x.status].join(' '))
    const row = {
      run: name,
      package: variant === 'nodefetch' ? 'node-fetch' : registry[pkg].pkg,
      version:
        variant === 'nodefetch'
          ? json('installs/github/package-lock.json').packages['node_modules/node-fetch'].version
          : version,
      network,
      flag,
      variant,
      host: env.host,
      CONNECT: targets.length,
      targets: targets.join(' '),
      upstreamIPs: upstream.map((x) => x.ip).join(' '),
      connect443: ips.length,
      ips: ips.join(' '),
      SO_ERROR_0: ok.length,
      ENETUNREACH: unreachable,
      response,
      diagnostics: diag.join(' | '),
      tool: calls.find((x) => x.sent === 'tools/call') ? r.tool : '',
      listCount: r.tools.length,
      callMs: t1 ? Date.parse(t1) - Date.parse(t0) : '',
      deadline: r.timeouts.join(' '),
      exitCode: code,
      execve: count(trace, (l) => l.includes('execve(')),
      extraFiles: r.files.filter((x) => x.startsWith('home/')).join(' '),
      utc: r.start,
    }
    rows.push(row)
  } catch (e) {
    console.error(name, e.message.slice(0, 380))
    process.exitCode = 1
  }
}
if (process.exitCode) process.exit(1)
const lookup = (name) => rows.find((x) => x.run === name)
for (const x of rows.filter((r) => r.flag === 'on')) {
  const y = lookup(x.run.replace('-on-', '-off-'))
  assert.ok(y, x.run)
  const baseline = json('runs/' + y.run + '/runtime.json'),
    treatment = json('runs/' + x.run + '/runtime.json')
  delete treatment.env.NODE_USE_ENV_PROXY
  assert.deepEqual(treatment.env, baseline.env)
  assert.deepEqual(treatment.command, baseline.command)
}
const fixtureOnly = process.argv[2] === '--fixture'
assert.equal(rows.length, fixtureOnly ? 12 : 77)
if (fixtureOnly) assert.ok(rows.every((r) => r.network === 'fixture'))
write('matrix.json', rows)
const keys = Object.keys(rows[0])
write(
  'matrix.csv',
  [
    keys.join(','),
    ...rows.map((r) =>
      keys.map((k) => '"' + String(r[k] ?? '').replaceAll('"', '""') + '"').join(','),
    ),
  ].join('\n') + '\n',
)
const total = (ids) => ids.reduce((n, id) => n + registry[id].downloads, 0)
const report = {
  registryPackages: Object.keys(registry).length,
  runs: rows.length,
  matchedPairs: count(rows, (r) => r.flag === 'on'),
  networks: Object.fromEntries(
    ['open', 'closed', 'fixture'].map((n) => [n, count(rows, (r) => r.network === n)]),
  ),
  diagnosticRuns: count(rows, (r) => r.variant === 'diag'),
  additionalExecve: rows.reduce((a, r) => a + r.execve - 1, 0),
  deadlines: rows.filter((r) => r.deadline).map((r) => r.run),
  closedBlocked: rows.filter((r) => r.ENETUNREACH).map((r) => r.run),
  deprecatedDownloads: total(['github', 'slack', 'postgres', 'stripe']),
  extendedDownloads: total(['github', 'slack', 'postgres', 'stripe', 'notion']),
  newVendorBaseline: rows
    .filter((r) => /^(context7|firecrawl|sentry|supabase)-off-open-plain$/.test(r.run))
    .map((x) => [x.run, x.CONNECT, x.connect443]),
  onDirect: rows.filter((r) => r.flag === 'on' && r.connect443).map((r) => r.run),
}
write('verification.json', report)
console.log(JSON.stringify(report, null, 2))
if (!fs.existsSync('installs/github/node_modules')) {
  console.log('Offline log check complete. Source recheck requires npm ci.')
  process.exit(0)
}
if (fixtureOnly) process.exit(0)
const snippets = []
const references = [
  [
    'github',
    '@modelcontextprotocol/server-github/dist/index.js',
    ['import fetch', 'if (!globalThis.fetch)', 'globalThis.fetch = fetch'],
  ],
  ['github', '@modelcontextprotocol/server-github/dist/common/utils.js', ['await fetch(url']],
  ['github', 'node-fetch/src/index.js', ['const send =']],
  ['slack', '@modelcontextprotocol/server-slack/dist/index.js', ['conversations.list?']],
  [
    'stripe',
    '@stripe/mcp/dist/index.js',
    ['new import_streamableHttp.StreamableHTTPClientTransport'],
  ],
  [
    'sdk',
    '@modelcontextprotocol/sdk/dist/esm/client/streamableHttp.js',
    ['this._fetch ?? fetch)(this._url'],
  ],
  [
    'sdk',
    '@modelcontextprotocol/sdk/dist/esm/client/sse.js',
    ['const baseFetch', 'this._fetch ?? fetch)(this._endpoint'],
  ],
  [
    'client',
    '@modelcontextprotocol/client/dist/index.mjs',
    [
      'eventSourceFetch ?',
      'this._fetch ?? fetch)(this._endpoint',
      'this._fetch ?? fetch)(this._url, init)',
    ],
  ],
  [
    'remote',
    'mcp-remote/dist/chunk-UIRUY36E.js',
    [
      'fetch as fetch2, Headers',
      'await fetch2(url2, request)',
      'setGlobalDispatcher(new EnvHttpProxyAgent',
    ],
  ],
  [
    'context7',
    '@upstash/context7-mcp/dist/lib/api.js',
    [
      'process.env.https_proxy',
      'setGlobalDispatcher(new ProxyAgent',
      'observeUpstreamRequest("search_libraries"',
    ],
  ],
  ['supabase', 'openapi-fetch/dist/index.js', ['baseFetch = globalThis.fetch']],
  [
    'supabase',
    '@supabase/mcp-server-supabase/dist/chunk-437OMWI7.js',
    ['openapi-fetch', '/v1/organizations'],
  ],
  ['firecrawl', 'firecrawl/dist/index.js', ['import axios from', 'this.instance = axios.create']],
  ['firecrawl', 'firecrawl-mcp/dist/index.js', ['const axiosInstance = client.http']],
]
for (const [id, path, patterns] of references) {
  const file = 'installs/' + id + '/node_modules/' + path
  const text = read(file),
    hash = createHash('sha256').update(text).digest('hex')
  const parts = patterns.map((p) => {
    const pos = text.indexOf(p)
    assert.ok(pos >= 0, file + ' ' + p)
    return {
      line: text.slice(0, pos).split('\n').length,
      match: p,
      context: text.slice(Math.max(0, pos - 55), pos + p.length + 75),
    }
  })
  snippets.push({ file, sha256: hash, parts })
}
write('client-source.json', snippets)
