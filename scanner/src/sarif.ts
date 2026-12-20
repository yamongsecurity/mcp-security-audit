import type { Log, Notification, Result } from 'sarif'
import type { Finding, Severity } from './model'
import { exitCode, type Report } from './report'

const levels: Record<Severity, Result.level> = { HIGH: 'error', WARN: 'warning', INFO: 'note' }
const repository = 'https://github.com/yamongsecurity/mcp-security-audit'

function notifications({ errors, coverage, supplyChain }: Report) {
  const notes: Notification[] = errors.map(({ code, source, message }) => ({
    level: 'error', descriptor: { id: code }, message: { text: source + ' | ' + message },
  }))
  if (coverage.status !== 'COMPLETE' && coverage.status !== 'ERROR') {
    notes.push({
      level: 'warning',
      descriptor: { id: coverage.status },
      message: { text: 'Scan coverage is ' + coverage.status + '. Review the selected inputs and workspace limits.' },
    })
  }
  if (supplyChain?.snapshot.status === 'EXPIRED') {
    notes.push({
      level: 'warning', descriptor: { id: 'EXPIRED_SNAPSHOT' },
      message: { text: 'Bundled advisories have expired. Update the scanner and repeat the scan.' },
    })
  }
  return notes
}

// GitHub attaches security severity to the rule descriptor. Keep the identity
// independent of other results, including when a rule has two possible levels
// or two advisories affect a single line. Local reports retain the original ID.
function ruleId({ point, rule, severity, advisory }: Finding) {
  return point ? [rule, advisory, severity].filter(Boolean).join('/') : rule
}

function descriptor(finding: Finding) {
  const { rule, severity, advisory } = finding
  const id = ruleId(finding)
  const helpUri = repository + '/blob/main/docs/rules.md'
  if (!finding.point) return { id, helpUri }
  return {
    id,
    helpUri: advisory ? 'https://github.com/advisories/' + advisory : helpUri,
    shortDescription: { text: advisory ?? rule.replaceAll('_', ' ') },
    defaultConfiguration: { level: levels[severity] },
    properties: severity === 'INFO' ? { tags: ['mcp'] } : {
      tags: ['security', 'mcp'],
      'security-severity': severity === 'HIGH' ? '7.0' : '4.0',
    },
  }
}

export function sarif(report: Report): Log {
  const { findings, files, servers, counts, coverage, schemaVersion, supplyChain, toolLists } = report
  // Exception selectors and change IDs stay in local reports.
  const { changes, exceptions, ...comparison } = report.comparison ?? {}
  const byId = new Map(findings.map(f => [ruleId(f), f]))
  const ids = [...byId.keys()].sort()
  const indexes = new Map(ids.map((id, i) => [id, i]))
  const rules = ids.map(id => descriptor(byId.get(id)!))
  const code = exitCode(report)

  // Never copy snippets, aliases, environment keys or argv. Only explicit
  // repository scans have a point with a checked, relative artifact URI.
  const results: Result[] = findings.map(finding => {
    const { rule, severity, location, message, advisory, point, riskContext } = finding
    const id = ruleId(finding)
    return {
      ruleId: id,
      ...(point || advisory || riskContext ? { properties: {
        ...(point && { rule }), ...(advisory && { advisory }), ...(riskContext && { riskContext }),
        ...(finding.dependencyPath && { dependencyPath: finding.dependencyPath }),
      } } : {}),
      ruleIndex: indexes.get(id),
      level: levels[severity],
      message: { text: message },
      locations: [{
        logicalLocations: [{ fullyQualifiedName: location }],
        ...(point && { physicalLocation: { artifactLocation: { uri: point.uri }, region: { startLine: point.line } } }),
      }],
    }
  })

  return {
    $schema: 'https://docs.oasis-open.org/sarif/sarif/v2.1.0/errata01/os/schemas/sarif-schema-2.1.0.json',
    version: '2.1.0',
    runs: [{
      tool: { driver: { name: 'MCP Security Audit', informationUri: repository, rules } },
      results,
      invocations: [{
        exitCode: code,
        executionSuccessful: code !== 2,
        toolExecutionNotifications: notifications(report),
      }],
      properties: { schemaVersion, files, servers, counts, coverage, ...(supplyChain && { supplyChain }),
        ...(report.priorities && { priorities: report.priorities }),
        ...(report.comparison && { comparison }), ...(toolLists && { toolLists }) },
    }],
  }
}
