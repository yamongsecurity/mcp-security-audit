# Reproducing the proxy measurements

[Scan local settings](../README.md#offline-mcp-posture-scanner) | [View the 77 rows](derived/matrix.csv) | [Observed routes](#observed-routes) | [Read one result](#reading-one-result) | [Replay in Docker](#run-the-extension)

If you want to check our numbers, start with the published records. That takes one local command and no network access. To collect your own traces, choose a Docker replay below. Neither mode needs your MCP configuration, a vendor account or an API key.

## Start with the published records

From the repository root, use Node.js 18 or later. The scanner and record checks have no external package dependencies.

```sh
node audit/verify.mjs
```

The verifier checks the [SHA-256 manifest](SHA256SUMS), compares the CSV to the JSON and reconciles the route counts with the [socket and CONNECT events](derived/transport.jsonl). Expect 65 hashes, 10 original servers and 77 transport records, including 34 matched pairs.

These checks establish internal consistency. Someone with write access could replace both a file and its checksum, so retain the commit ID when you cite the data. To evaluate the underlying observations independently, run the harness and compare your results.

| File | Contents |
| --- | --- |
| [phase1.json](derived/phase1.json) | December 11 summary of ten servers. SQLite is listed separately as an excluded compatibility case. |
| [matrix.csv](derived/matrix.csv) and [matrix.json](derived/matrix.json) | December 13 extension. Each row represents one run. |
| [transport.jsonl](derived/transport.jsonl) | Selected TCP connect and SO_ERROR fields from strace plus CONNECT targets. One record per run. |
| [verification.json](derived/verification.json) | Counts, missing JSON-RPC replies at the harness deadline and blocked connections. |
| [client-source.json](derived/client-source.json) | Installed JS file hashes, line numbers and small excerpts identifying client selection. Third-party code remains under its original licenses. |
| [registry/index.json](registry/index.json) | Package names, versions, dates, status at capture, original URLs and package-wide npm download counts for December 3 through 9, 2026. See also the per-package download responses and [selected release metadata](registry/releases.json). |

### What you can reproduce

The first study covered ten servers, including a browser, Python tools and a database. Its original setup used floating dependencies. We publish [the observed versions and results](derived/phase1.json) as a historical summary. **The replay scripts cover the 77-run extension only.**

We selected four additional vendor servers by weekly downloads from eight candidates. The other four were Brave, Exa, Tavily and the Cloudflare npm package. The bridge and SDK clients queried the public Cloudflare Docs service, which we count as a destination.

The [study snapshot](https://github.com/yamongsecurity/mcp-security-audit/tree/1e4908bc33798091790c8b118b2ce6c2214927fa/audit) preserves the original lockfiles and checksums. The published records here are unchanged. The current manifest covers those records and the updated replay inputs. New runs with these inputs are comparisons against the study, and results may differ.

- Firecrawl, GitHub and Slack use Zod 4.6.7. GitHub and Slack also use MCP SDK 1.32.2. The top-level server versions remain pinned to the study versions.
- The archived GitHub server uses a Zod 3 converter that drops tool input fields with Zod 4. During installation, the harness places a [Zod 4 adapter](scripts/github-schema.cjs) in that server’s local module directory. The SDK keeps its own converter.

## Run the extension

> [!WARNING]
> Read the [replay precautions](../SECURITY.md#replay-dependencies) before installing third-party packages. Use `node audit/verify.mjs` for offline verification.

Use a disposable Linux x86-64 host with Bash, GNU tools and a local Docker Engine. Run as a non-root user with Docker access. The daemon needs to bind-mount a temporary directory under `/tmp`, and the container must be able to trace its own child process. The scripts request no extra capabilities and never mount the Docker socket.

| Mode | During setup | During measurement |
| --- | --- | --- |
| `--fixture` | Download the image, tracing tools and npm packages | Run 12 controls on a local TLS endpoint with external networking disabled. |
| `--live` | Download the same tools and the full set of npm packages | Run all 77 cases, including the 12 controls, public documentation queries and synthetic authentication checks. |

Start with the local controls if you want to see whether your host can run the experiment.

```sh
bash audit/scripts/replay.sh --fixture
```

The first line gives you a fresh output directory. Replace `REPLAY_DIR` below with that path. Both modes check their own raw logs before they finish. This extra step compares the new results to the published study.

```sh
node audit/verify.mjs --fixture REPLAY_DIR/derived/matrix.json
```

For the full study, use a host whose outbound policy permits third-party packages to reach public services directly. The proxy restricts CONNECT destinations, but the open cases also permit direct traffic. Keep real credentials off the host.

```sh
bash audit/scripts/replay.sh --live
# Use the directory printed by this invocation.
node audit/verify.mjs --live REPLAY_DIR/derived/matrix.json
```

Without a mode flag, `node audit/verify.mjs REPLAY_DIR/derived/matrix.json` recognizes either complete set of run IDs. Pass the explicit mode in automation so a fixture run cannot satisfy a full replay check.

### What can change between runs

We pin the Node image by digest and use `npm ci --ignore-scripts` with the checked-in lockfiles. Before tracing begins, a non-root container downloads two Debian packages from [Debian Snapshot](https://snapshot.debian.org/), falling back to the Debian mirror if a download fails. It checks both files against the [original SHA-256 hashes](tools/sha256) before extraction. If a hash changes, setup stops.

The comparison allows rows to arrive in a different order, and it ignores changes in IPs, elapsed time and connection pool sizes. Each run must retain its identity, package version, endpoint host, proxy destinations, tool, response category, deadline outcome and observed route. Direct attempts must still reconcile with successful and unreachable connections. A provider can change its response even if the route stays the same.

If a run differs, start with that run's local logs. To extract a new set of transport events, run `node audit/scripts/trace.mjs REPLAY_DIR/runs`. Replays leave the published records untouched. Review local logs before sharing them, particularly service responses and runtime metadata.

## Measurement design

We used Node.js 22.24.0 on Debian Bookworm with npm 10.9.9, strace 6.1 and the bundled Undici 6.29.2. To separate package installation from runtime behavior, the driver starts the installed entry point directly, then sends JSON-RPC over stdio or uses an SDK transport. We disabled Sentry CLI telemetry and update checks in both arms. The Cloudflare Docs query is anonymous.

One detail matters when interpreting the GitHub results. The server imports node-fetch 3.3.2 but installs it only when global fetch is missing. Our Node runtime supplied global fetch. We exercised node-fetch separately against the local TLS endpoint.

Before each run the harness checks the proxy at `127.0.0.1:8888` and sets that control record aside. It traces the tested process and its descendants, leaving the proxy logger and fixture server outside the trace. The logger counts CONNECT requests without decrypting TLS.

A nonblocking `connect` can return `EINPROGRESS` before a route succeeds or fails. Read the subsequent `SO_ERROR` value alongside the application response and proxy log. The TCP 443 counts exclude DNS and UDP port zero.

| Dimension | Meaning |
| --- | --- |
| `off` / `on` | `NODE_USE_ENV_PROXY` unset / set to `1`. For 34 matched pairs the driver checks the command and other supplied environment values for equality. |
| `open` (51) | Default Docker networking with direct egress available. |
| `closed` (14) | No external interface in the client container. Pre-resolved IPv4 host entry, loopback listener and Unix socket to a separate proxy container. Direct requests fail with `ENETUNREACH`. This models no route, not firewall packet loss. |
| `fixture` (12) | No external network during measurement. A fresh certificate for `fixture.test` and an HTTPS listener at `127.0.0.2:443`. |
| `plain` / `upper` | Both cases of HTTP_PROXY and HTTPS_PROXY / only uppercase HTTPS_PROXY. |
| `docsdefault` / `docsproxy` | mcp-remote with the Cloudflare Docs URL alone / with `--enable-proxy`. |
| `docs` / `native` | Cloudflare Docs via the SDK or the bridge with OAuth disabled / Stripe bridge with OAuth disabled and explicit proxy opt-in. |
| `diag` (7) | Separate diagnostic channel runs to check HTTP status and client stack. |
| `nodefetch` | Independent node-fetch control using the dependency installed with the GitHub server. |

For the SDK, `sdk` is v1.32.2 of `@modelcontextprotocol/sdk` and `client` is v2.5.0 of `@modelcontextprotocol/client`. Both used 2025-11-25 for the common initialization request. The public SSE endpoint returned 404 before initialization. Both SSE implementations completed tool calls against the isolated test server. A 401 on Stripe confirmed reachability only. The local Stripe wrapper returned no JSON-RPC reply within the driver's five-second deadline even when it received HTTP 401.

### Reading one result

Look up `remote-off-open-docsdefault` in the [matrix](derived/matrix.json). It has two direct 443 connections, zero proxy CONNECTs and a successful documentation search. The paired `remote-on-open-docsdefault` has two CONNECTs and no direct 443 attempts. Under `closed` the unmodified bridge failed before it could list tools. With the opt-in it completed the search. Multiple TCP connections can belong to a single launch, and multiple HTTP requests can share a tunnel.

A fresh run retains `runtime.json`, `proc.json`, `requests.jsonl`, `stdout.jsonl`, `stderr.log`, `events.jsonl`, `strace.log`, `proxy-hits.log` and `result.json` per case. The closed runs also have `gateway.log`. In that file `control.invalid:443` is the self-check. In the published subset, arbitrary response bodies, host paths, process environments and request identifiers are omitted.

For context see [Node proxy support](https://nodejs.org/learn/http/enterprise-network-configuration), the [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk), [mcp-remote](https://github.com/punkpeye/mcp-remote), and [Cloudflare's transport update](https://developers.cloudflare.com/changelog/post/2026-10-22-cloudflare-mcp-servers-retire-sse/).

## Observed routes

We traced [10 servers](derived/phase1.json) on December 11, 2026. On December 13, we ran [77 isolated container cases](derived/matrix.csv) with `strace` on Node.js 22.24.0. We added four vendor servers, the `mcp-remote` bridge and two SDK clients. The [replay harness](scripts/replay.sh) covers the 77 cases. The first study is available as a summary.

The table shows observed routes with direct egress available. A 401 establishes that the service responded. It does not establish that a tool call succeeded. In the [proxy-only cases](#measurement-design), direct connections failed with `ENETUNREACH`.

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
