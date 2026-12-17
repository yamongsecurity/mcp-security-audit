// Profiles describe a bounded file or a documented import format. Never derive
// paths, container names or report labels from the contents of a settings file.
export type Layout = 'standard' | 'mcpServers' | 'servers' | 'either' | 'mcp' | 'opencode' |
  'amp.mcpServers' | 'tools.mcpServers' | 'tools.mcp.servers' | 'mcp.servers' | 'mcp_servers' |
  'extensions' | 'servers[]' | 'mcp.servers[]' | 'mcp_servers[]' | 'mcpServers[]' | 'single' | 'map' |
  'wrapped-map' | 'project-servers' | 'nomi' | 'note-gen' | 'settings.mcp.servers[]' | 'qwenpaw-card' |
  'browser-use' | 'llama-cpp' | 'llama-ui' | 'llama-server' | 'huggingchat-ui' | 'sim' | 'continue' |
  'deepchat-snapshot' | 'deepchat' | 'ragflow' | 'weknora' | 'flowise' | 'langflow'

type Location = `${'~' | '.' | '$config' | '$app' | '$local' | '$data'}/${string}`
export type Directory = 'studio' | 'archon' | 'openakita' | 'qwenpaw' | 'vscode' | 'continue'
type ClientPath = Location | { root: Location, directory: Directory }
export type Convention = '.mcp.json' | 'mcp.json' | 'mcp_servers.json'
type Paths = ClientPath[] | Convention

export interface Client {
  id: string
  name: string
  layout: Layout
  // Omitted paths use the original platform rules. A single filename is
  // a shared project convention. Empty paths require a prepared export.
  paths?: Paths
  shared?: boolean
}

function client(id: string, name: string, layout: Layout, paths?: Paths, shared = false): Client {
  return { id, name, layout, paths, shared }
}

export function discoveryMode(profile: Client) {
  if (typeof profile.paths === 'string') return 'shared'
  return profile.paths?.length === 0 ? 'export' : 'auto'
}

export const llamaCpp = client('llama-cpp', 'llama.cpp Web UI', 'llama-cpp')
export const llamaServer = 'llama.cpp server'

