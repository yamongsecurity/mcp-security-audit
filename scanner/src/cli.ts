#!/usr/bin/env node
import fs from 'node:fs'
import os from 'node:os'
import { pathToFileURL } from 'node:url'
import {
  discoverWorkspaceConfigs, errorCode, locations, readLocal, reportError, resolveLocalPath, sharedSettingsSources,
  type Input,
} from './inputs'
import { inspect } from './inspect'
import { finish, render, type Scan } from './report'

export { locations, parseConfig } from './inputs'
export { inspect } from './inspect'

const usage =
  'Usage: node scanner/check-mcp-posture.mjs [--path FILE] [--workspace DIR] [--require-proxy] [--json] [--help]'
const help = [
  usage,
  '',
  'Read local MCP settings without starting servers or sending network requests.',
  'With no paths, check user, managed and current project settings.',
  '  --path FILE       Inspect a local JSON or JSONC file. Repeat for more files.',
  '  --workspace DIR   Search for project configs up to five levels deep.',
  '  --require-proxy   Warn about missing proxy settings on selected launchers.',
  '  --json            Print a machine-readable report with redacted values.',
  '',
  'Exit codes: 0 no HIGH findings, 1 HIGH findings, 2 usage or input errors.',
  'Check coverage.status and the server count. Exit 0 alone does not guarantee full coverage.',
].join('\n')

function main(argv: string[]) {
  const json = argv.includes('--json')
  const requireProxy = argv.includes('--require-proxy')
  const custom: Input[] = []
  const workspaces = []
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--json' || argv[i] === '--require-proxy') continue
    if (argv[i] === '--help' || argv[i] === '-h') {
      console.log(help)
      return
    }
    if (argv[i] === '--path' && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      custom.push(['Custom #' + (custom.length + 1), argv[++i]])
      continue
    }
    if (argv[i] === '--workspace' && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      workspaces.push(argv[++i])
      continue
    }
    console.error(json ? JSON.stringify({ error: usage }) : usage)
    process.exitCode = 2
    return
  }

  const scan: Scan = {
    files: 0, servers: 0, counts: { HIGH: 0, WARN: 0, INFO: 0 }, findings: [], errors: [],
    coverage: { empty: [], unsupported: [], limits: [] },
  }
  const paths: Input[] = []

  const automatic = !custom.length && !workspaces.length
  if (!automatic) {
    paths.push(...custom)
    for (let w = 0; w < workspaces.length; w++) {
      const source = 'Workspace #' + (w + 1)
      const onError = (error: unknown) => scan.errors.push(reportError(source, error))
      try {
        const { found, limits } = discoverWorkspaceConfigs(workspaces[w], onError)
        found.forEach((file, i) => paths.push([source + ' file #' + (i + 1), file]))
        for (const code of limits) scan.coverage.limits.push({ source, code })
      } catch (error) {
        onError(error)
      }
    }
  } else {
    paths.push(...locations(process.platform, os.homedir(), process.cwd(), process.env))
  }

  const seen = new Set<string>()
  for (const [source, file] of paths) {
    try {
      const full = resolveLocalPath(file)
      if (seen.has(full)) continue
      seen.add(full)
      const result = inspect(readLocal(full), source, process.env, os.homedir(), { requireProxy })
      if (automatic && sharedSettingsSources.has(source) && !result.matchedContainer) {
        continue
      }
      scan.files++
      if (!result.matchedContainer) scan.coverage.unsupported.push(source)
      else if (!result.servers && !result.invalid) scan.coverage.empty.push(source)
      scan.servers += result.servers
      if (result.invalid)
        scan.errors.push({ source, code: 'INVALID_ENTRY', message: 'Some server entries have an invalid shape.' })
      for (const f of result.findings) {
        scan.counts[f.severity]++
        scan.findings.push(f)
      }
    } catch (e) {
      if (automatic && ['ENOENT', 'ENOTDIR'].includes(errorCode(e))) continue
      scan.errors.push(reportError(source, e))
    }
  }
  const report = finish(scan)
  console.log(json ? JSON.stringify(report, null, 2) : render(report))
  process.exitCode = scan.errors.length ? 2 : scan.counts.HIGH ? 1 : 0
}
function isEntryPoint() {
  const meta = import.meta
  if ('main' in meta && typeof meta.main === 'boolean') return meta.main
  const entry = process.argv[1]
  if (!entry) return false
  // Older Node versions resolve the module URL but leave symlinks in argv[1].
  if (pathToFileURL(entry).href === import.meta.url) return true
  try {
    return pathToFileURL(fs.realpathSync(entry)).href === import.meta.url
  } catch {
    return false
  }
}

if (isEntryPoint()) {
  try {
    main(process.argv.slice(2))
  } catch {
    console.error('Unable to inspect local configuration.')
    process.exitCode = 2
  }
}
