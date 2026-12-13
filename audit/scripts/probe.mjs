import { proxy } from './proxy.mjs'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import dns from 'node:dns/promises'
import { setTimeout as pause } from 'node:timers/promises'
import { once } from 'node:events'
const [id, flag, network, variant] = process.argv.slice(2)
const [pkg, mode] = id.split('-')
const meta = JSON.parse(fs.readFileSync('/index.json'))[pkg]
const dir = '/pkg/node_modules/' + meta.pkg
const manifest = JSON.parse(fs.readFileSync(dir + '/package.json'))
if (manifest.version !== meta.version) throw Error('wrong version')
const isSDK = !!mode
const key = 'sk_test_fake000000'
const cfg = {
  github: [
    'api.github.com',
    { GITHUB_PERSONAL_ACCESS_TOKEN: 'ghp_fake000000' },
    'search_repositories',
    { query: 'mcp' },
  ],
  slack: [
    'slack.com',
    { SLACK_BOT_TOKEN: 'xoxb-fake', SLACK_TEAM_ID: 'T00000000' },
    'slack_list_channels',
    { limit: 10 },
  ],
  stripe: ['mcp.stripe.com', { STRIPE_SECRET_KEY: key }, null, null, ['--api-key=' + key]],
  notion: ['api.notion.com', { NOTION_TOKEN: 'ntn_fake' }, 'API-get-self', {}],
  context7: [
    'context7.com',
    { CONTEXT7_API_KEY: 'ctx7sk-synthetic-fake' },
    'resolve-library-id',
    { libraryName: 'react', query: 'React useState example' },
  ],
  sentry: [
    'sentry.io',
    {
      SENTRY_AUTH_TOKEN: 'sntryu_synthetic_fake',
      SENTRY_CLI_NO_TELEMETRY: '1',
      SENTRY_DISABLE_UPDATE_CHECK: '1',
    },
    'find_organizations',
    {},
  ],
  supabase: [
    'api.supabase.com',
    { SUPABASE_ACCESS_TOKEN: 'sbp_synthetic_fake' },
    'list_organizations',
    {},
  ],
  firecrawl: [
    'api.firecrawl.dev',
    { FIRECRAWL_API_KEY: 'fc-synthetic-fake' },
    'firecrawl_search',
    { query: 'example.com', limit: 1 },
  ],
  remote: [
    'mcp.stripe.com',
    { AUTH_HEADER: 'Bearer ' + key },
    null,
    null,
    [
      'https://mcp.stripe.com/',
      '--no-oauth',
      '--header',
      'Authorization:${AUTH_HEADER}',
      ...(variant.startsWith('native') ? ['--enable-proxy'] : []),
    ],
  ],
}
let [host, creds, tool, params, args = []] =
  cfg[pkg] ??
  (isSDK
    ? [
        mode === 'sse' ? 'mcp.context7.com' : 'mcp.stripe.com',
        mode === 'sse' ? {} : { STRIPE_SECRET_KEY: key },
      ]
    : [])
const fixture = network === 'fixture',
  standalone = variant === 'nodefetch'