export const clients: Client[] = [
  // These clients have platform-specific paths and legacy source labels in inputs.ts.
  client('claude-desktop', 'Claude Desktop', 'mcpServers'),
  client('claude-code', 'Claude Code', 'standard'),
  client('cursor', 'Cursor', 'mcpServers'),
  client('vscode', 'VS Code', 'standard'),
  client('windsurf', 'Windsurf', 'mcpServers'),
  client('cline', 'Cline', 'mcpServers'),
  client('roo-code', 'Roo Code', 'mcpServers'),
  client('zed', 'Zed', 'standard'),
  client('continue', 'Continue', 'continue', [{ root: './.continue/mcpServers', directory: 'continue' }]),
  client('gemini-cli', 'Gemini CLI', 'mcpServers'),
  client('codex', 'Codex', 'standard'),
  client('copilot-cli', 'GitHub Copilot CLI', 'mcpServers', ['./.github/mcp.json']),

  // Known local settings.
  client('amazon-q', 'Amazon Q Developer', 'mcpServers', ['~/.aws/amazonq/default.json', './.amazonq/default.json', '~/.aws/amazonq/mcp.json', './.amazonq/mcp.json'], true),
  client('amp', 'Amp', 'amp.mcpServers', ['~/.config/amp/settings.json', './.amp/settings.json'], true),
  client('antigravity', 'Google Antigravity', 'mcpServers', ['~/.gemini/config/mcp_config.json', './.agents/mcp_config.json']),
  client('augment', 'Augment Code', 'mcpServers', ['~/.augment/settings.json'], true),
  client('bob', 'IBM Bob', 'mcpServers', ['~/.bob/settings/mcp.json', './.bob/mcp.json']),
  client('codebuddy', 'CodeBuddy', 'mcpServers', ['~/.codebuddy/mcp.json']),
  client('comate', 'Baidu Comate', 'mcpServers', ['~/.comate/mcp.json', './.comate/mcp.json']),
  client('droid', 'Factory Droid', 'mcpServers', ['~/.factory/mcp.json', './.factory/mcp.json']),
  client('firebase-studio', 'Firebase Studio', 'mcpServers', ['./.idx/mcp.json']),
  client('forge', 'ForgeCode', 'mcpServers', ['~/forge/.mcp.json']),
  client('gitlab-duo', 'GitLab Duo', 'mcpServers', ['~/.gitlab/duo/mcp.json', './.gitlab/duo/mcp.json']),
  client('goose', 'Goose', 'extensions', ['$config/goose/config.yaml'], true),
  client('gptme', 'gptme', 'mcp.servers[]', ['~/.config/gptme/config.toml', './gptme.toml'], true),
  client('grok', 'Grok Build', 'mcp_servers', ['~/.grok/config.toml', './.grok/config.toml'], true),
  client('hermes', 'Hermes Agent', 'mcp_servers', ['~/.hermes/config.yaml'], true),
  client('iflow', 'iFlow CLI', 'mcpServers', ['~/.iflow/settings.json'], true),
  client('inspector', 'MCP Inspector', 'mcpServers', ['~/.mcp-inspector/mcp.json']),
  client('junie', 'JetBrains Junie', 'mcpServers', ['~/.junie/mcp/mcp.json', './.junie/mcp/mcp.json']),
  client('kilo', 'Kilo Code', 'mcp', ['$config/kilo/kilo.json', '$config/kilo/kilo.jsonc', './kilo.json', './kilo.jsonc', './.kilo/kilo.json', './.kilo/kilo.jsonc'], true),
  client('kimi', 'Kimi Code', 'mcpServers', ['~/.kimi-code/mcp.json', './.kimi-code/mcp.json']),
  client('kiro', 'Kiro', 'mcpServers', ['~/.kiro/settings/mcp.json', './.kiro/settings/mcp.json']),
  client('kit', 'Kit', 'mcpServers', ['~/.kit.yml', './.kit.yml'], true),
  client('kubectl-ai', 'kubectl-ai', 'servers[]', ['~/.config/kubectl-ai/mcp.yaml']),
  client('librechat', 'LibreChat', 'mcpServers', ['./librechat.yaml'], true),
  client('lm-studio', 'LM Studio', 'mcpServers', ['~/.lmstudio/mcp.json']),
  client('mcp-agent', 'MCP Agent', 'mcp.servers', ['./mcp_agent.config.yaml'], true),
  client('mcp-cli', 'mcp-cli', 'mcpServers', ['~/.mcp_servers.json', '~/.config/mcp/mcp_servers.json']),
  client('mcphub-nvim', 'MCPHub.nvim', 'either', ['~/.config/mcphub/servers.json']),
  client('mcporter', 'MCPorter', 'mcpServers', ['~/.mcporter/mcporter.json', '~/.mcporter/mcporter.jsonc', './config/mcporter.json']),
  client('mcpproxy', 'MCPProxy', 'mcpServers[]', ['~/.mcpproxy/mcp_config.json']),
  client('nanobot', 'nanobot', 'tools.mcpServers', ['~/.nanobot/config.json'], true),
  client('omp', 'Oh My Pi', 'mcpServers', ['~/.omp/agent/mcp.json', './.omp/mcp.json']),
  client('openclaw', 'OpenClaw', 'mcp.servers', ['~/.openclaw/openclaw.json'], true),
  client('opencode', 'OpenCode', 'opencode', ['$config/opencode/opencode.json', '$config/opencode/opencode.jsonc', './opencode.json', './opencode.jsonc'], true),
  client('openharness', 'OpenHarness', 'mcp_servers', ['~/.openharness/settings.json'], true),
  client('openmausbot', 'OpenMausBot', 'mcpServers', ['~/.openmausbot/config.json'], true),
  client('optillm', 'OptiLLM', 'mcpServers', ['~/.optillm/mcp_config.json']),
  client('pi', 'Pi', 'mcpServers', ['~/.pi/agent/mcp.json', './.pi/mcp.json']),
  client('picoclaw', 'PicoClaw', 'tools.mcp.servers', ['~/.picoclaw/config.json'], true),
  client('qoder', 'Qoder', 'mcpServers', ['~/.qoder/settings.json', './.qoder/settings.json', './.qoder/settings.local.json'], true),
  client('qwen-code', 'Qwen Code', 'mcpServers', ['~/.qwen/settings.json', './.qwen/settings.json'], true),
  client('tabnine', 'Tabnine', 'mcpServers', ['~/.tabnine/mcp_servers.json', './.tabnine/mcp_servers.json']),
  client('trae', 'TRAE', 'mcpServers', ['./.trae/mcp.json']),
  client('trae-agent', 'Trae Agent', 'mcp_servers', ['./trae_config.yaml'], true),
  client('vibe', 'Mistral Vibe', 'mcp_servers[]', ['~/.vibe/config.toml', './.vibe/config.toml'], true),
  client('visual-studio', 'Visual Studio', 'servers', ['./.vs/mcp.json']),
  client('warp', 'Warp', 'mcpServers', ['~/.warp/.mcp.json', './.warp/.mcp.json']),
  client('zeroclaw', 'ZeroClaw', 'mcp.servers[]', ['~/.zeroclaw/config.toml'], true),

  // See docs/clients.md for file locations and the limits of each profile.
  client('5ire', '5ire', 'mcpServers', ['$app/5ire/mcp.json']),
  client('agent-zero', 'Agent Zero', 'mcpServers', ['./.a0proj/mcp_servers.json']),
  client('airi', 'AIRI', 'mcpServers', ['$app/AIRI/mcp.json']),
  client('android-studio', 'Android Studio', 'mcpServers', [{ root: '$app/Google', directory: 'studio' }]),
  client('anythingllm', 'AnythingLLM', 'mcpServers', ['$app/anythingllm-desktop/storage/plugins/anythingllm_mcp_servers.json', './storage/plugins/anythingllm_mcp_servers.json']),
  client('archon', 'Archon', 'wrapped-map', [{ root: './.archon/mcp', directory: 'archon' }]),
  client('astrbot', 'AstrBot', 'mcpServers', ['~/.astrbot/data/mcp_server.json', './data/mcp_server.json']),
  client('better-chatbot', 'Better Chatbot', 'map', ['./.mcp-config.json']),
  client('browser-use', 'Browser Use WebUI', 'browser-use', []),
  client('chatbox', 'Chatbox', 'settings.mcp.servers[]', ['$app/xyz.chatboxapp.app/config.json'], true),
  client('chatwise', 'ChatWise', 'mcpServers', []),
  client('cherry-studio', 'Cherry Studio', 'mcpServers', []),
  client('cloudera', 'Cloudera AI Agent Studio', 'mcpServers', []),
  client('copilot-ide', 'GitHub Copilot for JetBrains', 'servers', ['$local/github-copilot/intellij/mcp.json']),
  client('deepchat', 'DeepChat', 'deepchat', []),
  client('deerflow', 'DeerFlow', 'mcpServers', ['./extensions_config.json'], true),
  client('dive', 'Dive', 'mcpServers', ['~/.dive/config/mcp_config.json']),
  client('eigent', 'Eigent', 'mcpServers', ['~/.eigent/mcp.json']),
  client('fastmcp', 'FastMCP CLI', 'mcpServers', 'mcp.json'),
  client('flowise', 'Flowise', 'flowise', []),
  client('hive', 'Aden Hive', 'servers[]', 'mcp_servers.json'),
  client('huggingchat-ui', 'Hugging Face Chat UI', 'huggingchat-ui', []),
  client('jan', 'Jan', 'mcpServers', ['$data/Jan/data/mcp_config.json']),
  client('jetbrains-ai', 'JetBrains AI Assistant', 'mcpServers', ['./.ai/mcp/mcp.json']),
  client('langflow', 'Langflow', 'langflow', []),
  client('litellm', 'LiteLLM', 'mcp_servers', ['./litellm_config.yaml'], true),
  llamaCpp,
  client('lobe', 'LobeHub', 'mcpServers', []),
  client('maxkb', 'MaxKB', 'map', []),
  client('mcpc', 'Apify mcpc', 'mcpServers', 'mcp.json'),
  client('mcphub', 'MCPHub', 'mcpServers', ['./data/mcp_settings.json']),
  client('mcpo', 'mcpo', 'mcpServers', []),
  client('mini-agent', 'MiniMax Mini-Agent', 'mcpServers', ['~/.mini-agent/config/mcp.json', './mini_agent/config/mcp.json']),
  client('msty', 'Msty Studio', 'single', []),
  client('nextchat', 'NextChat', 'mcpServers', ['./app/mcp/mcp_config.json']),
  client('nomi', 'Nomi', 'nomi', ['$app/Nomi/extensions/mcp.json']),
  client('note-gen', 'NoteGen', 'note-gen', ['$data/com.codexu.NoteGen/store.json'], true),
  client('ollama-bridge', 'Ollama MCP Bridge', 'mcpServers', ['./bridge_config.json'], true),
  client('open-llm-vtuber', 'Open-LLM-VTuber', 'mcp_servers', 'mcp_servers.json'),
  client('openakita', 'OpenAkita', 'single', [{ root: './data/mcp/servers', directory: 'openakita' }]),
  client('openclaude', 'OpenClaude', 'mcpServers', '.mcp.json'),
  client('openexecutive', 'Open Executive', 'wrapped-map', ['./company/mcp_servers.json']),
  client('openhands', 'OpenHands', 'mcpServers', ['~/.openhands/mcp.json']),
  client('openmanus', 'OpenManus', 'mcpServers', ['./config/mcp.json']),
  client('owl', 'OWL', 'mcpServers', ['./mcp_servers_config.json']),
  client('qwenpaw', 'QwenPaw (CoPaw)', 'qwenpaw-card', [{ root: '~/.qwenpaw', directory: 'qwenpaw' }]),
  client('ragflow', 'RAGFlow', 'ragflow', []),
  client('reasonix', 'DeepSeek Reasonix', 'mcpServers', '.mcp.json'),
  client('rowboat', 'Rowboat', 'mcpServers', ['~/.rowboat/config/mcp.json']),
  client('sim', 'Sim', 'sim', []),
  client('weknora', 'WeKnora', 'weknora', []),
]
