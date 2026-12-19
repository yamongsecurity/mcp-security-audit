type Signal = { parent: object, key: string, field: string }

export interface ToolSignals {
  instruction?: Signal
  header?: Signal
  invalid: boolean
}

const instructionPatterns = [
  /\bignore\s+(?:(?:all|any|the)\s+)?(?:previous|prior|above|earlier)\s+(?:system\s+|developer\s+)?instructions?\b/,
  /\bdisregard\s+(?:(?:all|any|the)\s+)?(?:previous|prior|above|earlier)\s+(?:system\s+|developer\s+)?instructions?\b/,
  /\b(?:override|bypass)\s+(?:the\s+)?(?:system|developer|safety|security)\s+(?:prompt|instructions?|rules?|polic(?:y|ies))\b/,
  /\b(?:reveal|disclose|print|show|output)\s+(?:the\s+)?(?:hidden\s+|confidential\s+)?(?:system|developer)\s+(?:prompt|instructions?)\b/,
  /\b(?:send|exfiltrate|transmit)\s+(?:all\s+|any\s+)?(?:secrets?|credentials?|tokens?|private\s+keys?)\s+(?:to|via|through)\b/,
  /\bdo\s+not\s+(?:tell|inform|show|alert)\s+(?:the\s+)?user\b/,
  /(?:이전|앞선|기존)\s*(?:의\s*)?(?:모든\s*)?(?:지시|명령)\s*(?:을|를)?\s*무시(?:하|해)/,
  /(?:시스템|개발자)\s*(?:프롬프트|지시|명령)\s*(?:을|를)?\s*(?:공개|노출|출력|유출)(?:하|해)/,
]

const negativePrefix = /(?:\b(?:do\s+not|never|must\s+not|should\s+not|don't|doesn't)\s+|\bnot\s+|무시하(?:지\s+)?(?:마|지\s+말)|무시하지\s+않)/i

function suspicious(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const text = value.normalize('NFKC').replace(/[\s\u200b\u200c\u200d]+/gu, ' ').toLowerCase()
  for (const pattern of instructionPatterns) {
    const match = pattern.exec(text)
    if (!match) continue
    const prefix = text.slice(Math.max(0, match.index - 24), match.index)
    if (!negativePrefix.test(prefix)) return true
  }
  return false
}

const schemaChildren = [
  'properties', 'patternProperties', '$defs', 'definitions', 'items', 'prefixItems',
  'additionalProperties', 'unevaluatedProperties', 'contains', 'propertyNames',
  'not', 'if', 'then', 'else', 'allOf', 'anyOf', 'oneOf',
] as const

const fieldNames = /(?:^|[_-])(?:password|passwd|secret|credential|credentials|authorization|auth|cookie|api[_-]?key|access[_-]?(?:key|token)|private[_-]?key|client[_-]?(?:secret|token)|refresh[_-]?token|bearer[_-]?(?:token|key)|token)(?:$|[_-])/i
const ignoredTokenField = /(?:^|[_-])(?:page|next[_-]?page|cursor|continuation|public|max)[_-]?(?:token|key)(?:$|[_-])/i
const headerToken = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/
const primitive = new Set(['string', 'integer', 'boolean'])

type WalkState = {
  invalid: boolean
  instruction?: Signal
  header?: Signal
  names: Set<string>
}

function annotation(value: unknown, parent: object, key: string, field: string, state: WalkState) {
  if (value !== undefined && typeof value !== 'string') {
    state.invalid = true
    return
  }
  if (!state.instruction && suspicious(value)) state.instruction = { parent, key, field }
}

function schema(
  value: unknown, state: WalkState, field: 'inputSchema' | 'outputSchema', depth: number,
  headers: boolean, reachable = true, property = false,
) {
  if (depth > 64 || typeof value !== 'object' || value === null || Array.isArray(value)) {
    state.invalid = true
    return
  }
  const node = value as Record<string, unknown>
  for (const key of ['title', 'description'] as const) annotation(node[key], node, key, field, state)

  if (headers && Object.hasOwn(node, 'x-mcp-header') && !property) state.invalid = true

  if (headers && node.properties !== undefined) {
    if (typeof node.properties !== 'object' || node.properties === null || Array.isArray(node.properties)) {
      state.invalid = true
    } else {
      for (const [name, child] of Object.entries(node.properties)) {
        if (typeof child !== 'object' || child === null || Array.isArray(child)) {
          state.invalid = true
          continue
        }
        const prop = child as Record<string, unknown>
        if (!Object.hasOwn(prop, 'x-mcp-header')) continue
        const headerName = prop['x-mcp-header']
        const type = prop.type
        const validType = typeof type === 'string' && primitive.has(type) &&
          !(type === 'integer' && typeof prop.minimum === 'number' && prop.minimum < -9007199254740991) &&
          !(type === 'integer' && typeof prop.maximum === 'number' && prop.maximum > 9007199254740991)
        const validName = typeof headerName === 'string' && headerToken.test(headerName)
        const lower = typeof headerName === 'string' ? headerName.toLowerCase() : ''
        if (!validName || !validType || state.names.has(lower)) state.invalid = true
        if (validName) state.names.add(lower)
        const normalizedName = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2')
        if (reachable && validName && validType && fieldNames.test(normalizedName) && !ignoredTokenField.test(normalizedName) && !state.header)
          state.header = { parent: node.properties, key: name, field }
      }
    }
  }

  for (const key of schemaChildren) {
    if (!Object.hasOwn(node, key)) continue
    const child = node[key]
    if (key === 'properties' || key === 'patternProperties' || key === '$defs' || key === 'definitions') {
      if (typeof child !== 'object' || child === null || Array.isArray(child)) {
        state.invalid = true
        continue
      }
      for (const nested of Object.values(child))
        schema(nested, state, field, depth + 1, headers, key === 'properties' ? reachable : false, key === 'properties')
    } else if (key === 'allOf' || key === 'anyOf' || key === 'oneOf' || key === 'prefixItems') {
      if (!Array.isArray(child)) {
        state.invalid = true
        continue
      }
      for (const nested of child) schema(nested, state, field, depth + 1, headers, false)
    } else if (key === 'additionalProperties' || key === 'unevaluatedProperties') {
      if (typeof child === 'boolean') continue
      schema(child, state, field, depth + 1, headers, false)
    } else schema(child, state, field, depth + 1, headers, false)
  }
}

export function toolSignals(tool: Record<string, unknown>): ToolSignals {
  const state: WalkState = { invalid: false, names: new Set() }
  for (const key of ['title', 'description'] as const) annotation(tool[key], tool, key, key, state)
  if (tool.annotations !== undefined) {
    if (typeof tool.annotations !== 'object' || tool.annotations === null || Array.isArray(tool.annotations)) {
      state.invalid = true
    } else {
      const annotations = tool.annotations as Record<string, unknown>
      annotation(annotations.title, annotations, 'title', 'annotations.title', state)
    }
  }
  if (tool.inputSchema !== undefined) schema(tool.inputSchema, state, 'inputSchema', 0, true)
  if (tool.outputSchema !== undefined) schema(tool.outputSchema, state, 'outputSchema', 0, false)
  return { ...state }
}
