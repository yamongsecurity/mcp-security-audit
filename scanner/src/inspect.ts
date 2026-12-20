import { inputError } from './inputs'
import { inventoryEntry, type InventoryEntry } from './inventory'
import { isMap, type Environment, type Finding, type Options, type Origin, type RemoteAuth, type Server } from './model'
import { llamaServer } from './clients'
import { hasMaskedCredentials } from './credentials'
import { toolPolicy } from './approvals'
import { entryLayout, isProjectServer, profileServer, selectServers, type EncodedField } from './profiles'
import { serverLocator } from './source-lines'
import { checkServer } from './rules'
import { pathSyntax } from './filesystem'
import { checkSupplyChain, type SupplyEntry } from './supply-chain'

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
      type: raw.transport.type ?? raw.type,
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

function isForwardedVariable(value: unknown) {
  if (typeof value === 'string') return Boolean(value.trim())
  return isMap(value) && typeof value.name === 'string' && Boolean(value.name.trim()) &&
    (value.source === 'local' || value.source === 'remote')
}

// Codex config.toml also contains unrelated settings. Only project MCP fields
// into the common model. Never resolve variable references or header helpers.
function normalizeCodex(raw: unknown) {
  if (!isMap(raw) || (raw.command === undefined) === (raw.url === undefined)) return null
  if (raw.enabled !== undefined && typeof raw.enabled !== 'boolean') return null
  if (raw.env_vars !== undefined &&
    (!Array.isArray(raw.env_vars) || !raw.env_vars.every(isForwardedVariable))) return null
  return {
    command: raw.command,
    args: raw.args,
    env: raw.env,
    url: raw.url,
    headers: raw.http_headers,
    enabled: raw.enabled,
  }
}

