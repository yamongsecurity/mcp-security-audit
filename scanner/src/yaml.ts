import { LineCounter, isAlias, isMap, isScalar, isSeq, parseDocument } from 'yaml'
import type { Node, ParsedNode } from 'yaml'
import type { Mark } from './source-lines'

const MAX_DEPTH = 64

function invalid(): never {
  throw new Error('Invalid YAML')
}

/** Parse a bounded YAML document into JSON-like values and record source lines. */
export function parseYaml(text: string, mark?: Mark): unknown {
  if (/^(\.\.\.)(?=[\t ]|$)/m.test(text)) return invalid()
  const lines = new LineCounter()
  let doc
  try {
    doc = parseDocument(text, {
      version: '1.2',
      schema: 'core',
      uniqueKeys: false,
      lineCounter: lines,
      prettyErrors: false,
      logLevel: 'silent'
    })
  } catch {
    return invalid()
  }
  if (doc.errors.length || doc.warnings.length || doc.directives.yaml?.explicit) return invalid()
  const documentEnd = doc.range?.[2] ?? text.length
  for (const match of text.matchAll(/^---(?=[\t ]|$)/gm)) {
    if (match.index !== undefined && match.index >= documentEnd) return invalid()
  }

  const convert = (node: Node | null, depth: number): unknown => {
    if (node === null) return null
    if (depth > MAX_DEPTH || isAlias(node) || node.tag !== undefined || node.anchor !== undefined) return invalid()
    if (isScalar(node)) {
      const value: unknown = node.value
      if (value === null || typeof value === 'string' || typeof value === 'boolean') return value
      if (typeof value === 'number' && Number.isFinite(value)) return value
      return invalid()
    }
    if (isSeq(node)) {
      const out: unknown[] = []
      for (let i = 0; i < node.items.length; i++) {
        const child = node.items[i]
        const value = convert(child as ParsedNode, depth + 1)
        if (mark) mark(out, String(i), sourceLine(child as Node))
        out.push(value)
      }
      return out
    }
    if (isMap(node)) {
      const out: Record<string, unknown> = {}
      const seen = new Set<string>()
      for (const pair of node.items) {
        if (!isScalar(pair.key) || pair.key.tag !== undefined || pair.key.anchor !== undefined || typeof pair.key.value !== 'string') return invalid()
        const key = pair.key.value
        if (key === '<<' || seen.has(key)) return invalid()
        seen.add(key)
        const valueNode = pair.value as Node | null
        const value = convert(valueNode, depth + 1)
        Object.defineProperty(out, key, { value, enumerable: true, configurable: true, writable: true })
        if (mark) mark(out, key, sourceLine(valueNode ?? pair.key as Node))
      }
      return out
    }
    return invalid()
  }

  const sourceLine = (node: Node): number => {
    const offset = node.range?.[0]
    return typeof offset === 'number' ? lines.linePos(offset).line : 1
  }

  return convert(doc.contents, 0)
}

/*!
Copyright Eemeli Aro <eemeli@gmail.com>

Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.
*/
