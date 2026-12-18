import type { Layout } from './clients'
import { isMap } from './model'

export type EncodedField = { parent: object, key: string }
type Visit = (list: unknown, label: string, array?: boolean, encoded?: EncodedField) => void

// Only named inputs and prepared exports accept the older import shapes.
// A native config may contain unrelated commands outside its MCP settings.
export function importLayout(doc: unknown, layout?: Layout): Layout | undefined {
  if (isMap(doc)) {
    if (layout === 'settings.mcp.servers[]' && !Object.hasOwn(doc, 'settings')) return 'single'
    if (layout === 'qwenpaw-card' && Object.hasOwn(doc, 'mcpServers') &&
      !Object.hasOwn(doc, 'endpoint') && !Object.hasOwn(doc, 'protocol')) return 'mcpServers'
    if (layout === 'llama-cpp' && isMap(doc.mcpServers) &&
      !(isMap(doc.config) && Object.hasOwn(doc.config, 'mcpServers'))) return 'llama-server'
  }
  return layout
}

// Decode only the documented string fields. Returning an invalid entry lets
// the scan keep findings from other servers or the other agent in a save.
function decode(value: string): unknown {
  try {
    return JSON.parse(value)
  } catch {
    return undefined
  }
}

const agentFields = ['agent_settings.mcp_server_config', 'deep_research_agent.mcp_server_config']

function browserUse(doc: Record<string, unknown>, visit: Visit) {
  const fields = agentFields.filter(key => Object.hasOwn(doc, key))
  if (Object.hasOwn(doc, 'mcpServers')) visit(doc.mcpServers, 'mcpServers')
  else if (!fields.length) {
    // An MCP-only upload can be a bare map. Do not search other UI settings.
    if (!Object.keys(doc).some(key => /^(agent_settings|deep_research_agent|browser_settings)\./.test(key)))
      visit(doc, 'servers')
    return
  }
  for (const key of fields) {
    const value = doc[key]
    const config = value === null || value === '' ? {} : typeof value === 'string' ? decode(value) : undefined
    const list = isMap(config) && Object.hasOwn(config, 'mcpServers') ? config.mcpServers : config
    visit(list, '["' + key + '"]', false, { parent: doc, key })
  }
}

function llamaSettings(doc: Record<string, unknown>, exported: boolean, visit: Visit) {
  const settings = exported ? doc.config : doc
  const label = exported ? 'config.mcpServers' : 'mcpServers'
  if (!isMap(settings) || (exported && (doc.version !== 1 || Object.hasOwn(doc, 'mcpServers'))))
    return visit(undefined, label)
  if (!Object.hasOwn(settings, 'mcpServers')) return
  const value = settings.mcpServers
  if (typeof value !== 'string') return visit(value, label, true)
  visit(value.trim() ? decode(value) : [], label, true, { parent: settings, key: 'mcpServers' })
}

