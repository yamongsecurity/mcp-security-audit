import path from 'node:path'
import type { Layout } from './clients'
import { hasLegacyBindings, profileFields } from './profiles'
import { isMap } from './model'

export interface Point {
  uri: string
  line: number
}

export type Mark = (parent: object, key: string, line: number) => void
export type Locate = (field: string, member?: string | number) => Point | undefined
const maxEntries = 300_000

// Use parsed object identity, never the display ordinal, an alias search or a
// substring of a credential. Only repository SARIF stores the index.
export class SourceLines {
  private readonly lines = new WeakMap<object, Map<string, Point>>()

  constructor(private readonly root: string) {}

  relative(full: string): string {
    const relative = path.relative(this.root, full)
    const parts = relative.split(path.sep)
    if (path.isAbsolute(relative) || parts.some(part =>
      part === '..' || part.toLowerCase() === '.git' || /[\\:\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(part)))
      throw Object.assign(new Error(), { code: 'OUTSIDE_REPOSITORY' })
    return parts.map(encodeURIComponent).join('/')
  }

  marker(full: string, keepFirst = false): Mark {
    const uri = this.relative(full)
    let count = 0
    return (parent, key, line) => {
      if (++count > maxEntries) throw Object.assign(new Error(), { code: 'LOCATION_LIMIT' })
      let fields = this.lines.get(parent)
      if (!fields) this.lines.set(parent, fields = new Map())
      // TOML subtables revisit their containing keys. JSON permits duplicate
      // keys, where JSON.parse retains the last occurrence instead.
      if (!keepFirst || !fields.has(key)) fields.set(key, { uri, line })
    }
  }

  get(parent: unknown, key: string | number) {
    if (!parent || typeof parent !== 'object') return undefined
    return this.lines.get(parent)?.get(String(key))
  }
}

// JSON.parse has already validated the input. Walk the same tokens in source
// order so duplicate keys use the last value and numeric keys keep their lines.
export function indexJson(text: string, doc: unknown, mark?: Mark, strict = false) {
  type Frame = { value: unknown, index: number, key?: string, keys?: Set<string> }
  const stack: Frame[] = []
  let count = 0
  let line = 1
  for (const [token] of text.matchAll(/\r\n?|\n|"(?:[^"\\]|\\.)*"|[{}\[\]]|[^\s,:"{}\[\]]+/g)) {
    if (token[0] === '\n' || token[0] === '\r') {
      line++
      continue
    }
    if (token === '}' || token === ']') {
      stack.pop()
      continue
    }
    const frame = stack.at(-1)
    let value = doc
    if (frame) {
      if (frame.index < 0 && frame.key === undefined) {
        const key: string = JSON.parse(token)
        if (frame.keys?.has(key)) throw Object.assign(new Error(), { code: 'DUPLICATE_KEY' })
        frame.keys?.add(key)
        frame.key = key
        continue
      }
      const key = frame.key ?? String(frame.index++)
      frame.key = undefined
      const parent = frame.value
      value = undefined
      if ((isMap(parent) || Array.isArray(parent)) && Object.hasOwn(parent, key)) {
        if (strict && ++count > maxEntries) throw Object.assign(new Error(), { code: 'LOCATION_LIMIT' })
        mark?.(parent, key, line)
        value = Array.isArray(parent) ? parent[Number(key)] : parent[key]
        if (strict && typeof value === 'number' &&
          (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value))))
          throw Object.assign(new Error(), { code: 'UNSAFE_NUMBER' })
      }
    }
    if (token === '{' || token === '[') {
      if (stack.length >= 64) throw Object.assign(new Error(), { code: 'LOCATION_LIMIT' })
      stack.push({ value, index: token === '[' ? 0 : -1, keys: strict && token === '{' ? new Set() : undefined })
    }
  }
}

// Map normalized fields back to their source objects. Settings describing
// absent safeguards use the containing declaration when there is no value.
export function serverLocator(lines: SourceLines, list: object, key: string, raw: unknown, codex: boolean, layout?: Layout): Locate {
  const server = lines.get(list, key)
  if (!isMap(raw)) return () => server
  const locate = entryLocator(lines, raw, server, codex, layout)
  return (field, member) => {
    if (field.startsWith('.oauth.')) return lines.get(raw.oauth, field.slice('.oauth.'.length)) ?? server
    if (field === '.apiKey.key') return lines.get(raw.apiKey, 'key') ?? server
    if (codex && field.startsWith('.tools[') && typeof member === 'string' && isMap(raw.tools))
      return lines.get(raw.tools[member], 'approval_mode') ?? server
    return locate(field, member)
  }
}

function entryLocator(lines: SourceLines, raw: Record<string, unknown>, server: Point | undefined, codex: boolean, layout?: Layout): Locate {
  if (layout) {
    const fields = profileFields(raw, layout)
    if (!fields) return () => server
    const { source } = fields
    const launch = lines.get(source, fields.command) ?? lines.get(source, fields.url)
    const fallback = fields.native ? launch ?? server : server ?? launch
    return (field, member) => {
      const arg = /^\.args\[(\d+)\]$/.exec(field)
      const name = arg ? 'args' : field.slice(1)
      const item = arg?.[1] ?? member
      if (layout === 'ragflow' && name === 'variables' && item !== undefined)
        return lines.get(raw, item) ?? fallback
      if (fields.vector && (name === 'args' || name === 'command')) {
        const index = name === 'args' && item !== undefined ? Number(item) + 1 : 0
        return lines.get(raw.command, index) ?? fallback
      }
      const parent = name === 'enabled' ? raw : name === 'headers' ? fields.headerSource : source
      const actual = name === 'command' || name === 'headers' || name === 'url' || name === 'env' ? fields[name] : name
      const values = parent[actual]
      if (layout === 'huggingchat-ui' && name === 'headers' && Array.isArray(values)) {
        const header = values.find(pair => pair.key.trim() === item)
        return lines.get(header, 'value') ?? fallback
      }
      if (layout === 'qwenpaw-card' && item !== undefined && isMap(values)) {
        if (hasLegacyBindings(values))
          return lines.get(values.public, item) ?? lines.get(values.secret_refs, item) ?? fallback
        const binding = values[item]
        if (isMap(binding) && binding.source === 'literal') return lines.get(binding, 'value') ?? fallback
      }
      const point = item === undefined ? undefined : lines.get(values, item)
      return point ?? lines.get(parent, actual) ?? fallback
    }
  }
  const zed = !codex && isMap(raw.command) && typeof raw.command.path === 'string' ? raw.command : undefined
  const transport = !codex && !zed && isMap(raw.transport) ? raw.transport : undefined
  return (field, member) => {
    const arg = /^\.args\[(\d+)\]$/.exec(field)
    const name = arg ? 'args' : field.slice(1)
    const nested = zed && ['command', 'args', 'env'].includes(name) ? zed :
      transport && ['command', 'args', 'env', 'url', 'headers'].includes(name) ? transport : undefined
    const actual = zed && name === 'command' ? 'path' : name
    const parent = nested && nested[actual] != null ? nested : raw
    const item = arg?.[1] ?? member
    const point = item === undefined ? undefined : lines.get(parent[actual], item)
    return point ?? lines.get(parent, actual) ?? server
  }
}
