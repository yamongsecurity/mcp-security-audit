// Supplemental observations only. No replacement of fetch, dispatcher or agent.
const dc = require('node:diagnostics_channel')
function record(data) {
  console.error('OBS ' + JSON.stringify({ utc: new Date().toISOString(), ...data }))
}
for (const phase of ['create', 'headers', 'error'])
  dc.subscribe('undici:request:' + phase, ({ request: r, response: s, error: e }) =>
    record({
      phase,
      lib: 'undici',
      method: r.method,
      origin: r.origin,
      path: r.path.split('?')[0],
      status: s?.statusCode,
      error: e?.code,
      ...(phase === 'create'
        ? {
            stack: new Error().stack
              .split('\n')
              .slice(2, 16)
              .map((x) => x.slice(0, 220)),
          }
        : {}),
    }),
  )
dc.subscribe('http.client.response.finish', ({ request: r, response: s }) =>
  record({
    phase: 'response',
    lib: 'http',
    host: r.host,
    path: r.path?.split('?')[0],
    status: s.statusCode,
  }),
)
