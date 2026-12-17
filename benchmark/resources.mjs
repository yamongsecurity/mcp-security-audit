import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { isolated, invoke, parse } from './cli.mjs'

function distribution(values) {
  const sorted = values.sort((a, b) => a - b)
  const percentile = fraction => Number(sorted[Math.ceil(fraction * sorted.length) - 1].toFixed(2))
  return { p50: percentile(0.50), p95: percentile(0.95), max: percentile(1) }
}

function sample(dir, servers) {
  const mcpServers = {}
  for (let i = 0; i < servers; i++) {
    mcpServers['server-' + i] = {
      command: 'node', args: ['./server.mjs'], ...(i % 2 === 0 && { autoApprove: ['read'] }),
    }
  }
  const input = JSON.stringify({ mcpServers })
  fs.writeFileSync(path.join(dir, 'config.json'), input)
  const warnings = Math.ceil(servers / 2)
  const warmups = 2
  const times = []
  const rss = []
  for (let i = -warmups; i < 20; i++) {
    const child = invoke(dir, ['--path', 'config.json', '--json'], true)
    const report = parse(child.stdout)
    if (child.exit !== 0 || child.stderr || !Number.isFinite(child.peakRssKiB) || child.peakRssKiB <= 0 ||
      report.schemaVersion !== 1 || report.coverage.status !== 'COMPLETE' || report.errors.length ||
      report.servers !== servers || report.findings.length !== warnings ||
      !report.findings.every(f => f.rule === 'AUTO_APPROVE' && f.severity === 'WARN'))
      throw new Error('Invalid scanner result or resource measurement')
    if (i >= 0) {
      times.push(child.elapsedMs)
      rss.push(child.peakRssKiB)
    }
  }
  return {
    servers, inputBytes: Buffer.byteLength(input), warnings, warmups, samples: times.length,
    wallMs: distribution(times), peakChildRssKiB: distribution(rss),
  }
}

export function measureResources() {
  return {
    environment: {
      node: process.version, platform: process.platform, arch: process.arch,
      kernel: os.release(), cpu: os.cpus()[0]?.model ?? null,
    },
    results: isolated(dir => [sample(dir, 1), sample(dir, 1000)]),
  }
}