// Flowise also uses mcpServerConfig to expose a flow as a server. Only
// the selected client tools inside the graph describe outbound connections.
function flowise(doc: Record<string, unknown>, visit: Visit) {
  const sections = ['ChatFlow', 'AgentFlow', 'AgentFlowV2', 'AssistantFlow'].filter(key => Object.hasOwn(doc, key))
  if (!sections.length && !Object.hasOwn(doc, 'nodes')) return visit([doc], 'server', true)

  let unresolved = false
  function graph(flow: unknown, prefix: string, outer?: EncodedField) {
    if (!isMap(flow) || !Array.isArray(flow.nodes)) return visit(undefined, prefix)
    function tool(name: unknown, inputs: unknown, label: string) {
      if (name === 'customMcpServerTool') {
        if (isMap(inputs) && typeof inputs.mcpServerId === 'string' && inputs.mcpServerId.trim()) unresolved = true
        else visit(undefined, label)
      } else if (name === 'customMCP') {
        if (!isMap(inputs)) return visit(undefined, label)
        const config = inputs.mcpServerConfig
        const encoded = typeof config === 'string' ? { parent: inputs, key: 'mcpServerConfig' } : undefined
        visit([typeof config === 'string' ? decode(config) : config], label + '.mcpServerConfig', true, outer ?? encoded)
      }
    }
    flow.nodes.forEach((node, index) => {
      const label = prefix + 'nodes[' + (index + 1) + ']'
      if (!isMap(node) || !isMap(node.data)) return visit(undefined, label)
      const { name, inputs } = node.data
      if (name === 'agentAgentflow' && isMap(inputs) && inputs.agentTools != null) {
        if (!Array.isArray(inputs.agentTools)) return visit(undefined, label)
        inputs.agentTools.forEach((entry, i) => {
          if (!isMap(entry)) return visit(undefined, label)
          tool(entry.agentSelectedTool, entry.agentSelectedToolConfig, label + '.agentTools[' + (i + 1) + ']')
        })
      } else if (name === 'toolAgentflow' && isMap(inputs)) {
        tool(inputs.selectedTool || inputs.toolAgentflowSelectedTool,
          inputs.selectedToolConfig || inputs.toolAgentflowSelectedToolConfig, label)
      } else tool(name, inputs, label)
    })
  }

  // Even an empty export is a recognized input.
  visit([], 'nodes', true)
  if (!sections.length) graph(doc, '')
  for (const key of sections) {
    const rows = doc[key]
    if (!Array.isArray(rows)) {
      visit(undefined, key)
      continue
    }
    rows.forEach((row, i) => {
      if (!isMap(row) || typeof row.flowData !== 'string') return visit(undefined, key)
      graph(decode(row.flowData), key + '[' + (i + 1) + '].flowData.', { parent: row, key: 'flowData' })
    })
  }
  if (unresolved) return 'unresolved' as const
}

function isEndpoint(value: unknown): value is Record<string, unknown> {
  return isMap(value) && (typeof value.command === 'string' || typeof value.url === 'string')
}

// A Copilot server can be named after a container, including "mcpServers".
// Keep a wrapper with valid children even when a sibling called "command"
// or "url" is malformed. Environment variables and headers are string maps.
export function isProjectServer(value: unknown) {
  return isEndpoint(value) && !Object.entries(value).some(([key, child]) =>
    key !== 'env' && key !== 'headers' && isEndpoint(child))
}

