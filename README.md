# MCP Security Audit

[![CI](https://github.com/yamongsecurity/mcp-security-audit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/yamongsecurity/mcp-security-audit/actions/workflows/ci.yml)
[![Node.js 18 or newer](https://img.shields.io/badge/Node.js-18%2B-356427)](package.json)
[![MIT license](https://img.shields.io/badge/license-MIT-365681)](LICENSE)

Check local Model Context Protocol (MCP) settings for exposed credentials, excessive permissions and proxy risks. Then use the container traces to see which connections actually reached a proxy.

| Start here | Run from the repository root with Node.js 18+ |
| --- | --- |
| [Scan local MCP settings](scanner/check-mcp-posture.mjs) across 10 clients on Windows, macOS or Linux | `node scanner/check-mcp-posture.mjs` |
| [Verify the 77-run dataset](audit/derived/matrix.csv) against recorded socket and proxy events | `node audit/verify.mjs` |

Both commands work offline without installing packages. To reproduce the `strace` experiments, follow the [Docker replay guide](audit/README.md). Replays download dependencies.

**What the traces showed.** With `HTTPS_PROXY` set on Node.js 22.24.0, `mcp-remote` completed a Cloudflare Docs search over two direct connections. The proxy saw zero CONNECTs. With `NODE_USE_ENV_PROXY=1`, the search succeeded again, this time with two CONNECTs and zero direct connections. [Compare the two runs](audit/README.md#reading-one-result).

[Scanner rules](#scanner-rules) | [14 servers, one bridge and two SDKs](#container-measurements) | [Report a security issue](SECURITY.md) | [Changelog](CHANGELOG.md)

<!-- Article link to enable at publication: https://yamong.io/blog/we-audited-14-popular-mcp-servers-under-strace -->

## Offline MCP posture scanner

The [scanner](scanner/check-mcp-posture.mjs) is one file with zero dependencies. You can review it and copy it to any machine with Node.js 18 or later. It reads local JSON and JSONC files, makes no network requests, writes no files and never starts a configured server.

Reports show positions and credential variable names. The scanner masks values with `<redacted>` and omits paths, aliases and private URLs.

### Quickstart

Run the scanner from the directory you want to check. It looks for [user, managed and project settings](#auto-discovered-client-locations). Adjust the script path if you copied the file elsewhere.

```sh
node scanner/check-mcp-posture.mjs
```

To try the scanner without reading your own configuration, use a synthetic fixture. The first example intentionally exits with code 1.

```sh
node scanner/check-mcp-posture.mjs --path tests/fixtures/risky.json
node scanner/check-mcp-posture.mjs --path tests/fixtures/hardened.json --json
```

To check a monorepo, replace the example directory with your workspace root.

```sh
node scanner/check-mcp-posture.mjs --workspace /path/to/repos --require-proxy
```

- `--path` and `--workspace` replace automatic discovery. The workspace scan looks for `.mcp.json`, `.cursor/mcp.json` and `.vscode/mcp.json` up to five levels deep in at most 2,000 directories. It skips symlinks and common build and dependency directories.
- `--require-proxy` adds warnings for missing proxy settings on recognized bridges and selected launchers. It cannot enforce routing. Check the environment inherited by the actual client.
- Use local storage. The scanner rejects UNC paths, symlinked config files and files larger than 8 MiB. A mounted network drive can still appear local to the OS.

### Interpreting results in CI

| Exit | Meaning | What to check |
| --- | --- | --- |
| `0` | No `HIGH` findings in the inspected entries | Check `files` and `servers`. Both can be zero. Review warnings separately. |
| `1` | At least one `HIGH` finding | Review the rule and location. Server positions start at 1 and argument indexes start at 0. |
| `2` | Invalid usage or incomplete scan | Resolve input errors first. This code takes precedence even if other files have findings. |

### Scanning dotfiles

You can launch the scanner through a symlink. For configuration files, the scanner rejects links and junctions in the path, except for the standard top-level macOS aliases. A shared settings file can contain MCP entries, so automatic discovery reports `SYMLINK` and exits with code `2` if it cannot inspect that file. Findings from readable files still appear in the report.

If a dotfile manager links your settings, review the target first. Then pass its actual local path to the scanner. For example, if the file lives in a dotfiles checkout, run the following command from that checkout and adjust the paths as needed.

```sh
node /path/to/check-mcp-posture.mjs --path ./config/zed/settings.json --json
```

This checks only the file you specify. Repeat `--path` to include other files. During a recursive `--workspace` scan, the scanner skips linked entries.

In JSON output, `errors[].code` distinguishes `SYMLINK`, `PERMISSION_DENIED`, `TOO_LARGE`, `INVALID_JSON` and other input errors. Native errors can include private paths or fragments of the file, so the scanner replaces them with short messages.

### Example report

The risky fixture produces the following output with default Node settings.

```text
MCP posture | offline configuration review
1 file, 2 servers | HIGH 2  WARN 2  INFO 1
[HIGH] RETIRED | Custom #1 mcpServers[1] | @modelcontextprotocol/server-postgres
  Archived or retired package. Review a supported replacement.
[HIGH] DB_PASSWORD | Custom #1 mcpServers[1].args[2] | @modelcontextprotocol/server-postgres
  Database password in process arguments. Use a credential provider. <redacted>
[WARN] UNPINNED | Custom #1 mcpServers[1].args | @modelcontextprotocol/server-postgres
  Pin the runner package or image to an exact version.
[WARN] PROXY_REVIEW | Custom #1 mcpServers[2].env | mcp-remote
  Proxy variables found. Verify routing and Node support for NODE_USE_ENV_PROXY=1.
[INFO] ENV_CREDENTIALS | Custom #1 mcpServers[2].env | mcp-remote
  Review credential lifetime and storage. Keys: 1, possible literals: 1. DEMO_API_KEY <redacted>
```

## Scanner rules

Universal checks apply to custom servers as well as published packages. Package advisories reflect the versions and behavior we reviewed. Treat findings as prompts for review.

The scanner recognizes common runners, direct Node entry points under `node_modules`, `python -m` and `uv run`. It checks both `--repository /` and `--repository=/` and distinguishes an entry script from a log file.

For Unix `env` launches, the scanner follows literal arguments to the underlying command. For example, `/usr/bin/env npx -y mcp-remote` gets the same package checks as `npx -y mcp-remote`. The scanner accounts for `NAME=value`, `-i` and `-u` when checking proxy settings. It preserves argument indexes from the original configuration, never expands shell expressions and never runs inline code.

Path checks recognize both `/etc` and `/private/etc` as well as the macOS aliases for `/tmp`, `/var/tmp` and `/var/run/docker.sock`. Granting access to all of `/private`, `/var` or `/var/db` also triggers a scope finding. A project directory below one of these paths is assessed separately. These comparisons use the configuration text and require no access to the referenced paths.

| Severity | Rule | Scope | What it detects |
| --- | --- | --- | --- |
| `HIGH` | `DB_PASSWORD` | Universal | Embedded database or broker passwords in connection URIs (`postgres://`, `mysql://`, `mongodb+srv://`, `redis://`, `amqp://`, etc.) or `?password=` query strings in `command`/`args`. |
| `HIGH` | `ARG_SECRET` | Universal | API keys, tokens, bearer headers, secret assignments, or recognizable credential prefixes (`sk-ant-`, `sk-proj-`, `ghp_`, `github_pat_`, `xoxb-`, `AKIA`, `glpat-`, JWTs) exposed in `argv` (`ps aux` / `/proc/<pid>/cmdline`). |
| `HIGH` | `INSECURE_REMOTE_URL` | Universal | Non-loopback `http://` or `ws://` remote MCP endpoints (`url`, `serverUrl`, `httpUrl`, or bridge URLs) transmitting prompts, auth headers, and tool outputs in cleartext. |
| `HIGH` | `REMOTE_SECRET` | Universal | Credentials embedded in remote MCP URLs (userinfo or `?token=` / `?api_key=` params) or hardcoded literal tokens in `headers` instead of `${ENV_VAR}` references. |
| `HIGH` | `FILESYSTEM_SCOPE` | Universal | Root (`/` or `C:\`), full home directory (`~`, `$HOME`, `%USERPROFILE%`), or credential stores (`~/.ssh`, `~/.aws`, `~/.gnupg`, `~/.kube`, `~/.config/gcloud`, `~/.azure`, `/etc`, `docker.sock`) passed to any server's `args` or scope `env` vars. |
| `HIGH` | `DOCKER_PRIVILEGED` | Universal | `docker run` / `podman run` MCP containers using `--privileged`, `--pid=host`, `--cap-add=ALL` / `SYS_ADMIN`, or bind-mounting `docker.sock`, host root, home, or credential directories. |
| `HIGH` | `REMOTE_CODE_PIPE` | Universal | Shell commands piping remote downloads directly into an interpreter (`curl ... \| sh`, `wget ... \| bash`, `iwr ... \| iex`). |
| `HIGH` | `TEMP_EXECUTABLE` | Universal | Executables or entry scripts launched directly from `/tmp`, `/var/tmp`, `%TEMP%`, or `~/Downloads`. Data and output path arguments are not treated as executables. |
| `HIGH` | `TLS_DISABLED` | Universal | Disabled TLS verification (`NODE_TLS_REJECT_UNAUTHORIZED=0`, `PYTHONHTTPSVERIFY=0`, `GIT_SSL_NO_VERIFY=1`, `--insecure`). |
| `HIGH` / `WARN` | `AUTO_APPROVE` | Universal | Client `autoApprove` or `alwaysAllow` lists (`HIGH` on `"*"` or write/exec/SQL/eval tool names, `WARN` on static read-only auto-approval). |
| `HIGH` / `WARN` | `UNSAFE_CAPABILITY` | Universal | Unrestricted runtime flags (`deno run -A`, `--dangerously-skip-permissions`, `--no-sandbox`, `--unsafe` as `HIGH`, `--allow-private-ips`, `--allow-write` as `WARN`). |
| `HIGH` | `RETIRED` | Advisory | Archived or deprecated packages (`@modelcontextprotocol/server-github`, `server-slack`, `server-postgres`, `server-puppeteer`, `@stripe/mcp`, `mcp-server-sqlite`). |
| `HIGH` | `GIT_SCOPE`, `MEMORY_PATH` | Advisory | `mcp-server-git` without a repository limit or `server-memory` without a configured `MEMORY_FILE_PATH`. |
| `WARN` | `BROWSER_SCOPE` | Advisory | Review the browser profile, exposed tools and plaintext snapshots for `@playwright/mcp`. An explicit `--no-sandbox` flag independently triggers `HIGH` under `UNSAFE_CAPABILITY`. |
| `WARN` | `UNPINNED` | Universal | Floating or unpinned versions across `npx`, `npm exec`, `pnpm dlx`, `pnpx`, `yarn dlx`, `bunx`, `uvx`, `uv tool run`, `pipx run`, `go run`, `deno run npm:/jsr:`, and `:latest` or untagged `docker`/`podman` images. |
| `WARN` | `PROXY_REVIEW` | Universal | Checks for `NO_PROXY=*`, missing proxy opt-in on selected packages and bridges, and unrecognized Node launches when proxy variables or `--require-proxy` apply. Recognizes `NODE_USE_ENV_PROXY=1`, `--use-env-proxy` and bridge `--enable-proxy` flags. |
| `WARN` | `DOCKER_HOST_NET` | Universal | Containerized MCP servers running with `--network=host`. |
| `WARN` | `INLINE_CODE` | Universal | Node.js or Python evaluates code supplied on the command line, such as `node -e`, `node --eval`, `node --print` or `python3 -c`. The report identifies the flag and omits the code. |
| `WARN` | `ENV_WRAPPER` | Universal | The scanner cannot identify the command inside `env`, for example when `env -S` would have to split a string. Review the command manually. |
| `WARN` | `SHELL_WRAPPER` | Universal | Inline shell wrappers (`sh -c`, `bash -c`, `powershell -Command`, `npx -c`, `npm exec --call`) obscuring executed binaries and arguments. |
| `WARN` | `UNMAINTAINED`, `RUNTIME_INSTALL` | Advisory | Local `@notionhq/notion-mcp-server` maintenance notice, and `mcp-server-fetch` first-use `npm install` when `--no-readability-js` is omitted. |
| `INFO` | `ENV_CREDENTIALS` | Universal | Counts credential-shaped `env` variable names and distinguishes literal strings from `${...}` variable references without printing values. |

Static configuration checks cannot prove live network routes, inspect custom wrapper scripts on disk, or verify the contents of pinned third-party packages. Confirm runtime proxy enforcement with controlled socket and proxy log checks.

### Auto-discovered client locations

When `--path` and `--workspace` are omitted, the scanner inspects existing regular files across:

| Client | Discovered paths |
| --- | --- |
| Claude Desktop | macOS `~/Library/Application Support/Claude/claude_desktop_config.json`, Windows `%APPDATA%\Claude\claude_desktop_config.json`, Linux `~/.config/Claude/claude_desktop_config.json` |
| Claude Code | `~/.claude.json` (global and per-project `mcpServers`), `./.mcp.json`, and system `managed-mcp.json` |
| Cursor | `~/.cursor/mcp.json` and `./.cursor/mcp.json` |
| VS Code | User `Code/User/mcp.json`, `Code/User/settings.json` (`mcp.servers`), `./.vscode/mcp.json`, and `./.vscode/settings.json` |
| Windsurf | `~/.codeium/windsurf/mcp_config.json` |
| Cline | `Code/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json` |
| Roo Code | `Code/User/globalStorage/rooveterinaryinc.roo-cline/settings/mcp_settings.json` |
| Zed | macOS/Linux `~/.config/zed/settings.json`, Windows `%APPDATA%\Zed\settings.json` (`context_servers`) |
| Continue | `~/.continue/config.json` (`mcpServers` and `experimental.modelContextProtocolServers`) |
| Gemini CLI | `~/.gemini/settings.json` and `./.gemini/settings.json` (`mcpServers`) |

## Container measurements

We traced [10 servers](audit/derived/phase1.json) on December 11, 2026. On December 13, we ran [77 isolated container cases](audit/derived/matrix.csv) with `strace` on Node.js 22.24.0. We added four vendor servers, the `mcp-remote` bridge and two SDK clients. The [replay harness](audit/scripts/replay.sh) covers the 77 cases. The first study is available as a summary.

The article listed in the repository About section is pending publication.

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

### Verify offline records and run tests

```sh
node --test
node audit/verify.mjs
```

Both commands run offline using Node.js 18+. `audit/verify.mjs` validates [`audit/SHA256SUMS`](audit/SHA256SUMS), cross-checks [`matrix.csv`](audit/derived/matrix.csv) and [`matrix.json`](audit/derived/matrix.json), and reconciles every row against recorded `strace` socket events in [`transport.jsonl`](audit/derived/transport.jsonl).

You can also run both checks with `npm test`. The [CI workflow](.github/workflows/ci.yml) exercises the scanner and replay comparison on Linux, macOS and Windows using Node.js 18, 22, 24 and 26. It uses synthetic configs and recorded data. These checks require neither Docker nor vendor accounts.

To try the packaged CLI locally, run `npm pack --offline --ignore-scripts` from a reviewed checkout and install the resulting archive in a disposable directory. The archive includes the `check-mcp-posture` command. The dataset, tests and Docker scripts live in the source checkout.

### Replay the Docker experiments

Choose one mode on Linux x86-64 with Docker Engine and Bash. Both modes download dependencies and run third-party code. Only `--live` contacts public services during measurement. Use a disposable host without real credentials.

```sh
# Replay 12 isolated local-TLS control cases (no external traffic during measurement)
bash audit/scripts/replay.sh --fixture

# Replay all 77 cases (includes anonymous Cloudflare Docs queries and synthetic auth checks)
bash audit/scripts/replay.sh --live
```

To compare either replay with the published results, replace `REPLAY_DIR` with the directory printed by the script.

```sh
node audit/verify.mjs REPLAY_DIR/derived/matrix.json
```

See the [replay guide](audit/README.md) for mode-specific checks, expected variation and the network configuration.

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 Yamong Security.
