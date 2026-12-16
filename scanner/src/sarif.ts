import type { Log, Notification, Result } from 'sarif'
import type { Severity } from './model'
import { exitCode, type Report } from './report'

const levels: Record<Severity, Result.level> = { HIGH: 'error', WARN: 'warning', INFO: 'note' }
const repository = 'https://github.com/yamongsecurity/mcp-security-audit'

function notifications({ errors, coverage }: Report) {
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
  return notes
}

export function sarif(report: Report): Log {
  const { findings, files, servers, counts, coverage, schemaVersion } = report
  const ruleIds = [...new Set(findings.map(f => f.rule))].sort()
  const rules = ruleIds.map(id => ({ id, helpUri: repository + '/blob/main/docs/rules.md' }))
  const code = exitCode(report)

  // Explicitly select public fields. Never copy paths, environment keys, snippets or argv.
  const results: Result[] = findings.map(({ rule, severity, location, message }) => ({
    ruleId: rule,
    ruleIndex: ruleIds.indexOf(rule),
    level: levels[severity],
    message: { text: message },
    locations: [{ logicalLocations: [{ fullyQualifiedName: location }] }],
  }))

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
      properties: { schemaVersion, files, servers, counts, coverage },
    }],
  }
}
