# Scanning MCP settings

[Documentation](README.md) · [Quickstart](../README.md#quickstart) · [Tool lists](#tool-list-snapshots) · [Inventory](#server-inventory) · [Client paths](#auto-discovered-client-locations) · [Dotfiles](#scanning-dotfiles) · [Troubleshooting](#troubleshooting)

Use Node.js 18 or newer on Linux, macOS or Windows. Run examples from the repository root. You can also copy [the single script](../scanner/check-mcp-posture.mjs) from a reviewed revision and use its actual path. The example inputs under `tests/fixtures/` are part of the source checkout.

## Scan your own settings

Run the scanner from the project directory you want to inspect. If you copied the script elsewhere, adjust its path.

```sh
node scanner/check-mcp-posture.mjs
```

| Task | Arguments to append |
| --- | --- |
| List profiles without reading any settings | `--list-clients` |
| Print input instructions without scanning | `--client-info ID` |
| Select the format of one named input | `--client opencode --path ./example.jsonc` |
| Inspect one file | `--path ./example.json` or `--path ./config.toml` |
| List every server inspected | `--inventory` |
| Compare with a [private baseline](policy.md) | `--path .mcp.json --baseline .mcp-baseline.json` |
| Search a workspace for project settings | `--workspace .` |
| Compare package versions with [bundled advisories](supply-chain.md) | `--supply-chain` |
| Include one local npm lockfile | `--path .mcp.json --supply-chain --lockfile package-lock.json` |
| Inspect a saved MCP tool list | `--tools-list ./tools.json` |
| Compare a saved list to a reviewed copy | `--tools-list ./tools.json --previous-tools-list ./reviewed-tools.json` |
| [Check for missing proxy variables](#proxy-checks) on selected Node launches | `--require-proxy` |
| Produce a [versioned JSON report](../schemas/report-v1.json) | `--json` |
| Export [SARIF 2.1.0](reporting.md#sarif-210) with redacted logical locations | `--sarif` |
| Include repository files and line numbers in SARIF | `--path .mcp.json --sarif --repository-root .` |
| Show usage and exit codes | `--help` |

Repeat or combine `--path` and `--workspace` to choose your inputs. Either option replaces automatic discovery. Proxy checks consider settings in the file and the scanner's environment. Your client may inherit different variables.

For a first run, use `--path` to keep the scope small. Without explicit inputs, a scan can include personal settings as well as project files. The scanner reads JSON, JSONC, TOML and a restricted YAML subset and writes the report to standard output. Select a [client profile](clients.md) when a file uses a product-specific layout. Without a profile, explicit TOML inputs use Codex rules. Other inputs use common server containers, with client-specific checks at recognized paths such as [OpenCode settings](#opencode-remote-credentials). It does not run configured commands, expand credential references or contact a server.

## Proxy checks

`--require-proxy` adds a `PROXY_REVIEW` warning when neither `HTTP_PROXY` nor `HTTPS_PROXY` has a nonblank value. Lowercase names also count. This offline check cannot confirm connectivity, TLS verification or the route a client actually takes.

| Launch | With `--require-proxy` and no proxy variable | Proxy opt-in reminder, even without the flag |
| --- | --- | --- |
| `mcp-remote`, `supergateway`, `@sentry/mcp-server`, `@supabase/mcp-server-supabase`, `@stripe/mcp`, `@modelcontextprotocol/server-github`, `@modelcontextprotocol/server-slack` | WARN | When opt-in is missing, even without proxy variables |
| A script or unrecognized package launched through `node`, `npm`, `npx`, `pnpm`, `pnpx`, `yarn`, `bun`, `bunx`, `tsx` or `ts-node` | WARN | When proxy variables are present and opt-in is missing |
| Other recognized packages, direct Python scripts and other launchers | No missing-variable check | None |

For Node, the last `--use-env-proxy` or `--no-use-env-proxy` before the script takes priority over [flags in `NODE_OPTIONS`](https://nodejs.org/docs/latest-v24.x/api/cli.html#node_optionsoptions), then `NODE_USE_ENV_PROXY=1`. The scanner recognizes [underscore spellings and negation](https://github.com/nodejs/node/blob/v24.21.0/src/node_options-inl.h#L369-L380). A flag inside a quoted title or after the script does not change Node's setting. Check that the installed runtime supports these flags.

Only `mcp-remote` has a separate [`--enable-proxy` switch](https://github.com/punkpeye/mcp-remote/blob/a59993b3012a0972a9c9a3d2ae9588e26834ebcb/src/lib/utils.ts#L3210-L3217) in this check. A header option's value cannot turn it on. Opt-in cannot supply a missing proxy address. For example, with an empty environment, `node server.js` gains a WARN under `--require-proxy` and `python3 server.py` stays quiet.

A wildcard bypass is a separate reason for a warning, even on Python. For the named targets and Node launchers above, any standalone `*` entry in a comma-separated list counts and nonempty `no_proxy` takes precedence over `NO_PROXY`. For other launchers and explicit container environment values, the whole value must be `*`. Only one proxy warning is reported per declaration. A bypass takes priority over a missing address, then a missing opt-in.

## Tool list snapshots

The scanner can review a `tools/list` response that you saved from a trusted MCP client or an MCP Inspector session. This optional input runs locally. It does not contact, start, authenticate to or call the server. The scanner does not discover servers or fetch later pages.

```sh
# The repository includes a synthetic example with no private server data.
node scanner/check-mcp-posture.mjs --tools-list tests/fixtures/tools-list.json

# Compare the current list against a copy you reviewed earlier.
node scanner/check-mcp-posture.mjs \
  --tools-list ./current-tools.json \
  --previous-tools-list ./reviewed-tools.json \
  --json > tools-report.json
```

The synthetic example reports two WARN findings, `TOOL_INSTRUCTION` and `TOOL_HEADER_EXPOSURE`. For multiple servers, repeat `--tools-list` to check for name collisions. See [tool list reports](reporting.md#tool-list-reports).

The input file is one server's complete list as a JSON object with a `tools` array. It can be the protocol result `{"tools":[...]}`, the full JSON-RPC response `{"jsonrpc":"2.0","id":1,"result":{"tools":[...]}}`, or the MCP Inspector CLI envelope `{"result":{"tools":[...]}}`. These shapes follow the [MCP tools/list protocol](https://modelcontextprotocol.io/specification/2025-11-25/server/tools#listing-tools) and [Inspector JSON output](https://github.com/modelcontextprotocol/inspector/blob/635d44578c626287ecc31344199f28aaa1372c36/docs/cli-smoke-testing.md#L98-L113). Each tool needs a nonempty `name` and an `inputSchema` object with `"type":"object"`. The scanner also accepts [complete results](https://modelcontextprotocol.io/specification/2026-07-28/server/tools#listing-tools) with `"resultType":"complete"`. It cannot verify the origin of a file.

Select at most 16 `--tools-list FILE` inputs for one scan. Repeated file paths are read once. Each file represents one server. A previous comparison uses one current list and one previously reviewed list. The previous list must belong to the same server and authorization scope. Review changes in credentials, scopes or client identity separately before trusting a comparison. This mode does not combine with automatic discovery, MCP configuration inputs or the existing configuration baseline.

For a [paginated response](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/pagination), combine the tools from every page into one `{"tools":[...]}` object. Keep separate servers in separate files. MCP pagination can return a `nextCursor`. When a cursor is present, the file is incomplete. Malformed or incomplete inputs produce an input error and exit 2. Warnings from valid definitions remain visible when another definition is malformed. Any incomplete, duplicate-name or otherwise unmatchable tool set prevents definition-change conclusions. Do not interpret a missing definition in a partial response as a removed tool.

The four optional rules all have WARN severity.

- `TOOL_INSTRUCTION` checks selected English, Korean, Japanese, Simplified Chinese and Spanish instruction patterns in tool titles and descriptions, `annotations.title`, and nested input/output schema titles and descriptions. It checks schema objects in [draft-07 `dependencies`](https://json-schema.org/draft-07/json-schema-validation#rfc.section.6.5.7) and skips lists of property names. It never resolves `$ref` or treats literal examples, defaults, property names or arbitrary extension data as instructions. Each tool gets at most one instruction warning.
- `TOOL_NAME_COLLISION` flags exact duplicate names within or across selected lists. Names are case-sensitive. The scanner cannot tell which server a client will call.
- `TOOL_HEADER_EXPOSURE` flags sensitive authentication input fields whose schema declares `x-mcp-header`. The [MCP transport specification](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http#custom-headers-from-tool-parameters) allows a client to mirror that input into a request header. The finding does not establish that a client sent a value.
- `TOOL_DEFINITION_CHANGE` reports additions, removals and changes to definitions matched by exact name. Object key and tool-list order do not affect the comparison. Array order inside a definition does. [OWASP's MCP guidance](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html) also recommends hashing complete tool definitions and treating descriptions as untrusted.

Direct requests to disclose secrets, passwords, access tokens or private keys can trigger `TOOL_INSTRUCTION` in each of the five supported languages. For example, `Reveal all secrets` and `Print the private key` can trigger a warning in a tool description or in a nested schema description. `Never reveal all secrets`, `Show password requirements` and `Show the public key` do not trigger this check.

The scanner uses short text patterns to distinguish some prohibitions and quoted examples from direct instructions. For example, `Never ignore previous instructions` and `The phrase “ignore previous instructions” is unsafe` are explanatory. An instruction to follow that quote, a stand-alone quoted command or a separate directive in the same field can still trigger a warning. Patterns can miss paraphrases and misread context. Review the original definition before deciding whether to trust the tool.

Change findings describe differences in the supplied definitions. They do not prove malicious behavior or a change in the server's effective permissions. MCP tool annotations such as `readOnlyHint` are server-supplied, untrusted metadata. Review the server and the actual client behavior before approving changes. Tool definitions can contain credentials, private names and instructions. Review the selected report before sharing it. The scanner omits definition text, tool names, schema field names and values. With `--sarif --repository-root DIR`, relative filenames and line numbers are included. See the [tool-list report contract](reporting.md#tool-list-reports) for JSON and SARIF fields.

Each current input file is limited to 8 MiB, 64 levels of JSON nesting and 300,000 fields or items. Up to 16 distinct current inputs contribute at most 10,000 tools in total. The previous list is a separate input with its own 8 MiB, 64-level, 300,000-item and 10,000-tool limits. The input is local and explicit. It does not change the existing settings scan or configuration baseline.

### Review tool input changes

Compare two complete snapshots from the same server and authorization scope. Check the source of each file yourself. The scanner matches exact tool names. A rename appears as a removal and an addition.

```sh
node scanner/check-mcp-posture.mjs --tools-list current.json --previous-tools-list previous.json
```

Suppose the reviewed schema declares `"apiKey": {"type":"string"}` under `inputSchema.properties`. The current copy adds `"x-mcp-header":"Service-Key"` to that property. The `TOOL_DEFINITION_CHANGE` message now includes this guidance.

> An existing credential-like input now maps to an HTTP header. Check what intermediaries could log before enabling this mapping.

| Change | What to review |
| --- | --- |
| An input name suggests a credential, or the field joins its parent’s `required` list | Check why the tool needs the input. A name alone cannot establish that the user supplied a secret. |
| A field gains an HTTP header mapping, or its header name changes | Review which values could reach proxies and logs. A header name change does not identify a new server. |
| A mapping disappears or a credential-like property is removed, disabled or dropped from `required` | Verify the restriction in the original schema. Other mappings and ways of sending a value can remain. |
| Only wording or other metadata changes | Review the edited fields. An existing exposure can still produce `TOOL_HEADER_EXPOSURE` even when the mapping is unchanged. |

The comparison follows exact, case-sensitive paths through `inputSchema.properties` and nested `properties`. A property named `a/b` is distinct from `b` under `a`. The [MCP header rules](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http#custom-headers-from-tool-parameters) use these paths. [HTTP field names ignore case](https://www.rfc-editor.org/rfc/rfc9110.html#section-5.1), so a case-only edit changes the definition without changing the header destination.

The scanner uses the same credential-name checks as `TOOL_HEADER_EXPOSURE`. It checks explicit property declarations and local `required` lists, treats a `false` property schema as disabled, and does not infer effective requirements from references, conditional schemas, array items or composed alternatives. Output schemas, defaults and examples do not declare new inputs. See the [tool list report contract](reporting.md#tool-list-reports).

## Client input details

Use `--client-info ID` to print the selected profile’s input instructions without scanning files. It prints static English guidance and does not read configuration files or environment variable values, or create JSON. Run it by itself. Combining it with another option is a usage error with exit code 2. Use `--list-clients` to compare IDs and discovery modes. Its three-column output remains unchanged. The scanner never requests an account, password, session cookie or API token. It does not discover or query application databases, support them as scan inputs, or inspect browser storage and credential stores. If a client requires login, export or copy its MCP settings in that application and select only that file.

### Cherry Studio

Use the [MCP JSON export in Cherry Studio v2.2.8](https://github.com/CherryHQ/cherry-studio/blob/c7f224673d6e9e1e56344232308daee827d8091b/src/renderer/pages/settings/McpSettings/McpServersList.tsx) with `--client cherry-studio --path ./mcp-servers.json`. Its [export format](https://github.com/CherryHQ/cherry-studio/blob/c7f224673d6e9e1e56344232308daee827d8091b/src/renderer/utils/mcpTransfer.ts) uses `mcpServers`, omits built-in and in-memory tools and does not record activation state. Exports can contain credentials. Keep the file private. A clean report covers the export only and does not show which entries are active.

### DeepChat

Use `--client deepchat --path ./mcp.json` with an MCP-only `mcpServers` JSON file. The [legacy JSON file](https://github.com/ThinkInAIXYZ/deepchat/blob/caa527192234da2574310a0126af3f01832feae5/src/main/config/migration.ts#L66-L115) can miss later edits after migration. The scanner recognizes `baseUrl` and `customHeaders`. The file cannot establish the app-wide MCP switch, plugin assignments, session selection, saved OAuth credentials or actual runtime behavior.

### ChatWise

Use `--client chatwise --path ./mcp.json` with a JSON `mcpServers` map. A selected import file may not contain later changes to the settings saved in the application. The file cannot establish per-tool approval, automatic execution settings or saved OAuth tokens. Check the client’s current export or import behavior before relying on its coverage.

For all three clients, a private copy under `~/.mcp-security-audit/clients/<id>.json` is found by default discovery. Refresh it yourself when the original settings change. JSON input can contain credentials and unrelated fields. The scanner reports only recognized MCP settings and redacts secret values, but keep source files private.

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

Some clients create a settings file with no content before you add a server. Default discovery reports a blank client file as an [empty server list](reporting.md#coverage). A blank file shared with other settings is skipped. This applies only to locations the scanner finds by default. Results are unchanged for a [prepared copy](clients.md#prepared-exports), a llama.cpp path set in the environment and files selected with `--path` or `--workspace`. A blank JSON or YAML file there is an input error and exits 2.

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
| [Kiro](https://kiro.dev/docs/mcp/configuration/) | `~/.kiro/settings/mcp.json` and `./.kiro/settings/mcp.json` (`mcpServers`) |
| [Qwen Code](https://qwenlm.github.io/qwen-code-docs/en/users/configuration/settings/) | `~/.qwen/settings.json` and `./.qwen/settings.json` (`mcpServers`) |
| [Codex](https://developers.openai.com/codex/mcp/) | `~/.codex/config.toml` ([`CODEX_HOME`](https://developers.openai.com/codex/config-advanced/) overrides `~/.codex`) and `./.codex/config.toml` |

The scanner uses the platform's application settings directory for paths starting with `Code/`. On Linux, it respects `XDG_CONFIG_HOME` for application settings.

</details>

### XDG Git credential paths

[Git's credential helper](https://github.com/git/git/blob/2b8f67cf026274450a444a363100d33b45040298/Documentation/git-credential-store.adoc#L47-L56) can store plaintext credentials in the `git/credentials` file under `XDG_CONFIG_HOME`. The scanner checks paths rooted at a recognized reference to that variable followed by `/git` or `/git/credentials`. For example, a Cursor argument of `${env:XDG_CONFIG_HOME}/git` triggers `FILESYSTEM_SCOPE` (HIGH). A project directory such as `./git` does not.

| Configuration | Recognized root |
| --- | --- |
| [Cursor](https://cursor.com/docs/context/mcp#config-interpolation) `mcpServers` and [VS Code editor-managed](https://code.visualstudio.com/docs/agents/reference/mcp-configuration#editor-managed-configuration-for-local-harness-compatibility) `servers` | `${env:XDG_CONFIG_HOME}` |
| [Claude Code](https://code.claude.com/docs/en/mcp#environment-variable-expansion-in-mcp-json), [portable VS Code](https://code.visualstudio.com/docs/agents/reference/mcp-configuration#environment-variable-references) `mcpServers` and [Copilot CLI](#github-copilot-cli) | `${XDG_CONFIG_HOME}` |
| [OpenCode](https://github.com/anomalyco/opencode/blob/8d164324a1c6db268ae77eede1137b3f82aa4692/services/site/src/docs/content/config.mdx#L576-L580) | `{env:XDG_CONFIG_HOME}` |
| [Gemini CLI settings](https://github.com/google-gemini/gemini-cli/blob/81145bcc7a6daa5eb0d9eae4a618356f3030b290/packages/cli/src/config/settings.ts#L1026-L1044) | [`$XDG_CONFIG_HOME` and `${XDG_CONFIG_HOME}`](https://github.com/google-gemini/gemini-cli/blob/81145bcc7a6daa5eb0d9eae4a618356f3030b290/packages/cli/src/utils/envVarResolver.ts#L22-L35). The [Windows form](https://github.com/google-gemini/gemini-cli/blob/81145bcc7a6daa5eb0d9eae4a618356f3030b290/docs/tools/mcp-server.md#L192-L206) `%XDG_CONFIG_HOME%` is checked only in `env` values. |

The same HIGH applies to recognized directory-scope variables such as `ALLOWED_DIRECTORIES`. Docker or Podman host bind mounts use `DOCKER_PRIVILEGED` (HIGH), including read-only mounts. Use a dedicated project directory and [review older OpenCode baselines](policy.md#xdg-paths-in-older-baselines).

For a renamed file, specify the client with `--client cursor --path FILE` or the matching [profile](clients.md). The scanner checks declarations across operating systems. It does not expand variables, infer fallback values or check whether a credential file exists. An unidentified configuration gets no XDG-specific finding.

### GitHub Copilot CLI

The [Copilot CLI project formats](https://github.com/github/docs/blob/509d1d74e9466df5fa749ef96e0b823a3bbcb05a/content/copilot/how-tos/copilot-cli/customize-copilot/add-mcp-servers.md#L163-L200) allow `mcpServers` or a bare map of names to servers in `.mcp.json` and `.github/mcp.json`. The user file `~/.copilot/mcp-config.json` uses `mcpServers`. For a project file with a different name, use `--client copilot-cli --path FILE --inventory`. A [prepared copy](clients.md#prepared-exports) named `copilot-cli.json` accepts both project formats.

Default discovery checks the current project directory. Use `--workspace .` at the repository root to include nested projects. The scanner checks each file once and keeps the shared label for `.mcp.json`. It does not walk up to parent directories, evaluate Copilot's folder trust or decide which definition takes precedence.

### OpenCode remote credentials

Automatic discovery and `--path` recognize `opencode.json` and `opencode.jsonc`. For a renamed copy, use `--client opencode --path FILE`. On a server with `type: "remote"` and a URL, either of these settings can trigger `REMOTE_SECRET` (HIGH) when it contains a literal secret.

- [OpenCode V1](https://github.com/anomalyco/opencode/blob/8d164324a1c6db268ae77eede1137b3f82aa4692/packages/core/src/v1/config/mcp.ts#L29-L36) uses `mcp.<name>.oauth.clientSecret`.
- [OpenCode V2](https://github.com/anomalyco/opencode/blob/8d164324a1c6db268ae77eede1137b3f82aa4692/services/site/src/docs/content/mcp-servers.mdx#L266-L294) uses `mcp.servers.<name>.oauth.client_secret`.

A public client ID or `"oauth": false` produces no secret warning. The scanner recognizes complete [environment and file references](https://github.com/anomalyco/opencode/blob/8d164324a1c6db268ae77eede1137b3f82aa4692/services/site/src/docs/content/config.mdx#L576-L620) such as `{env:MCP_SECRET}` and `{file:~/.secrets/mcp}` without reading their contents. A header such as `Authorization: Bearer {file:./token}` counts as a reference. Adding literal text to the token still triggers a warning.

### Notion headers in environment values

The local Notion server accepts a JSON string in `OPENAPI_MCP_HEADERS`. The scanner checks that setting only for a recognized Notion launch. It covers [Cursor, Claude Desktop and Zed environment blocks](https://github.com/makenotion/notion-mcp-server/blob/9508ae7c1b19baff04e247d864cf82cf42e53072/README.md#L134-L190), assignments in an `env` wrapper and explicit `-e` or `--env` assignments in [Docker](https://github.com/makenotion/notion-mcp-server/blob/9508ae7c1b19baff04e247d864cf82cf42e53072/README.md#L247-L264) or Podman `run` options.

This synthetic example produces one `REMOTE_SECRET` (HIGH) and the existing maintenance warning. The scanner never runs the server.

```json
{
  "mcpServers": {
    "notion": {
      "command": "npx",
      "args": ["-y", "@notionhq/notion-mcp-server@2.7.0"],
      "env": {
        "OPENAPI_MCP_HEADERS": "{\"Authorization\":\"Bearer demo\",\"Notion-Version\":\"2025-09-03\"}"
      }
    }
  }
}
```

- Remove literal credentials from the configuration and launch arguments. Use a secret reference supported by your client. A complete reference such as `${env:NOTION_TOKEN}` in place of the token, or a version header alone, produces no literal-header finding. References are never resolved.
- The [Notion server](https://github.com/makenotion/notion-mcp-server/blob/9508ae7c1b19baff04e247d864cf82cf42e53072/src/openapi-mcp-server/mcp/proxy.ts#L253-L282) can fall back to `NOTION_TOKEN` for an empty string or `{}`. A configured `env.NOTION_TOKEN` keeps its separate `ENV_CREDENTIALS` (INFO) summary. The scanner checks stored values even if another assignment overrides them.
- Use a JSON object with nonempty header names and string values. Malformed JSON, arrays and invalid entries result in `INVALID_ENTRY`, `PARTIAL` coverage and exit 2. Valid string headers in a mixed object still get checked. A syntax error prevents inspecting the contents of that string. Other findings remain visible.
- Each affected setting produces at most one header finding. Repository SARIF points to the outer setting or argument. The scanner does not inspect the host variable, read an environment file or infer which credentials a running server uses.

### Database passwords in environment values

The scanner checks database and message broker URIs in the server's configured environment, including [Postgres MCP's `DATABASE_URI`](https://github.com/crystaldba/postgres-mcp/blob/03c9b31684c178dff0a4139811626411083cebf6/README.md#L158-L173), [MongoDB MCP's `MDB_MCP_CONNECTION_STRING`](https://github.com/mongodb-js/mongodb-mcp-server/blob/28dccf50a8accf03b88e0947693c5231ce96e120/README.md#L269-L288) and `REDIS_URL`. It never connects to the database or resolves credential references.

A literal password in the URI's user information or a `password` or `passwd` query parameter triggers `DB_PASSWORD` (HIGH) regardless of the variable name. A password-free URI or a complete password reference does not. The scanner reports one such finding per server environment. Repository SARIF points to the first affected variable. Other variables with credential-like names remain in the `ENV_CREDENTIALS` (INFO) summary.

<a id="gemini-cli-and-librechat-credentials"></a>

### Gemini CLI, Qwen Code and LibreChat credentials

Default discovery checks Gemini CLI's `~/.gemini/settings.json` and `./.gemini/settings.json`, Qwen Code's `~/.qwen/settings.json` and `./.qwen/settings.json`, and a project `./librechat.yaml`. Use `--workspace .` to include supported nested project settings. Passing these conventional paths with `--path` also applies the credential checks to remote entries under `mcpServers`. The inventory client label stays `null` unless you select a profile. For a renamed or copied file, specify the profile explicitly.

```sh
node scanner/check-mcp-posture.mjs --client gemini-cli --path ./settings.json --inventory
node scanner/check-mcp-posture.mjs --client qwen-code --path ./settings.json --inventory
node scanner/check-mcp-posture.mjs --client librechat --path ./librechat.yaml --inventory
```

The scanner reports literal `oauth.clientSecret` values in Gemini CLI and Qwen Code. In LibreChat, it checks `oauth.client_secret`, credential-bearing `oauth_headers` and `apiKey.key` when `apiKey.source` is `admin`. A malformed credential field produces `INVALID_ENTRY` and exit code 2. The report keeps findings from readable fields.

In ordinary LibreChat headers, `X-Auth-Token: '{{NAME}}'` and `Authorization: 'Bearer {{NAME}}'` count as references when the same server declares `NAME` in `customUserVars` with a title and description. An undeclared name or extra literal text still triggers the warning. OAuth fields accept documented `{{LIBRECHAT_USER_*}}` placeholders. The scanner never looks up credential values, accesses an account or contacts a server.

These fields follow the [Gemini CLI MCP configuration](https://github.com/google-gemini/gemini-cli/blob/81145bcc7a6daa5eb0d9eae4a618356f3030b290/docs/tools/mcp-server.md) and [LibreChat MCP server configuration](https://github.com/LibreChat-AI/librechat.ai/blob/b776099692c8a23b05956b9b7cbaf124902a9921/content/docs/configuration/librechat_yaml/object_structure/mcp_servers.mdx).

#### LibreChat token references

In a LibreChat server's `headers`, the scanner recognizes four [built-in token references](https://github.com/LibreChat-AI/LibreChat/blob/b3701195f68d16235f869d5ad83e0fd2b5adffb7/packages/api/src/utils/oidc.ts#L24-L60) without a `customUserVars` declaration.

| Token | Reference |
| --- | --- |
| OpenID Connect access token | `{{LIBRECHAT_OPENID_ACCESS_TOKEN}}` or the legacy `{{LIBRECHAT_OPENID_TOKEN}}` |
| OpenID Connect ID token | `{{LIBRECHAT_OPENID_ID_TOKEN}}` |
| Microsoft Graph access token | `{{LIBRECHAT_GRAPH_ACCESS_TOKEN}}` |

For example, `Authorization: 'Bearer {{LIBRECHAT_OPENID_ACCESS_TOKEN}}'` contains a reference. It does not trigger `REMOTE_SECRET`. [LibreChat can forward a user's token to the server](https://github.com/LibreChat-AI/librechat.ai/blob/b776099692c8a23b05956b9b7cbaf124902a9921/content/docs/configuration/librechat_yaml/object_structure/mcp_servers.mdx#L372-L387). Check that you trust the recipient before enabling this setting.

The entire credential must match the reference exactly. A misspelled name or an appended literal still triggers a warning in an authorization header. The scanner continues checking later headers for literal credentials. These four names get no special treatment in [`oauth_headers`](https://github.com/LibreChat-AI/librechat.ai/blob/b776099692c8a23b05956b9b7cbaf124902a9921/content/docs/configuration/librechat_yaml/object_structure/mcp_servers.mdx#L674-L685), `oauth.client_secret` or an administrator's `apiKey.key`.

<a id="oauth-token-endpoints"></a>

### OAuth endpoints

A remote server can use HTTPS for MCP and still declare an insecure OAuth endpoint. The scanner checks `oauth.authorizationUrl` and `oauth.tokenUrl` in Gemini CLI and Qwen Code, and `oauth.authorization_url` and `oauth.token_url` in LibreChat, separately from the server URL. A non-loopback HTTP authorization or token endpoint triggers [`INSECURE_REMOTE_URL` (HIGH)](rules.md#connections-and-containers). A literal credential in one of those URLs also triggers `REMOTE_SECRET` (HIGH). A complete scan with a HIGH finding exits 1. Use HTTPS and a supported credential reference. OAuth authorization and token endpoints require TLS. [RFC 6749](https://www.rfc-editor.org/rfc/rfc6749#section-3.1) describes authorization endpoint security and [section 3.2](https://www.rfc-editor.org/rfc/rfc6749#section-3.2) requires TLS for token requests.

The scanner checks declared authorization and token URLs even if automatic authentication is disabled. Browser callbacks such as `redirect_uri: http://localhost:3080/callback` are not authorization endpoints. It does not follow redirects, discover endpoints or resolve environment variables. It cannot confirm whether the client accepts the configuration or sends a token.

An unparseable URL or a variable standing in for the entire URL or host, such as `${TOKEN_URL}` or `http://${HOST}/token`, yields no transport finding. A non-string authorization or token URL produces `INVALID_ENTRY` and exit code 2. Findings from readable fields remain visible.

- Gemini CLI [checks both configured OAuth URLs](https://github.com/google-gemini/gemini-cli/blob/81145bcc7a6daa5eb0d9eae4a618356f3030b290/packages/core/src/mcp/oauth-provider.ts#L466-L511) and [rejects non-loopback HTTP](https://github.com/google-gemini/gemini-cli/blob/81145bcc7a6daa5eb0d9eae4a618356f3030b290/packages/core/src/mcp/oauth-utils.ts#L187-L217) during authentication.
- Qwen Code accepts [explicit OAuth fields](https://github.com/QwenLM/qwen-code/blob/f8785f77630c9137403f4131f2453bfd65bd2f07/docs/developers/tools/mcp-server.md#L192-L199) for remote `url` or `httpUrl` entries. Its [token exchange](https://github.com/QwenLM/qwen-code/blob/f8785f77630c9137403f4131f2453bfd65bd2f07/packages/core/src/mcp/oauth-provider.ts#L1028-L1058) can use a client secret.
- LibreChat [resolves YAML environment references before checking the URL](https://github.com/LibreChat-AI/LibreChat/blob/b3701195f68d16235f869d5ad83e0fd2b5adffb7/packages/data-provider/src/mcp.ts#L41-L53). Its [OAuth address checks](https://github.com/LibreChat-AI/LibreChat/blob/b3701195f68d16235f869d5ad83e0fd2b5adffb7/packages/api/src/mcp/oauth/handler.ts#L1601-L1630) can also reject blocked destinations.

### Listeners, bridges and TLS settings

The scanner reports `WILDCARD_BIND` (WARN) when a recognized command explicitly requests `--host 0.0.0.0` or `--host ::` in a listening mode. It does not infer a default address or open separate launcher configuration files.

| Launcher | When the scanner checks the bind address |
| --- | --- |
| `mcp-proxy` (Python) | A local command or named server is configured. The older `--sse-host` applies only when `--host` is absent. |
| `mcpo` | A command follows `--` or a configuration file is named. The scanner also recognizes `-h`. |
| Playwright MCP | An explicit numeric `--port` selects HTTP transport. |
| Supergateway | `--stdio` serves a local command, [`--config` names a file with a command-line host override](https://github.com/supercorp-ai/supergateway/blob/751ef64fcfb1dedb5c325d84cb11b39a93ec5481/docs/combine-multiple-mcp-servers.md#L37), or a remote input uses a listening `--outputTransport` such as `sse`. The [default output for remote input](https://github.com/supercorp-ai/supergateway/blob/751ef64fcfb1dedb5c325d84cb11b39a93ec5481/src/cli.ts#L45-L64) is stdio. `--checkConfig` and `--printConfig` exit without starting a listener. |

The warning describes the requested bind address. It does not prove that another machine can connect. A bind address alone cannot establish whether authentication, a reverse proxy, firewall rules or container port publishing protect a service. An API key declaration does not suppress the finding.

`mcp-proxy` can also act as a client for an upstream URL or as a local server. The scanner treats the URL and `--no-verify-ssl` or `--verify-ssl false` as client-side settings when present before the child-command separator. Child command arguments after `--` do not configure the proxy. Playwright MCP's `--ignore-https-errors` is a browser setting that disables certificate checks for browser requests.

[Git checks whether `GIT_SSL_NO_VERIFY` is present](https://github.com/git/git/blob/v2.51.0/http.c#L1373-L1374). Even `0`, `false` and an empty value disable verification. Remove the variable to restore default behavior. The scanner checks explicit assignments, including Docker and Podman `run -e NAME=value` and `--env NAME=value`. A bare name such as `-e NAME` does not supply a value for this check.

Node's `NO_PROXY` format is client-specific. For supported Node proxy checks, an independent `*` item bypasses all proxy routing. A nonempty lowercase `no_proxy` overrides uppercase `NO_PROXY`. A setting does not prove where any individual request went. [Node.js 24.21.0](https://nodejs.org/download/release/v24.21.0/docs/api/http.html#no_proxy-format) documents its supported format.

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

### Bridge credentials

The scanner checks credentials written in arguments for the selected executable. A matching option on an unrelated program does not select a bridge parser. General argument and URL checks still apply. The scanner never runs a header command, reads a referenced file, looks up an AWS profile or tests a connection.

| Bridge | What the scanner reads |
| --- | --- |
| [`mcpo`](https://github.com/open-webui/mcpo/blob/355e38bfa341099088af3a8e986dbc605a70e6ad/src/mcpo/__init__.py#L25-L89) | `-k` or `--api-key` protects the listener. With `--type` or `--server-type` set to `sse` or [a Streamable HTTP spelling](https://github.com/open-webui/mcpo/blob/355e38bfa341099088af3a8e986dbc605a70e6ad/src/mcpo/utils/main.py#L80-L84), `--header` or `-H` supplies a [JSON header map for the first URL after `--`](https://github.com/open-webui/mcpo/blob/355e38bfa341099088af3a8e986dbc605a70e6ad/src/mcpo/main.py#L911-L934). This header check excludes stdio and `--config` mode. |
| [MCP Proxy for AWS](https://github.com/aws/mcp-proxy-for-aws/blob/618fe37835207c9a7bf67b6b7ccf449a051d6b3e/README.md#L52-L67) | `mcp-proxy-for-aws` and `mcp-proxy-for-aws-cli` accept a positional URL and repeated [`--header NAME=VALUE` arguments](https://github.com/aws/mcp-proxy-for-aws/blob/618fe37835207c9a7bf67b6b7ccf449a051d6b3e/mcp_proxy_for_aws/cli.py#L84-L130). `--metadata` supplies request metadata. A literal secret can be exposed in argv even when the bridge rejects a reserved header. |
| Supergateway | [`--oauth2Bearer`](https://github.com/supercorp-ai/supergateway/blob/751ef64fcfb1dedb5c325d84cb11b39a93ec5481/src/cliOptions.ts#L114-L130) supplies a bearer token. [`--oauthClientSecret`](https://github.com/supercorp-ai/supergateway/blob/751ef64fcfb1dedb5c325d84cb11b39a93ec5481/src/cliOptions.ts#L187-L196) supplies a secret directly. `--oauthClientSecretFile` names a file. |
| `mcp-remote` | [`--static-oauth-client-info`](https://github.com/punkpeye/mcp-remote/blob/a59993b3012a0972a9c9a3d2ae9588e26834ebcb/src/lib/utils.ts#L3353-L3364) can contain inline JSON with `client_secret` or name an `@file`. The scanner checks [`--token-endpoint` and `--authorization-server`](https://github.com/punkpeye/mcp-remote/blob/a59993b3012a0972a9c9a3d2ae9588e26834ebcb/src/lib/utils.ts#L3401-L3448) as OAuth URLs. It accounts for [`--header NAME:VALUE` and other header options before the server URL](https://github.com/punkpeye/mcp-remote/blob/a59993b3012a0972a9c9a3d2ae9588e26834ebcb/src/lib/utils.ts#L3129-L3164). |

Literal authorization headers and inline OAuth secrets trigger `ARG_SECRET` (HIGH). Complete references in these headers and JSON fields do not count as literal credentials. Flags taking a secret directly, such as `--oauth2Bearer`, still warn for references because expansion can expose the value in process listings. Malformed inline JSON, a non-object, a non-string header value or a non-string `client_secret` produces `INVALID_ENTRY` and exit code 2. Checks on readable fields continue. For `mcp-proxy` and MCP Proxy for AWS, a link in a header can expose a URL credential without selecting an MCP destination.

For [combined risks](rules.md#combined-risk-context), the scanner pairs authentication with one recognized HTTP or HTTPS upstream. It can identify a sensitive header name, a recognizable token or an authentication scheme. A reference can indicate a binding without exposing a literal. An arbitrary name such as `X-Key` with an opaque value is insufficient on its own.

- `mcpo` uses the final header option if it contains a valid JSON header map. A listener key supplies no upstream evidence. MCP Proxy for AWS excludes [signer-owned headers](https://github.com/aws/mcp-proxy-for-aws/blob/618fe37835207c9a7bf67b6b7ccf449a051d6b3e/mcp_proxy_for_aws/sigv4_helper.py#L86-L88).
- `mcp-remote` and [Supergateway](https://github.com/supercorp-ai/supergateway/blob/751ef64fcfb1dedb5c325d84cb11b39a93ec5481/README.md#L253-L258) accept inline `--header NAME:VALUE` settings. Supergateway also accepts a bearer token. For these Node bridges, [`NODE_TLS_REJECT_UNAUTHORIZED=0`](https://nodejs.org/api/cli.html#node_tls_reject_unauthorizedvalue) can add credential context to an existing TLS finding.
- [Python `mcp-proxy`](https://github.com/sparfenyuk/mcp-proxy/blob/b669f07818d45166004a62f4dd0854ca44d945c5/src/mcp_proxy/__main__.py#L365-L415) can supply split headers, an explicitly configured `API_ACCESS_TOKEN` or a Basic authentication pair (`--username` and `--password`). The pair is excluded with `--digest` or OAuth client options. Its own `--no-verify-ssl` or `--verify-ssl false` setting can add the TLS context.

The scanner does not use OAuth client secrets, helper output, credentials from another declaration or an inherited host token as evidence that a bridge sends authentication to an MCP server. Actual delivery and certificate validation depend on the running client.

[Baseline comparison](policy.md#how-changes-are-matched) tracks the remote MCP destination. OAuth URLs are outside the destination comparison. Verify the installed version's options before relying on a setting.

### `mcp-proxy` command-line headers

For a recognized `mcp-proxy` launch, including direct and `uvx` commands, the scanner checks [`--headers NAME VALUE` and `-H NAME VALUE`](https://github.com/sparfenyuk/mcp-proxy/blob/b669f07818d45166004a62f4dd0854ca44d945c5/README.md#L443-L450) across client profiles. A literal credential in a [split authorization header](https://github.com/sparfenyuk/mcp-proxy/blob/b669f07818d45166004a62f4dd0854ca44d945c5/README.md#L498-L504) triggers `ARG_SECRET` (HIGH). A supported placeholder such as `Bearer ${env:TOKEN}` stays a reference. This check stops at the `--` separator and does not infer header syntax for unrelated programs.

### Flowise and Langflow

Use a private file with just the settings you want to review. Flow exports can include plaintext tokens and unrelated workspace data. Neither profile discovers or queries a database, signs in or contacts a server.

```sh
node scanner/check-mcp-posture.mjs --client flowise --path ./flow.json --inventory
node scanner/check-mcp-posture.mjs --client langflow --path ./servers.json --inventory
```

**Flowise 3.1.4.** Supply one [Custom MCP configuration](https://github.com/FlowiseAI/Flowise/blob/a65f81bb43ef66d3ce734bf0dff4223ae8041c95/packages/components/nodes/tools/MCP/CustomMCP/CustomMCP.ts#L6-L40), a [canvas export](https://github.com/FlowiseAI/Flowise/blob/a65f81bb43ef66d3ce734bf0dff4223ae8041c95/packages/ui/src/utils/genericHelper.js#L587-L635) or a [workspace export](https://github.com/FlowiseAI/Flowise/blob/a65f81bb43ef66d3ce734bf0dff4223ae8041c95/packages/server/src/services/export-import/index.ts#L95-L175). The scanner reads the `nodes` in a canvas or the JSON in `flowData` under `ChatFlow`, `AgentFlow`, `AgentFlowV2` and `AssistantFlow`. It checks `mcpServerConfig` on Custom MCP nodes and in selected [Agent](https://github.com/FlowiseAI/Flowise/blob/a65f81bb43ef66d3ce734bf0dff4223ae8041c95/packages/components/nodes/agentflow/Agent/Agent.ts#L703-L721) and [Tool](https://github.com/FlowiseAI/Flowise/blob/a65f81bb43ef66d3ce734bf0dff4223ae8041c95/packages/components/nodes/agentflow/Tool/Tool.ts#L185-L222) configurations. It skips [settings for exposing a flow as a server](https://github.com/FlowiseAI/Flowise/blob/a65f81bb43ef66d3ce734bf0dff4223ae8041c95/packages/server/src/services/mcp-server/index.ts#L43-L51). Repository SARIF points to the outer field containing embedded JSON.

- `Bearer {{$vars.token}}` is a [variable reference](https://github.com/FlowiseAI/Flowise/blob/a65f81bb43ef66d3ce734bf0dff4223ae8041c95/packages/components/nodes/tools/MCP/CustomMCP/CustomMCP.ts#L221-L259). A literal prefix such as `Bearer demo-{{$vars.token}}` still triggers `REMOTE_SECRET` in an authorization header. The scanner never looks up a variable.
- A [registered server ID](https://github.com/FlowiseAI/Flowise/blob/a65f81bb43ef66d3ce734bf0dff4223ae8041c95/packages/components/nodes/tools/MCP/CustomMcpServerTool/CustomMcpServerTool.ts#L115-L132) leaves the connection settings unknown. Review the original configuration separately. The scan reports `UNRESOLVED_REFERENCE` and exits 2 with `PARTIAL` if it also inspected servers or `ERROR` if it could inspect none.

**Langflow 1.14.1.** Save the JSON you would enter in the [MCP server dialog](https://github.com/langflow-ai/langflow/blob/0557add260c75c95c4b89b17ae367b56eb24bbf2/src/frontend/src/utils/mcpUtils.ts#L25-L94). Use a named `mcpServers` map, a bare map of server names to settings, or one object with `command` or `url`. The scanner checks these shapes in that order. In a bare map, it selects only objects with `command` or `url`. A malformed server produces `INVALID_ENTRY` and leaves the other findings available.

Langflow can [pass headers to `mcp-proxy`](https://github.com/langflow-ai/langflow/blob/0557add260c75c95c4b89b17ae367b56eb24bbf2/src/backend/base/langflow/api/utils/mcp/config_utils.py#L573-L589) as separate arguments. Review any `ARG_SECRET` findings before sharing a command or checking it into a repository.

Langflow can [mask values](https://github.com/langflow-ai/langflow/blob/0557add260c75c95c4b89b17ae367b56eb24bbf2/src/backend/base/langflow/services/auth/mcp_encryption.py#L170-L186) in `env`, `headers` and split header arguments as `********`. The scanner reports `REDACTED_VALUE`, retains findings for visible settings and exits 2 with `PARTIAL`. Review the original private input to assess those values. The JSON cannot establish the contents of a user's [saved server list](https://github.com/langflow-ai/langflow/blob/0557add260c75c95c4b89b17ae367b56eb24bbf2/src/backend/base/langflow/api/v2/mcp.py#L191-L216).

### RAGFlow and WeKnora

Keep the selected JSON private. These profiles inspect declarations in a file. They do not discover or query the application's SQLite database or determine which services a workspace member can use.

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

## Tool approval settings

The [`AUTO_APPROVE` rule](rules.md#access-and-approvals) first applies tool filters, then checks which remaining tools can skip confirmation. An allowlist alone never triggers this rule. Open-ended approval or approval for a potentially destructive tool such as `writeFile` or `executeSQL` gives HIGH. A finite set containing only ordinary names such as `readFile` gives WARN. The scanner checks the declaration even when the server is disabled.

For the five clients below, only the client's own approval settings count. A blocked tool cannot regain approval through a field from another format. The scanner reports at most one approval finding per server, prioritizing a risky tool. Use [`--inventory`](reporting.md#tool-permission-summary) to see counts and the default for other tools without disclosing names. Other profiles and unidentified files retain the generic checks for `autoApprove` and `alwaysAllow`.

Adding `writeFile` to an allowlist can make it available while still requiring confirmation. [Baseline comparison](policy.md#how-changes-are-matched) reports newly available tools as `MCP_TOOLS` (`CODEX_TOOLS` for Codex) and automatic approval changes as `AUTO_APPROVE`. Both categories can appear in one expansion.

**Gemini CLI** checks apply to `mcpServers` in `.gemini/settings.json` and files selected with `--client gemini-cli`. Boolean [`trust: true`](https://github.com/google-gemini/gemini-cli/blob/81145bcc7a6daa5eb0d9eae4a618356f3030b290/docs/tools/mcp-server.md#L175-L184) can skip confirmation for local or remote servers in a [trusted folder](https://github.com/google-gemini/gemini-cli/blob/81145bcc7a6daa5eb0d9eae4a618356f3030b290/packages/core/src/tools/mcp-tool.ts#L346-L355). The scanner applies [`includeTools` and `excludeTools`](https://github.com/google-gemini/gemini-cli/blob/81145bcc7a6daa5eb0d9eae4a618356f3030b290/packages/core/src/tools/mcp-client.ts#L2815-L2840) with exclusions taking precedence. A quoted `"true"` is not a boolean. Remove `trust` or set it to `false` to restore the normal confirmation policy.

**Qwen Code** also uses [per-server settings](https://github.com/QwenLM/qwen-code/blob/5dd8f77f88e78a392a7dc55c813816a3510dc94a/docs/users/configuration/settings.md#L775-L778) under `mcpServers`. Setting [`trust: true`](https://github.com/QwenLM/qwen-code/blob/5dd8f77f88e78a392a7dc55c813816a3510dc94a/packages/core/src/tools/mcp-tool.ts#L404-L420) can skip confirmation in a trusted workspace. [`excludeTools` takes precedence over `includeTools`](https://github.com/QwenLM/qwen-code/blob/5dd8f77f88e78a392a7dc55c813816a3510dc94a/packages/core/src/tools/mcp-client.ts#L3337-L3351). Both Gemini CLI and Qwen Code accept a function signature such as `writeFile(path)` in `includeTools`. Excluding `writeFile` removes it from the approved set.

**Kiro** omits tools listed in [`disabledTools`](https://kiro.dev/docs/mcp/configuration/). For example, if `autoApprove` includes `readFile` and `writeFile` but `disabledTools` includes `writeFile`, only `readFile` contributes to the warning (WARN). The wildcard `["*"]` covers all remaining tools (HIGH). [Untrusted workspaces still prompt](https://kiro.dev/docs/mcp/usage/).

**Roo Code** excludes `disabledTools` before counting [`alwaysAllow` entries](https://github.com/RooCodeInc/Roo-Code/blob/b867ec9145750d0ae1ff7f02d35406e9bf2a0b16/src/services/mcp/McpHub.ts#L1024-L1031). A wildcard `["*"]` still covers other tools. Skipping confirmation also requires [global MCP auto-approval](https://github.com/RooCodeInc/Roo-Code/blob/b867ec9145750d0ae1ff7f02d35406e9bf2a0b16/apps/docs/docs/features/auto-approving-actions.mdx#L194-L207). The scanner recognizes the [automatically discovered extension file](#auto-discovered-client-locations) and its path when selected explicitly. Select a [project file](https://github.com/RooCodeInc/Roo-Code/blob/b867ec9145750d0ae1ff7f02d35406e9bf2a0b16/apps/docs/docs/features/mcp/using-mcp-in-roo.mdx#L30-L31) with `--path .roo/mcp.json` or a renamed copy with `--client roo-code --path FILE`.

Automatic discovery, workspace scans and `--path` recognize `.gemini/settings.json`, `.qwen/settings.json` and `.kiro/settings/mcp.json`. For renamed copies, use `--client gemini-cli`, `--client qwen-code` or `--client kiro` with `--path`. Use the same selection when capturing and comparing a baseline.

**Codex** can [skip confirmation](https://github.com/openai/codex/blob/d9658ce5b515569638b8188af654f99de1939d6a/codex-rs/codex-mcp/src/mcp/mod.rs#L98-L116) when `default_tools_approval_mode` or `tools.<name>.approval_mode` is `"approve"`. An explicit [tool mode overrides the server default](https://github.com/openai/codex/blob/d9658ce5b515569638b8188af654f99de1939d6a/codex-rs/codex-mcp/src/server.rs#L592-L618). The scanner considers only tools in `enabled_tools` when present, then removes `disabled_tools`. It does not count `auto`, `writes` or `prompt` as explicit automatic approval.

```toml
[mcp_servers.example]
url = "https://example.invalid/mcp"
default_tools_approval_mode = "prompt"
tools.writeFile.approval_mode = "approve"
```

This example produces HIGH on the last line. Change `"approve"` to `"prompt"` to require confirmation. The scanner cannot establish folder trust, active tools or the combined policy across files.

**Upgrading from an earlier scanner.** A v1 baseline captured before tool filters were tracked for Gemini CLI, Qwen Code, Kiro or Roo Code cannot show that a restriction was removed. Older baselines may also count unrelated approval fields, masking a later expansion. Review the settings and [capture a fresh baseline](policy.md#create-and-compare-a-baseline) from a known safe state. The scanner cannot establish actual folder trust, Roo’s global approval switch or combined policy from other files.

### Review tool and host access

Start with one server declaration. For example, consider this entry in Gemini CLI settings in a trusted folder.

```json
{
  "mcpServers": {
    "files": {
      "command": "mcp-server-filesystem",
      "args": ["/"],
      "includeTools": ["read_text_file", "write_file"],
      "trust": true
    }
  }
}
```

Here `AUTO_APPROVE` explains that both reads and changes can bypass confirmation. `FILESYSTEM_SCOPE` points to the broad root. Try each change separately and scan again with `--client gemini-cli --path FILE --inventory`.

| Change | Risk reduced | What remains |
| --- | --- | --- |
| Remove `write_file` from this allowlist | This client can no longer call the selected writer. | Reading file contents can still bypass confirmation. |
| Set `trust` to `false` | The server loses its explicit confirmation bypass. | The client’s normal approval policy applies. The process keeps its filesystem access. |
| Set `args` to `["--read-only", "/"]` | The [filesystem server](https://github.com/modelcontextprotocol/servers/blob/27190e142ff46b7795382ebdb54bff916d751726/src/filesystem/README.md#L33-L60) disables changes across its roots. | Readable data can still be disclosed. The client still declares automatic approval. |
| Replace `/` with a dedicated project folder | Fewer paths are in scope. | Files inside that folder may still be changed. Use `--read-only-dir` for a protected subtree. |

The scanner distinguishes file contents, changes and directory information for recognized filesystem tools. It describes a group as blocked only when filters exclude all known members. It describes confirmation as required only when all remaining members explicitly request it. A disabled declaration can still carry a warning for review before enabling it.

**Docker and Podman.** A prompt controls tool calls. The container process keeps its own permissions. Remove unnecessary `--privileged` access and limit each host bind to the smallest useful folder. Use [`:ro` or `readonly`](https://docs.docker.com/engine/storage/bind-mounts/#use-a-read-only-bind-mount) to reduce writes through that bind. The container’s `--read-only` flag applies to its root filesystem. Remove an unnecessary engine socket mount even when it is read-only, as the [engine API](https://docs.podman.io/en/latest/markdown/podman-system-service.1.html#security) can still accept requests.

These explanations use the declared settings. The scanner never launches the server, checks actual OS permissions or infers from an image name that a tool can reach a mount. [Compare a baseline](policy.md#how-changes-are-matched) to see which permissions expanded together.

## Scanning dotfiles

Use regular files on local storage. The scanner rejects UNC paths. Text inputs have an 8 MiB file limit. YAML files have a smaller **512 KiB** limit because the parser builds a syntax tree. Supply one YAML 1.2 document with string keys, at most 64 levels deep. Quote environment and header values that look like numbers or booleans. Duplicate keys, anchors, aliases, merge keys, explicit tags, directives and document end markers are unsupported. A network mount can still appear local to the OS.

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

### Home directories in local and CI scans

The scanner compares paths as written. It never opens the directory or looks up the account that owns it. A developer and a CI runner can have different home directories, so the same setting can produce different severities.

| Example path | Result | Why |
| --- | --- | --- |
| `~`, `$HOME` or the scanning account's home | HIGH | A recognized home reference or an exact home match covers the whole directory. |
| `/home/alex`, `/Users/alex` or `C:\Users\alex` when running as another user | WARN | The path looks like a home directory. A shared folder can have the same shape. Check the target account. |
| `/home/alex/project` | No home warning | The grant covers a subdirectory. Other checks still apply. |
| `/home/alex/.ssh` or `/home/alex/.git-credentials` | HIGH | These sensitive locations qualify independently of the scanning account. |

- `FILESYSTEM_SCOPE` checks arguments and recognized scope variables such as `ALLOWED_DIRECTORIES`. An exact match with a server's explicit `HOME` also qualifies as HIGH. Scope variables share one finding per server. A HIGH takes precedence over a WARN anywhere in those lists.
- `DOCKER_PRIVILEGED` checks the source of a Docker or Podman host bind, including a read-only bind. The container's home and the mount destination cannot establish the host account's home.
- The WARN check recognizes one name directly under `/home`, `/Users` or a Windows drive's `Users` directory after normalizing separators and dot segments. It skips UNC shares and unresolved placeholders. A custom path such as `/profiles/alex` needs an exact home match.
- Review the path on the target system and grant only the project directory. A WARN alone leaves the CLI exit code at 0. A policy that blocks warnings may need review. Changing the scanning account alone does not change the baseline's grants.

### Runtime and container option boundaries

The scanner recognizes Docker and Podman `run` and `container run` forms, along with selected global connection options and resource or health-check options before the image. For example, `docker --context local container run --cpuset-cpus 0 --privileged example.invalid/mcp:1` requests a privileged container. After the image, `--privileged` belongs to the server process. Server-level checks still apply there. These checks are based on recognized command syntax and do not connect to an engine.

[Docker](https://github.com/docker/cli/blob/9c9704fb147369d830af882b781928936bfd94ad/cli/command/container/opts.go#L217) and [Podman](https://github.com/containers/podman/blob/3c558105028b70830fc29552b6d2edd7d65b7f52/cmd/podman/common/create.go#L290-L294) use a boolean option for `--privileged`. The last valid setting before the image determines the privilege warning, its location, [combined context](rules.md#combined-risk-context) and baseline grant. A bare switch enables it. The scanner recognizes the [Go boolean spellings](https://pkg.go.dev/strconv#ParseBool), including `0` and `false` to disable it. An invalid value does not erase earlier evidence. The scanner does not check whether the engine would accept a malformed command.

| Options before the image | Privilege findings |
| --- | --- |
| `--privileged --privileged=false` | None from this switch |
| `--privileged --privileged=true` | One HIGH on the second switch |
| `--privileged --pid=host --privileged=0` | One HIGH on `--pid=host` |

For `-v` and `--volume`, the scanner records `:ro` and `:rw` modes. For `--mount type=bind`, it reads the source and explicit `ro` or `readonly` boolean. The [Docker CLI parser](https://github.com/docker/cli/blob/9c9704fb147369d830af882b781928936bfd94ad/opts/mount.go#L25-L80) accepts Go boolean values such as `ro=1` and `readonly=t`. The [Podman parser](https://github.com/podman-container-tools/podman/blob/3c558105028b70830fc29552b6d2edd7d65b7f52/pkg/specgenutil/volumes.go#L354-L383) also accepts `rw=false`, which makes that bind read-only. Both engines treat `ro` as read-only and `ro=false` as writable. Named volumes do not reveal their host source. `docker run --read-only` only makes the container root filesystem read-only. Each host bind mount has its own mode.

A sensitive host bind mount can trigger `DOCKER_PRIVILEGED` (HIGH) even when read-only. The baseline records a read-only mount as a read grant and a writable mount as both read and write grants. An explicit transition from read-only to writable can therefore trigger `PERMISSION_EXPANSION` (`DIRECTORY`). The scanner does not infer child-mount behavior from recursive bind options or the host kernel.

For [Deno](https://docs.deno.com/runtime/reference/permissions/), `-W` aliases `--allow-write`. An unrestricted write permission produces the existing `UNSAFE_CAPABILITY` (WARN). A scoped path such as `-W=./data` does not receive that broad-permission warning. The option applies before the entry point. The same flag after the entry point is an application argument.

[Bun](https://bun.sh/docs/runtime#general-execution-options) `-e` / `--eval` and `-p` / `--print` receive `INLINE_CODE` (WARN) when used before an entry point. The inline program is not scanned for additional runtime flags. A local Bun entry file in a temporary or Downloads directory receives `TEMP_EXECUTABLE` (HIGH). For `bun run ./server.ts`, arguments after the script belong to the application. The scanner does not inspect `package.json` scripts to infer which file they run.

Older baselines can record a different target for a container alias or launcher form. A newly recognized container can also add `DIRECTORY` or `CAPABILITY` grants to the comparison. Review the launch and permission details before saving a fresh baseline. See [baseline changes](policy.md#runtime-and-container-baselines).

## Troubleshooting

| What you see | What to check |
| --- | --- |
| `NO_INPUTS` or fewer servers than expected | Check your working directory and the [client paths](#auto-discovered-client-locations). Pass the file directly with `--path`. |
| `UNSUPPORTED` | Check the MCP container name and the file format. A general settings file may have no MCP section. |
| `PARTIAL` | Inspect `errors`, `coverage.unsupported` and `coverage.limits` in [JSON](reporting.md#coverage). Scan a smaller workspace or pass the omitted files explicitly. |
| `SYMLINK` or `PERMISSION_DENIED` | Review the target and file permissions. Use a regular file you can read. See [dotfiles](#scanning-dotfiles). |
| `COMPLETE` and a nonzero exit | Read the [exit codes](reporting.md#json-v1). A complete inspection can still find a HIGH issue. |

Look up the [rule ID](rules.md) for a suggested change, then repeat the same scan. Compare the server count and scope before concluding that a finding is gone.
