import { isMap, type AddFinding, type Server } from './model'
import { declaredEnabled } from './inventory'

type ApprovalSource = { field: string, member?: string | number }
type Confirmation = ApprovalSource | 'PROMPT' | 'CLIENT_POLICY'
export interface ToolPolicySummary {
  otherTools: 'BLOCKED' | 'AUTO_APPROVE' | 'PROMPT' | 'CLIENT_POLICY'
  named: { blocked: number, autoApprove: number, prompt: number, clientPolicy: number }
}

export interface ToolPolicy {
  client: 'Codex' | 'Gemini CLI' | 'Qwen Code' | 'Kiro' | 'Roo Code'
  invalid: boolean
  decision: (name: string) => Confirmation | 'BLOCKED'
  tools: { restricted: boolean, field: string, names: Map<string, number> }
  broad?: ApprovalSource & { except: Set<string> }
  approved: Map<string, ApprovalSource>
  summary?: ToolPolicySummary
}

const modes = new Set(['approve', 'prompt', 'auto', 'writes'])
const invalidMode = (value: unknown) => value !== undefined && (typeof value !== 'string' || !modes.has(value))

function confirmation(mode: unknown, source: ApprovalSource): Confirmation {
  if (mode === 'approve') return source
  return mode === 'prompt' ? 'PROMPT' : 'CLIENT_POLICY'
}

// A selected client owns all its approval decisions, including an empty set.
// Keep exact names for matching and source lookup, never for display.
export function toolPolicy(raw: unknown, client?: string): ToolPolicy | undefined {
  if (!isMap(raw) || (client !== 'Codex' && client !== 'Gemini CLI' && client !== 'Qwen Code' &&
    client !== 'Kiro' && client !== 'Roo Code')) return
  let invalid = false
  function names(values: unknown, signatures = false) {
    const result = new Map<string, number>()
    if (!Array.isArray(values)) {
      if (values !== undefined) invalid = true
      return result
    }
    values.forEach((value, index) => {
      if (typeof value !== 'string' || !value.trim()) {
        invalid = true
        return
      }
      // Gemini CLI and Qwen Code accept signatures in includeTools only.
      const name = signatures ? value.split('(', 1)[0] : value
      if (!name.trim()) invalid = true
      else if (!result.has(name)) result.set(name, index)
    })
    return result
  }

  const codex = client === 'Codex'
  const list = client === 'Kiro' ? 'autoApprove' : client === 'Roo Code' ? 'alwaysAllow' : undefined
  const allowField = codex ? 'enabled_tools' : 'includeTools'
  const denyField = codex ? 'disabled_tools' : list ? 'disabledTools' : 'excludeTools'
  const allowed = list || raw[allowField] === undefined ? undefined : names(raw[allowField], !codex)
  const denied = names(raw[denyField])
  const named = new Set(allowed?.keys())
  for (const name of denied.keys()) {
    named.add(name)
    allowed?.delete(name)
  }

  const overrides = new Map<string, Confirmation>()
  let fallback: Confirmation = 'CLIENT_POLICY'
  let declared = allowed !== undefined || raw[denyField] !== undefined
  if (list) {
    declared ||= raw[list] !== undefined
    for (const [name, member] of names(raw[list])) {
      const source = { field: '.' + list, member }
      if (name === '*') fallback = source
      else overrides.set(name, source)
    }
  } else if (codex) {
    declared ||= raw.default_tools_approval_mode !== undefined || raw.tools !== undefined
    if (invalidMode(raw.default_tools_approval_mode)) invalid = true
    fallback = confirmation(raw.default_tools_approval_mode, { field: '.default_tools_approval_mode' })
    if (raw.tools !== undefined && !isMap(raw.tools)) invalid = true
    if (isMap(raw.tools)) {
      let ordinal = 0
      for (const [name, spec] of Object.entries(raw.tools)) {
        ordinal++
        if (!name.trim() || !isMap(spec) || invalidMode(spec.approval_mode)) {
          invalid = true
          continue
        }
        named.add(name)
        if (spec.approval_mode !== undefined)
          overrides.set(name, confirmation(spec.approval_mode, { field: '.tools[' + ordinal + '].approval_mode', member: name }))
      }
    }
  } else {
    declared ||= typeof raw.trust === 'boolean'
    if (raw.trust === true) fallback = { field: '.trust' }
  }

  const policy: ToolPolicy = {
    client, invalid, approved: new Map(),
    decision: name => (allowed ? !allowed.has(name) : denied.has(name)) ? 'BLOCKED' : overrides.get(name) ?? fallback,
    tools: { restricted: allowed !== undefined, field: '.' + (allowed ? allowField : denyField), names: allowed ?? denied },
  }
  if (!allowed && typeof fallback === 'object') policy.broad = { ...fallback, except: new Set() }

  // Resolve visibility first. Only surviving tools can inherit the default or
  // override it. This same result drives warnings, comparisons and inventory.
  const counts = { blocked: 0, autoApprove: 0, prompt: 0, clientPolicy: 0 }
  for (const name of overrides.keys()) named.add(name)
  for (const name of named) {
    const decision = policy.decision(name)
    if (decision === 'BLOCKED') {
      counts.blocked++
      policy.broad?.except.add(name)
      continue
    }
    if (typeof decision === 'object') {
      counts.autoApprove++
      if (!policy.broad) policy.approved.set(name, decision)
    } else {
      if (decision === 'PROMPT') counts.prompt++
      else counts.clientPolicy++
      policy.broad?.except.add(name)
    }
  }
  if (declared && !invalid) policy.summary = {
    otherTools: allowed ? 'BLOCKED' : typeof fallback === 'object' ? 'AUTO_APPROVE' : fallback,
    named: counts,
  }
  return policy
}

