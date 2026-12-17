# Scanning MCP settings

[Documentation](README.md) · [Quickstart](../README.md#quickstart) · [Inventory](#server-inventory) · [Client paths](#auto-discovered-client-locations) · [Dotfiles](#scanning-dotfiles) · [Troubleshooting](#troubleshooting)

Use Node.js 18 or newer on Linux, macOS or Windows. Run examples from the repository root. You can also copy [the single script](../scanner/check-mcp-posture.mjs) from a reviewed revision and use its actual path. The example inputs under `tests/fixtures/` are part of the source checkout.

## Scan your own settings

Run the scanner from the project directory you want to inspect. If you copied the script elsewhere, adjust its path.

```sh
node scanner/check-mcp-posture.mjs
```

| Task | Arguments to append |
| --- | --- |
| List profiles without reading any settings | `--list-clients` |
| Select the format of one named input | `--client opencode --path ./example.jsonc` |
| Inspect a [Cherry Studio snapshot](#cherry-studio-snapshots) | `--cherry-snapshot ./review.sqlite` |
| Inspect a [DeepChat snapshot](#deepchat-snapshots) | `--deepchat-snapshot ./review.sqlite` |
| Inspect a [ChatWise snapshot](#chatwise-snapshots) | `--chatwise-snapshot ./review.sqlite` |
| Inspect one file | `--path ./example.json` or `--path ./config.toml` |
| List every server inspected | `--inventory` |
| Compare with a [private baseline](policy.md) | `--path .mcp.json --baseline .mcp-baseline.json` |
| Search a workspace for project settings | `--workspace .` |
| Compare package versions with [bundled advisories](supply-chain.md) | `--supply-chain` |
| Include one local npm lockfile | `--path .mcp.json --supply-chain --lockfile package-lock.json` |
| Review missing proxy settings for selected launchers | `--require-proxy` |
| Produce a [versioned JSON report](../schemas/report-v1.json) | `--json` |
| Export [SARIF 2.1.0](reporting.md#sarif-210) with redacted logical locations | `--sarif` |
| Include repository files and line numbers in SARIF | `--path .mcp.json --sarif --repository-root .` |
| Show usage and exit codes | `--help` |

Repeat or combine `--path` and `--workspace` to choose your inputs. Either option replaces automatic discovery. Proxy checks consider settings in the file and the scanner's environment. Your client may inherit different variables.

For a first run, use `--path` to keep the scope small. Without explicit inputs, a scan can include personal settings as well as project files. The scanner reads JSON, JSONC, TOML and a restricted YAML subset and writes the report to standard output. Select a [client profile](clients.md) when a file uses a product-specific layout. Without a profile, explicit TOML inputs use Codex rules and other inputs use the common server containers. It does not run configured commands, expand credential references or contact a server.

## SQLite snapshots

Use these options to inspect one registry from a private, detached database. You can try the commands below from the checkout using synthetic data. The examples deliberately include HIGH findings and exit with code 1.

```sh
node scanner/check-mcp-posture.mjs --cherry-snapshot tests/fixtures/cherry.snapshot.sqlite --inventory
node scanner/check-mcp-posture.mjs --deepchat-snapshot tests/fixtures/deepchat.snapshot.sqlite --inventory
node scanner/check-mcp-posture.mjs --chatwise-snapshot tests/fixtures/chatwise.snapshot.sqlite --inventory
```

### Prepare a private input

For a database review, use a trusted, completed [SQLite `VACUUM INTO` snapshot](https://sqlite.org/lang_vacuum.html#vacuuminto) in a private directory outside your checkout. A snapshot can contain **conversations, settings and credentials**. Keep it out of version control, CI artifacts and public reports.

1. Start with a known consistent backup of the database. If your backup tool exposes a SQLite connection to that backup, run `VACUUM INTO 'review.sqlite'` in a private directory with a new output filename. Wait for the operation to finish and close the connection. This separate preparation step writes a copy. The scanner never creates or repairs one.
2. Keep the snapshot offline and unchanged. Do not pass the app database, a backup archive or a copy of the main file taken while the app was running. In [WAL mode](https://sqlite.org/wal.html), committed changes may still reside in a separate file. Never delete the app's journal files to make a scan pass.
3. From the checkout, replace the sample path below with your snapshot path. Check `coverage.status`, the number of servers and the backup time. Refresh the input after changes.

```sh
node scanner/check-mcp-posture.mjs --cherry-snapshot /private/path/review.sqlite --inventory --json
```

Each snapshot flag selects **one** snapshot. It replaces discovery and supports text, `--json`, logical `--sarif`, `--inventory`, `--require-proxy` and `--supply-chain` with the usual output restrictions. It cannot be combined with other inputs, a baseline, a lockfile or repository line reporting. Neither automatic discovery nor the GitHub Action selects SQLite snapshots.

### Cherry Studio snapshots

For a smaller input, use the [MCP export in Cherry Studio v2.2.8](https://github.com/CherryHQ/cherry-studio/blob/c7f224673d6e9e1e56344232308daee827d8091b/src/renderer/pages/settings/McpSettings/McpServersList.tsx) and inspect the saved JSON with `--client cherry-studio --path ./mcp-servers.json`. The [export](https://github.com/CherryHQ/cherry-studio/blob/c7f224673d6e9e1e56344232308daee827d8091b/src/renderer/utils/mcpTransfer.ts) excludes built-in and in-memory tools and omits activation state. It can include secrets.

The reader targets the [Cherry Studio v2.2.8 registry](https://github.com/CherryHQ/cherry-studio/blob/c7f224673d6e9e1e56344232308daee827d8091b/src/main/data/db/schemas/mcpServer.ts) and its [52 migrations through 0051](https://github.com/CherryHQ/cherry-studio/blob/c7f224673d6e9e1e56344232308daee827d8091b/migrations/sqlite-drizzle/meta/_journal.json), including the [accepted variants of migration 0042](https://github.com/CherryHQ/cherry-studio/blob/c7f224673d6e9e1e56344232308daee827d8091b/src/main/data/db/restore/appliedChain.ts). The reader checks the recorded migration hashes and timestamps and the required columns. A matching schema cannot authenticate the app, establish freshness or prove how the file was created.

The inventory covers stored `stdio`, `sse` and `streamableHttp` declarations, including disabled servers. It uses `type`, `base_url`, `command`, `args`, `env`, `headers` and `is_active` from `mcp_server`. The scope is `unknown` for a detached copy. In-process `inMemory` tools, assistant assignments, per-tool approvals and live activity are outside this check.

### DeepChat snapshots

Use `--deepchat-snapshot FILE` with a private snapshot of the [DeepChat v1.1.5](https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.1.5) agent database. The [legacy JSON file](https://github.com/ThinkInAIXYZ/deepchat/blob/caa527192234da2574310a0126af3f01832feae5/src/main/config/migration.ts#L66-L115) can miss later edits. If you already have an MCP-only JSON file, `--client deepchat --path FILE` checks its `mcpServers` entries, including `baseUrl` and `customHeaders`.

The reader expects [schema version 70](https://github.com/ThinkInAIXYZ/deepchat/blob/caa527192234da2574310a0126af3f01832feae5/src/main/data/mainDatabase.ts#L283-L357), the six configuration migration IDs observed on a fresh Linux install and the [MCP settings tables](https://github.com/ThinkInAIXYZ/deepchat/blob/caa527192234da2574310a0126af3f01832feae5/src/main/mcp/data/settingsTable.ts#L40-L75). Encrypted databases and other migration sets are unsupported.

Read `--inventory` locations together with the entry's `enabled` field. For example, `global=off stored[1]` and `enabled=true` mean the app-wide switch was off and the server itself was marked enabled. A missing global setting is reported as `unknown`. [Session selection and plugin behavior](https://github.com/ThinkInAIXYZ/deepchat/blob/caa527192234da2574310a0126af3f01832feae5/src/main/mcp/nativeSessionConfiguration.ts#L21-L62) can affect actual use.

| Location | Included settings |
| --- | --- |
| `stored` | External `stdio`, `http` and `sse` declarations, including disabled entries and edited presets. The database does not always identify who added a server. |
| `plugins` | External configurations with an owner plugin ID or plugin source. |
| `examples` | Enabled entries matching a [bundled remote preset](https://github.com/ThinkInAIXYZ/deepchat/blob/caa527192234da2574310a0126af3f01832feae5/src/main/mcp/settings.ts#L254-L444). The endpoint is checked. Unchanged sample headers are omitted. |

The reader skips in-process tools and disabled remote examples that still match the shipped connection settings. Changing a preset's URL or credentials brings the entry into scope. It never resolves environment bindings, looks up OAuth credentials or reads agent assignments.

### ChatWise snapshots

Use `--chatwise-snapshot FILE` with a snapshot prepared from a consistent [ChatWise backup](https://docs.chatwise.app/backup-and-export). The reader targets the **26.9.1 Linux x64** schema. It checks the results and checksums of 36 SQLx migrations through `20260226090029`. A changed migration set requires a new review.

The reader selects only `config`, `enabled` and `autoRun` from the `tool` table. Disabled entries are checked too. A missing enablement value is reported as unknown. The [Run tools automatically setting](https://docs.chatwise.app/tools) maps to a wildcard approval and triggers `AUTO_APPROVE`. The scanner does not enumerate tools, apply tool exclusions or inspect saved OAuth tokens. It cannot establish which tools a particular chat can call.

- For `stdio`, the stored command is one line. The scanner splits literal words at spaces and tabs, preserves quoted spaces and accepts up to 4,096 words including the executable. It does not expand variables or emulate a shell. Unbalanced quotes and unquoted shell operators such as `|` and `;` produce `INVALID_ENTRY`.
- For HTTP and SSE, the reader checks the stored URL and header values. ChatWise stores headers and command environment variables as separate lines of the form `KEY="value"`. Keys can contain letters, digits, dots, underscores and hyphens. Invalid pairs and repeated keys are rejected. Header names are compared without regard to case.

Use `--client chatwise --path FILE` for a smaller `mcpServers` JSON import. A file prepared for import may omit later changes to the saved settings.

### Snapshot limits and errors

The SQLite virtual filesystem reads only the supplied file descriptor. It reads pages on demand and checks the schema, migration history and registry. SQLite pages can contain other data. The worker has a five-second deadline, an 8 MiB page-read budget and a 16 MiB SQLite heap limit. The registry is limited to 256 rows including internal tools, 512 KiB per SQLite value or record and 2 MiB of projected text. A large unrelated table need not fit in memory.

| Result | Next step |
| --- | --- |
| `SNAPSHOT_REQUIRED` or `SNAPSHOT_CHANGED` | Use a completed, unlinked snapshot with a new filename. The reader rejects `cherrystudio.sqlite`, `agent.db`, `app.db`, WAL-format files, journal companions and detected changes. It cannot detect every external lock. |
| `SNAPSHOT_SCHEMA` | Check the schema version or use a JSON export. The scanner performs no migrations. |
| `SNAPSHOT_UNREADABLE` or `SNAPSHOT_LIMIT` | Check backup integrity and limits. Encrypted input is unsupported. No keys are requested. |
| `INVALID_ENTRY` | Review unsupported transports and malformed fields. Other valid servers can still produce findings with `PARTIAL` coverage. |

Input errors return exit 2. A successful scan covers the supplied snapshot at its creation time only.

## Server inventory

Use `--inventory` to see which servers the scanner inspected, including those with zero findings. Try the [synthetic Codex configuration](https://github.com/yamongsecurity/mcp-security-audit/blob/main/tests/fixtures/codex.toml).

```sh
node scanner/check-mcp-posture.mjs --path tests/fixtures/codex.toml --inventory
```

```text
MCP posture | offline configuration review
1 file, 2 servers | HIGH 0  WARN 0  INFO 0
Coverage: COMPLETE | Inspected all recognized entries in scope.
[SERVER] Custom #1 mcp_servers[1] | Codex | scope=unknown | stdio | npx | @modelcontextprotocol/server-filesystem@2.4.3 | enabled=true | findings=0
[SERVER] Custom #1 mcp_servers[2] | Codex | scope=unknown | http | enabled=false | findings=0
```

Add `--json` to include an `inventory` array. Without `--inventory`, the report omits this array.

| Field | Interpretation |
| --- | --- |
| `location`, `findingCount` | Match the location to the start of a finding's location in this report. Positions can change when you edit a configuration. |
| `client`, `scope` | Discovery uses file conventions and recognized containers. Scope can be `user`, `project`, `managed` or `unknown`. An explicit `--path` usually leaves scope unknown. For an explicit file, `--client` sets the label. Without it the label is Codex for TOML or `null` otherwise. |
| `transport`, `runner` | Local commands use `stdio`. URL entries use `http` or `sse` where identifiable, otherwise `remote`. Mixed endpoints can be `unknown`. Unrecognized commands appear as `custom`. |
| `package`, `declaredVersion` | The scanner reports recognized package names and simple numeric versions from launch arguments. Private names, free-form tags, image tags and unavailable versions are omitted or `null`. The scanner never looks up installed versions. |
| `enabled` | Explicit `enabled` or inverted `disabled` boolean. Missing or conflicting settings give `null`. Disabled entries still receive the same checks and can affect the exit code. |

## Auto-discovered client locations

With no explicit input, the scanner checks known user, managed and current-project settings. The [client catalog](clients.md#automatic-discovery) lists paths, input layouts and sources. `--list-clients` distinguishes product-specific locations (`auto`), [shared project files](clients.md#shared-project-files) (`shared`) and [prepared copies](clients.md#prepared-exports) (`export`). The table below details platform paths and overrides for the original locations.

Default discovery checks [Chatbox Desktop settings and QwenPaw MCP files](clients.md#automatic-discovery) in the user scope. To inspect a relocated file, use `--client chatbox --path ./config.json` or `--client qwenpaw --path ./server.yaml`. These profiles still accept a single Chatbox entry or a QwenPaw `mcpServers` import. A saved copy and the corresponding native file count separately.

Save prepared inputs under `~/.mcp-security-audit/clients/` for your account or `./.mcp-security-audit/clients/` for a project. Use the profile ID as the filename stem, for example `msty.json`. The scanner reads these files on each scan and cannot refresh them for you. Never commit private exports. Directory lookups for exports, VS Code profiles, Android Studio, Archon, OpenAkita and QwenPaw stop at 512 entries. A `DISCOVERY_LIMIT` error means the listing was skipped. Use `--client ID --path FILE` for a specific file.

<details>
<summary>Show platform paths and overrides</summary>

| Client | Discovered paths |
| --- | --- |
| Claude Desktop | macOS `~/Library/Application Support/Claude/claude_desktop_config.json`, Windows `%APPDATA%\Claude\claude_desktop_config.json`, Linux `~/.config/Claude/claude_desktop_config.json` |
| Claude Code | `~/.claude.json` (global and per-project `mcpServers`), `./.mcp.json`, and system `managed-mcp.json` |
| Cursor | `~/.cursor/mcp.json` and `./.cursor/mcp.json` |
| [VS Code](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) | `./.mcp.json`, user `Code/User/mcp.json`, `Code/User/settings.json` (`mcp.servers`), `./.vscode/mcp.json`, `./.vscode/settings.json` and [profile files](#vs-code-and-continue) |
| [GitHub Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-mcp-servers) | `~/.copilot/mcp-config.json` (`COPILOT_HOME` overrides `~/.copilot`), `./.github/mcp.json`, shared `./.mcp.json` |
| Windsurf | `~/.codeium/windsurf/mcp_config.json` |
| [Cline](https://github.com/cline/cline/blob/main/docs/mcp/mcp-overview.mdx) | CLI `~/.cline/data/settings/cline_mcp_settings.json` (override with `CLINE_MCP_SETTINGS_PATH`) and extension `Code/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json` |
| Roo Code | `Code/User/globalStorage/rooveterinaryinc.roo-cline/settings/mcp_settings.json` |
| Zed | macOS/Linux `~/.config/zed/settings.json`, Windows `%APPDATA%\Zed\settings.json` (`context_servers`) |
| Continue | `~/.continue/config.json` (`mcpServers` and `experimental.modelContextProtocolServers`) and [`~/.continue/config.yaml`](https://docs.continue.dev/reference) (inline `mcpServers` array), plus [MCP directories](#vs-code-and-continue) |
| Gemini CLI | `~/.gemini/settings.json` and `./.gemini/settings.json` (`mcpServers`) |
| [Codex](https://developers.openai.com/codex/mcp/) | `~/.codex/config.toml` ([`CODEX_HOME`](https://developers.openai.com/codex/config-advanced/) overrides `~/.codex`) and `./.codex/config.toml` |

The scanner uses the platform's application settings directory for paths starting with `Code/`. On Linux, it respects `XDG_CONFIG_HOME` for application settings.

</details>

### VS Code and Continue

**VS Code.** The scanner checks `User/mcp.json` and `User/profiles/<id>/mcp.json` under both `Code` and `Code - Insiders` in the [platform application directory](clients.md#automatic-discovery). It recognizes [generated profile IDs](https://github.com/microsoft/vscode/blob/3891537b021d5c6a59756f56890455883d341398/src/vs/platform/userDataProfile/common/userDataProfile.ts#L365-L404) with up to eight lowercase hexadecimal digits and an optional minus sign. Reports use ordinals. A [profile sharing the default file](https://github.com/microsoft/vscode/blob/3891537b021d5c6a59756f56890455883d341398/src/vs/platform/userDataProfile/common/userDataProfile.ts#L196-L204) needs no second copy.

These files describe [editor-managed Local settings](https://code.visualstudio.com/docs/agents/reference/mcp-configuration#editor-managed-configuration-for-local-harness-compatibility). A saved file may belong to an inactive profile. The scanner also checks Copilot's separate `~/.copilot/mcp-config.json` and project `.mcp.json`. Select custom or portable data locations with `--client vscode --path FILE`.

**Continue.** The scanner looks for `config.json`, `config.yaml` and `mcpServers/` under [`CONTINUE_GLOBAL_DIR` or `~/.continue`](https://github.com/continuedev/continue/blob/5522c6f44ca0ac3528b37244818fbfa39b5af470/core/util/paths.ts#L27-L36). A relative override starts in the working directory. Both default discovery and `--workspace` check [project files](https://docs.continue.dev/customize/deep-dives/mcp) in `./.continue/mcpServers/`. Only default discovery selects the user directory.

- [JSON imports](https://github.com/continuedev/continue/blob/5522c6f44ca0ac3528b37244818fbfa39b5af470/core/context/mcp/json/loadJsonMcpConfigs.ts) can contain a server, an `mcpServers` map or project maps. Each declaration counts, even if Continue would merge duplicate names.
- [YAML blocks](https://github.com/continuedev/continue/blob/5522c6f44ca0ac3528b37244818fbfa39b5af470/packages/config-yaml/src/schemas/mcp/index.ts) use `mcpServers` arrays. For remote entries, the scanner checks `apiKey` and `requestOptions.headers`. It also flags literals in these fields when stored in a JSON import, even if the [JSON adapter](https://github.com/continuedev/continue/blob/5522c6f44ca0ac3528b37244818fbfa39b5af470/packages/config-yaml/src/schemas/mcp/json.ts) ignores them. It never fetches referenced blocks, loads an `envFile` or executes `config.ts`.
- Each `mcpServers/` tree accepts `.json`, `.yaml` and `.yml` files up to five subdirectories deep. The scanner skips common dependency and build directories and dot-prefixed entries except `.mcp.json`. The tree shares one budget of 512 entries, including skipped names. If it exceeds either limit, the scanner skips the listing with `DISCOVERY_LIMIT`. Use `--client continue --path FILE` for individual files.

### Chat UI and Sim

Choose a private JSON file containing only the intended MCP configuration. The scanner does not load a deployment's `.env`, read browser storage or request service data.

```sh
node scanner/check-mcp-posture.mjs --client huggingchat-ui --path ./chat-servers.json --inventory
node scanner/check-mcp-posture.mjs --client sim --path ./remote.json --inventory
```

**Hugging Face Chat UI v0.10.0.** Supply the [administrator's `MCP_SERVERS` array](https://github.com/huggingface/chat-ui/blob/cac5329f4c7f95cffc2988546c34a12b1730969f/src/lib/server/mcp/registry.ts) with a header map, or an array of [custom URL entries](https://github.com/huggingface/chat-ui/blob/cac5329f4c7f95cffc2988546c34a12b1730969f/src/lib/components/mcp/AddServerForm.svelte#L76-L105) with `headers` as `{key, value}` pairs. Repeated header names in a pair list, ignoring case, yield `INVALID_ENTRY`. A server list alone cannot establish [which servers a browser selected](https://github.com/huggingface/chat-ui/blob/cac5329f4c7f95cffc2988546c34a12b1730969f/src/lib/stores/mcpServers.ts#L16-L65).

**Sim.** Supply [Edit JSON](https://github.com/simstudioai/sim/blob/e3a18671fdd71a18a9221c195d1f5186d3955644/apps/docs/content/docs/agents/mcp.mdx#L27-L45) with a direct `url` and optional `headers`, or a named `mcpServers` map. The scanner reviews every declared URL. The editor imports only the first map entry. Command configurations are unsupported. A saved secret reference like `Bearer {{MCP_TOKEN}}` stays unresolved. The report does not cover workspace membership, organization policy or OAuth state.

### Flowise and Langflow

Use a private file with just the settings you want to review. Flow exports can include plaintext tokens and unrelated workspace data. Neither profile opens a database, signs in or contacts a server.

```sh
node scanner/check-mcp-posture.mjs --client flowise --path ./flow.json --inventory
node scanner/check-mcp-posture.mjs --client langflow --path ./servers.json --inventory
```

**Flowise 3.1.4.** Supply one [Custom MCP configuration](https://github.com/FlowiseAI/Flowise/blob/a65f81bb43ef66d3ce734bf0dff4223ae8041c95/packages/components/nodes/tools/MCP/CustomMCP/CustomMCP.ts#L6-L40), a [canvas export](https://github.com/FlowiseAI/Flowise/blob/a65f81bb43ef66d3ce734bf0dff4223ae8041c95/packages/ui/src/utils/genericHelper.js#L587-L635) or a [workspace export](https://github.com/FlowiseAI/Flowise/blob/a65f81bb43ef66d3ce734bf0dff4223ae8041c95/packages/server/src/services/export-import/index.ts#L95-L175). The scanner reads the `nodes` in a canvas or the JSON in `flowData` under `ChatFlow`, `AgentFlow`, `AgentFlowV2` and `AssistantFlow`. It checks `mcpServerConfig` on Custom MCP nodes and in selected [Agent](https://github.com/FlowiseAI/Flowise/blob/a65f81bb43ef66d3ce734bf0dff4223ae8041c95/packages/components/nodes/agentflow/Agent/Agent.ts#L703-L721) and [Tool](https://github.com/FlowiseAI/Flowise/blob/a65f81bb43ef66d3ce734bf0dff4223ae8041c95/packages/components/nodes/agentflow/Tool/Tool.ts#L185-L222) configurations. It skips [settings for exposing a flow as a server](https://github.com/FlowiseAI/Flowise/blob/a65f81bb43ef66d3ce734bf0dff4223ae8041c95/packages/server/src/services/mcp-server/index.ts#L43-L51). Repository SARIF points to the outer field containing embedded JSON.

- `Bearer {{$vars.token}}` is a [variable reference](https://github.com/FlowiseAI/Flowise/blob/a65f81bb43ef66d3ce734bf0dff4223ae8041c95/packages/components/nodes/tools/MCP/CustomMCP/CustomMCP.ts#L221-L259). A literal prefix such as `Bearer demo-{{$vars.token}}` still triggers `REMOTE_SECRET` in an authorization header. The scanner never looks up a variable.
- A [registered server ID](https://github.com/FlowiseAI/Flowise/blob/a65f81bb43ef66d3ce734bf0dff4223ae8041c95/packages/components/nodes/tools/MCP/CustomMcpServerTool/CustomMcpServerTool.ts#L115-L132) leaves the connection settings unknown. Review the original configuration separately. The scan reports `UNRESOLVED_REFERENCE` and exits 2 with `PARTIAL` if it also inspected servers or `ERROR` if it could inspect none.

**Langflow 1.14.1.** Save the JSON you would enter in the [MCP server dialog](https://github.com/langflow-ai/langflow/blob/0557add260c75c95c4b89b17ae367b56eb24bbf2/src/frontend/src/utils/mcpUtils.ts#L25-L94). Use a named `mcpServers` map, a bare map of server names to settings, or one object with `command` or `url`. The scanner checks these shapes in that order. In a bare map, it selects only objects with `command` or `url`. A malformed server produces `INVALID_ENTRY` and leaves the other findings available.

The scanner checks literal credentials in [`mcp-proxy --headers NAME VALUE` arguments](https://github.com/langflow-ai/langflow/blob/0557add260c75c95c4b89b17ae367b56eb24bbf2/src/backend/base/langflow/api/utils/mcp/config_utils.py#L573-L589) as `ARG_SECRET`. Correct the configuration before sharing a command or checking it into a repository.

Langflow can [mask values](https://github.com/langflow-ai/langflow/blob/0557add260c75c95c4b89b17ae367b56eb24bbf2/src/backend/base/langflow/services/auth/mcp_encryption.py#L170-L186) in `env`, `headers` and split header arguments as `********`. The scanner reports `REDACTED_VALUE`, retains findings for visible settings and exits 2 with `PARTIAL`. Review the original private input to assess those values. The JSON cannot establish the contents of a user's [saved server list](https://github.com/langflow-ai/langflow/blob/0557add260c75c95c4b89b17ae367b56eb24bbf2/src/backend/base/langflow/api/v2/mcp.py#L191-L216).

### RAGFlow and WeKnora

Keep the selected JSON private. These profiles inspect declarations in a file. They do not open the application's SQLite database or determine which services a workspace member can use.

```sh
node scanner/check-mcp-posture.mjs --client ragflow --path ./export.json --inventory
node scanner/check-mcp-posture.mjs --client weknora --path ./connection.json --inventory
```

**RAGFlow v1.1.0.** The [JSON download](https://github.com/infiniflow/ragflow/blob/43ee1ef65c11b15f6979c7a487fed7cc47a3da98/internal/service/mcp_export.go#L24-L86) can include credentials masked in [ordinary responses](https://github.com/infiniflow/ragflow/blob/43ee1ef65c11b15f6979c7a487fed7cc47a3da98/internal/service/mcp.go#L257-L282). The scanner checks each entry in `mcpServers` for a literal `authorization_token`, including when `headers` is empty. For a header like `"X-Token": "${access}"`, a literal string stored as `access` in the same entry can also trigger `REMOTE_SECRET`. The report uses `.variables` to hide the variable name. Repository SARIF points to the stored value.

The check recognizes a single [header reference](https://github.com/infiniflow/ragflow/blob/43ee1ef65c11b15f6979c7a487fed7cc47a3da98/internal/mcp/client/mcp_client.go#L133-L220) in the form `$name` or `${name}`, optionally prefixed with `Bearer`, `Basic` or `Token`. It checks the header name, authentication scheme, variable name and value for signs of a credential. It never constructs the outgoing header, follows nested references or reads the environment for a value. A stored token does not prove that [RAGFlow sends it](https://github.com/infiniflow/ragflow/blob/43ee1ef65c11b15f6979c7a487fed7cc47a3da98/internal/service/mcp.go#L791-L834).

**WeKnora v0.9.1.** Supply the [JSON pasted into the import dialog](https://github.com/Tencent/WeKnora/blob/71c32af9273482e0dad013d0e3bea2f4d719516c/frontend/src/views/settings/components/McpServiceDialog.vue#L487-L607). A single object can contain a remote `url` and optional `headers`. For a named `mcpServers` map, the scanner reviews all declarations. The dialog takes the first one. WeKnora [supports SSE and Streamable HTTP](https://github.com/Tencent/WeKnora/blob/71c32af9273482e0dad013d0e3bea2f4d719516c/website-docs/03-features/08-mcp.md#L24-L36) and rejects stdio. The file cannot establish saved OAuth state or tool approvals.

### llama.cpp deployments and Web UI

Run `node scanner/check-mcp-posture.mjs --inventory` from the same working directory and environment as llama-server. The scanner checks two [file variables in llama.cpp v1.2.0](https://github.com/ggml-org/llama.cpp/blob/7b923e60af99239b876f33c192b736623ab573cf/tools/server/README.md#L203-L211) when present.

| Environment variable | Inventory label | What it covers |
| --- | --- | --- |
| `LLAMA_ARG_MCP_SERVERS_CONFIG` | `llama.cpp server` | [Server-side stdio declarations](https://github.com/ggml-org/llama.cpp/blob/7b923e60af99239b876f33c192b736623ab573cf/tools/server/server-mcp.cpp) in the `mcpServers` map. Each entry needs a command. |
| `LLAMA_ARG_UI_CONFIG_FILE` | `llama.cpp Web UI` | [UI defaults for new visitors](https://github.com/ggml-org/llama.cpp/blob/7b923e60af99239b876f33c192b736623ab573cf/ui/apps/chat/src/lib/stores/settings/index.svelte.ts#L272-L300). The `mcpServers` value is a URL array or its JSON string. |

These are local JSON files in the user scan. A missing configured file reports `NOT_FOUND`. If a path also matches a conventional project file, the project layout and label take precedence. Use `--client llama-cpp --path FILE` to select the deployment layout explicitly. With neither variable set, discovery has no default llama.cpp path. The scanner does not read inline JSON environment variables, other processes, browser storage or OAuth state. Command-line overrides and personal browser settings can differ from deployment defaults. Project scans with `--workspace` ignore these variables.

To check a specific deployment file or an [export from the Web UI](https://github.com/ggml-org/llama.cpp/blob/7b923e60af99239b876f33c192b736623ab573cf/ui/apps/chat/src/lib/stores/settings/index.svelte.ts#L74-L109), choose one file.

```sh
node scanner/check-mcp-posture.mjs --client llama-cpp --path ./server-config.json --inventory
node scanner/check-mcp-posture.mjs --client llama-cpp --path ./ui-export.json --inventory
```

A version 1 export contains `config.mcpServers`. A bare URL array also works. The scanner checks [JSON-encoded headers](https://github.com/ggml-org/llama.cpp/blob/7b923e60af99239b876f33c192b736623ab573cf/ui/apps/chat/src/lib/utils/mcp.ts) when present. **Default exports omit custom headers.** A clean report cannot rule out secrets in omitted fields.

### Browser Use WebUI and mcpo

Use the original MCP upload or a [saved Browser Use WebUI v3.0.0 configuration](https://github.com/browser-use/web-ui/blob/7eb62d4d5572a71cea200f65e8d1025b39979ff6/src/webui/webui_manager.py#L80-L102). For mcpo, select the [file passed to `--config`](https://github.com/open-webui/mcpo/blob/8b498e5b756048d9139705cf2c516b4d837badb5/src/mcpo/__init__.py#L47-L50). Replace the example paths with your files.

```sh
node scanner/check-mcp-posture.mjs --client browser-use --path ./saved-settings.json --inventory
node scanner/check-mcp-posture.mjs --client mcpo --path ./custom.json --inventory
```

Browser Use accepts an MCP map with or without the `mcpServers` wrapper. In a UI save, the scanner reads two literal keys, [`agent_settings.mcp_server_config`](https://github.com/browser-use/web-ui/blob/7eb62d4d5572a71cea200f65e8d1025b39979ff6/src/webui/components/browser_use_agent_tab.py#L347-L355) and [`deep_research_agent.mcp_server_config`](https://github.com/browser-use/web-ui/blob/7eb62d4d5572a71cea200f65e8d1025b39979ff6/src/webui/components/deep_research_agent_tab.py#L71-L85). Each agent counts separately. The scanner never guesses which timestamped save is current. mcpo can also launch a command directly without any file to discover.

Keep saved settings private. A malformed embedded value reports `INVALID_ENTRY` and exit 2. Findings from valid siblings remain visible. In repository SARIF, findings inside a JSON string point to the line containing that string.

### Other discovery details

**Codex TOML.** The scanner reads top-level `[mcp_servers.<name>]` declarations with a `command` or `url`. Each file is inspected independently. It does not merge layers, infer project trust, resolve credential references, run header helpers or check whether a server is running. A partial declaration without a launch target produces `INVALID_ENTRY`. Discovery skips valid shared settings without an MCP list. Passing such a file directly with `--path` reports `UNSUPPORTED`.

**Workspace discovery.** The scanner looks for the project files listed above and the `./` paths in the [catalog](clients.md#automatic-discovery) up to five levels deep, visiting at most 2,000 directories per root. It skips linked entries and common dependency and build directories. Use `--path` for other files. Excluded directories and links are outside the workspace search scope.

The scanner reports `PARTIAL` if a limit leaves a directory unexplored, even if that directory might be empty. This tells you where discovery stopped. The scanner cannot tell whether the skipped directory contains MCP settings.

## Scanning dotfiles

Use regular files on local storage. The scanner rejects UNC paths. Text inputs have an 8 MiB file limit. [SQLite snapshots](#sqlite-snapshots) have a separate page-read budget. YAML files have a smaller **512 KiB** limit because the parser builds a syntax tree. Supply one YAML 1.2 document with string keys, at most 64 levels deep. Quote environment and header values that look like numbers or booleans. Duplicate keys, anchors, aliases, merge keys, explicit tags, directives and document end markers are unsupported. A network mount can still appear local to the OS.

<details>
<summary>Using a dotfile manager or seeing a SYMLINK error?</summary>

You can launch the scanner through a symlink. For configuration files, the scanner rejects links and junctions in the path, except for the standard top-level macOS aliases. A shared settings file can contain MCP entries, so automatic discovery reports `SYMLINK` and exits with code `2` if it cannot inspect that file. Findings from readable files still appear in the report.

If a dotfile manager links your settings, review the target first. Then pass its actual local path to the scanner. For example, if the file lives in a dotfiles checkout, run the following command from that checkout and adjust the paths as needed.

```sh
node /path/to/check-mcp-posture.mjs --path ./config/zed/settings.json --json
```

This checks only the file you specify. Repeat `--path` to include other files. Ordinary `--workspace` scans skip linked entries. Baseline creation and comparison report an error for a linked configuration at a known location to avoid reporting a false removal.

In JSON output, `errors[].code` distinguishes `SYMLINK`, `PERMISSION_DENIED`, `TOO_LARGE`, `INVALID_JSON`, `INVALID_TOML` and other input errors. Native errors can include private paths or fragments of the file, so the scanner replaces them with short messages.

</details>

## How the scanner interprets launchers and paths

Universal checks apply to custom servers as well as published packages. Package advisories reflect the versions and behavior we reviewed. Treat findings as prompts for review.

The scanner recognizes common runners, direct Node entry points under `node_modules`, `python -m` and `uv run`. It checks both `--repository /` and `--repository=/` and distinguishes an entry script from a log file.

For Unix `env` launches, the scanner follows literal arguments to the underlying command. For example, `/usr/bin/env npx -y mcp-remote` gets the same package checks as `npx -y mcp-remote`. The scanner accounts for `NAME=value`, `-i` and `-u` when checking proxy settings. It preserves argument indexes from the original configuration, never expands shell expressions and never runs inline code.

Path checks recognize both `/etc` and `/private/etc` as well as the macOS aliases for `/tmp`, `/var/tmp` and `/var/run/docker.sock`. Granting access to all of `/private`, `/var` or `/var/db` also triggers a scope finding. A project directory below one of these paths is assessed separately. These comparisons use the configuration text and require no access to the referenced paths.

The scanner interprets options in their launch context. For example, `-p` selects a Python interpreter in [uv tool run](https://docs.astral.sh/uv/reference/cli/#uv-tool-run) and a package in [npx](https://docs.npmjs.com/cli/v11/commands/npm-exec/). For Docker and Podman, the scanner checks host options before the image. A server argument following the image cannot grant the container host network access.

## Troubleshooting

| What you see | What to check |
| --- | --- |
| `NO_INPUTS` or fewer servers than expected | Check your working directory and the [client paths](#auto-discovered-client-locations). Pass the file directly with `--path`. |
| `UNSUPPORTED` | Check the MCP container name and the file format. A general settings file may have no MCP section. |
| `PARTIAL` | Inspect `errors`, `coverage.unsupported` and `coverage.limits` in [JSON](reporting.md#coverage). Scan a smaller workspace or pass the omitted files explicitly. |
| `SYMLINK` or `PERMISSION_DENIED` | Review the target and file permissions. Use a regular file you can read. See [dotfiles](#scanning-dotfiles). |
| `COMPLETE` and a nonzero exit | Read the [exit codes](reporting.md#json-v1). A complete inspection can still find a HIGH issue. |

Look up the [rule ID](rules.md) for a suggested change, then repeat the same scan. Compare the server count and scope before concluding that a finding is gone.
