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

Save prepared inputs under `~/.mcp-security-audit/clients/` for your account or `./.mcp-security-audit/clients/` for a project. Use the profile ID as the filename stem, for example `msty.json`. The scanner reads these files on each scan and cannot refresh them for you. Never commit private exports. Directory lookups for exports, Android Studio, Archon, OpenAkita and QwenPaw stop at 512 entries. A `DISCOVERY_LIMIT` error means the listing was skipped. Use `--client ID --path FILE` for a specific file.

<details>
<summary>Show platform paths and overrides</summary>

| Client | Discovered paths |
| --- | --- |
| Claude Desktop | macOS `~/Library/Application Support/Claude/claude_desktop_config.json`, Windows `%APPDATA%\Claude\claude_desktop_config.json`, Linux `~/.config/Claude/claude_desktop_config.json` |
| Claude Code | `~/.claude.json` (global and per-project `mcpServers`), `./.mcp.json`, and system `managed-mcp.json` |
| Cursor | `~/.cursor/mcp.json` and `./.cursor/mcp.json` |
| [VS Code](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) | `./.mcp.json`, user `Code/User/mcp.json`, `Code/User/settings.json` (`mcp.servers`), `./.vscode/mcp.json`, and `./.vscode/settings.json` |
| [GitHub Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-mcp-servers) | `~/.copilot/mcp-config.json` (`COPILOT_HOME` overrides `~/.copilot`), `./.github/mcp.json`, shared `./.mcp.json` |
| Windsurf | `~/.codeium/windsurf/mcp_config.json` |
| [Cline](https://github.com/cline/cline/blob/main/docs/mcp/mcp-overview.mdx) | CLI `~/.cline/data/settings/cline_mcp_settings.json` (override with `CLINE_MCP_SETTINGS_PATH`) and extension `Code/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json` |
| Roo Code | `Code/User/globalStorage/rooveterinaryinc.roo-cline/settings/mcp_settings.json` |
| Zed | macOS/Linux `~/.config/zed/settings.json`, Windows `%APPDATA%\Zed\settings.json` (`context_servers`) |
| Continue | `~/.continue/config.json` (`mcpServers` and `experimental.modelContextProtocolServers`) and [`~/.continue/config.yaml`](https://docs.continue.dev/reference) (inline `mcpServers` array) |
| Gemini CLI | `~/.gemini/settings.json` and `./.gemini/settings.json` (`mcpServers`) |
| [Codex](https://developers.openai.com/codex/mcp/) | `~/.codex/config.toml` ([`CODEX_HOME`](https://developers.openai.com/codex/config-advanced/) overrides `~/.codex`) and `./.codex/config.toml` |

The scanner uses the platform's application settings directory for paths starting with `Code/`. On Linux, it respects `XDG_CONFIG_HOME` for application settings.

</details>

**Codex TOML.** The scanner reads top-level `[mcp_servers.<name>]` declarations with a `command` or `url`. Each file is inspected independently. It does not merge layers, infer project trust, resolve credential references, run header helpers or check whether a server is running. A partial declaration without a launch target produces `INVALID_ENTRY`. Discovery skips valid shared settings without an MCP list. Passing such a file directly with `--path` reports `UNSUPPORTED`.

**Workspace discovery.** The scanner looks for the project files listed above and the `./` paths in the [catalog](clients.md#automatic-discovery) up to five levels deep, visiting at most 2,000 directories per root. It skips linked entries and common dependency and build directories. Use `--path` for other files. Excluded directories and links are outside the workspace search scope.

The scanner reports `PARTIAL` if a limit leaves a directory unexplored, even if that directory might be empty. This tells you where discovery stopped. The scanner cannot tell whether the skipped directory contains MCP settings.

## Scanning dotfiles

Use regular files on local storage. The scanner rejects UNC paths and files larger than 8 MiB. YAML files have a smaller **512 KiB** limit because the parser builds a syntax tree. Supply one YAML 1.2 document with string keys, at most 64 levels deep. Quote environment and header values that look like numbers or booleans. Duplicate keys, anchors, aliases, merge keys, explicit tags, directives and document end markers are unsupported. A network mount can still appear local to the OS.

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
