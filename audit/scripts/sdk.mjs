import readline from 'node:readline'
const [line, mode] = process.argv.slice(2)
const sse = mode === 'sse'
const sdk =
  line === 'client'
    ? await import('@modelcontextprotocol/client')
    : sse
      ? await import('@modelcontextprotocol/sdk/client/sse.js')
      : await import('@modelcontextprotocol/sdk/client/streamableHttp.js')
const Transport = sse ? sdk.SSEClientTransport : sdk.StreamableHTTPClientTransport
const url = process.env.DOCS_URL
  ? new URL(process.env.DOCS_URL)
  : process.env.FIXTURE_URL
    ? new URL(process.env.FIXTURE_URL)
    : new URL(sse ? 'https://mcp.context7.com/sse' : 'https://mcp.stripe.com/')
const t = new Transport(
  url,
  sse || process.env.DOCS_URL
    ? {}
    : { requestInit: { headers: { Authorization: 'Bearer ' + process.env.STRIPE_SECRET_KEY } } },
)
t.onmessage = (m) => console.log(JSON.stringify(m))
t.onerror = (e) => console.error('transport error', e)
try {
  const input = readline.createInterface({ input: process.stdin })
  for await (const msg of input) {
    if (JSON.parse(msg).method === 'initialize') {
      console.error('starting', Transport.name, url.href)
      await t.start()
    }
    console.error('send', JSON.parse(msg).method)
    await t.send(JSON.parse(msg))
  }
} catch (e) {
  console.error('caught', e)
  process.exitCode = 1
} finally {
  await t.close().catch(console.error)
  process.exit(process.exitCode || 0)
}