const destructiveToolName =
  /(?:^|[_.:/-])(?:run|exec|execute|shell|bash|sh|cmd|powershell|pwsh|write|edit|delete|remove|drop|sql|query|eval|evaluate|unsafe)(?:$|[_.:/-])/i

function risky(name: string) {
  const words = name.trim().replace(/([a-z0-9])([A-Z])/g, '$1_$2')
  return words === '*' || destructiveToolName.test(words)
}

export const genericApprovalLists = ['autoApprove', 'alwaysAllow'] as const

function approvalMessage(policy: ToolPolicy) {
  if (policy.client === 'Codex') return policy.broad
    ? 'Codex can skip confirmation by default for this server. Set the default approval mode to prompt.'
    : 'Codex can skip confirmation for selected tools. Set their approval mode to prompt.'
  const scope = policy.broad ? 'this server' : 'selected tools'
  if (policy.client === 'Roo Code')
    return 'Roo Code can skip confirmation for ' + scope + ' when global MCP auto-approval is enabled. Review alwaysAllow.'
  const action = policy.client === 'Kiro' ? 'Review autoApprove and remove unnecessary approvals.' : 'Set trust to false.'
  return policy.client + ' can skip confirmation for ' + scope + ' in a trusted folder. ' + action
}

// Directory metadata alone does not establish access to file contents.
// https://github.com/modelcontextprotocol/servers/blob/27190e142ff46b7795382ebdb54bff916d751726/src/filesystem/README.md#L433-L450
const readers = ['read_file', 'read_text_file', 'read_media_file', 'read_multiple_files']
const directoryTools = ['list_directory', 'list_directory_with_sizes', 'directory_tree', 'search_files', 'get_file_info']
const writers = ['write_file', 'append_file', 'edit_file', 'move_file', 'copy_file', 'create_directory',
  'delete_file', 'delete_directory']

function joinLabels(labels: string[]) {
  return labels.length < 2 ? labels[0] : labels.slice(0, -1).join(', ') + ' and ' + labels.at(-1)
}

// A group is blocked only if every known tool is excluded. Only call it
// prompted if every surviving tool explicitly requires a prompt.
export function filesystemToolLimits(policy?: ToolPolicy) {
  if (!policy?.summary) return ''
  const blocked: string[] = [], prompted: string[] = []
  for (const [label, names] of [['file reads', readers], ['file changes', writers],
    ['directory inspection', directoryTools]] as const) {
    const visible = names.map(policy.decision).filter(decision => decision !== 'BLOCKED')
    if (!visible.length) blocked.push(label)
    else if (visible.every(decision => decision === 'PROMPT')) prompted.push(label)
  }
  let message = ''
  if (blocked.length) message += ' Client filters block the recognized tools for ' + joinLabels(blocked) + '.'
  if (prompted.length) message += ' The client requests confirmation for ' + joinLabels(prompted) + '.'
  return message
}