// A direct server object or bare alias map is ambiguous. Only accept one
// through a profile that documents this shape, never by searching arbitrary JSON.
export function selectServers(doc: unknown, layout: Layout, visit: Visit) {
  if (layout === 'huggingchat-ui' || ((layout === 'nomi' || layout === 'llama-cpp') && Array.isArray(doc)))
    return visit(doc, 'servers', true)
  if (!isMap(doc)) return visit(undefined, 'servers')
  if (layout === 'flowise') return flowise(doc, visit)
  if (layout === 'langflow') {
    if (Object.hasOwn(doc, 'mcpServers')) return visit(doc.mcpServers, 'mcpServers')
    // The dialog prefers named entries even when the map also has a top-level URL.
    const endpoint = (v: unknown) => isMap(v) && (Object.hasOwn(v, 'command') || Object.hasOwn(v, 'url'))
    const named = Object.entries(doc).filter(([, value]) => endpoint(value))
    if (named.length) return visit(Object.fromEntries(named), 'servers')
    if (endpoint(doc)) visit([doc], 'server', true)
    return
  }
  if (layout === 'deepchat' || layout === 'ragflow') {
    if (Object.hasOwn(doc, 'mcpServers')) visit(doc.mcpServers, 'mcpServers')
    return
  }
  if (layout === 'sim' || layout === 'weknora') {
    if (Object.hasOwn(doc, 'mcpServers')) return visit(doc.mcpServers, 'mcpServers')
    if (Object.hasOwn(doc, 'url')) visit([doc], 'server', true)
    return
  }
  if (layout === 'browser-use') return browserUse(doc, visit)
  if (layout === 'llama-ui' || layout === 'llama-cpp')
    return llamaSettings(doc, layout === 'llama-cpp' && Object.hasOwn(doc, 'config'), visit)
  if (layout === 'llama-server') return visit(doc.mcpServers, 'mcpServers')
  if (layout === 'qwenpaw-card') {
    if (doc.protocol === 'mcp') visit([doc], 'driver', true)
    return
  }
  if (layout === 'note-gen' || layout === 'nomi') {
    // The native stores differ from the mcpServers JSON these apps import.
    if (layout === 'note-gen' && Object.hasOwn(doc, 'mcp.servers'))
      visit(doc['mcp.servers'], '["mcp.servers"]', true)
    if (Object.hasOwn(doc, 'mcpServers')) visit(doc.mcpServers, 'mcpServers')
    return
  }
  if (layout === 'wrapped-map' || layout === 'copilot-project') {
    if (Object.hasOwn(doc, 'mcpServers') && !(layout === 'copilot-project' && isProjectServer(doc.mcpServers)))
      return visit(doc.mcpServers, 'mcpServers')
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

function transportType(value: unknown) {
  return value === 'streamable_http' || value === 'streamableHttp' || value === 'streamable'
    ? 'streamable-http' : value
}

// Keep the common map reader for previously accepted declarations outside
// these clients' native remote server formats.
export function entryLayout(layout: Layout | undefined, prefix: string, entry: unknown) {
  if (layout === 'weknora' && prefix === 'mcpServers') return 'mcpServers'
  if (layout === 'ragflow' && isMap(entry) && !Object.hasOwn(entry, 'url')) return 'mcpServers'
  return layout
}

export function hasLegacyBindings(values: Record<string, unknown>) {
  return Object.hasOwn(values, 'public') || Object.hasOwn(values, 'secret_refs')
}

// A credential binding describes a reference, never a value to dereference.
// Use the scanner's variable-reference syntax without retaining private aliases.
const credentialReference = '$CREDENTIAL'

function driverBindings(values: unknown) {
  if (!isMap(values)) return values
  if (hasLegacyBindings(values)) {
    const literals = values.public ?? {}
    const refs = values.secret_refs ?? {}
    if (!isMap(literals) || !isMap(refs) || Object.keys(values).some(k => k !== 'public' && k !== 'secret_refs'))
      return null
    const entries = Object.entries(refs)
    if (entries.some(([key, ref]) => Object.hasOwn(literals, key) || typeof ref !== 'string' || !ref.trim()))
      return null
    return { ...literals, ...Object.fromEntries(entries.map(([key]) => [key, credentialReference])) }
  }
  return Object.fromEntries(Object.entries(values).map(([key, spec]) => {
    if (isMap(spec)) {
      if (spec.source === 'literal' && typeof spec.value === 'string') return [key, spec.value]
      if (spec.source === 'credential' && typeof spec.field === 'string' && spec.field.trim() &&
        (spec.format === undefined || (typeof spec.format === 'string' && spec.format.includes('{value}'))))
        return [key, credentialReference]
    }
    return [key, spec]
  }))
}

function nativeServer(raw: Record<string, unknown>, endpoint: Record<string, unknown>, card: boolean) {
  if (raw.enabled !== undefined && typeof raw.enabled !== 'boolean') return null
  if (card && typeof raw.name !== 'string') return null
  const type = card ? transportType(endpoint.transport ?? 'stdio') : endpoint.type
  if (type === 'stdio') {
    if (endpoint.url !== undefined) return null
    return {
      enabled: raw.enabled, type, command: endpoint.command, args: endpoint.args,
      env: card ? driverBindings(endpoint.env) : endpoint.env,
    }
  }
  const remote = type === 'http' || (card && (type === 'sse' || type === 'streamable-http'))
  if (!remote || endpoint.command !== undefined) return null
  return {
    enabled: raw.enabled, type, url: endpoint.url,
    headers: card ? driverBindings(endpoint.headers) : endpoint.headers,
  }
}

// Chat UI stores custom headers as pairs. Reject ambiguous credentials
// instead of letting one spelling silently overwrite another.
function chatHeaders(value: unknown) {
  if (!Array.isArray(value)) return value
  const headers: Record<string, string> = Object.create(null)
  const seen = new Set<string>()
  for (const pair of value) {
    if (!isMap(pair) || typeof pair.key !== 'string' || !pair.key.trim() ||
      typeof pair.value !== 'string') return null
    const key = pair.key.trim()
    if (seen.has(key.toLowerCase())) return null
    seen.add(key.toLowerCase())
    headers[key] = pair.value
  }
  return headers
}

// Select the source of each value once so that normalized security checks
// and repository SARIF both refer to the same field.
export function profileFields(raw: Record<string, unknown>, layout: Layout) {
  if (layout === 'llama-server' || layout === 'llama-ui' || layout === 'llama-cpp' ||
    layout === 'huggingchat-ui' || layout === 'sim' || layout === 'weknora' || layout === 'ragflow') {
    return {
      native: false, source: raw, vector: false, headerSource: raw,
      headers: 'headers', env: 'env', url: 'url', command: 'command',
    } as const
  }
  if (layout === 'settings.mcp.servers[]' || layout === 'qwenpaw-card') {
    const endpoint = layout === 'qwenpaw-card' ? raw.endpoint : raw.transport
    if (!isMap(endpoint)) return null
    return {
      native: true, source: endpoint, vector: false, headerSource: endpoint,
      headers: 'headers', env: 'env', url: 'url', command: 'command',
    } as const
  }
  const goose = layout === 'extensions'
  const vector = Array.isArray(raw.command)
  const auth = layout === 'mcp_servers[]' && isMap(raw.auth) ? raw.auth : undefined
  const options = layout === 'continue' && raw.requestOptions !== undefined ? raw.requestOptions : raw.requestInit
  const request = isMap(options) ? options : undefined
  const headerSource = auth?.headers !== undefined ? auth : request?.headers !== undefined ? request : raw
  const headers = layout === 'deepchat' && raw.customHeaders !== undefined ? 'customHeaders' :
    headerSource === raw && raw.requestHeaders !== undefined ? 'requestHeaders' : 'headers'
  const env = goose ? 'envs' : raw.environment !== undefined ? 'environment' : 'env'
  const url = goose ? 'uri' : raw.baseUrl !== undefined ? 'baseUrl' : raw.base_url !== undefined ? 'base_url' : 'url'
  const command = goose ? 'cmd' : raw.executable !== undefined ? 'executable' : 'command'
  return { native: false, source: raw, vector, headerSource, headers, env, url, command } as const
}

export function profileServer(raw: Record<string, unknown>, layout: Layout) {
  // RAGFlow flattens substitution variables alongside its connection fields.
  // A variable named "command" or "env" is not a local launch instruction.
  if (layout === 'ragflow') {
    if (raw.authorization_token !== undefined && typeof raw.authorization_token !== 'string') return null
    return { url: raw.url, type: transportType(raw.type), headers: raw.headers, ragflowVariables: raw }
  }
  if (layout === 'weknora') {
    if (raw.command !== undefined) return null
    const type = raw.type ?? raw.transport
    return {
      url: raw.url, headers: raw.headers,
      type: type === 'http-streamable' ? 'streamable-http' : transportType(type),
    }
  }
  if (layout === 'continue' && (
    (raw.requestOptions !== undefined && !isMap(raw.requestOptions)) ||
    (raw.apiKey !== undefined && typeof raw.apiKey !== 'string')
  )) return null
  if (layout === 'huggingchat-ui' || layout === 'sim') {
    if (raw.command !== undefined) return null
    return { url: raw.url, headers: layout === 'huggingchat-ui' ? chatHeaders(raw.headers) : raw.headers }
  }
  if (layout === 'llama-server')
    return { command: raw.command, args: raw.args, env: raw.env }
  if (layout === 'llama-cpp' || layout === 'llama-ui') {
    if (raw.enabled !== undefined && typeof raw.enabled !== 'boolean') return null
    let headers = raw.headers
    if (typeof headers === 'string') {
      if (!headers.trim()) headers = undefined
      else {
        headers = decode(headers)
        if (!isMap(headers)) return null
      }
    }
    return { url: raw.url, headers, enabled: raw.enabled }
  }
  const fields = profileFields(raw, layout)
  if (!fields) return null
  if (fields.native) return nativeServer(raw, fields.source, layout === 'qwenpaw-card')
  const { vector, headerSource, headers, env, url, command } = fields
  if (headers === 'customHeaders' && (headerSource !== raw || raw.requestHeaders !== undefined)) return null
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
    type: transportType(transport),
    command: Array.isArray(raw.command) ? raw.command[0] : raw[command],
    args: Array.isArray(raw.command) ? raw.command.slice(1) : raw.args,
    env: raw[env],
    headers: headerSource[headers],
    url: raw[url],
  }
}
