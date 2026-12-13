// Emit only socket events and CONNECT metadata. Never publish original session logs.
import fs from 'node:fs'
import path from 'node:path'
const root = process.argv[2]
if (!root) throw Error('Supply the replay runs directory')
for (const run of fs.readdirSync(root).sort()) {
  const lines = (file) =>
    fs
      .readFileSync(path.join(root, run, file), 'utf8')
      .split('\n')
      .filter(Boolean)
  const trace = lines('strace.log')
  const sockets = []
  for (const [i, line] of trace.entries()) {
    const connect = line.match(
      /^\d+\s+([\d.]+) connect\((\d+)<TCP:.*htons\((443|8888)\).*inet_addr\("([\d.]+)"\).* (EINPROGRESS|ENETUNREACH)/,
    )
    if (connect) {
      const [, time, fd, port, ip, status] = connect
      sockets.push({ time, fd, port, ip, status })
    } else if (line.includes('SO_ERROR')) {
      const m = line.match(/^\d+\s+([\d.]+) getsockopt\((\d+)<TCP:.*->([\d.]+):(443|8888)\]/)
      if (!m) throw Error('Unknown socket format in ' + run)
      const [, time, fd, ip, port] = m
      const resumed = line.includes('<unfinished')
        ? trace
            .slice(i + 1)
            .find(
              (s) => s.startsWith(line.split(' ')[0] + ' ') && s.includes('getsockopt resumed>'),
            )
        : line
      if (!resumed || !resumed.includes('[0], [4]) = 0'))
        throw Error('Check socket result in ' + run)
      sockets.push({ time, fd, port, ip, status: 'SO_ERROR=0' })
    }
  }
  const proxy = lines('proxy-hits.log')
    .map(JSON.parse)
    .filter((e) => e.kind === 'CONNECT')
    .map(({ ts, target }) => ({ ts, target }))
  console.log(JSON.stringify({ run, sockets, proxy }))
}
