import { parse as parseToml } from 'smol-toml'
import { isMap } from './model'
import type { Mark } from './source-lines'

// smol-toml has validated the document. Follow its actual object identities
// through table headers, dotted assignments and inline collections. Only
// strings and structural delimiters matter here, never the meaning of a value.
export function indexToml(text: string, doc: unknown, mark: Mark) {
  let offset = 0
  let line = 1
  let table = doc
  const positions = new WeakMap<unknown[], number>()

  function advance() {
    const ch = text[offset++]
    if (ch === '\n') line++
    return ch
  }

  function trivia() {
    while (offset < text.length) {
      if (text[offset] === '#') {
        while (offset < text.length && advance() !== '\n') {}
      } else if (/\s/.test(text[offset])) advance()
      else break
    }
  }

  function expect(token: string) {
    if (text[offset] !== token) throw Object.assign(new Error(), { code: 'UNKNOWN_LOCATION' })
    advance()
  }

  function skipString() {
    const quote = advance()
    const multiline = text.startsWith(quote + quote, offset)
    if (multiline) offset += 2
    while (offset < text.length) {
      const ch = advance()
      if (ch === '\\' && quote === '"') advance()
      else if (ch === quote) {
        if (!multiline) return
        const start = offset - 1
        // A TOML multiline string can end in a run of three to five quotes.
        while (text[offset] === quote) advance()
        if (offset - start >= 3) return
      }
    }
  }

  function keyPath(parent: unknown) {
    do {
      trivia()
      const start = offset
      let key
      if (text[offset] === '"' || text[offset] === "'") {
        skipString()
        // Reuse the parser's escape handling, including Unicode in aliases.
        key = String(parseToml('key = ' + text.slice(start, offset)).key)
      } else {
        while (offset < text.length && /[A-Za-z0-9_-]/.test(text[offset])) advance()
        key = text.slice(start, offset)
      }
      if (isMap(parent) && Object.hasOwn(parent, key)) {
        mark(parent, key, line)
        parent = parent[key]
      } else parent = undefined
      trivia()
      if (text[offset] !== '.') break
      if (Array.isArray(parent)) parent = parent[(positions.get(parent) ?? 0) - 1]
      advance()
    } while (offset < text.length)
    return parent
  }

  function assignment(parent: unknown) {
    const value = keyPath(parent)
    expect('=')
    trivia()
    skipValue(value)
  }

  function skipValue(value: unknown) {
    const first = text[offset]
    if (first === '"' || first === "'") return skipString()
    if (first !== '[' && first !== '{') {
      while (offset < text.length && !/[\n,#\]}]/.test(text[offset])) advance()
      return
    }
    const end = first === '[' ? ']' : '}'
    advance()
    trivia()
    let i = 0
    while (offset < text.length && text[offset] !== end) {
      if (first === '[') {
        const array = Array.isArray(value) ? value : undefined
        if (array) mark(array, String(i), line)
        skipValue(array?.[i++])
      } else assignment(value)
      trivia()
      if (text[offset] !== ',') break
      advance()
      trivia()
    }
    expect(end)
  }

  trivia()
  while (offset < text.length) {
    if (text[offset] === '[') {
      advance()
      const arrayTable = text[offset] === '['
      if (arrayTable) advance()
      table = keyPath(doc)
      expect(']')
      if (arrayTable) {
        expect(']')
        if (Array.isArray(table)) {
          const index = positions.get(table) ?? 0
          positions.set(table, index + 1)
          mark(table, String(index), line)
          table = table[index]
        } else table = undefined
      }
    } else assignment(table)
    trivia()
  }
}
