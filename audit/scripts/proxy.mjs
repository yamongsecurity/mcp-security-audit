import net from 'node:net'
import http from 'node:http'
import fs from 'node:fs'
import { once } from 'node:events'
const allowed = new Set([
  'docs.mcp.cloudflare.com',
  'fixture.test',
  'api.github.com',
  'slack.com',
  'mcp.stripe.com',
  'api.notion.com',
  'context7.com',
  'mcp.context7.com',
  'api.supabase.com',
  'supabase.com',
  'sentry.io',
  'api.firecrawl.dev',
  'release-registry.services.sentry.io',
])
const path = '/link/gateway.sock'
const now = () => new Date().toISOString()
function forward(a, b) {
  a.on('error', () => b.destroy())
  b.on('error', () => a.destroy())
  a.pipe(b)
  b.pipe(a)
}
function server(log) {
  const s = http.createServer((req, res) => {
    log({ kind: 'HTTP', method: req.method, host: req.headers.host })
    res.writeHead(405)
    res.end()
  })
  s.on('connect', (req, c, head) => {
    const target = req.url
    log({ kind: 'CONNECT', target })
    c.on('error', () => {})
    if (target === 'control.invalid:443') return c.end('HTTP/1.1 200 OK\r\n\r\n')
    const [host, port] = target.split(':')
    if (!allowed.has(host) || port !== '443') {
      log({ kind: 'denied', target })
      return c.end('HTTP/1.1 403 Forbidden\r\n\r\n')
    }
    const upstream = net.connect(+port, host, () => {
      log({ kind: 'upstream', target, ip: upstream.remoteAddress, port: upstream.remotePort })
      c.write('HTTP/1.1 200 Connection Established\r\n\r\n')
      if (head.length) upstream.write(head)
      forward(c, upstream)
    })
    upstream.on('error', (e) => {
      log({ kind: 'error', target, error: e.message })
      c.end('HTTP/1.1 502 Bad Gateway\r\n\r\n')
    })
  })
  return s
}
if (process.argv[2] === 'gateway') {
  const s = server((x) => console.log(JSON.stringify({ ts: now(), ...x })))
  s.listen(path)
  await once(s, 'listening')
}
export async function proxy(closed) {
  let phase = 'control'
  const log = (x) =>
    fs.appendFileSync(
      '/out/' + (phase === 'control' ? 'self-check' : 'proxy-hits') + '.log',
      JSON.stringify({ ts: now(), ...x }) + '\n',
    )
  const s = closed
    ? net.createServer((c) => {
        const sock = net.connect(path)
        let hdr = ''
        const inspect = (chunk) => {
          hdr += chunk.toString('latin1')
          if (hdr.includes('\r\n')) {
            c.off('data', inspect)
            const [kind, target] = hdr.split(' ')
            log({ kind, target })
          }
        }
        c.on('data', inspect)
        forward(c, sock)
      })
    : server(log)
  s.listen(8888, '127.0.0.1')
  await once(s, 'listening')
  const r = http.request({
    host: '127.0.0.1',
    port: 8888,
    method: 'CONNECT',
    path: 'control.invalid:443',
  })
  r.end()
  const [resp, socket] = await once(r, 'connect')
  socket.destroy()
  if (resp.statusCode !== 200) throw Error('failed self-check')
  log({ kind: 'control-response', status: resp.statusCode })
  fs.writeFileSync('/out/proxy-hits.log', '')
  phase = 'test'
  return s
}
