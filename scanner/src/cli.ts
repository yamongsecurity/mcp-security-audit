#!/usr/bin/env node
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { Capture, newBaseline, parseBaseline, serialize } from './baseline'
import { compare, incomplete, parsePolicy, type Policy } from './comparison'
import {
  automaticInputs, discoverWorkspaceConfigs, errorCode, explicitInput, noSettings, readLocal, reportError,
  inputError, readLocalJson, repositoryLines, resolveLocalPath,
  type Input,
} from './inputs'
import { inspect } from './inspect'
import { importLayout } from './profiles'
import { clientInfo } from './client-info'
import { clients, discoveryMode, type Client } from './clients'
import { exitCode, finish, render, statusOf, type Scan } from './report'
import { sarif } from './sarif'
import { advisorySnapshot, lockPackages, type SupplyInputs } from './supply-chain'
import { inspectToolLists, maxLists } from './tool-lists'

export { advisorySnapshot }

export { locations, parseConfig } from './inputs'
export { inspect } from './inspect'

const usage =
  'Usage: node scanner/check-mcp-posture.mjs [--list-clients | --client-info ID] [--client ID --path FILE] [--path FILE] [--workspace DIR] [--require-proxy] [--inventory] [--emit-baseline | --baseline FILE [--policy FILE]] [--supply-chain [--lockfile FILE]] [--json | --sarif [--repository-root DIR]] [--help]\n' +
  '       node scanner/check-mcp-posture.mjs --tools-list FILE [--tools-list FILE ... | --previous-tools-list FILE] [--json | --sarif [--repository-root DIR]]'
const help = [
  usage,
  '',
  'Read local MCP settings without starting servers or sending network requests.',
  'With no paths, check user, managed and current project settings.',
  'This includes local JSON files named by LLAMA_ARG_MCP_SERVERS_CONFIG and LLAMA_ARG_UI_CONFIG_FILE.',
  'Prepared exports in ~/.mcp-security-audit/clients/ or ./.mcp-security-audit/clients/ use ID.json.',
  '  --list-clients    Show client IDs and modes (auto, shared project file, export).',
  '  --client-info ID  Show input instructions and limits for one profile without scanning.',
  '                    Use alone. Try --client-info cherry-studio.',
  '  --client ID       Use the selected configuration layout for one --path file.',
  '  --path FILE       Inspect JSON, JSONC, TOML or YAML. Repeat for more files without --client.',
  '  --workspace DIR   Search for project configs up to five levels deep.',
  '  --require-proxy   Warn when selected Node tools or custom Node launches lack HTTP(S)_PROXY.',
  '                    Direct Python scripts are outside this check. No network routes are tested.',
  '  --inventory       List all recognized servers, including those without findings.',
  '  --tools-list FILE  Review a saved tools/list JSON response instead of scanning settings.',
  '                    Repeat for up to ' + maxLists + ' lists to review name collisions. No servers are contacted.',
  '  --previous-tools-list FILE  Compare one current list with a trusted copy from the same server and scope.',
  '  --emit-baseline   Print a private baseline for one --path or --workspace to stdout.',
  '  --baseline FILE   Compare one --path or --workspace with a saved baseline.',
  '                    Keep the same client profile. Older exports can lack permission data.',
  '  --policy FILE     Apply comparison severities and expiring exceptions. Requires --baseline.',
  '  --supply-chain    Check selected npm and PyPI versions against bundled advisories.',
  '  --lockfile FILE   Compare npm package-lock v2/v3 evidence. Requires --supply-chain and one --path.',
  '  --json            Print a versioned JSON report with redacted values.',
  '  --sarif           Print SARIF 2.1.0 with logical locations. Excludes --json and --inventory.',
  '  --repository-root DIR  Include relative paths and lines. Requires --sarif and explicit inputs.',
  '',
  'Exit codes: 0 no HIGH findings, 1 HIGH findings, 2 usage or input errors.',
  'Check coverage.status and the server count. Exit 0 alone does not guarantee full coverage.',
].join('\n')

function usageError(json: boolean) {
  console.error(json ? JSON.stringify({ error: usage }) : usage)
  process.exitCode = 2
}

