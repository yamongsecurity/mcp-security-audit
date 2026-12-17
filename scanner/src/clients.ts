// Profiles describe a bounded file or a documented import format. Never derive
// paths, container names or report labels from the contents of a settings file.
export type Layout = 'standard' | 'mcpServers' | 'servers' | 'either' | 'mcp' | 'opencode' |
  'amp.mcpServers' | 'tools.mcpServers' | 'tools.mcp.servers' | 'mcp.servers' | 'mcp_servers' |
  'extensions' | 'servers[]' | 'mcp.servers[]' | 'mcp_servers[]' | 'mcpServers[]' | 'single' | 'list' | 'map'

type ClientPath = `${'~' | '.' | '$config'}/${string}`

export interface Client {
  id: string
  name: string
  layout: Layout
  // Omitting paths preserves legacy platform discovery. An empty array is file-only.
  paths?: ClientPath[]
  shared?: boolean
}

function client(id: string, name: string, layout: Layout, paths?: ClientPath[], shared = false): Client {
  return { id, name, layout, paths, shared }
}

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
  client('continue', 'Continue', 'standard'),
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

  // Explicit inputs only. See docs/clients.md for formats and sources.
  client('5ire', '5ire', 'mcpServers', []),
  client('agent-zero', 'Agent Zero', 'mcpServers', []),
  client('airi', 'AIRI', 'mcpServers', []),
  client('android-studio', 'Android Studio', 'mcpServers', []),
  client('anythingllm', 'AnythingLLM', 'mcpServers', []),
  client('archon', 'Archon', 'mcpServers', []),
  client('astrbot', 'AstrBot', 'mcpServers', []),
  client('better-chatbot', 'Better Chatbot', 'map', []),
  client('browser-use', 'Browser Use WebUI', 'mcpServers', []),
  client('chatbox', 'Chatbox', 'single', []),
  client('chatwise', 'ChatWise', 'mcpServers', []),
  client('cherry-studio', 'Cherry Studio', 'mcpServers', []),
  client('cloudera', 'Cloudera AI Agent Studio', 'mcpServers', []),
  client('copilot-ide', 'GitHub Copilot for JetBrains', 'servers', []),
  client('deepchat', 'DeepChat', 'mcpServers', []),
  client('deerflow', 'DeerFlow', 'mcpServers', []),
  client('dive', 'Dive', 'mcpServers', []),
  client('eigent', 'Eigent', 'mcpServers', []),
  client('fastmcp', 'FastMCP CLI', 'mcpServers', []),
  client('flowise', 'Flowise', 'single', []),
  client('hive', 'Aden Hive', 'servers[]', []),
  client('huggingchat-ui', 'Hugging Face Chat UI', 'list', []),
  client('jan', 'Jan', 'mcpServers', []),
  client('jetbrains-ai', 'JetBrains AI Assistant', 'mcpServers', []),
  client('langflow', 'Langflow', 'mcpServers', []),
  client('litellm', 'LiteLLM', 'mcp_servers', []),
  client('llama-cpp', 'llama.cpp Web UI', 'list', []),
  client('lobe', 'LobeHub', 'mcpServers', []),
  client('maxkb', 'MaxKB', 'map', []),
  client('mcpc', 'Apify mcpc', 'mcpServers', []),
  client('mcphub', 'MCPHub', 'mcpServers', []),
  client('mcpo', 'mcpo', 'mcpServers', []),
  client('mini-agent', 'MiniMax Mini-Agent', 'mcpServers', []),
  client('msty', 'Msty Studio', 'single', []),
  client('nextchat', 'NextChat', 'mcpServers', []),
  client('nomi', 'Nomi', 'mcpServers', []),
  client('note-gen', 'NoteGen', 'mcpServers', []),
  client('ollama-bridge', 'Ollama MCP Bridge', 'mcpServers', []),
  client('open-llm-vtuber', 'Open-LLM-VTuber', 'mcp_servers', []),
  client('openakita', 'OpenAkita', 'single', []),
  client('openclaude', 'OpenClaude', 'mcpServers', []),
  client('openexecutive', 'Open Executive', 'map', []),
  client('openhands', 'OpenHands', 'mcpServers', []),
  client('openmanus', 'OpenManus', 'mcpServers', []),
  client('owl', 'OWL', 'mcpServers', []),
  client('qwenpaw', 'QwenPaw (CoPaw)', 'mcpServers', []),
  client('ragflow', 'RAGFlow', 'mcpServers', []),
  client('reasonix', 'DeepSeek Reasonix', 'mcpServers', []),
  client('rowboat', 'Rowboat', 'mcpServers', []),
  client('sim', 'Sim', 'mcpServers', []),
  client('weknora', 'WeKnora', 'mcpServers', []),
]
