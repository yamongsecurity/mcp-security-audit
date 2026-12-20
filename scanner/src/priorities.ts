import type { Finding } from './model'

// Detection sites own the link between findings. A shared rule, package name,
// display location or source line is never sufficient to create a group.
export interface Cause {
  action: keyof typeof advice
  addresses: Finding[]
  related: Finding[]
}

const advice = {
  SECURE_URL: 'Use an encrypted endpoint (HTTPS or WSS) before sending credentials.',
  VERIFY_TLS: 'Restore certificate verification for the bridge upstream before forwarding credentials.',
  NARROW_ROOTS: 'Replace broad or sensitive filesystem roots with dedicated project directories.',
  PIN_IMAGE: 'Pin a reviewed image digest to control which image receives host access. Restrict host permissions separately.',
  LIMIT_DENO_WRITE: 'Remove broad Deno write grants and allow only required paths. Pin the launch target separately.',
  UPDATE_REQUEST: 'Update the requested version to address the listed advisories together. Refresh any affected lock entry separately.',
  UPDATE_LOCK: 'Check which version runs. Update the selected lock entry to address the listed advisories together.',
  UPDATE_DEPENDENCY: 'Review the parent requirement and update this locked dependency for the listed advisories.',
  REVIEW_HEADER: 'Review the changed credential mapping before accepting the tool definition. Remove unnecessary header forwarding.',
}

function guidance({ action, addresses, related }: Cause) {
  let message = advice[action]
  if (action === 'UPDATE_REQUEST' || action === 'UPDATE_LOCK' || action === 'UPDATE_DEPENDENCY')
    message = addresses[0].package + ' — ' + message
  if (action === 'SECURE_URL' && addresses.length > 1)
    message += ' Remove embedded credentials from the URL.'
  if (action === 'SECURE_URL' || action === 'VERIFY_TLS') {
    if (related.some(f => f.rule === 'ARG_SECRET' || f.rule === 'REMOTE_SECRET'))
      message += ' Move exposed credentials out of settings or arguments separately.'
    if (related.some(f => f.rule === 'NEW_SERVER'))
      message += ' Check the new recipient before accepting the baseline change.'
  }
  if (action === 'NARROW_ROOTS') {
    if (addresses.some(f => f.severity === 'WARN'))
      message = 'Check whether the roots include an entire home directory. Limit access to dedicated project directories.'
    if (related.some(f => f.rule === 'AUTO_APPROVE')) message += ' Review automatic approvals separately.'
    if (related.some(f => f.rule === 'UNPINNED')) message += ' Restrict writes and pin the launch target separately.'
  }
  return message
}

// Reference the final output order, after exceptions and incomplete comparisons.
// No finding gets an extra vote from being listed as both direct and related.
export function rankPriorities(causes: Cause[], findings: Finding[]) {
  if (!causes.length) return []
  const positions = new Map(findings.map((f, i) => [f, i + 1]))
  const numbers = (items: Finding[]) => items.map(f => positions.get(f)!)
  return causes.flatMap(cause => {
    const direct = [...new Set(cause.addresses)].filter(f => positions.has(f))
    const linked = [...new Set(cause.related)].filter(f => positions.has(f) && !direct.includes(f))
    if (!direct.length || direct.length + linked.length < 2) return []
    const action = cause.action
    const message = guidance({ action, addresses: direct, related: linked })
    const group = { action, location: direct[0].location, message, addresses: numbers(direct), related: numbers(linked) }
    return [{ group, high: direct.filter(f => f.severity === 'HIGH').length }]
  }).sort((a, b) => b.high - a.high || b.group.addresses.length - a.group.addresses.length ||
    b.group.related.length - a.group.related.length || a.group.addresses[0] - b.group.addresses[0])
    .map(item => item.group)
}
