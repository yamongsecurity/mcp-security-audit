import { isDeepStrictEqual } from 'node:util'
import { inputError, inputFailure, readLocalJson, reportError, resolveLocalPath } from './inputs'
import { isMap, type Finding } from './model'
import type { Scan } from './report'
import type { Point, SourceLines } from './source-lines'
import { inputImpact, toolSignals } from './tool-signals'

export const maxLists = 16
const maxTools = 10_000
type Definition = Record<string, unknown> & { name: string }
type Entry = {
  definition: Definition
  location: string
  hadCredentialHeader?: boolean
  header?: { parent: object, finding: Finding }
}
type Delta = { status: 'COMPARED', added: number, changed: number, removed: number }
export interface ToolLists {
  tools: number
  comparison?: Delta | { status: 'INCOMPLETE' }
}

// A bare ListToolsResult, an Inspector JSON envelope or a JSON-RPC response.
// Never guess which list to trust when both forms are present.
function unwrap(doc: unknown): { tools: unknown[], paged: boolean } {
  if (!isMap(doc) || 'method' in doc || 'error' in doc || ('tools' in doc && 'result' in doc))
    inputError('INVALID_TOOL_LIST')
  if (('jsonrpc' in doc || 'id' in doc) && (doc.jsonrpc !== '2.0' || !('result' in doc) ||
    (typeof doc.id !== 'string' && !Number.isInteger(doc.id)))) inputError('INVALID_TOOL_LIST')
  const list = 'result' in doc ? doc.result : doc
  if (!isMap(list) || !Array.isArray(list.tools) || 'error' in list || 'method' in list ||
    (list.resultType !== undefined && list.resultType !== 'complete')) inputError('INVALID_TOOL_LIST')
  return { tools: list.tools, paged: 'nextCursor' in list }
}

const hints = ['readOnlyHint', 'destructiveHint', 'idempotentHint', 'openWorldHint']

function isTool(tool: unknown): tool is Definition {
  if (!isMap(tool) || typeof tool.name !== 'string' || !tool.name.trim() ||
    !isMap(tool.inputSchema) || tool.inputSchema.type !== 'object' ||
    (tool.outputSchema !== undefined && !isMap(tool.outputSchema))) return false
  const a = tool.annotations
  return a === undefined || (isMap(a) &&
    hints.every(key => a[key] === undefined || typeof a[key] === 'boolean'))
}

const messages = {
  TOOL_INSTRUCTION: 'Possible instruction to override guidance or reveal private context. Review the original wording before enabling this tool.',
  TOOL_HEADER_EXPOSURE: 'A credential-like input is marked for an HTTP header. Remove the mapping and keep secrets out of intermediary logs.',
  TOOL_NAME_COLLISION: 'Another tool has the same name. Disambiguate the tools before combining lists.',
  TOOL_DEFINITION_CHANGE: 'Review this change against a trusted list for the same server and authorization scope.',
}
type Rule = keyof typeof messages
function warn(scan: Scan, rule: Rule, location: string, point?: Point, detail = '') {
  scan.counts.WARN++
  const finding: Finding = { rule, severity: 'WARN', location, message: detail + messages[rule], ...(point && { point }) }
  scan.findings.push(finding)
  return finding
}

