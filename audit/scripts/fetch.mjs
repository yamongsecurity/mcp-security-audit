import fetch from '/pkg/node_modules/node-fetch/src/index.js'
const r = await fetch('https://fixture.test/health')
console.log(JSON.stringify({ id: 1, status: r.status, body: await r.text() }))
