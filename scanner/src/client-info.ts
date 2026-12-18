import { discoveryMode, type Client } from './clients'
import { defaultLocations } from './inputs'

const command = 'node scanner/check-mcp-posture.mjs'

function settings(profile: Client) {
  switch (profile.id) {
    case 'codex': return 'TOML mcp_servers. CODEX_HOME can override the user directory.'
    case 'claude-code': return 'mcpServers, managedMcpServers or projects with mcpServers.'
    case 'vscode': return 'servers in mcp.json or mcp.servers in settings.json. Profiles can be inactive.'
    case 'zed': return 'context_servers in settings.json.'
    case 'cline': return 'mcpServers. CLINE_MCP_SETTINGS_PATH can override the CLI file.'
    case 'copilot-cli': return 'mcpServers in the user file. COPILOT_HOME can override the user directory.\n' +
      'Project files accept mcpServers or a bare map of server names to settings. The scanner does not search parent directories.'
    case 'continue': return 'JSON or YAML MCP settings. CONTINUE_GLOBAL_DIR can override the user directory.'
    case 'qwenpaw': return 'YAML cards with protocol mcp and endpoint. QWENPAW_WORKING_DIR or an existing ~/.copaw takes precedence.'
  }
  switch (profile.layout) {
    case 'map': return 'A bare map of server names to settings.'
    case 'single': return 'One server object with a command or URL.'
    case 'wrapped-map': return 'A bare server map or mcpServers.'
    case 'either': return 'servers or mcpServers.'
    case 'amp.mcpServers': return 'The literal key "amp.mcpServers".'
    case 'settings.mcp.servers[]': return 'Custom servers in settings.mcp.servers[]. Built-in tools and OAuth state are outside the check.'
    case 'extensions': return 'MCP entries in the YAML extensions map. Built-in tools are skipped.'
    case 'opencode': return 'mcp or mcp.servers.'
    case 'note-gen': return 'The literal key "mcp.servers" (array) or mcpServers.'
    case 'nomi': return 'An array of servers or mcpServers. Encrypted values remain opaque.'
    default: return profile.layout
  }
}

export function clientInfo(profile: Client, platform: string) {
  const { name, id, paths, input } = profile
  const lines = [name + ' (' + id + ') | ' + discoveryMode(profile), '']
  if (input !== undefined) {
    lines.push(input,
      'Keep the JSON private. Do not supply an app database or account credentials.')
  } else {
    if (typeof paths === 'string') {
      lines.push('Run from the project containing ./' + paths + '. No extra setup is needed.',
        'The file is checked once. Its name cannot identify which apps use it.',
        'Expected settings — ' + settings(profile))
    } else if (profile.layout === 'llama-cpp') {
      lines.push('Discovery requires a file path in the scanner environment.',
        '  LLAMA_ARG_MCP_SERVERS_CONFIG  Server-side mcpServers JSON',
        '  LLAMA_ARG_UI_CONFIG_FILE      Web UI defaults',
        'Personal browser settings are outside discovery. You can also select a Web UI JSON export.')
    } else {
      lines.push('Default locations on ' + platform + ' (~ is home, . is the current project)',
        ...defaultLocations(platform, name).map(file => '  ' + file),
        'Expected settings — ' + settings(profile))
    }
    lines.push('', 'Check all discoverable settings', '  ' + command + ' --inventory')
  }
  lines.push('', 'Check one file (replace FILE with its path)',
    '  ' + command + ' --client ' + id + ' --path FILE --inventory')
  if (input !== undefined)
    lines.push('', 'For repeat scans, save ~/.mcp-security-audit/clients/' + id + '.json and refresh it after changes.',
      '  ' + command + ' --inventory')
  lines.push('', 'The report covers declarations in the input. It cannot confirm what is running.')
  return lines.join('\n')
}
