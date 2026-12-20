import type { Comparison } from './comparison'
import type { ScanError, WalkLimit } from './inputs'
import type { InventoryEntry } from './inventory'
import type { Finding, Severity } from './model'
import type { SupplyEntry, SupplyInputs } from './supply-chain'
import type { ToolLists } from './tool-lists'
import { rankPriorities, type Cause } from './priorities'

const statuses = {
  COMPLETE: 'Inspected all recognized entries in scope.',
  NO_SERVERS: 'Recognized MCP settings, but the server lists were empty.',
  NO_INPUTS: 'No configurations found. Check the working directory or pass --path or --workspace.',
  UNSUPPORTED: 'No recognized MCP server list. Check the input format.',
  PARTIAL: 'Some inputs or directories could not be fully inspected.',
  ERROR: 'Input errors prevented inspection of any valid server list.',
}

export interface Scan {
  files: number
  servers: number
  counts: Record<Severity, number>
  findings: Finding[]
  causes: Cause[]
  inventory?: InventoryEntry[]
  toolLists?: ToolLists
  comparison?: Comparison
  supplyChain?: { snapshot: SupplyInputs['snapshot'], entries: SupplyEntry[] }
  errors: ScanError[]
  coverage: {
    empty: string[]
    unsupported: string[]
    limits: { source: string, code: WalkLimit }[]
  }
}

// Coverage and severity are independent. A partial scan may still find HIGH risks.
export function statusOf({ servers, errors, coverage, toolLists, files }: Scan): keyof typeof statuses {
  // A complete list may contain no tools and never implies a configured server.
  if (toolLists) return errors.length ? (files ? 'PARTIAL' : 'ERROR') : 'COMPLETE'
  const inspected = servers > 0 || coverage.empty.length > 0
  if (errors.length) return inspected ? 'PARTIAL' : 'ERROR'
  if (coverage.limits.length) return 'PARTIAL'
  if (coverage.unsupported.length) return inspected ? 'PARTIAL' : 'UNSUPPORTED'
  if (servers) return 'COMPLETE'
  return inspected ? 'NO_SERVERS' : 'NO_INPUTS'
}

export function finish(scan: Scan) {
  const { causes, ...fields } = scan
  const priorities = rankPriorities(causes, scan.findings)
  return { schemaVersion: 1 as const, ...fields, ...(priorities.length && { priorities }),
    coverage: { status: statusOf(scan), ...scan.coverage } }
}

export type Report = ReturnType<typeof finish>

export function exitCode(report: Report) {
  return report.errors.length ? 2 : report.counts.HIGH ? 1 : 0
}

