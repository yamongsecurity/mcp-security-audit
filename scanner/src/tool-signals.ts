import { isMap } from './model'
import { suspiciousInstruction } from './tool-instructions'

type Signal = { parent: object, key: string, field: string }
type Signals = { instruction?: Signal, header?: Signal, invalid: boolean }

// Parameter names include pagination tokens and public keys. The environment
// credential rule is deliberately broader than this header check.
const credential = /(?:^|[_-])(?:password|passwd|secret|credentials?|authorization|auth|cookie|(?:api|access|private|secret|bearer)[_-]?key|token)$/i
const publicToken = /(?:^|[_-])(?:page|cursor|continuation|pagination|public|max)[_-]?token$/i
const headerToken = /^[!#$%&'*+.^_\x60|~0-9A-Za-z-]+$/
const headerTypes = new Set(['string', 'integer', 'boolean'])
const headerKey = 'x-mcp-header'
const schemaMaps = ['properties', 'patternProperties', '$defs', 'definitions', 'dependentSchemas']
const schemaLists = ['allOf', 'anyOf', 'oneOf', 'prefixItems']
const singleSchemas = [
  'items', 'additionalItems', 'unevaluatedItems', 'additionalProperties', 'unevaluatedProperties',
  'contains', 'propertyNames', 'not', 'if', 'then', 'else', 'contentSchema',
]

function credentialInput(name: string) {
  const parameter = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2')
  return credential.test(parameter) && !publicToken.test(parameter)
}

export function toolSignals(tool: Record<string, unknown>): Signals {
  const signals: Signals = { invalid: false }
  const headers = new Set<string>()

  function annotation(parent: Record<string, unknown>, key: string, field: string) {
    const text = parent[key]
    if (text === undefined) return
    if (typeof text !== 'string') signals.invalid = true
    else if (!signals.instruction && suspiciousInstruction(text)) signals.instruction = { parent, key, field }
  }

  // Only a chain of properties from inputSchema can be mirrored into HTTP.
  function header(node: Record<string, unknown>, name?: string) {
    const value = node[headerKey]
    if (name === undefined || typeof value !== 'string' || !headerToken.test(value) || headers.has(value.toLowerCase()) ||
      typeof node.type !== 'string' || !headerTypes.has(node.type)) {
      signals.invalid = true
      return
    }
    headers.add(value.toLowerCase())
    if (!signals.header && credentialInput(name))
      signals.header = { parent: node, key: headerKey, field: 'inputSchema' }
  }

  // The input reader bounds nesting. Walk schema keywords only. Literal
  // examples/defaults and remote references are data, not subschemas.
  function schema(node: unknown, field: 'inputSchema' | 'outputSchema', reachable = false, name?: string) {
    if (typeof node === 'boolean') return
    if (!isMap(node)) {
      signals.invalid = true
      return
    }
    annotation(node, 'title', field)
    annotation(node, 'description', field)
    if (field === 'inputSchema' && headerKey in node) header(node, reachable ? name : undefined)
    for (const key of schemaMaps) {
      const children = node[key]
      if (children === undefined) continue
      if (!isMap(children)) signals.invalid = true
      else for (const [prop, child] of Object.entries(children))
        schema(child, field, reachable && key === 'properties', prop)
    }
    // In draft-07 a dependency is either a schema or a list of field names.
    if (isMap(node.dependencies)) {
      for (const child of Object.values(node.dependencies)) if (isMap(child)) schema(child, field)
    }
    for (const key of schemaLists) {
      const children = node[key]
      if (children === undefined) continue
      if (!Array.isArray(children)) signals.invalid = true
      else for (const child of children) schema(child, field)
    }
    for (const key of singleSchemas) {
      if (key === 'items' && Array.isArray(node.items)) {
        for (const child of node.items) schema(child, field)
      } else if (key in node) schema(node[key], field)
    }
  }

  annotation(tool, 'title', 'title')
  annotation(tool, 'description', 'description')
  if (isMap(tool.annotations)) annotation(tool.annotations, 'title', 'annotations.title')
  schema(tool.inputSchema, 'inputSchema', true)
  if (tool.outputSchema !== undefined) schema(tool.outputSchema, 'outputSchema')
  return signals
}

// Fixed ordering keeps the most actionable changes first, irrespective of
// property order. Report each kind once, without interpolating schema text.
const impacts = {
  credentialRetargeted: 'A credential-like input maps to a different HTTP header.',
  introducedMapped: 'A new credential-like input maps to an HTTP header.',
  credentialMapped: 'An existing credential-like input now maps to an HTTP header.',
  introduced: 'New credential-like input.',
  required: 'A credential-like input was added to the required list.',
  retargeted: 'An input maps to a different HTTP header.',
  mapped: 'An input now maps to an HTTP header.',
  credentialUnmapped: 'A credential-like input no longer maps to an HTTP header.',
  removedMapped: 'A credential-like input with an HTTP header mapping was removed or disabled.',
  unmapped: 'An input no longer maps to an HTTP header.',
  relaxed: 'A credential-like input was removed from the required list.',
  removed: 'A credential-like input was removed or disabled.',
}

function requiredNames(node: unknown) {
  const names = isMap(node) ? node.required : undefined
  if (names === undefined) return new Set<string>()
  if (Array.isArray(names) && names.every(name => typeof name === 'string')) return new Set<string>(names)
}

function headerName(node: unknown) {
  const value = isMap(node) && node[headerKey]
  return typeof value === 'string' ? value.toLowerCase() : undefined
}

// Both lists have passed toolSignals. Follow only explicit properties in
// lockstep so a literal slash or dot in a name cannot alias a nested path.
export function inputImpact(previous: unknown, current: unknown, reportedHeader?: object) {
  let headerChanged = false
  const changes = new Set<keyof typeof impacts>()
  function visit(before: unknown, after: unknown) {
    const left = isMap(before) && isMap(before.properties) ? before.properties : undefined
    const right = isMap(after) && isMap(after.properties) ? after.properties : undefined
    if (!left && !right) return
    const wasRequired = requiredNames(before)
    const nowRequired = requiredNames(after)
    const names = new Set([...Object.keys(left ?? {}), ...Object.keys(right ?? {})])
    for (const name of names) {
      const old = left && Object.hasOwn(left, name) ? left[name] : undefined
      const next = right && Object.hasOwn(right, name) ? right[name] : undefined
      const sensitive = credentialInput(name)
      const from = headerName(old)
      const to = headerName(next)
      if (reportedHeader && next === reportedHeader && to && from !== to) headerChanged = true
      // A field can join or leave the local required list in the same edit.
      if (sensitive && (old || next) && wasRequired && nowRequired && wasRequired.has(name) !== nowRequired.has(name))
        changes.add(nowRequired.has(name) ? 'required' : 'relaxed')
      // A false schema rejects every value. A true schema accepts any value.
      if (sensitive && next && !old) changes.add(to ? 'introducedMapped' : 'introduced')
      else if (sensitive && old && !next) changes.add(from ? 'removedMapped' : 'removed')
      else if (from !== to) {
        if (!from) changes.add(sensitive ? 'credentialMapped' : 'mapped')
        else if (!to) changes.add(sensitive ? 'credentialUnmapped' : 'unmapped')
        else changes.add(sensitive ? 'credentialRetargeted' : 'retargeted')
      }
      visit(old, next)
    }
  }
  visit(previous, current)
  let detail = ''
  for (const key of Object.keys(impacts) as (keyof typeof impacts)[]) {
    if (changes.has(key)) detail += impacts[key] + ' '
  }
  if (changes.has('credentialRetargeted') || changes.has('introducedMapped') || changes.has('credentialMapped') ||
    changes.has('retargeted') || changes.has('mapped'))
    detail += 'Check what intermediaries could log before enabling this mapping. '
  else if (changes.has('introduced') || changes.has('required'))
    detail += 'Verify why the tool needs this input before supplying it. '
  return { detail, headerChanged }
}