interface RootScope {
  broad?: 'read' | 'write'
  possibleHome: boolean
  writable: boolean
  protected: boolean
}

function fileApprovalAdvice(scope: RootScope, approved: (name: string) => boolean) {
  const reads = readers.some(approved)
  const changes = writers.some(approved)
  const metadata = directoryTools.some(approved)
  if (!reads && !changes && !metadata) return ''
  const operations: string[] = []
  if (reads) operations.push('reading file contents')
  if (changes && scope.writable) operations.push('file changes on writable roots')
  if (metadata) operations.push('listing names and metadata')
  let message = operations.length ? ' Approval can cover ' + joinLabels(operations) + '.' : ''
  if (!scope.writable && changes)
    message += ' All declared roots are read-only, so this approval alone cannot grant writes there.'
  else if (changes)
    message += ' Use --read-only to prevent changes across all roots.'
  if (reads || metadata) message += scope.protected
    ? ' Read-only roots can still disclose data. Narrow the roots to limit disclosure.'
    : ' Narrow the roots to limit disclosure.'
  return message
}

export function checkApprovals(server: Server, policy: ToolPolicy | undefined, add: AddFinding,
  scope?: RootScope, containerAdvice = '') {
  type Approval = { dangerous: boolean, source: ApprovalSource, message: string, approved: (name: string) => boolean }
  const alerts: Approval[] = []
  if (policy) {
    if (!policy.broad && !policy.approved.size) return
    const entries = [...policy.approved]
    const dangerous = entries.find(([name]) => risky(name))
    const source = policy.broad ?? (dangerous ?? entries[0])[1]
    alerts.push({
      dangerous: Boolean(policy.broad || dangerous), source, message: approvalMessage(policy),
      approved: name => policy.broad ? !policy.broad.except.has(name) : policy.approved.has(name),
    })
  } else {
    for (const field of genericApprovalLists) {
      const list = server[field]
      if (!Array.isArray(list)) continue
      const names = list.filter((item): item is string => typeof item === 'string' && Boolean(item.trim()))
      if (!names.length) continue
      const dangerous = names.find(risky)
      alerts.push({
        dangerous: Boolean(dangerous), source: { field: '.' + field, member: list.indexOf(dangerous ?? names[0]) },
        message: dangerous
          ? 'Automatic approval covers a wildcard or a potentially destructive tool. Require confirmation.'
          : 'A tool list bypasses interactive confirmation. Review each entry and remove unnecessary approvals.',
        approved: name => names.includes('*') || names.includes(name),
      })
    }
  }

  // Explain the strongest supported access once, even with both generic lists.
  const broadScope = scope?.broad
  const scoped = broadScope && !policy?.invalid
  const file = scoped && alerts.find(({ approved }) =>
    readers.some(approved) || (broadScope === 'write' && writers.some(approved)))
  const directory = scoped && !file && alerts.find(({ approved }) => directoryTools.some(approved))
  let scopedApproval
  for (const alert of alerts) {
    const { source, dangerous } = alert
    let message = alert.message
    if (!policy?.invalid) {
      if (alert === file || alert === directory)
        message += scope?.possibleHome
          ? ' Check whether this approval covers an entire user home.'
          : ' This approval applies to a broad or sensitive root.'
      if (scope) message += fileApprovalAdvice(scope, alert.approved)
      if (alert === alerts[0]) message += containerAdvice
      if ((scope || containerAdvice) && declaredEnabled(server) === false)
        message = 'This declaration is disabled. Review before enabling it. ' + message
    }
    const riskContext = alert === file ? 'BROAD_FILE_APPROVAL' : alert === directory ? 'BROAD_DIRECTORY_APPROVAL' : undefined
    const finding = add(dangerous ? 'HIGH' : 'WARN', 'AUTO_APPROVE', source.field, message,
      riskContext ? { riskContext } : undefined, source.member)
    if (riskContext) scopedApproval = finding
  }
  return scopedApproval
}