// Read only fields owned by this client. Never trust normalized field names
// supplied by the configuration or infer the client from a shared container.
function remoteAuth(raw: unknown, client: string | undefined, prefix: string): RemoteAuth | undefined {
  const cliOAuth = client === 'Gemini CLI' || client === 'Qwen Code'
  if (!isMap(raw) || (!cliOAuth && client !== 'Codex' && client !== 'LibreChat' && client !== 'OpenCode')) return
  if (client === 'OpenCode' && (raw.type !== 'remote' || raw.oauth === false)) return
  if (client !== 'Codex' && !(typeof raw.url === 'string' && raw.url.trim()) &&
    !(cliOAuth && typeof raw.httpUrl === 'string' && raw.httpUrl.trim())) return
  const auth: RemoteAuth = { client }
  if (client === 'Codex') {
    if (typeof raw.bearer_token_env_var === 'string') auth.bearerTokenEnvVar = raw.bearer_token_env_var
    else if (raw.bearer_token_env_var !== undefined) auth.invalid = true
    if (isStringMap(raw.env_http_headers)) auth.envHttpHeaders = raw.env_http_headers
    else if (raw.env_http_headers !== undefined) auth.invalid = true
  }
  if (isMap(raw.oauth)) {
    const camelCase = cliOAuth || (client === 'OpenCode' && prefix === 'mcp')
    const secretKey = camelCase ? 'clientSecret' : 'client_secret'
    const secret = raw.oauth[secretKey]
    if (typeof secret === 'string') auth.clientSecret = { key: secretKey, value: secret }
    else if (secret !== undefined) auth.invalid = true
    if (cliOAuth || client === 'LibreChat') {
      const keys = cliOAuth ? ['authorizationUrl', 'tokenUrl'] as const : ['authorization_url', 'token_url'] as const
      auth.endpoints = []
      for (const key of keys) {
        const value = raw.oauth[key]
        if (typeof value === 'string') auth.endpoints.push({ key, value })
        else if (value !== undefined) auth.invalid = true
      }
    }
  } else if (raw.oauth !== undefined) auth.invalid = true
  if (client !== 'LibreChat') return auth
  if (isMap(raw.apiKey)) {
    if (raw.apiKey.source === 'admin') {
      if (typeof raw.apiKey.key === 'string') {
        const mode = raw.apiKey.authorization_type
        auth.adminKey = { value: raw.apiKey.key, header: mode === 'basic' || mode === 'bearer' || mode === 'custom' }
      } else if (raw.apiKey.key !== undefined) auth.invalid = true
    }
  } else if (raw.apiKey !== undefined) auth.invalid = true
  if (isMap(raw.oauth_headers)) {
    const headers: Record<string, string> = Object.create(null)
    for (const [key, value] of Object.entries(raw.oauth_headers)) {
      if (typeof value === 'string') headers[key] = value
      else auth.invalid = true
    }
    auth.oauthHeaders = headers
  } else if (raw.oauth_headers !== undefined) auth.invalid = true
  auth.customUserVars = raw.customUserVars
  return auth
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
  let incomplete: 'UNRESOLVED_REFERENCE' | 'REDACTED_VALUE' | undefined

  const entries: SupplyEntry[] | undefined = options.supplyChain ? [] : undefined
  const inventory: InventoryEntry[] | undefined = options.inventory ? [] : undefined
  const origin: Origin = options.origin ?? { client: null, scope: 'unknown' }
  const continueImport = options.layout === 'continue'
  const sharedMcp = options.layout === 'shared-mcp'
  // Keep common containers readable for --path when only the filename suggests OpenCode.
  const commonFile = options.layout === 'opencode' && !origin.client && isMap(doc) && !Object.hasOwn(doc, 'mcp')
  const selection = options.layout === 'standard' || continueImport || sharedMcp || commonFile ? undefined : options.layout
  const client = selection === 'llama-server' ? llamaServer : origin.client
  const codex = client === 'Codex'

  const scanList = (
    list: unknown, prefix: string, scope = origin.scope, project?: string, container = prefix, array = false,
    encoded?: EncodedField,
  ) => {
    matchedContainer = true
    if (!isMap(list) && !Array.isArray(list)) {
      invalid++
      return
    }
    if (prefix !== 'experimental.modelContextProtocolServers' && Array.isArray(list) !== array) {
      invalid++
      return
    }
    // A Continue import can wrap the same server fields in a single object,
    // a named map or a project map. Keep legacy transport handling separate.
    const groupLayout = client === 'Continue' && (prefix === 'mcpServers' || project !== undefined || prefix === 'server')
      ? 'continue' : selection
    const portable = (sharedMcp && list === doc) || (client === 'Claude Code' && project !== undefined)
    const syntax = pathSyntax(origin, options.layout, portable ? 'mcpServers' : container)
    Object.entries(list).forEach(([key, entry], index) => {
      const layout = entryLayout(groupLayout, prefix, entry)
      const checks = layout === options.layout ? options : { ...options, layout }
      // Goose also stores its own built-in tools in the extensions map.
      if (layout === 'extensions' && isMap(entry) && typeof entry.type === 'string' &&
        ['builtin', 'platform', 'frontend', 'inline_python'].includes(entry.type)) return
      const server = codex ? normalizeCodex(entry) :
        layout && isMap(entry) ? profileServer(entry, layout) : normalizeServerEntry(entry)
      if (!isServer(server)) {
        invalid++
        return
      }
      const profile = codex || prefix === 'mcpServers' ? client ?? origin.clientHint : undefined
      const auth = remoteAuth(entry, layout === 'opencode' ? 'OpenCode' : profile, prefix)
      if (auth?.invalid) {
        invalid++
        // Preserve Codex's strict entry validation. Newly inspected optional
        // fields must not hide existing findings on the same server.
        if (codex) return
      }
      const policy = toolPolicy(entry, profile)
      if (policy?.invalid) invalid++
      const location = source + ' ' + prefix + '[' + (index + 1) + ']'
      servers++
      const before = findings.length
      // A JSON string occupies one physical value in the outer document.
      const lines = options.lines
      const locate = lines && (encoded ? () => lines.get(encoded.parent, encoded.key)
        : serverLocator(lines, list, key, entry, codex, layout))
      const evidence = checkServer(server, location, host, home, findings, checks, { auth, policy, syntax }, locate)
      const { launch } = evidence
      if (evidence.invalidHeaders) invalid++
      if (hasMaskedCredentials(server, evidence.network, layout)) incomplete = 'REDACTED_VALUE'
      if (options.observe && isMap(entry)) {
        options.observe({
          server, ...evidence, policy, raw: entry, location, locate, project, origin: { client, scope },
          container: project === undefined ? container : 'projects.mcpServers',
        })
      }
      if (entries && options.supplyChain)
        checkSupplyChain(launch, location, options.supplyChain, findings, entries, locate)
      if (locate) {
        for (let i = before; i < findings.length; i++)
          if (!findings[i].point) inputError('UNKNOWN_LOCATION')
      }
      if (inventory)
        inventory.push(inventoryEntry(server, launch, location, { client, scope }, findings.length - before, policy?.summary))
    })
  }

  if (selection) {
    const result = selectServers(doc, selection, (list, label, array, encoded) =>
      scanList(list, label, origin.scope, undefined, label, array, encoded))
    if (result === 'unresolved') incomplete = 'UNRESOLVED_REFERENCE'
  } else if (!isMap(doc)) inputError('INVALID_CONFIG')
  else if (codex) {
    if (Object.hasOwn(doc, 'mcp_servers')) scanList(doc.mcp_servers, 'mcp_servers')
  } else {
    // A bare Copilot map may have a server named "servers" or "mcp.servers".
    const container = (key: string) => Object.hasOwn(doc, key) && !(sharedMcp && isProjectServer(doc[key]))
    for (const key of ['mcpServers', 'servers', 'managedMcpServers', 'context_servers']) {
      if (container(key)) {
        const array = key === 'mcpServers' && origin.client === 'Continue' && Array.isArray(doc[key])
        scanList(doc[key], key, key === 'managedMcpServers' ? 'managed' : origin.scope, undefined, key, array)
      }
    }
    const mcp = doc.mcp
    const nested = isMap(mcp) && Object.hasOwn(mcp, 'servers')
    if (nested) scanList(mcp.servers, 'mcp.servers')
    if (container('mcp.servers')) {
      scanList(doc['mcp.servers'], nested ? '["mcp.servers"]' : 'mcp.servers', origin.scope, undefined, '["mcp.servers"]')
    }
    if (isMap(doc.experimental) && Object.hasOwn(doc.experimental, 'modelContextProtocolServers')) {
      scanList(doc.experimental.modelContextProtocolServers, 'experimental.modelContextProtocolServers')
    }
    if (isMap(doc.projects))
      Object.entries(doc.projects).forEach(([key, project], i) => {
        if (isMap(project) && Object.hasOwn(project, 'mcpServers'))
          scanList(project.mcpServers, 'projects[' + (i + 1) + '].mcpServers', 'project', key)
      })
    // Preserve existing shared-file layouts before considering a bare project map.
    if (sharedMcp && !matchedContainer && Object.values(doc).some(isProjectServer))
      scanList(doc, 'servers')
    // A single server is valid in an import, never infer one from config.json.
    if (continueImport && !matchedContainer && (Object.hasOwn(doc, 'command') || Object.hasOwn(doc, 'url')))
      scanList([doc], 'server', origin.scope, undefined, 'server', true)
  }
  return { findings, servers, invalid, matchedContainer, ...(incomplete && { incomplete }),
    ...(inventory && { inventory }), ...(entries && { entries }) }
}
