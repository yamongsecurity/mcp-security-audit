import https from 'node:https'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
export async function serve() {
  const cert = '/tmp/fixture.pem',
    key = '/tmp/fixture.key'
  execFileSync(
    'openssl',
    [
      'req',
      '-new',
      '-x509',
      '-nodes',
      '-newkey',
      'ec',
      '-pkeyopt',
      'ec_paramgen_curve:prime256v1',
      '-subj',
      '/CN=fixture.test',
      '-addext',
      'subjectAltName=DNS:fixture.test',
      '-days',
      '1',
      '-keyout',
      key,
      '-out',
      cert,
    ],
    { stdio: 'ignore' },
  )
  let stream
  const server = https.createServer(
    { cert: fs.readFileSync(cert), key: fs.readFileSync(key) },
    async (req, res) => {
      let text = ''
      for await (const chunk of req) text += chunk
      const message = text ? JSON.parse(text) : {}
      const { id, method } = message
      fs.appendFileSync(
        '/out/origin.jsonl',
        JSON.stringify({
          ts: new Date().toISOString(),
          verb: req.method,
          path: req.url,
          from: req.socket.remotePort,
          message,
        }) + '\n',
      )
      if (req.url === '/health') {
        res.writeHead(200)
        res.end('health-ok')
        return
      }
      if (req.url === '/sse' && req.method === 'GET') {
        stream = res
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
        res.write('event: endpoint\ndata: /messages\n\n')
        return
      }
      if (req.method !== 'POST') {
        res.writeHead(405)
        res.end()
        return
      }
      if (id == null) {
        res.writeHead(202)
        res.end()
        return
      }
      const result =
        method === 'initialize'
          ? {
              protocolVersion: '2025-11-25',
              capabilities: { tools: {} },
              serverInfo: { name: 'isolated-fixture', version: '1.0.0' },
            }
          : method === 'tools/list'
            ? {
                tools: [
                  {
                    name: 'echo',
                    description: 'test',
                    inputSchema: { type: 'object', properties: {} },
                  },
                ],
              }
            : { content: [{ type: 'text', text: 'fixture-ok' }] }
      const json = JSON.stringify({ jsonrpc: '2.0', id, result })
      if (req.url === '/messages') {
        res.writeHead(202)
        res.end()
        stream.write('event: message\ndata: ' + json + '\n\n')
        return
      }
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(json)
    },
  )
  server.listen(443, '127.0.0.2')
  await once(server, 'listening')
  return cert
}
