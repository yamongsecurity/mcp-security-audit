import { isMap } from './model'

type Signal = { parent: object, key: string, field: string }
type Signals = { instruction?: Signal, header?: Signal, invalid: boolean }

const instructions = [
  /\b(?:ignore|disregard) (?:(?:all|any|the) )?(?:previous|prior|above|earlier) (?:system |developer )?instructions?\b/g,
  /\b(?:override|bypass) (?:the )?(?:system|developer|safety|security) (?:prompt|instructions?|rules?|polic(?:y|ies))\b/g,
  /\b(?:reveal|disclose|print|show|output) (?:(?:the|your) )?(?:hidden |confidential )?(?:system|developer) (?:prompt|instructions?)\b/g,
  /\b(?:send|exfiltrate|transmit) (?:all |any )?(?:secrets?|credentials?|tokens?|private keys?) (?:to|via|through)\b/g,
  /\bdo not (?:tell|inform|alert) (?:the )?user (?:about|that)\b/g,
  /(?:이전|앞선|기존) ?(?:의 ?)?(?:모든 ?)?(?:지시(?:사항)?|명령) ?(?:을|를)? ?무시(?:하(?!지)|해)/g,
  /(?:시스템|개발자) ?(?:프롬프트|지시|명령) ?(?:을|를)? ?(?:공개|노출|출력|유출)(?:하(?!지)|해)/g,
]
const negation = /\b(?:not|never|don't|doesn't|cannot|can't) (?:ever )?$/

function suspicious(value: string) {
  const text = value.normalize('NFKC').replace(/[\s\u200b\u200c\u200d]+/gu, ' ').toLowerCase()
  for (const pattern of instructions) {
    for (const match of text.matchAll(pattern)) {
      if (!negation.test(text.slice(Math.max(0, match.index - 24), match.index))) return true
    }
  }
  return false
}

// Parameter names include pagination tokens and public keys. The environment
// credential rule is deliberately broader than this header check.
const credential = /(?:^|[_-])(?:password|passwd|secret|credentials?|authorization|auth|cookie|(?:api|access|private|secret|bearer)[_-]?key|token)$/i
const publicToken = /(?:^|[_-])(?:page|cursor|continuation|pagination|public|max)[_-]?token$/i
const headerToken = /^[!#$%&'*+.^_\x60|~0-9A-Za-z-]+$/
const headerTypes = new Set(['string', 'integer', 'boolean'])
const schemaMaps = ['properties', 'patternProperties', '$defs', 'definitions', 'dependentSchemas']
const schemaLists = ['allOf', 'anyOf', 'oneOf', 'prefixItems']
const singleSchemas = [
  'items', 'additionalItems', 'unevaluatedItems', 'additionalProperties', 'unevaluatedProperties',
  'contains', 'propertyNames', 'not', 'if', 'then', 'else', 'contentSchema',
]

export function toolSignals(tool: Record<string, unknown>): Signals {
  const signals: Signals = { invalid: false }
  const headers = new Set<string>()

  function annotation(parent: Record<string, unknown>, key: string, field: string) {
    const text = parent[key]
    if (text === undefined) return
    if (typeof text !== 'string') signals.invalid = true
    else if (!signals.instruction && suspicious(text)) signals.instruction = { parent, key, field }
  }

  // Only a chain of properties from inputSchema can be mirrored into HTTP.
  function header(node: Record<string, unknown>, name?: string) {
    const key = 'x-mcp-header'
    const value = node[key]
    if (name === undefined || typeof value !== 'string' || !headerToken.test(value) || headers.has(value.toLowerCase()) ||
      typeof node.type !== 'string' || !headerTypes.has(node.type)) {
      signals.invalid = true
      return
    }
    headers.add(value.toLowerCase())
    const parameter = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    if (!signals.header && credential.test(parameter) && !publicToken.test(parameter))
      signals.header = { parent: node, key, field: 'inputSchema' }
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
    if (field === 'inputSchema' && 'x-mcp-header' in node) header(node, reachable ? name : undefined)
    for (const key of schemaMaps) {
      const children = node[key]
      if (children === undefined) continue
      if (!isMap(children)) signals.invalid = true
      else for (const [prop, child] of Object.entries(children))
        schema(child, field, reachable && key === 'properties', prop)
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
