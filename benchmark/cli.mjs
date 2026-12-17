import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'

export const scanner = fileURLToPath(new URL('../scanner/check-mcp-posture.mjs', import.meta.url))
const rss = fileURLToPath(new URL('./rss.cjs', import.meta.url))

export function isolated(work) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-bench-'))
  try {
    return work(fs.realpathSync(dir))
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

// Always start the real CLI without a shell, inherited launch flags, proxy
// settings or user configuration. Never relay a child's output on failure.
export function invoke(cwd, args, measure = false) {
  const env = { HOME: cwd, USERPROFILE: cwd, TMPDIR: cwd, TEMP: cwd, TMP: cwd }
  if (process.platform === 'win32') env.SystemRoot = process.env.SystemRoot
  const command = measure ? ['--require', rss, scanner, ...args] : [scanner, ...args]
  const started = performance.now()
  const child = spawnSync(process.execPath, command, {
    cwd, env, encoding: 'utf8', timeout: 30_000, maxBuffer: 2 * 1024 * 1024,
    stdio: measure ? ['ignore', 'pipe', 'pipe', 'pipe'] : ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
  const elapsedMs = performance.now() - started
  if (child.error || child.signal || ![0, 1, 2].includes(child.status)) throw new Error('Scanner process failed')
  return {
    stdout: child.stdout, stderr: child.stderr, exit: child.status, elapsedMs,
    peakRssKiB: measure ? Number(child.output[3]) : undefined,
  }
}

export function parse(text) {
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('Invalid JSON')
  }
}