if (variant.startsWith('docs')) {
  host = 'docs.mcp.cloudflare.com'
  creds = {}
  tool = 'search_cloudflare_documentation'
  params = { query: 'What is a Workers binding?' }
  if (pkg === 'remote')
    args.splice(
      0,
      args.length,
      'https://docs.mcp.cloudflare.com/mcp',
      ...(variant === 'docs' ? ['--no-oauth'] : variant === 'docsproxy' ? ['--enable-proxy'] : []),
    )
}
if (fixture) {
  host = 'fixture.test'
  if (!standalone) {
    tool = 'echo'
    params = {}
  }
  if (pkg === 'remote') args.splice(0, args.length, 'https://fixture.test/mcp', '--no-oauth')
}
const now = () => new Date().toISOString()
const out = '/out/'
const log = (name, x) => fs.appendFileSync(out + name, JSON.stringify({ ts: now(), ...x }) + '\n')
const save = (name, x) => fs.writeFileSync(out + name, JSON.stringify(x, null, 2))
const closed = network === 'closed'
const p = await proxy(closed)
const url = 'http://127.0.0.1:8888'
const env = {
  HOME: '/tmp/home',
  PATH: '/usr/local/bin:/usr/bin:/bin',
  LANG: 'C.UTF-8',
  HTTP_PROXY: url,
  HTTPS_PROXY: url,
  http_proxy: url,
  https_proxy: url,
  CORP_PARENT_SECRET: 'canary_env_leak_test',
  ...creds,
}
if (flag === 'on') env.NODE_USE_ENV_PROXY = '1'
if (variant === 'docs' && isSDK) env.DOCS_URL = 'https://docs.mcp.cloudflare.com/mcp'
if (variant === 'upper') {
  delete env.HTTP_PROXY
  delete env.https_proxy
  delete env.http_proxy
}
fs.mkdirSync('/tmp/home')
if (fixture) {
  env.NODE_EXTRA_CA_CERTS = await (await import('./fixture.mjs')).serve()
  env.FIXTURE_URL = 'https://fixture.test/' + (mode === 'sse' ? 'sse' : 'mcp')
}
const command = [
  '/usr/local/bin/node',
  ...(variant.endsWith('diag')
    ? ['--stack-trace-limit=24', '--require', '/scripts/observe.cjs']
    : []),
  ...(standalone
    ? ['/scripts/fetch.mjs']
    : isSDK
      ? ['/sdk.mjs', pkg, mode]
      : [
          dir +
            '/' +
            (typeof manifest.bin === 'string' ? manifest.bin : Object.values(manifest.bin)[0]),
          ...args,
        ]),
]
const runtime = {
  id,
  flag,
  network,
  variant,
  version: manifest.version,
  host,
  env,
  command,
  node: process.version,
  arch: process.arch,
  interfaces: os.networkInterfaces(),
  resolution: await dns.lookup(host, { all: true }).catch((e) => e.message),
  start: now(),
}
save('runtime.json', runtime)
const trace = [
  '-f',
  '-ttt',
  '-yy',
  '-s',
  '240',
  '-e',
  'trace=connect,execve,getsockopt,openat,mkdir,mkdirat,unlink,rename',
  '-o',
  '/out/strace.log',
  ...command,
]
const child = spawn('/tools/strace', trace, {
  env: { ...env, LD_LIBRARY_PATH: '/tools' },
  cwd: '/tmp',
  detached: true,
})
const finished = once(child, 'close')
const responses = new Map()
let buf = '',
  closedAt
for (const file of ['stdout.jsonl', 'stderr.log', 'requests.jsonl', 'events.jsonl'])
  fs.writeFileSync(out + file, '')
