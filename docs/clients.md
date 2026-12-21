# MCP client configuration profiles

[Scanning guide](scanning.md) · [What to prepare](#what-to-prepare) · [Automatic discovery](#automatic-discovery) · [Shared project files](#shared-project-files) · [Prepared exports](#prepared-exports) · [GitHub Actions](reporting.md#github-actions)

Use the scanner from v1.0.0-rc.2 or this checkout. The **111 profiles** cover MCP clients in editors, coding agents, chat apps and tools that connect to upstream MCP servers. If you use rc.1, [upgrade](reporting.md#install-and-upgrade) to access the catalog. The examples below use the repository layout. For a standalone download, replace `scanner/check-mcp-posture.mjs` with the path to the verified script.

```sh
node scanner/check-mcp-posture.mjs --list-clients
node scanner/check-mcp-posture.mjs --client-info cherry-studio
node scanner/check-mcp-posture.mjs --inventory
node scanner/check-mcp-posture.mjs --client opencode --path ./opencode.jsonc --inventory
```

## What to prepare

**Start with the default scan from your project.** It checks the current project, user and managed paths. For 95 profiles, an existing file in a supported location is all you need. The scanner checks each shared file once. Finding a file cannot establish which app is installed, running or using it.

| What you need | Profiles | Mode in `--list-clients` | How to scan |
| --- | ---: | --- | --- |
| Settings in a [known location](#automatic-discovery) | 89 | `auto` | Run `--inventory` without specifying paths. |
| An existing [shared project file](#shared-project-files) | 6 | `shared` | Run the same command from the directory containing `.mcp.json`, `mcp.json` or `mcp_servers.json`. |
| A [llama.cpp deployment path](scanning.md#llamacpp-deployments-and-web-ui) | 1 | `auto` | Run `--inventory` in the environment that provides the file path, or select the file directly. |
| An [existing client file](scanning.md#browser-use-webui-and-mcpo) | 2 | `export` | Select the config passed to mcpo or the MCP upload or saved settings from Browser Use WebUI. |
| [MCP JSON or an export](#prepared-exports) | 13 | `export` | Find the expected format in the table below, then select the file or save a private copy for repeat scans. |

**llama.cpp** uses `LLAMA_ARG_MCP_SERVERS_CONFIG` for server commands and `LLAMA_ARG_UI_CONFIG_FILE` for Web UI defaults. If the scanner inherits either path, no extra step is needed. If only the service or container has the variable, select a local file the scanner can read. The CLI groups this conditional profile with the other 89 under `auto`.

**To select one file**, use `--client ID` with exactly one `--path FILE`. Replace the sample path with your own. This works for all 111 profiles, including settings saved outside their default locations.

```sh
node scanner/check-mcp-posture.mjs --client llama-cpp --path ./server-config.json --inventory
node scanner/check-mcp-posture.mjs --client mcpo --path ./mcpo-config.json --inventory
node scanner/check-mcp-posture.mjs --client browser-use --path ./ui-settings.json --inventory
node scanner/check-mcp-posture.mjs --client cherry-studio --path ./mcp-servers.json --inventory
```

Use `--client-info ID` alone to see preparation steps and limits without scanning. Check the server count and [coverage status](reporting.md#coverage). With `--path` or `--workspace`, the scanner checks only the inputs you selected.

## What the profiles cover

- The file extension selects TOML (`.toml`), YAML (`.yaml` or `.yml`) or JSON with optional comments and trailing commas. JSON5-specific syntax such as unquoted keys is unsupported. See [limits](scanning.md#scanning-dotfiles).
- A key such as `mcpServers` holds a map of server names to declarations. `[]` marks an array. Dots indicate nesting except for NoteGen's literal `mcp.servers` and Amp's literal `"amp.mcpServers"`. A bare map, array or single entry has no wrapper. Save only the indicated JSON value when copying a field from another document.
- The scanner checks recognized command, argument, environment, endpoint, header, approval and enablement fields. It handles command arrays with `environment`, Goose's `cmd`, `envs` and `uri`, MCPorter's `baseUrl`, and nested headers such as `requestInit.headers` and Vibe's `auth.headers`. OpenCode and Kilo profiles recognize a whole `{env:NAME}` reference in environment values and headers without reading the variable. The [OpenCode profile](scanning.md#opencode-remote-credentials) also recognizes complete `{file:PATH}` references and checks remote OAuth secrets. The scanner skips built-in Goose tools. It does not evaluate vendor-specific policy, tools fetched by reference, config inheritance, identity stores or runtime behavior.
- Only the listed settings are in scope. `COMPLETE` means all recognized entries in the selected inputs were inspected. It cannot establish that every client setting or effective server was found. Configurations with shared names such as `.mcp.json` are read once, with a conventional label. Use a specific profile if you know the source.

## Automatic discovery

`~/` is the home directory and `./` is the current project or a directory visited by `--workspace`. See [platform paths](scanning.md#auto-discovered-client-locations) for the original editor, managed and environment-specific locations. The following placeholders describe platform defaults.

| Prefix | Linux | macOS | Windows |
| --- | --- | --- | --- |
| `$config` | `$XDG_CONFIG_HOME` or `~/.config` | `$XDG_CONFIG_HOME` or `~/.config` | `%APPDATA%` |
| `$app` | Same as `$config` | `~/Library/Application Support` | `%APPDATA%` |
| `$local` | Same as `$config` | Same as `$config` | `%LOCALAPPDATA%` |
| `$data` | `$XDG_DATA_HOME` or `~/.local/share` | Same as `$app` | `%APPDATA%` |

GitLab Duo uses `%APPDATA%/GitLab/duo/mcp.json` on Windows for user settings. The scanner checks listed locations even if an app is inactive. A deployment file can exist alongside a different live configuration. For example, changes in an app database may supersede a file. Encrypted values such as [Nomi secrets](https://withnomi.app/docs/mcp-skills.html) stay opaque and can trigger literal-value warnings.

[VS Code profiles and Continue MCP blocks](scanning.md#vs-code-and-continue) have separate directory limits. Android Studio version folders (for example `AndroidStudio2026.1`), Archon JSON files, OpenAkita server directories and QwenPaw MCP files use one level of discovery. Archon, OpenAkita and QwenPaw skip dot-prefixed entries. Each directory listing for these profiles or prepared exports is limited to 512 entries, including unrelated names. Exceeding the limit reports `DISCOVERY_LIMIT` and skips that listing. The scanner never follows a path specified inside a configuration.

| Client and source | ID | Configuration | Known locations |
| --- | --- | --- | --- |
| [5ire](https://github.com/nanbingxyz/5ire/blob/e0220dd21244bdb817abcb73093703178e0b9d9c/src/main/mcp.ts) | `5ire` | JSON `mcpServers` | `$app/5ire/mcp.json` · Legacy file when present |
| [Agent Zero](https://github.com/agent0ai/agent-zero/blob/a6e41ca5330af21371f15fc62798f09f0393eedb/helpers/projects.py) | `agent-zero` | JSON `mcpServers` | `./.a0proj/mcp_servers.json` |
| [AIRI](https://github.com/moeru-ai/airi/blob/132d1ef4eb0e5771c361433d396f26af1e8c4b4a/apps/stage-tamagotchi/src/main/services/airi/mcp-servers/index.ts) | `airi` | JSON `mcpServers` | `$app/AIRI/mcp.json` |
| [Amazon Q Developer](https://docs.aws.amazon.com/amazonq/latest/qdeveloper-ug/mcp-ide.html) | `amazon-q` | JSON `mcpServers` | `~/.aws/amazonq/default.json` · `./.amazonq/default.json` · `~/.aws/amazonq/mcp.json` · `./.amazonq/mcp.json` |
| [Amp](https://ampcode.com/docs/customize/mcp) | `amp` | JSON `amp.mcpServers` | `~/.config/amp/settings.json` · `./.amp/settings.json` |
| [Android Studio](https://developer.android.com/studio/gemini/add-mcp-server) | `android-studio` | JSON `mcpServers` | `$app/Google/AndroidStudio<version>/mcp.json` · `$app/Google/AndroidStudioPreview<version>/mcp.json` · [Stable and Preview versions](https://developer.android.com/studio/troubleshoot#directories) |
| [AnythingLLM](https://github.com/Mintplex-Labs/anythingllm-docs/blob/ac208932847dcd280122d82a4d67cd7113d2e78a/pages/mcp-compatibility/overview.mdx) | `anythingllm` | JSON `mcpServers` | `$app/anythingllm-desktop/storage/plugins/anythingllm_mcp_servers.json` · `./storage/plugins/anythingllm_mcp_servers.json` · [Desktop storage](https://docs.anythingllm.com/installation-desktop/storage) or a local deployment |
| [Archon](https://github.com/coleam00/Archon/blob/0bfbe2e55a23bd6a469765f300b972c435d5f59d/packages/docs-web/src/content/docs/guides/mcp-servers.md) | `archon` | Bare map or `mcpServers` | `./.archon/mcp/*.json` |
| [AstrBot](https://github.com/astrbotdevs/astrbot/blob/50eb0cb07c2d891c68a1e328c2ddacf2aae45d03/astrbot/core/provider/func_tool_manager.py) | `astrbot` | JSON `mcpServers` | `~/.astrbot/data/mcp_server.json` · `./data/mcp_server.json` · [Desktop or deployment root](https://github.com/astrbotdevs/astrbot/blob/50eb0cb07c2d891c68a1e328c2ddacf2aae45d03/astrbot/core/utils/astrbot_path.py) |
| [Augment Code](https://www.augmentcode.com/changelog/auggie-cli-0-5-4-release-notes) | `augment` | JSON `mcpServers` | `~/.augment/settings.json` |
| [Baidu Comate](https://comate.baidu.com/docs/IDE功能/MCP/) | `comate` | JSON `mcpServers` | `~/.comate/mcp.json` · `./.comate/mcp.json` |
| [Better Chatbot](https://github.com/cgoinglove/better-chatbot/blob/6f4183566bc48616303cb84055f11f79578c82fe/docs/tips-guides/mcp-server-setup-and-tool-testing.md) | `better-chatbot` | JSON `bare map` | `./.mcp-config.json` |
| [Chatbox Desktop](https://github.com/chatboxai/chatbox/blob/1120dbe63fce3928f7ec0dd59430cd4269f1b2b9/packages/chatbox-core/src/domain/settings/settings-schema.ts#L393-L438) | `chatbox` | JSON `settings.mcp.servers[]` | `$app/xyz.chatboxapp.app/config.json` |
| [Claude Code](scanning.md#auto-discovered-client-locations) | `claude-code` | mcpServers, projects, managedMcpServers | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [Claude Desktop](scanning.md#auto-discovered-client-locations) | `claude-desktop` | mcpServers | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [Cline](scanning.md#auto-discovered-client-locations) | `cline` | mcpServers | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [CodeBuddy](https://www.codebuddy.cn/docs/ide/User-guide/MCP) | `codebuddy` | JSON `mcpServers` | `~/.codebuddy/mcp.json` |
| [Codex](scanning.md#auto-discovered-client-locations) | `codex` | mcp_servers (TOML) | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [Continue](scanning.md#auto-discovered-client-locations) | `continue` | JSON imports and YAML `mcpServers[]` | [User and project files](scanning.md#vs-code-and-continue) including `./.continue/mcpServers/` |
| [Cursor](scanning.md#auto-discovered-client-locations) | `cursor` | mcpServers | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [DeerFlow](https://github.com/bytedance/deer-flow/blob/fc1d09915b17d175d4a41832ead6a1ef7bd12873/backend/packages/harness/deerflow/config/extensions_config.py) | `deerflow` | JSON `mcpServers` | `./extensions_config.json` · Deployment file only |
| [Dive](https://github.com/OpenAgentPlatform/Dive/blob/5fb62b91b55c4b781af71e43750574a2a1642416/src-tauri/src/host.rs) | `dive` | JSON `mcpServers` | `~/.dive/config/mcp_config.json` · [Release builds](https://github.com/OpenAgentPlatform/Dive/blob/5fb62b91b55c4b781af71e43750574a2a1642416/src-tauri/src/shared.rs) |
| [Eigent](https://github.com/eigent-ai/eigent/blob/4a628e8098e3570cec0a367668dc669f8d12b32b/backend/app/service/mcp_config.py) | `eigent` | JSON `mcpServers` | `~/.eigent/mcp.json` |
| [Factory Droid](https://docs.factory.com/harness/mcp) | `droid` | JSON `mcpServers` | `~/.factory/mcp.json` · `./.factory/mcp.json` |
| [Firebase Studio](https://firebase.google.com/docs/studio/mcp-servers) | `firebase-studio` | JSON `mcpServers` | `./.idx/mcp.json` |
| [ForgeCode](https://github.com/tailcallhq/forgecode/blob/a22b49288856d5b3f3ca57e8532683d54a662c8c/README.md) | `forge` | JSON `mcpServers` | `~/forge/.mcp.json` |
| [Gemini CLI](scanning.md#auto-discovered-client-locations) | `gemini-cli` | mcpServers | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [GitHub Copilot CLI](scanning.md#github-copilot-cli) | `copilot-cli` | User `mcpServers`, project `mcpServers` or bare server map | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [GitHub Copilot for JetBrains](https://github.com/microsoft/apm/blob/8ed0aa2b6abc4535c4d8642d7351670de1de26a1/tests/unit/test_intellij_mcp.py) | `copilot-ide` | JSON `servers` | `$local/github-copilot/intellij/mcp.json` · [Plugin format](https://docs.github.com/en/copilot/how-tos/copilot-in-your-ide/customize-copilot/extend-copilot-with-tools-and-context/set-up-the-github-mcp-server) |
| [GitLab Duo](https://docs.gitlab.com/user/gitlab_duo/model_context_protocol/mcp_clients/) | `gitlab-duo` | JSON `mcpServers` | `~/.gitlab/duo/mcp.json` · `./.gitlab/duo/mcp.json` |
| [Google Antigravity](https://antigravity.google/docs/mcp/) | `antigravity` | JSON `mcpServers` | `~/.gemini/config/mcp_config.json` · `./.agents/mcp_config.json` |
| [Goose](https://goose-docs.ai/docs/guides/config-files/) | `goose` | YAML, MCP extensions `extensions` | `$config/goose/config.yaml` |
| [gptme](https://github.com/gptme/gptme/blob/f110c721aa9f533b5b0f28d34dd77f5fc320b889/docs/mcp.rst) | `gptme` | TOML `mcp.servers[]` | `~/.config/gptme/config.toml` · `./gptme.toml` |
| [Grok Build](https://github.com/xai-org/grok-build/blob/2bdd1d6a6369de0e8c68132ea4539e9abd9e14a8/crates/codegen/xai-grok-pager/docs/user-guide/07-mcp-servers.md) | `grok` | TOML `mcp_servers` | `~/.grok/config.toml` · `./.grok/config.toml` |
| [Hermes Agent](https://github.com/NousResearch/hermes-agent/blob/a247ab387c896a5315d6ec13b99609d872d1085e/apps/docs/content/en/reference/mcp-config-reference.md) | `hermes` | YAML `mcp_servers` | `~/.hermes/config.yaml` |
| [IBM Bob](https://bob.ibm.com/docs/ide/configuration/mcp/mcp-in-bob) | `bob` | JSON `mcpServers` | `~/.bob/settings/mcp.json` · `./.bob/mcp.json` |
| [iFlow CLI](https://platform.iflow.cn/en/cli/configuration/settings) | `iflow` | JSON `mcpServers` | `~/.iflow/settings.json` |
| [Jan](https://docs.jan.ai/desktop/data-folder) | `jan` | JSON `mcpServers` | `$data/Jan/data/mcp_config.json` |
| [JetBrains AI Assistant](https://www.jetbrains.com/help/ai-assistant/mcp.html) | `jetbrains-ai` | JSON `mcpServers` | `./.ai/mcp/mcp.json` · [Project settings](https://youtrack.jetbrains.com/issue/IJAI-5909) |
| [JetBrains Junie](https://junie.jetbrains.com/docs/junie-cli-mcp-configuration.html) | `junie` | JSON `mcpServers` | `~/.junie/mcp/mcp.json` · `./.junie/mcp/mcp.json` |
| [Kilo Code](https://kilo.ai/docs/automate/mcp/using-in-cli) | `kilo` | JSONC `mcp` | `$config/kilo/kilo.json` · `$config/kilo/kilo.jsonc` · `./kilo.json` · `./kilo.jsonc` · `./.kilo/kilo.json` · `./.kilo/kilo.jsonc` |
| [Kimi Code](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/mcp.html) | `kimi` | JSON `mcpServers` | `~/.kimi-code/mcp.json` · `./.kimi-code/mcp.json` |
| [Kiro](https://kiro.dev/docs/mcp/configuration/) | `kiro` | JSON `mcpServers` | `~/.kiro/settings/mcp.json` · `./.kiro/settings/mcp.json` |
| [Kit](https://github.com/mark3labs/kit/blob/86c2046b838e324f4e9b12e0ef28e2f64b552c59/README.md) | `kit` | YAML `mcpServers` | `~/.kit.yml` · `./.kit.yml` |
| [kubectl-ai](https://github.com/gke-labs/kubectl-ai/blob/062cd064914be6bff206efa985126a70c4def198/README.md) | `kubectl-ai` | YAML `servers[]` | `~/.config/kubectl-ai/mcp.yaml` |
| [LibreChat](https://www.librechat.ai/docs/configuration/librechat_yaml/object_structure/mcp_servers) | `librechat` | YAML `mcpServers` | `./librechat.yaml` |
| [LiteLLM](https://github.com/BerriAI/litellm/blob/533ae6b095701d91d17b96f4724728146e4f5756/litellm/rust/crates/gateway/mcp_config.yaml) | `litellm` | YAML `mcp_servers` | `./litellm_config.yaml` · [Proxy configuration convention](https://docs.litellm.ai/docs/) |
| [llama.cpp Web UI and server](https://github.com/ggml-org/llama.cpp/blob/7b923e60af99239b876f33c192b736623ab573cf/tools/server/README.md#L203-L211) | `llama-cpp` | [UI defaults or stdio map](scanning.md#llamacpp-deployments-and-web-ui) in `mcpServers`. Also accepts a selected Web UI export or URL array. | `LLAMA_ARG_UI_CONFIG_FILE` · `LLAMA_ARG_MCP_SERVERS_CONFIG` when set |
| [LM Studio](https://lmstudio.ai/blog/lmstudio-v0.3.17) | `lm-studio` | JSON `mcpServers` | `~/.lmstudio/mcp.json` |
| [MCP Agent](https://github.com/lastmile-ai/mcp-agent/blob/f62d849350816588b1c6294e7914bbe4d8b84072/docs/mcp-agent-sdk/core-components/configuring-your-application.mdx) | `mcp-agent` | YAML `mcp.servers` | `./mcp_agent.config.yaml` |
| [MCP Inspector](https://github.com/modelcontextprotocol/inspector/blob/e2a07b2019bc885bc5a36b4a13eb3b37a0d87b0a/docs/mcp-server-configuration.md) | `inspector` | JSON `mcpServers` | `~/.mcp-inspector/mcp.json` |
| [mcp-cli](https://github.com/philschmid/mcp-cli/blob/d77672a1ce800ec3fec1f43829909badb2ffbd32/README.md) | `mcp-cli` | JSON `mcpServers` | `~/.mcp_servers.json` · `~/.config/mcp/mcp_servers.json` |
| [MCPHub](https://github.com/samanhappy/mcphub/blob/295a71144e49b39d6c16c28b4fc293bb66ac01d0/README.md) | `mcphub` | JSON `mcpServers` | `./data/mcp_settings.json` · File-backed deployments |
| [MCPHub.nvim](https://github.com/ravitemer/mcphub.nvim/blob/bf3c5ed57e57bae141110567648b580f3b0328fe/doc/mcp/servers_json.md) | `mcphub-nvim` | JSON `servers or mcpServers` | `~/.config/mcphub/servers.json` |
| [MCPorter](https://github.com/steipete/mcporter/blob/95dfbbd3e3b61d37d9a64ad30d3a740ab55e0354/docs/config.md) | `mcporter` | JSONC, declared entries `mcpServers` | `~/.mcporter/mcporter.json` · `~/.mcporter/mcporter.jsonc` · `./config/mcporter.json` |
| [MCPProxy](https://docs.mcpproxy.app/configuration/config-file/) | `mcpproxy` | JSON `mcpServers[]` | `~/.mcpproxy/mcp_config.json` |
| [MiniMax Mini-Agent](https://github.com/MiniMax-AI/Mini-Agent/blob/d76a4f6389688cabda39c224a6cdfa274215d47c/mini_agent/config.py) | `mini-agent` | JSON `mcpServers` | `~/.mini-agent/config/mcp.json` · `./mini_agent/config/mcp.json` |
| [Mistral Vibe](https://docs.mistral.ai/vibe/code/cli/mcp-servers) | `vibe` | TOML `mcp_servers[]` | `~/.vibe/config.toml` · `./.vibe/config.toml` |
| [nanobot](https://github.com/HKUDS/nanobot/blob/795c166dd26a220ab427bb18c5d65567d84c922e/docs/guides/configure-mcp-tools.md) | `nanobot` | JSON `tools.mcpServers` | `~/.nanobot/config.json` |
| [NextChat](https://github.com/ChatGPTNextWeb/NextChat/blob/1d3dc331512929a4b1d3e82354e72acce33b5c7a/app/mcp/actions.ts) | `nextchat` | JSON `mcpServers` | `./app/mcp/mcp_config.json` |
| [Nomi](https://github.com/Cookieboty/nomi/blob/9a326bf9a823b1c2417101c56b5e2bd619f03b0d/apps/desktop-go/internal/core/intelligence/extensions/service.go) | `nomi` | Server array or `mcpServers` | `$app/Nomi/extensions/mcp.json` · [Desktop data](https://withnomi.app/docs/privacy-security.html) |
| [NoteGen](https://github.com/codexu/note-gen/blob/8affa3f8ab2ad8fdc3ceeb419cd216aa13064580/src/stores/mcp.ts) | `note-gen` | Literal `mcp.servers` array or `mcpServers` | `$data/com.codexu.NoteGen/store.json` · [Tauri app data](https://github.com/codexu/note-gen/blob/8affa3f8ab2ad8fdc3ceeb419cd216aa13064580/src-tauri/tauri.conf.json) |
| [Oh My Pi](https://github.com/can1357/oh-my-pi/blob/e79d8af59aee0a1b441c2d7f725d0681f1780918/packages/coding-agent/src/config/mcp-schema.json) | `omp` | JSON `mcpServers` | `~/.omp/agent/mcp.json` · `./.omp/mcp.json` |
| [Ollama MCP Bridge](https://github.com/patruff/ollama-mcp-bridge/blob/e4f42d095af02efd65d19e81931f949e5a75a152/src/config.ts) | `ollama-bridge` | JSON `mcpServers` | `./bridge_config.json` |
| [Open Executive](https://github.com/ForeactLabs/OpenExecutive/blob/561455ef8dd8068a1fb92278eafaa6b4d7284d02/README.md) | `openexecutive` | `mcpServers` or bare map | `./company/mcp_servers.json` |
| [OpenAkita](https://github.com/openakita/openakita/blob/5f5b38da728274f0fd06461a481851be7c0bca6a/src/openakita/tools/mcp_workspace.py) | `openakita` | JSON `one entry` | `./data/mcp/servers/<name>/SERVER_METADATA.json` · [Workspace settings](https://github.com/openakita/openakita/blob/5f5b38da728274f0fd06461a481851be7c0bca6a/src/openakita/config.py) |
| [OpenClaw](https://github.com/openclaw/openclaw/blob/de6c864430d72d9dc3689a78052742d000e54912/docs/cli/mcp.md) | `openclaw` | JSONC subset `mcp.servers` | `~/.openclaw/openclaw.json` |
| [OpenCode](https://opencode.ai/docs/mcp-servers/) | `opencode` | JSONC `mcp.servers or mcp` | `$config/opencode/opencode.json` · `$config/opencode/opencode.jsonc` · `./opencode.json` · `./opencode.jsonc` |
| [OpenHands](https://github.com/All-Hands-AI/OpenHands-CLI/blob/283c6ac3610f4299f405f7389f65766dcb83e12a/openhands_cli/locations.py) | `openhands` | JSON `mcpServers` | `~/.openhands/mcp.json` · [CLI configuration](https://github.com/All-Hands-AI/OpenHands-CLI/blob/283c6ac3610f4299f405f7389f65766dcb83e12a/openhands_cli/mcp/mcp_utils.py) |
| [OpenHarness](https://github.com/HKUDS/OpenHarness/blob/6007fcc371541e3d37fc617965378b532e194698/src/openharness/config/settings.py) | `openharness` | JSON `mcp_servers` | `~/.openharness/settings.json` |
| [OpenManus](https://github.com/FoundationAgents/OpenManus/blob/3309bf4e416fb1c74b008f3e86494439a31bad53/app/config.py) | `openmanus` | JSON `mcpServers` | `./config/mcp.json` |
| [OpenMausBot](https://github.com/milind-soni/OpenMausBot/blob/7272536473671d58babe5bc4b557d2dd73ef65c4/server/config.ts) | `openmausbot` | JSON `mcpServers` | `~/.openmausbot/config.json` |
| [OptiLLM](https://github.com/codelion/optillm/blob/26193515fffc5446cae935862129898a2b9dd9f4/README.md) | `optillm` | JSON `mcpServers` | `~/.optillm/mcp_config.json` |
| [OWL](https://github.com/camel-ai/owl/blob/4ef52daa4ece11a9e6cae1e42e2af6b6d757e4af/community_usecase/Airbnb-MCP/README.md) | `owl` | JSON `mcpServers` | `./mcp_servers_config.json` · Run from the use-case directory |
| [Pi](https://docs.pi.dev/latest/mcp) | `pi` | JSON `mcpServers` | `~/.pi/agent/mcp.json` · `./.pi/mcp.json` |
| [PicoClaw](https://github.com/sipeed/picoclaw/blob/bbf6893ca7afad27f1d00a0f5a45982a549c6ed6/docs/reference/mcp-cli.md) | `picoclaw` | JSON `tools.mcp.servers` | `~/.picoclaw/config.json` |
| [Qoder](https://docs.qoder.com/cli/mcp-reference) | `qoder` | JSON `mcpServers` | `~/.qoder/settings.json` · `./.qoder/settings.json` · `./.qoder/settings.local.json` |
| [Qwen Code](https://qwenlm.github.io/qwen-code-docs/en/users/configuration/settings/) | `qwen-code` | JSON `mcpServers` | `~/.qwen/settings.json` · `./.qwen/settings.json` |
| [QwenPaw (CoPaw)](https://github.com/agentscope-ai/QwenPaw/blob/48ed7eb7d51e12642b46d2e293d85363af9b828b/src/qwenpaw/drivers/adapters/mcp_card_builder.py#L130-L174) | `qwenpaw` | YAML `protocol: mcp` and `endpoint` | `~/.qwenpaw/workspaces/default/drivers/mcp/<name>.yaml` or `.yml` by default |
| [Roo Code](scanning.md#auto-discovered-client-locations) | `roo-code` | mcpServers | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [Rowboat](https://github.com/rowboatlabs/rowboat/blob/928eeb54afe670ef2faae9ae117dc7c161f1a57c/apps/x/packages/core/src/mcp/repo.ts) | `rowboat` | JSON `mcpServers` | `~/.rowboat/config/mcp.json` · [Default work directory](https://github.com/rowboatlabs/rowboat/blob/928eeb54afe670ef2faae9ae117dc7c161f1a57c/apps/x/packages/core/src/config/config.ts) |
| [Tabnine](https://docs.tabnine.com/main/getting-started/tabnine-agent/mcp-intro-and-setup) | `tabnine` | JSON `mcpServers` | `~/.tabnine/mcp_servers.json` · `./.tabnine/mcp_servers.json` |
| [TRAE](https://docs.trae.cn/ide_add-mcp-servers) | `trae` | JSON, CN project `mcpServers` | `./.trae/mcp.json` |
| [Trae Agent](https://github.com/bytedance/trae-agent/blob/e839e559ac61bdd0e057c375dd1dee391fee797d/README.md) | `trae-agent` | YAML `mcp_servers` | `./trae_config.yaml` |
| [Visual Studio](https://learn.microsoft.com/visualstudio/ide/mcp-servers) | `visual-studio` | JSON `servers` | `./.vs/mcp.json` |
| [VS Code](scanning.md#auto-discovered-client-locations) | `vscode` | `servers`, `mcp.servers` | [Platform paths](scanning.md#auto-discovered-client-locations) and [profiles](scanning.md#vs-code-and-continue) |
| [Warp](https://docs.warp.dev/agents/capabilities/mcp/) | `warp` | JSON `mcpServers` | `~/.warp/.mcp.json` · `./.warp/.mcp.json` |
| [Windsurf](scanning.md#auto-discovered-client-locations) | `windsurf` | mcpServers | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [Zed](scanning.md#auto-discovered-client-locations) | `zed` | context_servers | [Platform paths](scanning.md#auto-discovered-client-locations) |
| [ZeroClaw](https://github.com/zeroclaw-labs/zeroclaw/blob/f78288390083a737b4d27186d32274788df9deab/docs/book/src/tools/mcp.md) | `zeroclaw` | TOML `mcp.servers[]` | `~/.zeroclaw/config.toml` |

**Chatbox Desktop** · The scanner checks the [macOS and Windows user data directory](https://github.com/chatboxai/chatbox/blob/1120dbe63fce3928f7ec0dd59430cd4269f1b2b9/docs/technical/storage-map.md#L109-L121) and the [Linux AppImage location](https://github.com/chatboxai/chatbox/issues/2709). For each custom server it reads `enabled` and the command or HTTP fields inside `transport`. It ignores built-in server IDs, OAuth state and backup files. Web and mobile storage are outside this profile.

**QwenPaw** · The scanner uses [QwenPaw’s root selection order](https://github.com/agentscope-ai/QwenPaw/blob/48ed7eb7d51e12642b46d2e293d85363af9b828b/src/qwenpaw/constant.py#L101-L117). It takes `QWENPAW_WORKING_DIR` from the scanner process if set, otherwise an existing `~/.copaw`, otherwise `~/.qwenpaw`. It checks only visible YAML files directly under [the default workspace](https://github.com/agentscope-ai/QwenPaw/blob/48ed7eb7d51e12642b46d2e293d85363af9b828b/src/qwenpaw/config/config.py#L2680-L2696) in `drivers/mcp/`. For a relocated workspace or another agent, use `--client qwenpaw --path FILE` on an individual card. The scanner reads [literal environment and header values](https://github.com/agentscope-ai/QwenPaw/blob/48ed7eb7d51e12642b46d2e293d85363af9b828b/src/qwenpaw/drivers/adapters/mcp_binding.py#L118-L134) and treats credential bindings as references. It also accepts [older binding maps](https://github.com/agentscope-ai/QwenPaw/blob/48ed7eb7d51e12642b46d2e293d85363af9b828b/src/qwenpaw/drivers/credentials/bindings.py#L35-L63) with separate `public` and `secret_refs` keys. Conflicting names make the entry invalid. It does not read `credentials.yaml` or `.env`, resolve references, follow paths from profiles or interpret driver policy.

Both profiles still accept their earlier JSON forms with `--client ID --path FILE` or in the [prepared input directories](#prepared-exports). Chatbox accepts one server object and QwenPaw accepts an `mcpServers` map. Check for old copies when switching to automatic discovery.

## Shared project files

Several tools consume the same named file. The scanner reads each path once, even if multiple tools could load it. No preparation is needed when the shared file already exists in the project. `.mcp.json` retains its historical Claude Code / VS Code inventory label. `mcp.json` and `mcp_servers.json` use a shared project label unless a more specific project path already identified the client. The label does not prove which tools are installed.

| Client and source | ID | Configuration | Shared path |
| --- | --- | --- | --- |
| [Aden Hive](https://github.com/aden-hive/hive/blob/7a96ac2b50f2d2c4a59c5ebed3ccb93ac88d6868/core/MCP_INTEGRATION_GUIDE.md) | `hive` | JSON `servers[]` | `./mcp_servers.json` |
| [Apify mcpc](https://github.com/apify/mcpc/blob/76417a0b506a40dcc071d3fcde159a586ac9a239/README.md) | `mcpc` | JSON `mcpServers` | `./mcp.json` |
| [DeepSeek Reasonix](https://github.com/esengine/DeepSeek-Reasonix/blob/cd20bb50be3b1eac5fad0648373a158c35767ae4/internal/contract/config/mcpjson.go) | `reasonix` | JSON `mcpServers` | `./.mcp.json` |
| [FastMCP CLI](https://github.com/jlowin/fastmcp/blob/e14bf412da5aae1f00bb28e8eba4558e450d6d67/docs/cli/client.mdx) | `fastmcp` | JSON `mcpServers` | `./mcp.json` |
| [Open-LLM-VTuber](https://github.com/open-llm-vtuber/open-llm-vtuber/blob/992309c0aa19845960228f880013d4685fde93b5/src/open_llm_vtuber/mcpp/server_registry.py) | `open-llm-vtuber` | JSON `mcp_servers` | `./mcp_servers.json` |
| [OpenClaude](https://github.com/Twigpine/openclaude/blob/2fb88b8f9820f2cb2a3fc3389091feb118ca4e78/src/services/mcp/config.ts) | `openclaude` | JSON `mcpServers` | `./.mcp.json` |

## Prepared exports

For the **15 profiles marked `export`**, choose the file in the table below. Two use [existing client files](scanning.md#browser-use-webui-and-mcpo). The other 13 use MCP JSON, which can be an export, an import or a specific part of the configuration. If you need to sign in to export settings, do so in the original product. The scanner never requests account credentials, reads application databases or browser storage, or contacts the service.

For a one-time scan, [select the file directly](#what-to-prepare). To include a copy in later scans, follow these steps.

1. Save only the value shown in the table. Use `~/.mcp-security-audit/clients/<id>.json` for private settings or `./.mcp-security-audit/clients/<id>.json` for a project. On Windows, `~` means `%USERPROFILE%`. Create the directory yourself. The scanner writes nothing.
2. Run `node scanner/check-mcp-posture.mjs --inventory`. A project scan with `--workspace .` finds project copies only. A scan with just `--path` reads only the selected files.
3. Refresh the copy when the source changes. **Keep exports private.** They may contain live credentials. Exclude them from version control and restrict access to the directory.

All 111 IDs work in these directories. Use the exact lowercase ID and one of `.json`, `.jsonc`, `.toml`, `.yaml` or `.yml` with a matching layout. Unknown filenames are ignored. Different paths count as separate inputs, including copies of native files. Delete outdated copies yourself. An export covers only the declarations you saved.

In [Msty Studio 3.x](https://docs.msty.ai/studio/v3/toolbox/tools), open **Toolbox → Tools** and select one server. For STDIO, copy the object shown in **STDIO / JSON**. For HTTP, prepare an object with `url` and any `headers` you want to review. Keep workspace backups out of the scan. This file cannot confirm which tools are active.

Save one tool as `~/.mcp-security-audit/clients/msty.json` for repeat scans. To check several tools, use separate files and run `--client msty --path FILE` for each one.

```json
{
  "name": "example",
  "command": "node",
  "args": ["./server.js"]
}
```

| Client and source | ID | Input | Layout |
| --- | --- | --- | --- |
| [Browser Use WebUI](https://github.com/browser-use/web-ui/blob/7eb62d4d5572a71cea200f65e8d1025b39979ff6/src/utils/mcp_client.py#L34-L38) | `browser-use` | MCP upload or [UI save](scanning.md#browser-use-webui-and-mcpo) | `mcpServers`, bare map or two agent settings |
| [ChatWise](https://docs.chatwise.app/tools) | `chatwise` | MCP JSON settings | `mcpServers` |
| [Cherry Studio](https://github.com/CherryHQ/cherry-studio/blob/c7f224673d6e9e1e56344232308daee827d8091b/src/renderer/utils/mcpTransfer.ts) | `cherry-studio` | MCP JSON export | `mcpServers` |
| [Cloudera AI Agent Studio](https://docs.cloudera.com/machine-learning/cloud/use-ai-studios/topics/ml-register-mcp-server.html) | `cloudera` | Registration JSON. The workflow supplies actual environment values separately. | `mcpServers` |
| [DeepChat](https://github.com/ThinkInAIXYZ/deepchat/wiki/MCP-%E4%BD%BF%E7%94%A8%E6%89%8B%E5%86%8A) | `deepchat` | MCP JSON import. The [legacy settings file](https://github.com/ThinkInAIXYZ/deepchat/blob/caa527192234da2574310a0126af3f01832feae5/src/main/config/migration.ts#L68-L115) can be stale after migration. | `mcpServers` |
| [Flowise](https://github.com/FlowiseAI/Flowise/blob/a65f81bb43ef66d3ce734bf0dff4223ae8041c95/packages/components/nodes/tools/MCP/CustomMCP/CustomMCP.ts#L6-L40) | `flowise` | [Custom MCP JSON or flow export](scanning.md#flowise-and-langflow) | One entry, canvas `nodes` or workspace `flowData` |
| [Hugging Face Chat UI](https://github.com/huggingface/chat-ui/blob/cac5329f4c7f95cffc2988546c34a12b1730969f/docs/source/configuration/mcp-tools.md) | `huggingchat-ui` | [`MCP_SERVERS` or custom entries](scanning.md#chat-ui-and-sim) | `bare array` |
| [Langflow](https://github.com/langflow-ai/langflow/blob/0557add260c75c95c4b89b17ae367b56eb24bbf2/src/frontend/src/utils/mcpUtils.ts#L25-L94) | `langflow` | [MCP server JSON import](scanning.md#flowise-and-langflow) | `mcpServers`, bare map or one entry |
| [LobeHub](https://github.com/lobehub/lobehub/blob/7592043c5530cdc921fec07e2095ca908fa78c1b/docs/usage/community/mcp-market.mdx) | `lobe` | JSON import. [User, workspace and agent settings](https://github.com/lobehub/lobehub/blob/ce641c2fbedbb00ed615068fdc06e5a6c04a56b5/packages/database/src/schemas/connector.ts#L65-L147) can differ. | `mcpServers` |
| [MaxKB](https://github.com/1Panel-dev/MaxKB/blob/fa70c30e8ae4aca6d403348375b2b3d5b1fd0c0f/apps/common/mcp/config.py) | `maxkb` | Remote server map for a selected app or [workflow node](https://github.com/1Panel-dev/MaxKB/blob/fa70c30e8ae4aca6d403348375b2b3d5b1fd0c0f/apps/application/workflow/nodes/mcp_node/mcp_node.py#L18-L68). Referenced tools are not resolved. | `bare map` |
| [mcpo](https://github.com/open-webui/mcpo/blob/8b498e5b756048d9139705cf2c516b4d837badb5/README.md) | `mcpo` | JSON config | `mcpServers` |
| [Msty Studio](https://msty.ai/resources/blog/tools-calendar-example/) | `msty` | One STDIO tool or a manually prepared HTTP entry | `one entry` |
| [RAGFlow](https://github.com/infiniflow/ragflow/blob/43ee1ef65c11b15f6979c7a487fed7cc47a3da98/internal/service/mcp_export.go#L24-L86) | `ragflow` | [JSON import or export](scanning.md#ragflow-and-weknora). Exports can contain credentials. | `mcpServers` |
| [Sim](https://github.com/simstudioai/sim/blob/e3a18671fdd71a18a9221c195d1f5186d3955644/apps/docs/content/docs/agents/mcp.mdx) | `sim` | [Remote JSON](scanning.md#chat-ui-and-sim) | `mcpServers` or one `url` entry |
| [WeKnora](https://github.com/Tencent/WeKnora/blob/71c32af9273482e0dad013d0e3bea2f4d719516c/frontend/src/views/settings/components/McpServiceDialog.vue#L487-L607) | `weknora` | [Remote server import](scanning.md#ragflow-and-weknora) | `mcpServers` or one `url` entry |

## Selection and verification

We used [PulseMCP](https://www.pulsemcp.com/clients), [Glama](https://glama.ai/mcp/clients), public repository activity and vendor documentation to find candidates. We prioritized widely distributed developer tools and active open-source projects with a reproducible configuration format. We included specialized clients where the file format is documented. The list is not a usage ranking. GitHub stars and directory listings do not measure active users.

Reviewed on 2026-12-17. The links identify the configuration evidence, with source revisions pinned where available. The [scanner tests](https://github.com/yamongsecurity/mcp-security-audit/blob/main/tests/scanner.test.mjs) exercise each profile through the bundled CLI with synthetic declarations. They do not launch the client applications. Different operating systems, release channels and paths for one product share a profile.
