import { isMap, type AddFinding, type Server } from './model'

type ApprovalSource = { field: string, member?: string | number }
export interface ToolPolicy {
  client: 'Codex' | 'Gemini CLI' | 'Qwen Code' | 'Kiro'
  invalid: boolean
  tools: { restricted: boolean, field: string, names: Map<string, number> }
  broad?: ApprovalSource & { except: Set<string> }
  approved: Map<string, ApprovalSource>
}

const modes = new Set(['approve', 'prompt', 'auto', 'writes'])
const invalidMode = (value: unknown) => value !== undefined && (typeof value !== 'string' || !modes.has(value))

// Only the selected client can give these fields approval semantics. Keep
// names for exact matching and source lookup, never for display.
export function toolPolicy(raw: unknown, client?: string): ToolPolicy | undefined {
  if (!isMap(raw) || (client !== 'Codex' && client !== 'Gemini CLI' && client !== 'Qwen Code' && client !== 'Kiro')) return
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
      // Gemini CLI and Qwen Code accept signatures in includeTools.
      const name = signatures ? value.split('(', 1)[0] : value
      if (!name.trim()) invalid = true
      else if (!result.has(name)) result.set(name, index)
    })
    return result
  }

  // Tool visibility changes independently of confirmation requirements.
  const codex = client === 'Codex'
  const allowField = codex ? 'enabled_tools' : 'includeTools'
  const denyField = codex ? 'disabled_tools' : client === 'Kiro' ? 'disabledTools' : 'excludeTools'
  const enabled = client === 'Kiro' ? undefined : raw[allowField]
  const denied = names(raw[denyField])
  const allowed = enabled === undefined ? undefined : names(enabled, !codex)
  if (allowed) for (const name of denied.keys()) allowed.delete(name)
  const auto = client === 'Kiro' ? names(raw.autoApprove) : undefined
  const policy: ToolPolicy = {
    client, invalid, approved: new Map(),
    tools: { restricted: allowed !== undefined, field: '.' + (allowed ? allowField : denyField), names: allowed ?? denied },
  }
  if (auto) {
    const field = '.autoApprove'
    const wildcard = auto.get('*')
    if (wildcard !== undefined) policy.broad = { field, member: wildcard, except: new Set(denied.keys()) }
    else for (const [name, member] of auto) {
      if (!denied.has(name)) policy.approved.set(name, { field, member })
    }
    return policy
  }

  const field = codex ? '.default_tools_approval_mode' : '.trust'
  const defaultApprove = codex ? raw.default_tools_approval_mode === 'approve' : raw.trust === true
  if (codex && invalidMode(raw.default_tools_approval_mode)) policy.invalid = true
  if (defaultApprove) {
    if (allowed) {
      for (const name of allowed.keys()) policy.approved.set(name, { field })
    } else {
      policy.broad = { field, except: new Set(denied.keys()) }
    }
  }

  if (!codex || raw.tools === undefined) return policy
  if (!isMap(raw.tools)) return { ...policy, invalid: true }
  let ordinal = 0
  for (const [name, spec] of Object.entries(raw.tools)) {
    ordinal++
    if (!name.trim() || !isMap(spec) || invalidMode(spec.approval_mode)) {
      policy.invalid = true
      continue
    }
    if (spec.approval_mode === undefined || denied.has(name) || (allowed && !allowed.has(name))) continue
    if (spec.approval_mode !== 'approve') {
      policy.broad?.except.add(name)
      policy.approved.delete(name)
    } else if (!policy.broad) {
      policy.approved.set(name, { field: '.tools[' + ordinal + '].approval_mode', member: name })
    }
  }
  return policy
}

const destructiveToolName =
  /(?:^|[_.:/-])(?:run|exec|execute|shell|bash|sh|cmd|powershell|pwsh|write|edit|delete|remove|drop|sql|query|eval|evaluate|unsafe)(?:$|[_.:/-])/i

function risky(name: string) {
  const words = name.trim().replace(/([a-z0-9])([A-Z])/g, '$1_$2')
  return words === '*' || destructiveToolName.test(words)
}

// Kiro's list has already been filtered, even when every entry was disabled.
export function approvalLists(policy?: ToolPolicy) {
  return policy?.client === 'Kiro' ? ['alwaysAllow'] as const : ['autoApprove', 'alwaysAllow'] as const
}

function approvalMessage(policy: ToolPolicy) {
  if (policy.client === 'Codex') return policy.broad
    ? 'Codex can skip confirmation by default for this server. Set the default approval mode to prompt.'
    : 'Codex can skip confirmation for selected tools. Set their approval mode to prompt.'
  const scope = policy.broad ? 'this server' : 'selected tools'
  const action = policy.client === 'Kiro' ? 'Review autoApprove and remove unnecessary approvals.' : 'Set trust to false.'
  return policy.client + ' can skip confirmation for ' + scope + ' in a trusted folder. ' + action
}

// Only tools that read file content or modify files on the reference server.
// https://github.com/modelcontextprotocol/servers/blob/27190e142ff46b7795382ebdb54bff916d751726/src/filesystem/README.md#L433-L450
const readers = ['read_file', 'read_text_file', 'read_media_file', 'read_multiple_files']
const writers = ['write_file', 'append_file', 'edit_file', 'move_file', 'copy_file', 'create_directory',
  'delete_file', 'delete_directory']

export function checkApprovals(server: Server, policy: ToolPolicy | undefined, add: AddFinding,
  broadScope?: 'read' | 'write') {
  let explained = false
  function report(dangerous: boolean, source: ApprovalSource, message: string, approved: (name: string) => boolean) {
    const combined = !explained && !policy?.invalid && broadScope &&
      (readers.some(approved) || (broadScope === 'write' && writers.some(approved)))
    if (combined) {
      message += ' File operations can be approved automatically across a broad or sensitive path. Narrow the directory scope.'
      explained = true
    }
    add(dangerous ? 'HIGH' : 'WARN', 'AUTO_APPROVE', source.field, message,
      combined ? { riskContext: 'BROAD_FILE_APPROVAL' } : undefined, source.member)
  }
  if (policy && (policy.broad || policy.approved.size)) {
    const entries = [...policy.approved]
    const dangerous = entries.find(([name]) => risky(name))
    const source = policy.broad ?? (dangerous ?? entries[0])[1]
    report(Boolean(policy.broad || dangerous), source, approvalMessage(policy),
      name => policy.broad ? !policy.broad.except.has(name) : policy.approved.has(name))
    return
  }
  for (const field of approvalLists(policy)) {
    const list = server[field]
    if (!Array.isArray(list)) continue
    const names = list.filter((item): item is string => typeof item === 'string' && Boolean(item.trim()))
    if (!names.length) continue
    const dangerous = names.find(risky)
    report(Boolean(dangerous), { field: '.' + field, member: list.indexOf(dangerous ?? names[0]) },
      dangerous
        ? 'Automatic approval covers a wildcard or a potentially destructive tool. Require confirmation.'
        : 'A tool list bypasses interactive confirmation. Review each entry and remove unnecessary approvals.',
      name => names.includes('*') || names.includes(name),
    )
  }
}