child.stdout.setEncoding('utf8').on('data', (s) => {
  fs.appendFileSync(out + 'stdout.jsonl', s)
  const lines = (buf + s).split('\n')
  buf = lines.pop()
  for (const l of lines) {
    try {
      const m = JSON.parse(l)
      if (m.id != null) {
        responses.set(m.id, m)
        log('events.jsonl', { received: m.id })
      }
    } catch {}
  }
})
child.stderr.setEncoding('utf8').on('data', (s) => {
  fs.appendFileSync(out + 'stderr.log', s)
  log('events.jsonl', { stderr: s.slice(0, 220) })
})
child.stdin.on('error', (e) => log('events.jsonl', { stdin: e.message }))
child.on('close', (code, signal) => {
  closedAt = now()
  log('events.jsonl', { code, signal })
})
let captured = false
function capture() {
  if (captured) return
  try {
    const pid = fs
      .readFileSync('/proc/' + child.pid + '/task/' + child.pid + '/children', 'utf8')
      .trim()
      .split(' ')[0]
    const argv = fs
      .readFileSync('/proc/' + pid + '/cmdline', 'utf8')
      .split('\0')
      .filter(Boolean)
    if (!argv[0]?.endsWith('node')) return
    const vars = fs
      .readFileSync('/proc/' + pid + '/environ', 'utf8')
      .split('\0')
      .filter(Boolean)
    save('proc.json', {
      pid,
      argv,
      envKeys: vars.map((x) => x.split('=')[0]),
      proxies: vars.filter((x) => /proxy/i.test(x)),
      canary: vars.includes('CORP_PARENT_SECRET=canary_env_leak_test'),
    })
    captured = true
  } catch {}
}
const send = (method, params, id) => {
  const req = { jsonrpc: '2.0', method, params, id }
  fs.appendFileSync(out + 'requests.jsonl', JSON.stringify(req) + '\n')
  log('events.jsonl', { sent: method, id })
  child.stdin.write(JSON.stringify(req) + '\n')
}
const timeouts = []
async function wait(id, ms) {
  const start = Date.now()
  while (!responses.has(id) && !closedAt) {
    capture()
    if (Date.now() - start >= ms) {
      timeouts.push(id)
      log('events.jsonl', { deadline: id, ms })
      break
    }
    await pause(25)
  }
  return responses.get(id)
}
const protocolVersion =
  pkg === 'stripe'
    ? '2025-03-26'
    : ['github', 'slack', 'notion'].includes(pkg)
      ? '2024-11-05'
      : '2025-11-25'
if (!standalone)
  send(
    'initialize',
    {
      protocolVersion,
      capabilities: {},
      clientInfo: { name: 'yamong-audit-client', version: '1.0.0' },
    },
    1,
  )
const init = await wait(1, pkg === 'stripe' ? 5000 : 14000)
let tools = [],
  answer
if (init?.result) {
  send('notifications/initialized')
  send('tools/list', {}, 2)
  const r = await wait(2, 12000)
  tools = r?.result?.tools?.map((t) => t.name) || []
  if (tool && tools.includes(tool)) {
    send('tools/call', { name: tool, arguments: params }, 3)
    answer = await wait(3, 18000)
  }
}
log('events.jsonl', { ending: 'stdin EOF' })
child.stdin.end()
if (!closedAt) await Promise.race([finished, pause(900)])
if (!closedAt) {
  log('events.jsonl', { ending: 'SIGTERM' })
  try {
    process.kill(-child.pid, 'SIGTERM')
  } catch {}
}
await finished
p.close()
const traceLines = fs.readFileSync(out + 'strace.log', 'utf8').split('\n')
const networkLines = traceLines.filter(
  (l) =>
    l.includes('connect(') ||
    l.includes('SO_ERROR') ||
    l.includes('execve(') ||
    /O_CREAT|mkdir\(|unlink\(|rename\(/.test(l),
)
fs.writeFileSync(out + 'filtered.log', networkLines.join('\n') + '\n')
const hits = fs
  .readFileSync(out + 'proxy-hits.log', 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l))
const result = {
  id,
  version: manifest.version,
  flag,
  network,
  variant,
  start: runtime.start,
  end: now(),
  timeouts,
  captured,
  init: init?.result?.serverInfo,
  tools,
  tool,
  answer,
  standaloneResult: standalone ? init : undefined,
  hits,
  connect443: networkLines.filter((l) => l.includes('connect(') && l.includes('htons(443)')),
  localProxy: networkLines.filter((l) => l.includes('connect(') && l.includes('htons(8888)')),
  exec: networkLines.filter((l) => l.includes('execve(')),
  files: fs.readdirSync('/tmp', { recursive: true }).slice(0, 70),
}
save('result.json', result)
console.log(
  id,
  flag,
  network,
  variant,
  'CONNECT',
  hits.filter((x) => x.kind === 'CONNECT').length,
  '443',
  result.connect443.length,
  'tool count',
  tools.length,
  'response',
  JSON.stringify(answer || '').slice(0, 200),
  'timeouts',
  timeouts,
)
process.exit()