// Compare parsed JSON in memory. Order matters inside arrays but not for object keys.
// Only public field labels and ordinals may appear in output, including removals.
function compare(scan: Scan, current: Map<string, Entry>, previous: Map<string, Entry>, lines?: SourceLines): Delta {
  const delta: Delta = { status: 'COMPARED', added: 0, changed: 0, removed: 0 }
  const rule = 'TOOL_DEFINITION_CHANGE'
  for (const [name, { definition, location, header }] of current) {
    const old = previous.get(name)
    if (old && isDeepStrictEqual(old.definition, definition)) continue
    let point: Point | undefined
    let detail: string
    let inputChanged = true
    if (!old) {
      delta.added++
      point = lines?.get(definition, 'name')
      detail = 'Tool added. '
    } else {
      delta.changed++
      const fields = ['description', 'title', 'inputSchema', 'outputSchema', 'annotations', 'execution']
        .filter(key => !isDeepStrictEqual(old.definition[key], definition[key]))
      point = lines?.get(definition, fields.find(key => key in definition) ?? 'name')
      detail = fields.length ? 'Changed ' + fields.join(', ') + '. ' : 'Tool metadata changed. '
      inputChanged = fields.includes('inputSchema')
    }
    const impact = inputChanged ? inputImpact(old?.definition.inputSchema, definition.inputSchema, header?.parent) : undefined
    const change = warn(scan, rule, location, point, detail + (impact?.detail ?? ''))
    if (header && impact?.headerChanged)
      scan.causes.push({ action: 'REVIEW_HEADER', addresses: [header.finding], related: [change] })
  }
  for (const [name, { definition, location, hadCredentialHeader }] of previous) {
    if (current.has(name)) continue
    delta.removed++
    const impact = hadCredentialHeader ? 'The previous definition mapped a credential-like input to an HTTP header. ' : ''
    warn(scan, rule, location, lines?.get(definition, 'name'), 'Tool removed. ' + impact)
  }
  return delta
}

export function inspectToolLists(scan: Scan, summary: ToolLists, files: string[], previous?: string, lines?: SourceLines) {
  const seen = new Set<string>()
  const names = new Map<string, string>()
  const current = new Map<string, Entry>()
  const prior = new Map<string, Entry>()
  let remaining = maxTools
  function read(file: string, source: string, trusted: boolean) {
    try {
      const full = resolveLocalPath(file)
      if (!trusted && seen.has(full)) return
      seen.add(full)
      const { tools, paged } = unwrap(readLocalJson(full, lines, 'tools'))
      if (tools.length > (trusted ? maxTools : remaining)) inputError('TOOL_LIST_LIMIT')
      if (!trusted) remaining -= tools.length
      let inspected = 0
      let invalid: string | undefined
      let duplicate = false
      for (const [i, tool] of tools.entries()) {
        const location = source + ' tools[' + (i + 1) + ']'
        if (!isTool(tool)) {
          invalid ??= location
          continue
        }
        const signals = toolSignals(tool)
        if (signals.invalid) {
          invalid ??= location
          continue
        }
        inspected++
        if (trusted) {
          if (prior.has(tool.name)) duplicate = true
          prior.set(tool.name, { definition: tool, location, hadCredentialHeader: Boolean(signals.header) })
          continue
        }

        const first = names.get(tool.name)
        if (first) {
          duplicate = true
          warn(scan, 'TOOL_NAME_COLLISION', location + '.name', lines?.get(tool, 'name'), 'Also declared at ' + first + '. ')
        } else names.set(tool.name, location)
        const entry: Entry = { definition: tool, location }
        if (previous) current.set(tool.name, entry)
        for (const [signal, rule] of [[signals.instruction, 'TOOL_INSTRUCTION'], [signals.header, 'TOOL_HEADER_EXPOSURE']] as const) {
          if (!signal) continue
          const finding = warn(scan, rule, location + '.' + signal.field, lines?.get(signal.parent, signal.key))
          if (rule === 'TOOL_HEADER_EXPOSURE') entry.header = { parent: signal.parent, finding }
        }
      }
      if (!trusted) {
        if (inspected || !tools.length) scan.files++
        summary.tools += inspected
      }
      if (invalid) scan.errors.push(reportError(invalid, inputFailure('INVALID_TOOL')))
      if (paged) scan.errors.push(reportError(source, inputFailure('TOOL_LIST_PAGE')))
      if (duplicate && previous) inputError('AMBIGUOUS_TOOLS')
    } catch (error) {
      scan.errors.push(reportError(source, error))
    }
  }
  files.forEach((file, i) => read(file, 'List #' + (i + 1), false))
  if (previous) {
    read(previous, 'Previous list', true)
    if (!scan.errors.length) summary.comparison = compare(scan, current, prior, lines)
  }
}