function main(argv: string[]) {
  if (argv.length === 1 && argv[0] === '--list-clients') {
    for (const c of clients) console.log([c.id, c.name, discoveryMode(c)].join('\t'))
    return
  }
  if (argv.includes('--client-info')) {
    const profile = argv[0] === '--client-info' && argv.length === 2 && clients.find(c => c.id === argv[1])
    if (!profile) return usageError(argv.includes('--json'))
    console.log(clientInfo(profile, process.platform))
    return
  }
  let client: Client | undefined
  const json = argv.includes('--json')
  const requireProxy = argv.includes('--require-proxy')
  const inventory = argv.includes('--inventory')
  const supplyChain = argv.includes('--supply-chain')
  const emit = argv.includes('--emit-baseline')
  let baseline: string | undefined
  let policyFile: string | undefined
  let lockfile: string | undefined
  let root: string | undefined
  const asSarif = argv.includes('--sarif')
  if (asSarif && (json || inventory)) return usageError(json)
  const custom: Input[] = []
  const workspaces = []
  const toolFiles: string[] = []
  let previousTools: string | undefined
  for (let i = 0; i < argv.length; i++) {
    if (['--json', '--sarif', '--require-proxy', '--inventory', '--supply-chain', '--emit-baseline'].includes(argv[i])) continue
    if (argv[i] === '--baseline' && !baseline && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      baseline = argv[++i]
      continue
    }
    if (argv[i] === '--policy' && !policyFile && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      policyFile = argv[++i]
      continue
    }
    if (argv[i] === '--repository-root' && !root && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      root = argv[++i]
      continue
    }
    if (argv[i] === '--lockfile' && !lockfile && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      lockfile = argv[++i]
      continue
    }
    if (argv[i] === '--help' || argv[i] === '-h') {
      console.log(help)
      return
    }
    if (argv[i] === '--client' && !client) {
      const id = argv[++i]
      client = clients.find(c => c.id === id)
      if (!client) return usageError(json)
      continue
    }
    if (argv[i] === '--path' && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      custom.push(explicitInput('Custom #' + (custom.length + 1), argv[++i]))
      continue
    }
    if (argv[i] === '--tools-list' && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      toolFiles.push(argv[++i])
      continue
    }
    if (argv[i] === '--previous-tools-list' && !previousTools && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      previousTools = argv[++i]
      continue
    }
    if (argv[i] === '--workspace' && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      workspaces.push(argv[++i])
      continue
    }
    return usageError(json)
  }

  if (client) {
    if (custom.length !== 1 || workspaces.length) return usageError(json)
    custom[0].origin.client = client.name
    custom[0].layout = client.layout
    custom[0].allowImport = true
  }
  if (previousTools && toolFiles.length !== 1) return usageError(json)
  if (toolFiles.length && (toolFiles.length > maxLists || custom.length || workspaces.length || requireProxy ||
    inventory || supplyChain || lockfile || baseline || emit || policyFile)) return usageError(json)
  const automatic = !custom.length && !workspaces.length && !toolFiles.length
  if ((emit || baseline) && custom.length + workspaces.length !== 1) return usageError(json)
  if (emit && (baseline || json || asSarif || inventory || supplyChain || requireProxy)) return usageError(json)
  if (policyFile && !baseline) return usageError(json)
  if (root && (!asSarif || automatic)) return usageError(json)
  if (lockfile && (!supplyChain || custom.length !== 1 || workspaces.length)) return usageError(json)
  const scan: Scan = {
    files: 0, servers: 0, counts: { HIGH: 0, WARN: 0, INFO: 0 }, findings: [], causes: [], errors: [],
    coverage: { empty: [], unsupported: [], limits: [] },
  }
  if (inventory) scan.inventory = []
  if (baseline) scan.comparison = incomplete()
  if (toolFiles.length) scan.toolLists = { tools: 0, ...(previousTools && { comparison: { status: 'INCOMPLETE' } }) }
  let lines
  if (root) {
    try {
      lines = repositoryLines(root)
    } catch (error) {
      scan.errors.push(reportError('Repository', error))
      return output(scan, json, asSarif)
    }
  }
  if (scan.toolLists) {
    inspectToolLists(scan, scan.toolLists, toolFiles, previousTools, lines)
    return output(scan, json, asSarif)
  }
  let capture: Capture | undefined
  let policy: Policy = { rules: {}, exceptions: new Map() }
  const scope = custom.length ? 'file' : 'workspace'
  if (emit) capture = new Capture(newBaseline(scope))
  if (baseline) {
    try {
      capture = new Capture(parseBaseline(readLocalJson(baseline, lines), scope))
    } catch (error) {
      scan.errors.push(reportError('Baseline', error))
    }
    if (policyFile) {
      try {
        policy = parsePolicy(readLocalJson(policyFile, lines))
      } catch (error) {
        scan.errors.push(reportError('Policy', error))
      }
    }
  }
  let supply: SupplyInputs | undefined
  if (supplyChain) {
    const snapshot = advisorySnapshot()
    supply = { snapshot, lines }
    scan.supplyChain = { snapshot, entries: [] }
    if (snapshot.status === 'INVALID')
      scan.errors.push({
        source: 'Advisories', code: 'INVALID_SNAPSHOT',
        message: 'Advisory digest or date check failed. Verify the scanner and system clock.',
      })
    if (lockfile) {
      try {
        supply.lock = lockPackages(lockfile, lines)
      } catch (e) {
        supply.lock = null
        scan.errors.push(reportError('Lockfile', e))
      }
    }
  }
  const paths: Input[] = []

  if (!automatic) {
    paths.push(...custom)
    for (let w = 0; w < workspaces.length; w++) {
      const source = 'Workspace #' + (w + 1)
      const onError = (error: unknown) => scan.errors.push(reportError(source, error))
      try {
        const { found, limits } = discoverWorkspaceConfigs(workspaces[w], onError, lines, Boolean(capture))
        found.forEach((input, i) => paths.push({ ...input, source: source + ' file #' + (i + 1) }))
        for (const code of limits) scan.coverage.limits.push({ source, code })
      } catch (error) {
        onError(error)
      }
    }
  } else {
    paths.push(...automaticInputs(process.platform, os.homedir(), process.cwd(), process.env, error => scan.errors.push(error)))
  }

  // A client can leave its own file blank. A path the operator named or prepared keeps its format's result.
  const named = new Set(paths.filter(input => input.configuredJson).map(input => path.resolve(input.file)))
  const seen = new Set<string>()
  for (const { source, file, origin, shared, layout, allowImport, configuredJson } of paths) {
    let full: string | undefined
    try {
      full = resolveLocalPath(file)
      if (seen.has(full)) continue
      const doc = configuredJson ? readLocalJson(full)
        : readLocal(full, lines, automatic && !allowImport && !named.has(full))
      if (doc === noSettings) {
        if (!shared) {
          seen.add(full)
          scan.files++
          scan.coverage.empty.push(source)
        }
        continue
      }
      const relative = capture && workspaces.length
        ? path.relative(resolveLocalPath(workspaces[0]), full).split(path.sep).join('/') : ''
      const result = inspect(doc, source, process.env, os.homedir(), {
        requireProxy, inventory, origin, supplyChain: supply, lines, causes: scan.causes,
        layout: allowImport ? importLayout(doc, layout) : layout,
        observe: capture && (entry => {
          try {
            capture?.record(entry, relative)
          } catch (error) {
            // Retain ordinary findings even if permission comparison is unavailable.
            scan.errors.push(reportError(source, error))
            capture = undefined
          }
        }),
      })
      if (shared && !result.matchedContainer) {
        continue
      }
      seen.add(full)
      scan.files++
      if (result.incomplete) {
        const message = result.incomplete === 'UNRESOLVED_REFERENCE'
          ? 'Flowise references a registered MCP server. Inspect its connection settings separately.'
          : 'Langflow has masked values. Inspect the original private MCP configuration.'
        scan.errors.push({ source, code: result.incomplete, message })
      } else if (!result.matchedContainer) scan.coverage.unsupported.push(source)
      else if (!result.servers && !result.invalid) scan.coverage.empty.push(source)
      scan.servers += result.servers
      if (result.entries) for (const entry of result.entries) scan.supplyChain?.entries.push(entry)
      if (result.inventory) for (const entry of result.inventory) scan.inventory?.push(entry)
      if (result.invalid)
        scan.errors.push({ source, code: 'INVALID_ENTRY', message: 'Some server entries have an invalid shape.' })
      for (const f of result.findings) {
        scan.counts[f.severity]++
        scan.findings.push(f)
      }
    } catch (e) {
      if (automatic && !configuredJson && ['ENOENT', 'ENOTDIR'].includes(errorCode(e))) continue
      if (full) seen.add(full)
      scan.errors.push(reportError(source, e, shared))
    }
  }
  if (emit || baseline) {
    try {
      const status = statusOf(scan)
      if (!scan.errors.length) {
        if (!capture || (status !== 'COMPLETE' && status !== 'NO_SERVERS')) inputError('INCOMPLETE_COMPARISON')
        if (emit) {
          console.log(serialize(capture.baseline, capture.current))
          if (scan.counts.HIGH) {
            console.error('Baseline includes servers with HIGH findings. Review the configuration before trusting it.')
            process.exitCode = 1
          }
          return
        }
        scan.comparison = compare(scan, capture.baseline, capture.current, policy)
      }
    } catch (error) {
      scan.errors.push(reportError('Comparison', error))
    }
    if (emit) {
      for (const e of scan.errors) console.error(e.source + ' | ' + e.message)
      process.exitCode = 2
      return
    }
  }
  output(scan, json, asSarif)
}

function output(scan: Scan, json: boolean, asSarif: boolean) {
  const report = finish(scan)
  if (json || asSarif) console.log(JSON.stringify(asSarif ? sarif(report) : report, null, 2))
  else console.log(render(report))
  process.exitCode = exitCode(report)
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
