import { isMap } from './model'

// ChatWise 26.9.1 stores a command line in tool.config. Accept literal
// arguments and quoted spaces without evaluating shell syntax or variables.
function commandLine(line: unknown) {
  if (typeof line !== 'string' || /[\r\n\0]/.test(line)) return null
  const words: string[] = []
  let quote = ''
  let word = ''
  let started = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (!quote && (ch === ' ' || ch === '\t')) {
      if (started) words.push(word)
      if (words.length > 4096) return null
      word = ''
      started = false
      continue
    }
    started = true
    if (ch === quote) quote = ''
    else if (!quote && (ch === '"' || ch === "'")) quote = ch
    else if (ch === '\\' && quote !== "'" && (line[i + 1] === '"' || (!quote && line[i + 1] === ' ')))
      word += line[++i]
    else if (!quote && /[|;&<>\x60]/.test(ch)) return null
    else word += ch
  }
  if (quote) return null
  if (started) words.push(word)
  if (!words[0]?.trim() || words.length > 4096) return null
  return { command: words[0], args: words.slice(1) }
}

// The editor serializes both lists as newline-separated KEY="value" pairs.
// Split at the first equals sign, preserving quoted equals signs and escapes.
function pairs(raw: unknown, headers: boolean) {
  if (raw === undefined || raw === '') return undefined
  if (typeof raw !== 'string') return null
  const result: Record<string, string> = Object.create(null)
  const seen = new Set<string>()
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue
    const at = line.indexOf('=')
    if (at <= 0) return null
    const key = line.slice(0, at)
    const canonical = headers ? key.toLowerCase() : key
    if (!/^[a-z0-9_.-]+$/i.test(key) || seen.has(canonical)) return null
    seen.add(canonical)
    try {
      const value: unknown = JSON.parse(line.slice(at + 1))
      if (typeof value !== 'string') return null
      result[key] = value
    } catch {
      return null
    }
  }
  return result
}

export function chatWiseServer(config: unknown, enabled: unknown, autoRun: unknown) {
  if (!isMap(config) || ![enabled, autoRun].every(v => v === 0 || v === 1 || v === null)) return null
  const { type, command, args, env, url, headers } = config
  if (args !== undefined) return null
  const common = {
    type, enabled: enabled === null ? undefined : enabled === 1,
    autoApprove: autoRun === 1 ? ['*'] : undefined,
  }
  if (type === 'stdio' && url === undefined && headers === undefined) {
    const launch = commandLine(command)
    return launch && { ...common, ...launch, env: pairs(env, false) }
  }
  if ((type === 'http' || type === 'sse') && typeof url === 'string' && command === undefined && env === undefined)
    return { ...common, url, headers: pairs(headers, true) }
  return null
}