export function render(report: Report) {
  const { files, servers, counts, errors, findings, coverage, toolLists } = report
  const entries = toolLists ? toolLists.tools + (toolLists.tools === 1 ? ' tool' : ' tools')
    : servers + (servers === 1 ? ' server' : ' servers')
  const status = toolLists && coverage.status === 'ERROR' ? 'No usable current tool list.' : statuses[coverage.status]
  const output = [
    toolLists ? 'MCP posture | offline tool list review' : 'MCP posture | offline configuration review',
    files +
      (files === 1 ? ' file, ' : ' files, ') +
      entries +
      ' | HIGH ' +
      counts.HIGH +
      '  WARN ' +
      counts.WARN +
      '  INFO ' +
      counts.INFO,
    'Coverage: ' + coverage.status + ' | ' + status,
  ]
  const delta = toolLists?.comparison
  if (delta) output.push('[TOOL COMPARISON] ' + delta.status + (delta.status === 'COMPARED'
    ? ' | added=' + delta.added + ' changed=' + delta.changed + ' removed=' + delta.removed : ''))
  for (const e of errors) output.push('[ERROR] ' + e.source + ' | ' + e.message)
  for (const source of coverage.unsupported) output.push('[UNSUPPORTED] ' + source + ' | No recognized MCP server list.')
  for (const source of coverage.empty) output.push('[EMPTY] ' + source + ' | Empty server list.')
  for (const { source, code } of coverage.limits) {
    output.push('[' + code + '] ' + source + ' | Scan omitted subdirectories separately with --workspace.')
  }
  if (report.priorities) {
    const labels = (ids: number[]) => [...new Set(ids.map(id => findings[id - 1].rule))].join(', ')
    output.push('Shared actions for observed findings. Review other HIGH findings separately.')
    for (const [i, group] of report.priorities.slice(0, 5).entries()) {
      output.push('[PRIORITY ' + (i + 1) + '] ' + group.location + ' | ' + group.message,
        '  Addresses ' + group.addresses.length + ' (' + labels(group.addresses) + ')' +
        (group.related.length ? ' | Related ' + group.related.length + ' (' + labels(group.related) + ')' : ''))
    }
    if (report.priorities.length > 5) output.push('See --json for all shared actions.')
  }
  for (const entry of report.inventory ?? []) {
    const { location, client, scope, transport, runner, declaredVersion, enabled, findingCount } = entry
    const target = entry.package && declaredVersion ? entry.package + '@' + declaredVersion : entry.package
    output.push([
      '[SERVER] ' + location, client, 'scope=' + scope, transport, runner, target,
      'enabled=' + (enabled ?? 'unknown'), 'findings=' + findingCount,
    ].filter(Boolean).join(' | '))
    if (entry.toolPolicy) {
      const { named, otherTools } = entry.toolPolicy
      output.push('  Named tools | blocked=' + named.blocked + ' autoApprove=' + named.autoApprove +
        ' prompt=' + named.prompt + ' clientPolicy=' + named.clientPolicy + ' | otherTools=' + otherTools)
    }
  }
  if (report.comparison) {
    const c = report.comparison
    output.push('[COMPARISON] ' + c.status + ' | added=' + c.added + ' removed=' + c.removed +
      ' expanded=' + c.expanded + ' ambiguous=' + c.ambiguous)
    // v1 files have no producer version. Avoid guessing which grants an older scanner omitted.
    if (c.status === 'COMPARED')
      output.push('  Older baselines can omit permissions. After upgrading, re-export from trusted pre-change settings and review exceptions.')
    for (const { location, rule, permissions, changeId, exception } of c.changes) {
      output.push(['[CHANGE] ' + rule, location, permissions.join(', '), changeId && 'changeId=' + changeId,
        exception && 'exception #' + exception].filter(Boolean).join(' | '))
    }
    for (const { index, status, rule, expires } of c.exceptions)
      output.push('[EXCEPTION] #' + index + ' ' + status + ' | ' + rule + ' | expires ' + expires + ' UTC')
  }
  if (report.supplyChain) {
    const { snapshot, entries } = report.supplyChain
    output.push(['[ADVISORIES] ' + snapshot.status, snapshot.source, snapshot.asOf && 'as of ' + snapshot.asOf,
      snapshot.expires && 'expires ' + snapshot.expires, snapshot.sha256 && 'sha256=' + snapshot.sha256,
    ].filter(Boolean).join(' | '))
    for (const { location, ecosystem, package: name, declared, locked, conflict, dependencyReview } of entries) {
      output.push([
        '[PACKAGE] ' + location, name && ecosystem + ' ' + name,
        'declared=' + (declared.version ?? '?') + ' ' + declared.status,
        'locked=' + (locked.version ?? '?') + ' ' + locked.status,
        locked.integrity && 'integrity metadata=' + locked.integrity, conflict && 'VERSION CONFLICT',
        dependencyReview && dependencyReview.status + ' ' + dependencyReview.message,
      ].filter(Boolean).join(' | '))
    }
  }
  for (const f of findings) {
    const detail = f.keys
      ? ' Keys: ' + f.count + ', possible literals: ' + f.literalCount + '. ' + f.keys.join(', ')
      : ''
    output.push(
      '[' +
        f.severity +
        '] ' +
        f.rule +
        ' | ' +
        f.location +
        (f.package ? ' | ' + f.package : '') +
        '\n  ' +
        f.message +
        detail +
        (f.value ? ' ' + f.value : ''),
    )
  }
  return output.join('\n')
}
