import { isDeepStrictEqual } from 'node:util'
import { isMap } from './model'

// ThinkInAIXYZ/deepchat caa527192234da2574310a0126af3f01832feae5
// src/main/mcp/settings.ts DEFAULT_MCP_SERVERS. These public examples ship
// in the same table as configured servers, including placeholder credentials.
type Preset = [url: string, headers?: Record<string, string>]
const presets = new Map<string, Preset>([
  ['nowledge-mem', ['http://localhost:14242/mcp', { APP: 'DeepChat' }]],
  ['mcd-mcp', ['https://mcp.mcd.cn', { Authorization: 'Bearer YOUR_MCP_TOKEN' }]],
  ['youcom-search', ['https://api.you.com/mcp?profile=free']],
  ['serply-search', ['https://api.serply.io/mcp', { 'X-Api-Key': 'YOUR_SERPLY_API_KEY' }]],
  ['webz-news-search', ['https://news-search-mcp.webz.io/mcp', { Authorization: 'Bearer YOUR_WEBZ_API_TOKEN' }]],
  ['bowmark-web-data', ['https://api.bowmark.ai/mcp', { Authorization: 'Bearer YOUR_BOWMARK_API_KEY' }]],
  ['skyaccess-empty-legs', ['https://mcp.skyaccess.com/mcp']],
  ['cohesivity', ['https://cohesivity.ai/mcp']],
  ['keenable-search', ['https://api.keenable.ai/mcp', { 'X-Keenable-Title': 'DeepChat' }]],
  ['evolink', ['https://mcp.evolink.ai/mcp']],
  ['deed-page', ['https://deed.page/mcp']],
  ['sofya-search', ['https://mcp.sofya.co/mcp', { Authorization: 'Bearer YOUR_SOFYA_API_KEY' }]],
  ['specstream-search', ['https://api.specstream.ai/mcp', { Authorization: 'Bearer YOUR_SPECSTREAM_API_KEY' }]],
  ['tapline-web-data', ['https://api.tapline.sh/mcp', { Authorization: 'Bearer YOUR_TAPLINE_API_KEY', 'User-Agent': 'deepchat-mcp' }]],
])

export function deepChatRegistry(mcpEnabled: unknown) {
  const stored: unknown[] = []
  const plugins: unknown[] = []
  const examples: unknown[] = []

  function add(name: unknown, raw: unknown) {
    if (typeof name !== 'string' || !name.trim() || !isMap(raw)) return stored.push(null)
    const { type, enabled, command, args, env, baseUrl, customHeaders, ownerPluginId } = raw
    if (type === 'inmemory') return
    const plugin = raw.source === 'plugin' || (typeof ownerPluginId === 'string' && ownerPluginId.trim() !== '')
    const list = plugin ? plugins : stored
    if (typeof enabled !== 'boolean' || (ownerPluginId !== undefined && typeof ownerPluginId !== 'string') ||
      (command !== undefined && typeof command !== 'string') || (baseUrl !== undefined && typeof baseUrl !== 'string') ||
      raw.headers !== undefined || raw.url !== undefined) return list.push(null)
    if (type === 'stdio') {
      if (typeof command !== 'string' || !command.trim() || baseUrl) return list.push(null)
      return list.push({ type, command, args, env, enabled, headers: customHeaders })
    }
    if ((type !== 'sse' && type !== 'http') || typeof baseUrl !== 'string' || !baseUrl.trim() || command)
      return list.push(null)

    const preset = presets.get(name)
    const matches = !plugin && preset && type === 'http' && baseUrl === preset[0] && command === '' &&
      isDeepStrictEqual(customHeaders, preset[1]) && isDeepStrictEqual(args, []) && isDeepStrictEqual(env, {}) &&
      raw.authorization === undefined && raw.source === undefined && raw.environmentVariables === undefined &&
      ownerPluginId === undefined && raw.sourceId === undefined
    if (matches) {
      // An enabled preset still exposes its endpoint. Its unchanged shipped
      // headers contain no private credentials.
      if (enabled) examples.push({ type, url: baseUrl, enabled })
      return
    }
    list.push({ type, url: baseUrl, headers: customHeaders, args, env, enabled })
  }
  return { doc: { mcpEnabled, stored, plugins, examples }, add }
}
