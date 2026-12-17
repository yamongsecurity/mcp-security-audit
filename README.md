# MCP Security Audit

**See what your MCP clients can launch and which permissions deserve a closer look.**

[![CI](https://github.com/yamongsecurity/mcp-security-audit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/yamongsecurity/mcp-security-audit/actions/workflows/ci.yml)
[![Node.js 18 or newer](https://img.shields.io/badge/Node.js-18%2B-356427)](package.json)
[![MIT license](https://img.shields.io/badge/license-MIT-365681)](LICENSE)

Our goal is to help developers catch risky Model Context Protocol (MCP) settings before starting a server. The [scanner](scanner/check-mcp-posture.mjs) checks local JSON, JSONC and Codex TOML files for exposed credentials, broad permissions and risky launch options.

- **Offline and read-only.** The scanner makes no network requests, writes no files and never runs configured commands or contacts MCP servers.
- **Redacted reports.** Reports mask secret values and omit server aliases and configured URLs. File paths stay private unless you enable repository locations for [GitHub annotations or Code Scanning](docs/reporting.md#github-actions).
- **Explainable findings.** Each finding points to a setting and a [rule](#scanner-rules). Compare proxy warnings with [recorded measurements](#container-measurements).
- **One file, 28 rules.** Run it with Node.js 18+ on Linux, macOS or Windows. No package install, account or API key is required.

[Quickstart](#quickstart) · [Inventory](#server-inventory) · [Change comparison](#compare-configuration-changes) · [Supply chain](#offline-supply-chain-checks) · [Supported clients](#auto-discovered-client-locations) · [Rules](#scanner-rules) · [CI](#interpreting-results-in-ci) · [GitHub Actions](docs/reporting.md#github-actions) · [Benchmark](#public-benchmark) · [Research](#container-measurements) · [Security](SECURITY.md)

## Offline MCP posture scanner

### Quickstart

From the repository root, try the [synthetic example](tests/fixtures/risky.json). `--path` limits the scan to that file, so you can see the output without reading your own MCP settings.

```sh
node scanner/check-mcp-posture.mjs --path tests/fixtures/risky.json
```

### Example report

The example intentionally exits with code `1`. Here are the first two findings.

```text
MCP posture | offline configuration review
1 file, 2 servers | HIGH 2  WARN 2  INFO 1
Coverage: COMPLETE | Inspected all recognized entries in scope.
[HIGH] RETIRED | Custom #1 mcpServers[1] | @modelcontextprotocol/server-postgres
  Archived or retired package. Review a supported replacement.
[HIGH] DB_PASSWORD | Custom #1 mcpServers[1].args[2] | @modelcontextprotocol/server-postgres
  Database password in process arguments. Use a credential provider. <redacted>
```

`mcpServers[1].args[2]` means the **third argument of the first server**. Server positions start at 1 and argument indexes start at 0. In this case, a password in the connection string could appear in a process listing. Move authentication out of the command line and review the server's maintenance status.

<details>
<summary>See the remaining three findings</summary>

```text
[WARN] UNPINNED | Custom #1 mcpServers[1].args | @modelcontextprotocol/server-postgres
  Pin the runner package or image to an exact version.
[WARN] PROXY_REVIEW | Custom #1 mcpServers[2].env | mcp-remote
  Proxy variables found. Verify routing and Node support for NODE_USE_ENV_PROXY=1.
[INFO] ENV_CREDENTIALS | Custom #1 mcpServers[2].env | mcp-remote
  Review credential lifetime and storage. Keys: 1, possible literals: 1. DEMO_API_KEY <redacted>
```

The scanner can include recognized package names and credential variable names. Review these before sharing a report. Proxy findings can vary with the environment inherited by the scanner.

</details>

### Scan your own settings

Run the scanner from the project directory you want to inspect. If you copied the [single script](scanner/check-mcp-posture.mjs) elsewhere, adjust its path.

```sh
node scanner/check-mcp-posture.mjs
```

| Task | Arguments to append |
| --- | --- |
| Inspect one file | `--path ./example.json` or `--path ./config.toml` |
| List every server inspected | `--inventory` |
| Compare with a [private baseline](docs/policy.md) | `--path .mcp.json --baseline .mcp-baseline.json` |
| Search a workspace for project settings | `--workspace .` |
| Compare package versions with [bundled advisories](docs/supply-chain.md) | `--supply-chain` |
| Include one local npm lockfile | `--path .mcp.json --supply-chain --lockfile package-lock.json` |
| Review missing proxy settings for selected launchers | `--require-proxy` |
| Produce a [versioned JSON report](schemas/report-v1.json) | `--json` |
| Export [SARIF 2.1.0](docs/reporting.md#sarif-210) with redacted logical locations | `--sarif` |
| Include repository files and line numbers in SARIF | `--path .mcp.json --sarif --repository-root .` |
| Show usage and exit codes | `--help` |

Repeat or combine `--path` and `--workspace` to choose your inputs. Either option replaces automatic discovery. Proxy checks consider settings in the file and the scanner's environment. Your client may inherit different variables.

### Compare configuration changes

Save a [private baseline](docs/policy.md#create-and-compare-a-baseline) from one trusted file or workspace with `--emit-baseline`. The scanner prints the baseline to stdout. Keep it private because someone with the file can guess common values and check them against its salted hashes.

After editing the configuration, compare it with the saved baseline.

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --baseline .mcp-baseline.json --inventory
```

The report distinguishes **new servers**, **expanded permissions** and **ambiguous matches**. For example, granting access to `/docs` after allowing only `/docs/public` expands access. Reordering servers or changing an alias has no effect. Review changes before replacing the baseline.

The three comparison rules default to WARN. Use [`--policy`](docs/policy.md#policy-format) to escalate them to HIGH or allow one specific change until a UTC date. Existing findings stay active. [GitHub Actions](docs/reporting.md#github-actions) can enforce the same policy with trusted inputs.

### Server inventory

Use `--inventory` to see which servers the scanner inspected, including those with zero findings. Try the [synthetic Codex configuration](tests/fixtures/codex.toml).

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
| `client`, `scope` | Discovery uses file conventions and recognized containers. Scope can be `user`, `project`, `managed` or `unknown`. An explicit `--path` usually leaves scope unknown. The client is `null` for explicit JSON files. |
| `transport`, `runner` | Local commands use `stdio`. URL entries use `http` or `sse` where identifiable, otherwise `remote`. Mixed endpoints can be `unknown`. Unrecognized commands appear as `custom`. |
| `package`, `declaredVersion` | The scanner reports recognized package names and simple numeric versions from launch arguments. Private names, free-form tags, image tags and unavailable versions are omitted or `null`. The scanner never looks up installed versions. |
| `enabled` | Explicit `enabled` or inverted `disabled` boolean. Missing or conflicting settings give `null`. Disabled entries still receive the same checks and can affect the exit code. |

### Offline supply chain checks

Use `--supply-chain` to compare exact versions in MCP launch commands with a small, dated selection of [GitHub-reviewed advisories](docs/supply-chain.md#included-advisories). Add `--lockfile` to compare one project's npm lockfile with one explicit configuration.

```sh
node scanner/check-mcp-posture.mjs --path tests/fixtures/supply-chain.json \
  --supply-chain --lockfile tests/fixtures/npm-evidence.json
```

The synthetic example exits 1. Both sources list `mcp-remote@0.1.15`, so the scanner reports one HIGH for that advisory. Playwright has a different version in each file. Only the lockfile matches its advisory, so the scanner reports WARN and shows the conflict.

Check the snapshot date and each package's status. `NO_MATCH` covers only the included ranges. `NO_DATA` means the snapshot has no advisories for that package and ecosystem. Neither file proves what is installed or executed. See [evidence, expiration and limits](docs/supply-chain.md) before using these results in CI.

### Auto-discovered client locations

With no explicit input, the scanner checks known user, managed and current-project locations for **Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Cline, Roo Code, Zed, Continue, Gemini CLI and Codex**.

<details>
<summary>Show configuration paths for all 11 clients</summary>

| Client | Discovered paths |
| --- | --- |
| Claude Desktop | macOS `~/Library/Application Support/Claude/claude_desktop_config.json`, Windows `%APPDATA%\Claude\claude_desktop_config.json`, Linux `~/.config/Claude/claude_desktop_config.json` |
| Claude Code | `~/.claude.json` (global and per-project `mcpServers`), `./.mcp.json`, and system `managed-mcp.json` |
| Cursor | `~/.cursor/mcp.json` and `./.cursor/mcp.json` |
| [VS Code](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) | `~/.copilot/mcp-config.json` (`COPILOT_HOME` overrides `~/.copilot`), `./.mcp.json`, user `Code/User/mcp.json`, `Code/User/settings.json` (`mcp.servers`), `./.vscode/mcp.json`, and `./.vscode/settings.json` |
| Windsurf | `~/.codeium/windsurf/mcp_config.json` |
| [Cline](https://github.com/cline/cline/blob/main/docs/mcp/mcp-overview.mdx) | CLI `~/.cline/data/settings/cline_mcp_settings.json` (override with `CLINE_MCP_SETTINGS_PATH`) and extension `Code/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json` |
| Roo Code | `Code/User/globalStorage/rooveterinaryinc.roo-cline/settings/mcp_settings.json` |
| Zed | macOS/Linux `~/.config/zed/settings.json`, Windows `%APPDATA%\Zed\settings.json` (`context_servers`) |
| Continue | `~/.continue/config.json` (`mcpServers` and `experimental.modelContextProtocolServers`) |
| Gemini CLI | `~/.gemini/settings.json` and `./.gemini/settings.json` (`mcpServers`) |
| [Codex](https://developers.openai.com/codex/mcp/) | `~/.codex/config.toml` ([`CODEX_HOME`](https://developers.openai.com/codex/config-advanced/) overrides `~/.codex`) and `./.codex/config.toml` |

The scanner uses the platform's application settings directory for paths starting with `Code/`. On Linux, it respects `XDG_CONFIG_HOME` for application settings.

</details>

**Codex TOML.** The scanner reads top-level `[mcp_servers.<name>]` declarations with a `command` or `url`. Each file is inspected independently. It does not merge layers, infer project trust, resolve credential references, run header helpers or check whether a server is running. A partial declaration without a launch target produces `INVALID_ENTRY`. Discovery skips valid shared settings without an MCP list. Passing such a file directly with `--path` reports `UNSUPPORTED`.

**Workspace discovery has a narrower scope.** It looks for `.mcp.json`, `.cursor/mcp.json`, `.vscode/mcp.json` and `.codex/config.toml` up to five levels deep, visiting at most 2,000 directories per root. It skips linked entries and common dependency and build directories. Use `--path` for other files. Excluded directories and links are outside the workspace search scope.

The scanner reports `PARTIAL` if a limit leaves a directory unexplored, even if that directory might be empty. This tells you where discovery stopped. The scanner cannot tell whether the skipped directory contains MCP settings.

### Scanning dotfiles

Use regular files on local storage. The scanner rejects UNC paths and files larger than 8 MiB. A network mount can still appear local to the OS.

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

## Scanner rules

| Review area | Examples of what the scanner flags |
| --- | --- |
| Credentials | Passwords in database URLs, tokens in arguments, literal authorization headers |
| File access | A whole home directory, SSH keys in scope, a missing Git repository limit |
| Execution | Unpinned packages, inline code, executables launched from temporary directories |
| Permissions | Automatic approval of write tools, privileged containers, disabled sandboxes |
| Connections | Cleartext remote endpoints, disabled TLS verification, proxy settings to review |
| Package checks | Selected retired packages and package-specific storage or browser settings |
| Baseline comparison (opt-in) | New servers, permission expansions and launches that need manual matching |
| Supply chain (opt-in) | Exact npm and PyPI versions in selected advisory ranges, with optional npm lockfile evidence |

A finding describes a configuration risk. Static checks cannot establish which files a process actually reads, where it connects or whether the installed package contains vulnerable code.

The **[guide to all 28 rules](docs/rules.md)** pairs each trigger with a comparison case, a recommended change, a recheck and the limits of the check.

A credential reference can have different consequences depending on where it appears. For example, `Bearer ${env:TOKEN}` in an authorization header is a reference. A reference supplied to `--token` can expand into process arguments, so the scanner still reports `ARG_SECRET` and explains why. The scanner never expands either form.

<details>
<summary>How the scanner interprets launchers and paths</summary>

Universal checks apply to custom servers as well as published packages. Package advisories reflect the versions and behavior we reviewed. Treat findings as prompts for review.

The scanner recognizes common runners, direct Node entry points under `node_modules`, `python -m` and `uv run`. It checks both `--repository /` and `--repository=/` and distinguishes an entry script from a log file.

For Unix `env` launches, the scanner follows literal arguments to the underlying command. For example, `/usr/bin/env npx -y mcp-remote` gets the same package checks as `npx -y mcp-remote`. The scanner accounts for `NAME=value`, `-i` and `-u` when checking proxy settings. It preserves argument indexes from the original configuration, never expands shell expressions and never runs inline code.

Path checks recognize both `/etc` and `/private/etc` as well as the macOS aliases for `/tmp`, `/var/tmp` and `/var/run/docker.sock`. Granting access to all of `/private`, `/var` or `/var/db` also triggers a scope finding. A project directory below one of these paths is assessed separately. These comparisons use the configuration text and require no access to the referenced paths.

The scanner interprets options in their launch context. For example, `-p` selects a Python interpreter in [uv tool run](https://docs.astral.sh/uv/reference/cli/#uv-tool-run) and a package in [npx](https://docs.npmjs.com/cli/v11/commands/npm-exec/). For Docker and Podman, the scanner checks host options before the image. A server argument following the image cannot grant the container host network access.

</details>

### Interpreting results in CI

Use `--json` to capture `schemaVersion`, `files`, `servers`, `counts`, `findings`, `errors` and `coverage`. Check for `schemaVersion: 1` and ignore additional fields within that version. Try the [hardened example](tests/fixtures/hardened.json).

```sh
node scanner/check-mcp-posture.mjs --path tests/fixtures/hardened.json --json
```

The example inspects six servers. Its coverage section looks like this.

```json
{
  "coverage": {
    "status": "COMPLETE",
    "empty": [],
    "unsupported": [],
    "limits": []
  }
}
```

**Check coverage and severity independently.** The risky example also reports `COMPLETE` and exits with code `1`. If CI expects to inspect servers, require `coverage.status` to be `COMPLETE` and check the expected file and server counts.

| `coverage.status` | What the scanner observed |
| --- | --- |
| `COMPLETE` | At least one server inspected, with no reported gaps in the selected scope. |
| `NO_SERVERS` | Recognized MCP lists were empty. |
| `NO_INPUTS` | Discovery found no applicable inputs. Discovery ignores shared settings without MCP entries. |
| `UNSUPPORTED` | Parsed configurations contained no recognized MCP lists. For example, try `--path package.json`. |
| `PARTIAL` | A workspace limit omitted a subtree, or some recognized inputs were usable alongside unsupported or failed inputs. Review retained findings. |
| `ERROR` | Input errors prevented inspection of any valid list. A missing explicit file or malformed JSON or TOML produces this status when scanned alone. |

`coverage.empty` and `coverage.unsupported` contain file labels. `coverage.limits` lists workspace labels and `DEPTH_LIMIT` or `DIRECTORY_LIMIT` codes. Workspace and file numbers start at 1. Files with the same resolved path are counted once. See `errors` for invalid entries and read failures. Invalid CLI arguments produce a usage error before scanning.

| Exit | Meaning | Action |
| --- | --- | --- |
| `0` | No `HIGH` findings or reported errors | Check coverage and review `WARN` and `INFO` findings. |
| `1` | At least one `HIGH` finding | Review the indicated setting and rerun the scan after changes. |
| `2` | Usage or input error | Resolve the error first. It takes precedence over findings from readable files. |

> [!IMPORTANT]
> **Empty or incomplete scans can exit with code 0.** Unrecognized configurations and workspace limits alone do not change the exit code.

### SARIF and GitHub Actions

```sh
node scanner/check-mcp-posture.mjs --path tests/fixtures/codex.toml --sarif > report.sarif
```

The [GitHub Action](docs/reporting.md#github-actions) checks one repository file or workspace, adds a job summary and keeps a SARIF report in the runner's temporary directory. It requires `COMPLETE` coverage and a zero CLI exit code. The CLI itself keeps the exit codes above.

Choose how to share results. Both options are off by default.

| Action input | Where findings appear | Access |
| --- | --- | --- |
| [`annotations: 'true'`](docs/reporting.md#pull-request-annotations) | On the affected file and line in GitHub Actions and on matching changed lines in a PR | Read-only checkout |
| [`upload-sarif: 'true'`](docs/reporting.md#github-code-scanning) | GitHub **Security → Code scanning** for the selected analysis category | `security-events: write` and Code Scanning availability |

Either option includes repository-relative paths and line numbers. The scanner stays offline. Only the upload step sends a SARIF report to GitHub. See the [reporting guide](docs/reporting.md) for workflow examples and the privacy boundary.

## Public benchmark

The [public dataset and scoring guide](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark) cover all 28 rules. Run the benchmark offline from a source checkout with Node.js 18+.

```sh
npm run benchmark
```

In the first **68 synthetic evaluation cases**, the scanner matched 47 of 48 expected findings with zero extra findings. The one difference was a shell command that triggered a specific HIGH alert and no separate generic WARN. The sample is small and deliberately constructed. It cannot estimate detection rates in production.

See the [reference results](https://github.com/yamongsecurity/mcp-security-audit/blob/main/benchmark/reference.json) for per-rule counts, false alarms, redaction probes, timing and peak memory. The [container study](#container-measurements) measures a separate question about runtime network behavior.

## Container measurements

**Why does the scanner flag proxy settings for review?** In one [recorded comparison](audit/README.md#reading-one-result), `mcp-remote` completed the same Cloudflare Docs search twice on Node.js 22.24.0. The proxy recorded zero CONNECT requests in one run and two in the other. The socket records show how each request reached the service.

[Read the study](https://yamong.io/blog/we-audited-14-popular-mcp-servers-under-strace) · [Browse 77 runs](audit/derived/matrix.csv) · [Inspect the evidence](audit/README.md#start-with-the-published-records)

<details>
<summary>Observed routes for 14 servers, one bridge and two SDK clients</summary>

We traced [10 servers](audit/derived/phase1.json) on December 11, 2026. On December 13, we ran [77 isolated container cases](audit/derived/matrix.csv) with `strace` on Node.js 22.24.0. We added four vendor servers, the `mcp-remote` bridge and two SDK clients. The [replay harness](audit/scripts/replay.sh) covers the 77 cases. The first study is available as a summary.

The table shows observed routes with direct egress available. A 401 establishes that the service responded. It does not establish that a tool call succeeded. In the [proxy-only cases](audit/README.md#measurement-design), direct connections failed with `ENETUNREACH`.

| Target | Tested version | Default route (`HTTP_PROXY` / `HTTPS_PROXY` set) | With `NODE_USE_ENV_PROXY=1` |
| --- | --- | --- | --- |
| `@modelcontextprotocol/server-filesystem` | 2.4.3 | Local files only (0 network sockets) | N/A |
| `@modelcontextprotocol/server-github` | 2025.4.8 | Direct TCP 443 (`Bad credentials`, 0 proxy hits) | Proxied (`CONNECT`) |
| `@modelcontextprotocol/server-postgres` | 0.6.2 | Raw PostgreSQL TCP `:5432` | N/A |
| `@modelcontextprotocol/server-slack` | 2025.4.25 | Direct TCP 443 (`invalid_auth`, 0 proxy hits) | Proxied (`CONNECT`) |
| `mcp-server-fetch` | 2026.12.11 | Proxied via `httpx` after local UDP `:53` DNS lookup | N/A |
| `mcp-server-git` | 2026.12.11 | Local Git repositories only (0 network sockets) | N/A |
| `@playwright/mcp` | 0.0.87 | External web proxied, `127.0.0.1` loopback direct | Untested |
| `@modelcontextprotocol/server-memory` | 2.2.3 | Local plaintext JSONL (0 network sockets) | N/A |
| `@notionhq/notion-mcp-server` | 2.6.2 | Proxied via `axios` (`CONNECT`, 401) | Proxied (`CONNECT`) |
| `@stripe/mcp` | 0.3.4 | Direct TCP 443 on `initialize` (401, 0 proxy hits) | Proxied (`CONNECT`) |
| `@upstash/context7-mcp` | 4.9.9 | Proxied via `undici` `ProxyAgent` (`CONNECT`, 401) | Proxied (`CONNECT`) |
| `@sentry/mcp-server` | 4.8.0 | Direct TCP 443 (401, 0 proxy hits) | Proxied (`CONNECT`) |
| `@supabase/mcp-server-supabase` | 0.21.0 | Direct TCP 443 (docs 200 and management API 401) | Proxied (`CONNECT`) |
| `firecrawl-mcp` | 3.43.1 | Proxied via `axios` (`CONNECT`, 401) | Proxied (`CONNECT`) |
| `mcp-remote` (bridge) | 0.18.3 | Direct TCP 443 (live Cloudflare Docs search succeeded) | Proxied (`CONNECT`) |
| `@modelcontextprotocol/sdk` (SDK v1) | 1.32.2 | Direct TCP 443 (`StreamableHTTP` default global `fetch`) | Proxied (`CONNECT`) |
| `@modelcontextprotocol/client` (SDK v2) | 2.5.0 | Direct TCP 443 (`StreamableHTTP` default global `fetch`) | Proxied (`CONNECT`) |

</details>

### Verify offline records and run tests

```sh
node --test
node audit/verify.mjs
```

Both commands run offline using Node.js 18+. `audit/verify.mjs` validates [`audit/SHA256SUMS`](audit/SHA256SUMS), cross-checks [`matrix.csv`](audit/derived/matrix.csv) and [`matrix.json`](audit/derived/matrix.json), and reconciles every row against recorded `strace` socket events in [`transport.jsonl`](audit/derived/transport.jsonl).

You can also run both checks with `npm test`. The [CI workflow](.github/workflows/ci.yml) exercises the scanner and replay comparison on Linux, macOS and Windows using Node.js 18, 22, 24 and 26. It uses synthetic configs and recorded data. These checks require neither Docker nor vendor accounts.

To try the packaged CLI locally, run `npm pack --offline --ignore-scripts` from a reviewed checkout and install the resulting archive in a disposable directory. The archive includes the `check-mcp-posture` command. The benchmark, research dataset, tests and Docker scripts live in the source checkout.

### Replay the Docker experiments

> [!WARNING]
> Docker replay downloads dependencies and runs third-party code. Use a disposable Linux x86-64 host without real credentials or sensitive mounts. Read the [security precautions](SECURITY.md#replay-dependencies) first.

The [replay guide](audit/README.md#run-the-extension) covers 12 local controls and the full 77-run experiment. The local controls disable external networking during measurement. The full experiment contacts public services. [Updated replay dependencies](audit/README.md#what-you-can-reproduce) may change results compared with the published study.

## Contributing

Found a false positive or a configuration the scanner missed? [Send a synthetic example](https://github.com/yamongsecurity/mcp-security-audit/issues/new?template=scanner-feedback.yml) or [contribute a fix](https://github.com/yamongsecurity/mcp-security-audit/blob/main/CONTRIBUTING.md). [Report vulnerabilities privately](SECURITY.md).

### Build the scanner

Write scanner logic in [strict TypeScript](scanner/src/) and commit the rebuilt [standalone script](scanner/check-mcp-posture.mjs). The [JavaScript tests](tests/scanner.test.mjs) import and run that exact file on every supported Node.js version. Keep the [research harness](audit/) separate from the scanner.

For a rule change, include a synthetic case that triggers it, a similar case that should pass and the expected severity and location. Check redaction and update the [rule guide](docs/rules.md). To rebuild with the same tools as CI, use Node.js 24 from the repository root.

```sh
npm ci --ignore-scripts
npm run build
npm test
```

The build type-checks the sources and bundles them into one ES module. The script includes [smol-toml 1.9.1](https://www.npmjs.com/package/smol-toml/v/1.9.1) and its BSD-3-Clause notice. CI checks that the committed file matches the build. Development packages are needed for rebuilding the scanner and validating schemas. You can still copy the script and run it offline with Node.js 18+ alone.

Use `npm run verify:package` to check a local tarball and its schemas. CI installs the same candidate offline on all three operating systems. See [compatibility and package verification](docs/reporting.md#package-verification) to verify a download against the build digest.

[Changelog](CHANGELOG.md) · [Pull request template](.github/pull_request_template.md)

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 Yamong Security.
