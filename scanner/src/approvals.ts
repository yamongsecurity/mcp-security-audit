import { isMap, type AddFinding, type Server } from './model'

type ApprovalSource = { field: string, member?: string }
export interface ToolPolicy {
  invalid: boolean
  codex?: { restricted: boolean, names: Map<string, number> }
  broad?: { field: string, except: Set<string> }
  approved: Map<string, ApprovalSource>
}

const modes = new Set(['approve', 'prompt', 'auto', 'writes'])
const invalidMode = (value: unknown) => value !== undefined && (typeof value !== 'string' || !modes.has(value))

// Only the selected client can give these fields approval semantics. Keep
// names for exact matching and source lookup, never for display.
export function toolPolicy(raw: unknown, client?: string): ToolPolicy | undefined {
  if (!isMap(raw)) return
  const gemini = client === 'Gemini CLI' && raw.trust === true
  if (!gemini && client !== 'Codex') return
  const policy: ToolPolicy = { invalid: false, approved: new Map() }
  function names(values: unknown, signatures = false) {
    const result = new Map<string, number>()
    if (!Array.isArray(values)) {
      if (values !== undefined) policy.invalid = true
      return result
    }
    values.forEach((value, index) => {
      if (typeof value !== 'string' || !value.trim()) {
        policy.invalid = true
        return
      }
      // Gemini also accepts a function signature in includeTools.
      const name = signatures ? value.split('(', 1)[0] : value
      if (!result.has(name)) result.set(name, index)
    })
    return result
  }

  const enabled = gemini ? raw.includeTools : raw.enabled_tools
  const denied = names(gemini ? raw.excludeTools : raw.disabled_tools)
  const allowed = enabled === undefined ? undefined : names(enabled, gemini)
  if (allowed) for (const name of denied.keys()) allowed.delete(name)
  const field = gemini ? '.trust' : '.default_tools_approval_mode'
  const defaultApprove = gemini || raw.default_tools_approval_mode === 'approve'
  if (!gemini) {
    policy.codex = { restricted: allowed !== undefined, names: allowed ?? denied }
    if (invalidMode(raw.default_tools_approval_mode)) policy.invalid = true
  }
  if (defaultApprove) {
    if (allowed) {
      for (const name of allowed.keys()) policy.approved.set(name, { field })
    } else {
      policy.broad = { field, except: new Set(denied.keys()) }
    }
  }

  if (gemini || raw.tools === undefined) return policy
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

export function checkApprovals(server: Server, policy: ToolPolicy | undefined, add: AddFinding) {
  if (policy?.broad) {
    const { field } = policy.broad
    add('HIGH', 'AUTO_APPROVE', field, field === '.trust'
      ? 'Gemini CLI can skip confirmation for this server in a trusted folder. Remove trust or set it to false.'
      : 'Codex can skip confirmation by default for this server. Set the default approval mode to prompt.')
    return
  }
  if (policy?.approved.size) {
    const entries = [...policy.approved]
    const dangerous = entries.find(([name]) => risky(name))
    const [, source] = dangerous ?? entries[0]
    add(dangerous ? 'HIGH' : 'WARN', 'AUTO_APPROVE', source.field, source.field === '.trust'
      ? 'Gemini CLI can skip confirmation for selected tools in a trusted folder. Set trust to false.'
      : 'Codex can skip confirmation for selected tools. Set their approval mode to prompt.',
      undefined, source.member)
    return
  }
  for (const field of ['autoApprove', 'alwaysAllow'] as const) {
    const list = server[field]
    if (!Array.isArray(list)) continue
    const names = list.filter((item): item is string => typeof item === 'string' && Boolean(item.trim()))
    if (!names.length) continue
    const dangerous = names.find(risky)
    add(
      dangerous ? 'HIGH' : 'WARN',
      'AUTO_APPROVE',
      '.' + field,
      dangerous
        ? 'Automatic approval covers a wildcard or a potentially destructive tool. Require confirmation.'
        : 'A tool list bypasses interactive confirmation. Review each entry and remove unnecessary approvals.',
      undefined, list.indexOf(dangerous ?? names[0]),
    )
  }
}
