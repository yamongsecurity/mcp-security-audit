import type { Layout } from './clients'
import { isMap } from './model'

type Visit = (list: unknown, label: string, array?: boolean) => void

// A direct server object or bare alias map is ambiguous. Only accept one
// through a profile that documents this shape, never by searching arbitrary JSON.
export function selectServers(doc: unknown, layout: Layout, visit: Visit) {
  if (layout === 'list' || (layout === 'nomi' && Array.isArray(doc))) return visit(doc, 'servers', true)
  if (!isMap(doc)) return visit(undefined, 'servers')
  if (layout === 'note-gen' || layout === 'nomi') {
    // The native stores differ from the mcpServers JSON these apps import.
    if (layout === 'note-gen' && Object.hasOwn(doc, 'mcp.servers'))
      visit(doc['mcp.servers'], '["mcp.servers"]', true)
    if (Object.hasOwn(doc, 'mcpServers')) visit(doc.mcpServers, 'mcpServers')
    return
  }
  if (layout === 'wrapped-map') {
    if (Object.hasOwn(doc, 'mcpServers')) return visit(doc.mcpServers, 'mcpServers')
    return visit(doc, 'servers')
  }
  if (layout === 'project-servers') {
    // Multiple clients use mcp_servers.json with different containers.
    if (Object.hasOwn(doc, 'servers')) visit(doc.servers, 'servers', true)
    if (Object.hasOwn(doc, 'mcp_servers')) visit(doc.mcp_servers, 'mcp_servers')
    if (Object.hasOwn(doc, 'mcpServers')) visit(doc.mcpServers, 'mcpServers')
    return
  }
  if (layout === 'map') return visit(doc, 'servers')
  if (layout === 'single') return visit([doc], 'server', true)
  if (layout === 'either') {
    for (const key of ['servers', 'mcpServers']) if (Object.hasOwn(doc, key)) visit(doc[key], key)
    return
  }
  if (layout === 'amp.mcpServers') {
    if (Object.hasOwn(doc, layout)) visit(doc[layout], layout)
    return
  }
  if (layout === 'opencode') {
    if (!Object.hasOwn(doc, 'mcp')) return
    // Both the original flat map and the newer servers subtable are in use.
    const mcp = doc.mcp
    if (isMap(mcp) && Object.hasOwn(mcp, 'servers')) visit(mcp.servers, 'mcp.servers')
    else visit(mcp, 'mcp')
    return
  }
  const label = layout.replace(/\[\]$/, '')
  let value: unknown = doc
  for (const key of label.split('.')) {
    if (!isMap(value)) return visit(undefined, label)
    if (!Object.hasOwn(value, key)) return
    value = value[key]
  }
  visit(value, label, layout.endsWith('[]'))
}

// Select the source of each value once so that normalized security checks
// and repository SARIF both refer to the same field.
export function profileFields(raw: Record<string, unknown>, layout: Layout) {
  const goose = layout === 'extensions'
  const vector = Array.isArray(raw.command)
  const auth = layout === 'mcp_servers[]' && isMap(raw.auth) ? raw.auth : undefined
  const request = isMap(raw.requestInit) ? raw.requestInit : undefined
  const headerSource = auth?.headers !== undefined ? auth : request?.headers !== undefined ? request : raw
  const headers = headerSource === raw && raw.requestHeaders !== undefined ? 'requestHeaders' : 'headers'
  const env = goose ? 'envs' : raw.environment !== undefined ? 'environment' : 'env'
  const url = goose ? 'uri' : raw.baseUrl !== undefined ? 'baseUrl' : raw.base_url !== undefined ? 'base_url' : 'url'
  const command = goose ? 'cmd' : raw.executable !== undefined ? 'executable' : 'command'
  return { vector, headerSource, headers, env, url, command }
}

export function profileServer(raw: Record<string, unknown>, layout: Layout) {
  const { vector, headerSource, headers, env, url, command } = profileFields(raw, layout)
  if (command !== 'command' && raw.command !== undefined) return null
  if (vector && raw.args !== undefined) return null
  if (headerSource !== raw && raw.requestHeaders !== undefined) return null
  if (url === 'baseUrl' && raw.base_url !== undefined) return null
  if (Array.isArray(raw.command) && !raw.command.length) return null
  if ((headerSource !== raw || headers !== 'headers') && raw.headers !== undefined) return null
  if ((env !== 'env' && raw.env !== undefined) || (url !== 'url' && raw.url !== undefined)) return null
  const transport = raw.type ?? raw.transport ?? raw.protocol
  return {
    ...raw,
    type: transport === 'streamable_http' || transport === 'streamableHttp' || transport === 'streamable'
      ? 'streamable-http' : transport,
    command: Array.isArray(raw.command) ? raw.command[0] : raw[command],
    args: Array.isArray(raw.command) ? raw.command.slice(1) : raw.args,
    env: raw[env],
    headers: headerSource[headers],
    url: raw[url],
  }
}
