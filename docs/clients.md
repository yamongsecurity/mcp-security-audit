# MCP client configuration profiles

[Scanning guide](scanning.md) · [Automatic discovery](#automatic-discovery) · [File input](#file-input) · [GitHub Actions](reporting.md#github-actions)

Use the scanner from this checkout. The **111 profiles** cover MCP clients in editors, coding agents, chat apps and tools that connect to upstream MCP servers. The GitHub release **v1.0.0-rc.1** predates this catalog.

```sh
node scanner/check-mcp-posture.mjs --list-clients
node scanner/check-mcp-posture.mjs --inventory
node scanner/check-mcp-posture.mjs --client opencode --path ./opencode.jsonc --inventory
```

The list prints the ID, product and mode. **60 auto** profiles have a known local path. **51 file** profiles require a file you supply. Any profile accepts `--client ID` with exactly one `--path FILE`. This selects an input layout and sets the inventory label. The scanner cannot authenticate the originating app. Check the server count and `coverage.status` before relying on the results.

For example, to review a Chatbox import, save the individual object locally as `entry.json` and run `node scanner/check-mcp-posture.mjs --client chatbox --path entry.json --inventory`.

```json
{
  "name": "example",
  "command": "node",
  "args": ["./server.js"]
}
```

**Keep exports private.** They can contain live credentials. The scanner reads local files only. It never reads a clipboard, queries app databases or signs in to a cloud service. A registration snippet describes what you supplied. An app may keep additional settings elsewhere.

## What the profiles cover

- The file extension selects TOML (`.toml`), YAML (`.yaml` or `.yml`) or JSON with optional comments and trailing commas. JSON5-specific syntax such as unquoted keys is unsupported. See [limits](scanning.md#scanning-dotfiles).
- A key such as `mcpServers` holds a map of server names to declarations. `[]` marks an array. Dots indicate nesting except for Amp's literal `"amp.mcpServers"`. A bare map, array or single entry has no wrapper. Save only the indicated JSON value when copying a field from another document.
- The scanner checks recognized command, argument, environment, endpoint, header, approval and enablement fields. It handles command arrays with `environment`, Goose's `cmd`, `envs` and `uri`, MCPorter's `baseUrl`, and nested headers such as `requestInit.headers` and Vibe's `auth.headers`. OpenCode and Kilo profiles recognize a whole `{env:NAME}` reference in environment values and headers without reading the variable. The scanner skips built-in Goose tools. It does not evaluate vendor-specific policy, tools fetched by reference, config inheritance, identity stores or runtime behavior.
- Only the listed settings are in scope. `COMPLETE` means all recognized entries in the selected inputs were inspected. It cannot establish that every client setting or effective server was found. Configurations with shared names such as `.mcp.json` are read once, with a conventional label. Use a specific profile if you know the source.

## Automatic discovery

`~/` is the home directory, `./` is the current project, and `$config` is `XDG_CONFIG_HOME` or `~/.config` on Linux and macOS, and roaming AppData on Windows. GitLab Duo uses `%APPDATA%/GitLab/duo/mcp.json` on Windows for user settings. The [platform paths](scanning.md#auto-discovered-client-locations) include the original editor, managed and environment-specific locations. A workspace scan checks only the project paths.

| Client and source | ID | Configuration | Known locations |
| --- | --- | --- | --- |
| [Amazon Q Developer](https://docs.aws.amazon.com/amazonq/latest/qdeveloper-ug/mcp-ide.html) | `amazon-q` | JSON `mcpServers` | `~/.aws/amazonq/default.json` · `./.amazonq/default.json` · `~/.aws/amazonq/mcp.json` · `./.amazonq/mcp.json` |
| [Amp](https://ampcode.com/docs/customize/mcp) | `amp` | JSON `amp.mcpServers` | `~/.config/amp/settings.json` · `./.amp/settings.json` |
| [Augment Code](https://www.augmentcode.com/changelog/auggie-cli-0-5-4-release-notes) | `augment` | JSON `mcpServers` | `~/.augment/settings.json` |
| [Baidu Comate](https://comate.baidu.com/docs/IDE功能/MCP/) | `comate` | JSON `mcpServers` | `~/.comate/mcp.json` · `./.comate/mcp.json` |
| [Claude Code](scanning.md#auto-discovered-client-locations) | `claude-code` | mcpServers, projects, managedMcpServers | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [Claude Desktop](scanning.md#auto-discovered-client-locations) | `claude-desktop` | mcpServers | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [Cline](scanning.md#auto-discovered-client-locations) | `cline` | mcpServers | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [CodeBuddy](https://www.codebuddy.cn/docs/ide/User-guide/MCP) | `codebuddy` | JSON `mcpServers` | `~/.codebuddy/mcp.json` |
| [Codex](scanning.md#auto-discovered-client-locations) | `codex` | mcp_servers (TOML) | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [Continue](scanning.md#auto-discovered-client-locations) | `continue` | JSON or YAML `mcpServers[]` | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [Cursor](scanning.md#auto-discovered-client-locations) | `cursor` | mcpServers | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [Factory Droid](https://docs.factory.com/harness/mcp) | `droid` | JSON `mcpServers` | `~/.factory/mcp.json` · `./.factory/mcp.json` |
| [Firebase Studio](https://firebase.google.com/docs/studio/mcp-servers) | `firebase-studio` | JSON `mcpServers` | `./.idx/mcp.json` |
| [ForgeCode](https://github.com/tailcallhq/forgecode/blob/a22b49288856d5b3f3ca57e8532683d54a662c8c/README.md) | `forge` | JSON `mcpServers` | `~/forge/.mcp.json` |
| [Gemini CLI](scanning.md#auto-discovered-client-locations) | `gemini-cli` | mcpServers | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [GitHub Copilot CLI](scanning.md#auto-discovered-client-locations) | `copilot-cli` | mcpServers | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [GitLab Duo](https://docs.gitlab.com/user/gitlab_duo/model_context_protocol/mcp_clients/) | `gitlab-duo` | JSON `mcpServers` | `~/.gitlab/duo/mcp.json` · `./.gitlab/duo/mcp.json` |
| [Google Antigravity](https://antigravity.google/docs/mcp/) | `antigravity` | JSON `mcpServers` | `~/.gemini/config/mcp_config.json` · `./.agents/mcp_config.json` |
| [Goose](https://goose-docs.ai/docs/guides/config-files/) | `goose` | YAML, MCP extensions `extensions` | `$config/goose/config.yaml` |
| [gptme](https://github.com/gptme/gptme/blob/f110c721aa9f533b5b0f28d34dd77f5fc320b889/docs/mcp.rst) | `gptme` | TOML `mcp.servers[]` | `~/.config/gptme/config.toml` · `./gptme.toml` |
| [Grok Build](https://github.com/xai-org/grok-build/blob/2bdd1d6a6369de0e8c68132ea4539e9abd9e14a8/crates/codegen/xai-grok-pager/docs/user-guide/07-mcp-servers.md) | `grok` | TOML `mcp_servers` | `~/.grok/config.toml` · `./.grok/config.toml` |
| [Hermes Agent](https://github.com/NousResearch/hermes-agent/blob/a247ab387c896a5315d6ec13b99609d872d1085e/apps/docs/content/en/reference/mcp-config-reference.md) | `hermes` | YAML `mcp_servers` | `~/.hermes/config.yaml` |
| [IBM Bob](https://bob.ibm.com/docs/ide/configuration/mcp/mcp-in-bob) | `bob` | JSON `mcpServers` | `~/.bob/settings/mcp.json` · `./.bob/mcp.json` |
| [iFlow CLI](https://platform.iflow.cn/en/cli/configuration/settings) | `iflow` | JSON `mcpServers` | `~/.iflow/settings.json` |
| [JetBrains Junie](https://junie.jetbrains.com/docs/junie-cli-mcp-configuration.html) | `junie` | JSON `mcpServers` | `~/.junie/mcp/mcp.json` · `./.junie/mcp/mcp.json` |
| [Kilo Code](https://kilo.ai/docs/automate/mcp/using-in-cli) | `kilo` | JSONC `mcp` | `$config/kilo/kilo.json` · `$config/kilo/kilo.jsonc` · `./kilo.json` · `./kilo.jsonc` · `./.kilo/kilo.json` · `./.kilo/kilo.jsonc` |
| [Kimi Code](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/mcp.html) | `kimi` | JSON `mcpServers` | `~/.kimi-code/mcp.json` · `./.kimi-code/mcp.json` |
| [Kiro](https://kiro.dev/docs/mcp/configuration/) | `kiro` | JSON `mcpServers` | `~/.kiro/settings/mcp.json` · `./.kiro/settings/mcp.json` |
| [Kit](https://github.com/mark3labs/kit/blob/86c2046b838e324f4e9b12e0ef28e2f64b552c59/README.md) | `kit` | YAML `mcpServers` | `~/.kit.yml` · `./.kit.yml` |
| [kubectl-ai](https://github.com/gke-labs/kubectl-ai/blob/062cd064914be6bff206efa985126a70c4def198/README.md) | `kubectl-ai` | YAML `servers[]` | `~/.config/kubectl-ai/mcp.yaml` |
| [LibreChat](https://www.librechat.ai/docs/configuration/librechat_yaml/object_structure/mcp_servers) | `librechat` | YAML `mcpServers` | `./librechat.yaml` |
| [LM Studio](https://lmstudio.ai/blog/lmstudio-v0.3.17) | `lm-studio` | JSON `mcpServers` | `~/.lmstudio/mcp.json` |
| [MCP Agent](https://github.com/lastmile-ai/mcp-agent/blob/f62d849350816588b1c6294e7914bbe4d8b84072/docs/mcp-agent-sdk/core-components/configuring-your-application.mdx) | `mcp-agent` | YAML `mcp.servers` | `./mcp_agent.config.yaml` |
| [MCP Inspector](https://github.com/modelcontextprotocol/inspector/blob/e2a07b2019bc885bc5a36b4a13eb3b37a0d87b0a/docs/mcp-server-configuration.md) | `inspector` | JSON `mcpServers` | `~/.mcp-inspector/mcp.json` |
| [mcp-cli](https://github.com/philschmid/mcp-cli/blob/d77672a1ce800ec3fec1f43829909badb2ffbd32/README.md) | `mcp-cli` | JSON `mcpServers` | `~/.mcp_servers.json` · `~/.config/mcp/mcp_servers.json` |
| [MCPHub.nvim](https://github.com/ravitemer/mcphub.nvim/blob/bf3c5ed57e57bae141110567648b580f3b0328fe/doc/mcp/servers_json.md) | `mcphub-nvim` | JSON `servers or mcpServers` | `~/.config/mcphub/servers.json` |
| [MCPorter](https://github.com/steipete/mcporter/blob/95dfbbd3e3b61d37d9a64ad30d3a740ab55e0354/docs/config.md) | `mcporter` | JSONC, declared entries `mcpServers` | `~/.mcporter/mcporter.json` · `~/.mcporter/mcporter.jsonc` · `./config/mcporter.json` |
| [MCPProxy](https://docs.mcpproxy.app/configuration/config-file/) | `mcpproxy` | JSON `mcpServers[]` | `~/.mcpproxy/mcp_config.json` |
| [Mistral Vibe](https://docs.mistral.ai/vibe/code/cli/mcp-servers) | `vibe` | TOML `mcp_servers[]` | `~/.vibe/config.toml` · `./.vibe/config.toml` |
| [nanobot](https://github.com/HKUDS/nanobot/blob/795c166dd26a220ab427bb18c5d65567d84c922e/docs/guides/configure-mcp-tools.md) | `nanobot` | JSON `tools.mcpServers` | `~/.nanobot/config.json` |
| [Oh My Pi](https://github.com/can1357/oh-my-pi/blob/e79d8af59aee0a1b441c2d7f725d0681f1780918/packages/coding-agent/src/config/mcp-schema.json) | `omp` | JSON `mcpServers` | `~/.omp/agent/mcp.json` · `./.omp/mcp.json` |
| [OpenClaw](https://github.com/openclaw/openclaw/blob/de6c864430d72d9dc3689a78052742d000e54912/docs/cli/mcp.md) | `openclaw` | JSONC subset `mcp.servers` | `~/.openclaw/openclaw.json` |
| [OpenCode](https://opencode.ai/docs/mcp-servers/) | `opencode` | JSONC `mcp.servers or mcp` | `$config/opencode/opencode.json` · `$config/opencode/opencode.jsonc` · `./opencode.json` · `./opencode.jsonc` |
| [OpenHarness](https://github.com/HKUDS/OpenHarness/blob/6007fcc371541e3d37fc617965378b532e194698/src/openharness/config/settings.py) | `openharness` | JSON `mcp_servers` | `~/.openharness/settings.json` |
| [OpenMausBot](https://github.com/milind-soni/OpenMausBot/blob/7272536473671d58babe5bc4b557d2dd73ef65c4/server/config.ts) | `openmausbot` | JSON `mcpServers` | `~/.openmausbot/config.json` |
| [OptiLLM](https://github.com/codelion/optillm/blob/26193515fffc5446cae935862129898a2b9dd9f4/README.md) | `optillm` | JSON `mcpServers` | `~/.optillm/mcp_config.json` |
| [Pi](https://docs.pi.dev/latest/mcp) | `pi` | JSON `mcpServers` | `~/.pi/agent/mcp.json` · `./.pi/mcp.json` |
| [PicoClaw](https://github.com/sipeed/picoclaw/blob/bbf6893ca7afad27f1d00a0f5a45982a549c6ed6/docs/reference/mcp-cli.md) | `picoclaw` | JSON `tools.mcp.servers` | `~/.picoclaw/config.json` |
| [Qoder](https://docs.qoder.com/cli/mcp-reference) | `qoder` | JSON `mcpServers` | `~/.qoder/settings.json` · `./.qoder/settings.json` · `./.qoder/settings.local.json` |
| [Qwen Code](https://qwenlm.github.io/qwen-code-docs/en/users/configuration/settings/) | `qwen-code` | JSON `mcpServers` | `~/.qwen/settings.json` · `./.qwen/settings.json` |
| [Roo Code](scanning.md#auto-discovered-client-locations) | `roo-code` | mcpServers | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [Tabnine](https://docs.tabnine.com/main/getting-started/tabnine-agent/mcp-intro-and-setup) | `tabnine` | JSON `mcpServers` | `~/.tabnine/mcp_servers.json` · `./.tabnine/mcp_servers.json` |
| [TRAE](https://docs.trae.cn/ide_add-mcp-servers) | `trae` | JSON, CN project `mcpServers` | `./.trae/mcp.json` |
| [Trae Agent](https://github.com/bytedance/trae-agent/blob/e839e559ac61bdd0e057c375dd1dee391fee797d/README.md) | `trae-agent` | YAML `mcp_servers` | `./trae_config.yaml` |
| [Visual Studio](https://learn.microsoft.com/visualstudio/ide/mcp-servers) | `visual-studio` | JSON `servers` | `./.vs/mcp.json` |
| [VS Code](scanning.md#auto-discovered-client-locations) | `vscode` | servers, mcp.servers | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [Warp](https://docs.warp.dev/agents/capabilities/mcp/) | `warp` | JSON `mcpServers` | `~/.warp/.mcp.json` · `./.warp/.mcp.json` |
| [Windsurf](scanning.md#auto-discovered-client-locations) | `windsurf` | mcpServers | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [Zed](scanning.md#auto-discovered-client-locations) | `zed` | context_servers | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [ZeroClaw](https://github.com/zeroclaw-labs/zeroclaw/blob/f78288390083a737b4d27186d32274788df9deab/docs/book/src/tools/mcp.md) | `zeroclaw` | TOML `mcp.servers[]` | `~/.zeroclaw/config.toml` |

## File input

These profiles have no automatic path. Use a configuration file, a documented import or an exported fragment as indicated. Use the JSON object shown by the client even if its UI also supports other formats.

| Client and source | ID | Input | Layout |
| --- | --- | --- | --- |
| [5ire](https://github.com/nanbingxyz/5ire/blob/main/src/main/mcp.ts) | `5ire` | mcp.json | `mcpServers` |
| [Aden Hive](https://github.com/aden-hive/hive/blob/7a96ac2b50f2d2c4a59c5ebed3ccb93ac88d6868/core/examples/mcp_servers.json) | `hive` | mcp_servers.json | `servers[]` |
| [Agent Zero](https://github.com/agent0ai/agent-zero/blob/a6e41ca5330af21371f15fc62798f09f0393eedb/docs/developer/mcp-configuration.md) | `agent-zero` | JSON editor | `mcpServers` |
| [AIRI](https://github.com/moeru-ai/airi/blob/132d1ef4eb0e5771c361433d396f26af1e8c4b4a/services/computer-use-mcp/README.md) | `airi` | mcp.json | `mcpServers` |
| [Android Studio](https://developer.android.com/studio/gemini/add-mcp-server) | `android-studio` | Settings mcp.json | `mcpServers` |
| [AnythingLLM](https://github.com/Mintplex-Labs/anythingllm-docs/blob/main/pages/mcp-compatibility/overview.mdx) | `anythingllm` | anythingllm_mcp_servers.json | `mcpServers` |
| [Apify mcpc](https://github.com/apify/mcpc/blob/main/docs/examples/mcp-config.json) | `mcpc` | JSON config | `mcpServers` |
| [Archon](https://github.com/coleam00/Archon/blob/0bfbe2e55a23bd6a469765f300b972c435d5f59d/packages/docs-web/src/content/docs/guides/mcp-servers.md) | `archon` | Wrapped node MCP file | `mcpServers` |
| [AstrBot](https://github.com/astrbotdevs/astrbot/blob/50eb0cb07c2d891c68a1e328c2ddacf2aae45d03/docs/en/use/mcp.md) | `astrbot` | JSON import | `mcpServers` |
| [Better Chatbot](https://github.com/cgoinglove/better-chatbot/blob/6f4183566bc48616303cb84055f11f79578c82fe/docs/tips-guides/mcp-server-setup-and-tool-testing.md) | `better-chatbot` | Project .mcp-config.json | `bare map` |
| [Browser Use WebUI](https://github.com/browser-use/web-ui/blob/e5355a0442da4bfd8d01a638ca4e365b844db863/src/utils/mcp_client.py) | `browser-use` | MCP JSON | `mcpServers` |
| [Chatbox](https://github.com/chatboxai/chatbox-docs/blob/main/en/guides/mcp.md) | `chatbox` | Single JSON entry | `one entry` |
| [ChatWise](https://docs.chatwise.app/tools) | `chatwise` | JSON import | `mcpServers` |
| [Cherry Studio](https://github.com/CherryHQ/cherry-studio/blob/79a49a32c1454f83fed2c7a31025d4b7bcc2383a/tests/e2e/regression/scenarios/importMcpServer.ts) | `cherry-studio` | JSON import | `mcpServers` |
| [Cloudera AI Agent Studio](https://docs.cloudera.com/machine-learning/cloud/use-ai-studios/topics/ml-register-mcp-server.html) | `cloudera` | Registration JSON | `mcpServers` |
| [DeepChat](https://github.com/ThinkInAIXYZ/deepchat/wiki/MCP-%E4%BD%BF%E7%94%A8%E6%89%8B%E5%86%8C) | `deepchat` | JSON import | `mcpServers` |
| [DeepSeek Reasonix](https://github.com/esengine/DeepSeek-Reasonix/blob/cd20bb50be3b1eac5fad0648373a158c35767ae4/internal/contract/config/mcpjson.go) | `reasonix` | Shared .mcp.json | `mcpServers` |
| [DeerFlow](https://github.com/bytedance/deer-flow/blob/fc1d09915b17d175d4a41832ead6a1ef7bd12873/docs/guide/mcp.md) | `deerflow` | JSON import | `mcpServers` |
| [Dive](https://github.com/OpenAgentPlatform/Dive/blob/main/README.md) | `dive` | JSON editor | `mcpServers` |
| [Eigent](https://github.com/eigent-ai/eigent/blob/4a628e8098e3570cec0a367668dc669f8d12b32b/backend/app/workspace_bundle/schemas/agent_plugins/1.0.0/mcp.schema.json) | `eigent` | Plugin mcp.json | `mcpServers` |
| [FastMCP CLI](https://github.com/jlowin/fastmcp/blob/e14bf412da5aae1f00bb28e8eba4558e450d6d67/docs/cli/client.mdx) | `fastmcp` | Project mcp.json | `mcpServers` |
| [Flowise](https://github.com/FlowiseAI/Flowise/blob/9291856d1ea4a4ceea9f8fef8ce14f4f6c81e8eb/packages/components/nodes/tools/MCP/CustomMCP/CustomMCP.ts) | `flowise` | Custom MCP JSON | `one entry` |
| [GitHub Copilot for JetBrains](https://docs.github.com/en/copilot/how-tos/copilot-in-your-ide/customize-copilot/extend-copilot-with-tools-and-context/extend-copilot-chat-with-mcp) | `copilot-ide` | JSON editor | `servers` |
| [Hugging Face Chat UI](https://github.com/huggingface/chat-ui/blob/cb524e11a5d6f3fb3ab0b7f5e1b051ce43667d48/docs/source/configuration/mcp-tools.md) | `huggingchat-ui` | MCP_SERVERS JSON value | `bare array` |
| [Jan](https://github.com/janhq/jan/blob/49a84bdeaebdfc0f36c00f252eb638f516a48432/src-tauri/src/core/cli/mcp.rs) | `jan` | mcp_config.json | `mcpServers` |
| [JetBrains AI Assistant](https://www.jetbrains.com/help/ai-assistant/mcp.html) | `jetbrains-ai` | JSON import | `mcpServers` |
| [Langflow](https://github.com/langflow-ai/langflow/blob/b9ba7fa3c00f41809ed0ba8e012e84b2f302e741/docs/docs/Tutorials/mcp-tutorial.mdx) | `langflow` | JSON import | `mcpServers` |
| [LiteLLM](https://github.com/BerriAI/litellm/blob/533ae6b095701d91d17b96f4724728146e4f5756/litellm/rust/crates/gateway/mcp_config.yaml) | `litellm` | YAML | `mcp_servers` |
| [llama.cpp Web UI](https://github.com/ggml-org/llama.cpp/blob/4fd791031e645eb8627aeac5fcc720a0826fe276/ui/apps/chat/tests/unit/parse-mcp-server-settings.test.ts) | `llama-cpp` | mcpServers JSON array | `bare array` |
| [LobeHub](https://github.com/lobehub/lobehub/blob/7592043c5530cdc921fec07e2095ca908fa78c1b/docs/usage/community/mcp-market.mdx) | `lobe` | JSON import | `mcpServers` |
| [MaxKB](https://github.com/1Panel-dev/MaxKB/blob/36dccd1aa116ac5d526a55f1e5601bc3c9704b2b/apps/common/mcp/config.py) | `maxkb` | Remote server map | `bare map` |
| [MCPHub](https://github.com/samanhappy/mcphub/blob/295a71144e49b39d6c16c28b4fc293bb66ac01d0/README.md) | `mcphub` | data/mcp_settings.json | `mcpServers` |
| [mcpo](https://github.com/open-webui/mcpo/blob/8b498e5b756048d9139705cf2c516b4d837badb5/README.md) | `mcpo` | JSON config | `mcpServers` |
| [MiniMax Mini-Agent](https://github.com/MiniMax-AI/Mini-Agent/blob/d76a4f6389688cabda39c224a6cdfa274215d47c/mini_agent/config/mcp-example.json) | `mini-agent` | MCP config JSON | `mcpServers` |
| [Msty Studio](https://msty.ai/resources/blog/tools-calendar-example/) | `msty` | Tool JSON | `one entry` |
| [NextChat](https://github.com/ChatGPTNextWeb/NextChat/blob/1d3dc331512929a4b1d3e82354e72acce33b5c7a/app/mcp/mcp_config.default.json) | `nextchat` | MCP config JSON | `mcpServers` |
| [Nomi](https://withnomi.app/docs/mcp-skills.html) | `nomi` | JSON import | `mcpServers` |
| [NoteGen](https://github.com/codexu/note-gen/blob/8affa3f8ab2ad8fdc3ceeb419cd216aa13064580/src/app/core/setting/mcp/json-import-dialog.tsx) | `note-gen` | JSON import | `mcpServers` |
| [Ollama MCP Bridge](https://github.com/patruff/ollama-mcp-bridge/blob/e4f42d095af02efd65d19e81931f949e5a75a152/README.md) | `ollama-bridge` | JSON config | `mcpServers` |
| [Open Executive](https://github.com/ForeactLabs/OpenExecutive/blob/561455ef8dd8068a1fb92278eafaa6b4d7284d02/README.md) | `openexecutive` | company/mcp_servers.json | `bare map` |
| [Open-LLM-VTuber](https://github.com/open-llm-vtuber/open-llm-vtuber/blob/992309c0aa19845960228f880013d4685fde93b5/mcp_servers.json) | `open-llm-vtuber` | mcp_servers.json | `mcp_servers` |
| [OpenAkita](https://github.com/openakita/openakita/blob/5f5b38da728274f0fd06461a481851be7c0bca6a/examples/plugins/github-mcp/mcp_config.json) | `openakita` | MCP plugin JSON | `one entry` |
| [OpenClaude](https://github.com/Twigpine/openclaude/blob/2fb88b8f9820f2cb2a3fc3389091feb118ca4e78/src/services/mcp/config.ts) | `openclaude` | Shared .mcp.json | `mcpServers` |
| [OpenHands](https://github.com/OpenHands/OpenHands/blob/600819f5ebcd99d6bdc63421817b6f2c40c36981/src/utils/mcp-config.ts) | `openhands` | JSON editor | `mcpServers` |
| [OpenManus](https://github.com/FoundationAgents/OpenManus/blob/3309bf4e416fb1c74b008f3e86494439a31bad53/config/mcp.example.json) | `openmanus` | config/mcp.json | `mcpServers` |
| [OWL](https://github.com/camel-ai/owl/blob/4ef52daa4ece11a9e6cae1e42e2af6b6d757e4af/community_usecase/Airbnb-MCP/README.md) | `owl` | mcp_servers_config.json | `mcpServers` |
| [QwenPaw (CoPaw)](https://github.com/agentscope-ai/QwenPaw/blob/287dde136a5c719ff1045e67e5e67e67b65352bf/website/public/docs/mcp.en.md) | `qwenpaw` | JSON import | `mcpServers` |
| [RAGFlow](https://github.com/infiniflow/ragflow/blob/fb53dc9b4515fb79956d733e13055fe73e605869/example/mcp/parallel_search.json) | `ragflow` | JSON import | `mcpServers` |
| [Rowboat](https://github.com/rowboatlabs/rowboat/blob/ca54304a8afef8306cb92a899d88d904fa94b093/README.md) | `rowboat` | Settings JSON | `mcpServers` |
| [Sim](https://github.com/simstudioai/sim/blob/e3a18671fdd71a18a9221c195d1f5186d3955644/apps/docs/content/docs/agents/mcp.mdx) | `sim` | Remote JSON | `mcpServers` |
| [WeKnora](https://github.com/Tencent/WeKnora/blob/9934eb99935cae283c988a4abb340e0244b4f8a3/website-docs/03-features/08-mcp.md) | `weknora` | JSON import | `mcpServers` |

## Selection and verification

We used [PulseMCP](https://www.pulsemcp.com/clients), [Glama](https://glama.ai/mcp/clients), public repository activity and vendor documentation to find candidates. We prioritized widely distributed developer tools and active open-source projects with a reproducible configuration format. We included specialized clients where the file format is documented. The list is not a usage ranking. GitHub stars and directory listings do not measure active users.

Reviewed on 2026-12-17. The links identify the configuration evidence, with source revisions pinned where available. The [scanner tests](https://github.com/yamongsecurity/mcp-security-audit/blob/main/tests/scanner.test.mjs) exercise each profile through the bundled CLI with synthetic declarations. They do not launch the client applications. Different operating systems, release channels and paths for one product share a profile.
