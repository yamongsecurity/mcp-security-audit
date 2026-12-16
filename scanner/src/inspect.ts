import { inputError } from './inputs'
import { isMap, type Environment, type Finding, type Options, type Server } from './model'
import { checkServer } from './rules'

function normalizeServerEntry(raw: unknown): Record<string, unknown> | null {
  if (!isMap(raw)) return null
  // Zed context_servers supports command: { path: "npx", args: [...], env: {...} }
  if (isMap(raw.command) && typeof raw.command.path === 'string') {
    return {
      ...raw,
      command: raw.command.path,
      args: raw.command.args ?? raw.args,
      env: raw.command.env ?? raw.env,
    }
  }
  // Continue experimental.modelContextProtocolServers supports transport: { type, command, args, env, url, headers }
  if (isMap(raw.transport)) {
    return {
      ...raw,
      command: raw.transport.command ?? raw.command,
      args: raw.transport.args ?? raw.args,
      env: raw.transport.env ?? raw.env,
      url: raw.transport.url ?? raw.url,
      headers: raw.transport.headers ?? raw.headers,
    }
  }
  return raw
}

function isStringMap(value: unknown): value is Record<string, string> {
  return isMap(value) && Object.values(value).every((item) => typeof item === 'string')
}

function isServer(value: unknown): value is Server {
  if (!isMap(value)) return false
  const endpoints = [value.command, value.url, value.serverUrl, value.httpUrl]
  return endpoints.every((v) => v === undefined || typeof v === 'string') &&
    endpoints.some((v) => typeof v === 'string' && v.trim().length > 0) &&
    (value.args === undefined || (Array.isArray(value.args) && value.args.every((a) => typeof a === 'string'))) &&
    (value.env === undefined || isStringMap(value.env)) &&
    (value.headers === undefined || isStringMap(value.headers))
}

export function inspect(doc: unknown, source: string, host: Environment = {}, home = '', options: Options = {}) {
  const findings: Finding[] = []
  let servers = 0
  let invalid = 0
  let matchedContainer = false

  const validateAndCheck = (rawEntry: unknown, loc: string) => {
    const server = normalizeServerEntry(rawEntry)
    if (!isServer(server)) {
      invalid++
      return
    }
    servers++
    checkServer(server, loc, host, home, findings, options)
  }

  const scanMap = (map: unknown, prefix: string) => {
    matchedContainer = true
    if (!isMap(map)) {
      invalid++
      return
    }
    Object.values(map).forEach((entry, index) => {
      validateAndCheck(entry, source + ' ' + prefix + '[' + (index + 1) + ']')
    })
  }

  const scanArray = (arr: unknown[], prefix: string) => {
    matchedContainer = true
    arr.forEach((entry, index) => {
      validateAndCheck(entry, source + ' ' + prefix + '[' + (index + 1) + ']')
    })
  }

  if (!isMap(doc)) inputError('INVALID_CONFIG')
  for (const key of ['mcpServers', 'servers', 'managedMcpServers', 'context_servers']) {
    if (Object.hasOwn(doc, key)) scanMap(doc[key], key)
  }
  if (isMap(doc.mcp) && Object.hasOwn(doc.mcp, 'servers')) {
    scanMap(doc.mcp.servers, 'mcp.servers')
  }
  if (Object.hasOwn(doc, 'mcp.servers')) {
    scanMap(doc['mcp.servers'], 'mcp.servers')
  }
  if (
    isMap(doc.experimental) &&
    Object.hasOwn(doc.experimental, 'modelContextProtocolServers')
  ) {
    const ext = doc.experimental.modelContextProtocolServers
    if (Array.isArray(ext)) scanArray(ext, 'experimental.modelContextProtocolServers')
    else scanMap(ext, 'experimental.modelContextProtocolServers')
  }
  if (isMap(doc.projects))
    Object.values(doc.projects).forEach((project, i) => {
      if (isMap(project) && Object.hasOwn(project, 'mcpServers'))
        scanMap(project.mcpServers, 'projects[' + (i + 1) + '].mcpServers')
    })
  return { findings, servers, invalid, matchedContainer }
}
