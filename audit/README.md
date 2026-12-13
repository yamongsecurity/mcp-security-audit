# Reproducing the proxy measurements

[Scan local settings](../README.md#offline-mcp-posture-scanner) | [View the 77 rows](derived/matrix.csv) | [Read one result](#reading-one-result) | [Replay in Docker](#run-the-extension)

You can verify the published measurements offline. To generate new traces, the harness runs third-party code in disposable Linux containers. Both replay modes download dependencies during setup. Live mode also contacts public services during measurement. No login, API key, private repository or host MCP configuration is required.

## Start with the published records

From the repository root, use Node.js 18 or later.

```sh
node audit/verify.mjs
```

A successful check reports 64 hashes, 10 original servers and 77 transport records, including 34 matched pairs. The verifier checks [SHA-256 hashes](SHA256SUMS), cross-checks the CSV and JSON rows and compares the counts to [socket and CONNECT events](derived/transport.jsonl). Hashes detect changes relative to this checkout. They do not independently authenticate the publisher.

| File | Contents |
| --- | --- |
| [phase1.json](derived/phase1.json) | December 11 summary of ten servers. SQLite is listed separately as an excluded compatibility case. |
| [matrix.csv](derived/matrix.csv) and [matrix.json](derived/matrix.json) | December 13 extension. Each row represents one run. |
| [transport.jsonl](derived/transport.jsonl) | Selected TCP connect and SO_ERROR fields from strace plus CONNECT targets. One record per run. |
| [verification.json](derived/verification.json) | Counts, missing JSON-RPC replies at the harness deadline and blocked connections. |
| [client-source.json](derived/client-source.json) | Installed JS file hashes, line numbers and small excerpts identifying client selection. Third-party code remains under its original licenses. |
| [registry/index.json](registry/index.json) | Package names, versions, dates, status at capture, original URLs and package-wide npm download counts for December 3 through 9, 2026. See also the per-package download responses and [selected release metadata](registry/releases.json). |

The GitHub server imported node-fetch 3.3.2 but used Node's built-in fetch in our test. Its entry point installs the imported function only when the global is absent. A separate node-fetch control used a local TLS endpoint. These two paths have independent records.

The first study included Python, a browser, a database and local files. **Only the 77-run extension has a replay harness here.** Four new vendor servers were selected by weekly downloads from eight candidate packages. The other four were Brave, Exa, Tavily and the Cloudflare npm package. The public Cloudflare Docs endpoint was a destination for the bridge and SDK clients, not an installed fifteenth server.

## Run the extension

Use a local Linux x86-64 Docker Engine, Bash, GNU userland and a non-root user with permission to run Docker. The Docker daemon must be able to bind-mount the working directory under `/tmp`. The host needs room for the Node image, dependencies and per-run logs. The container needs permission to trace its own child process. No privileged container, Docker socket mount or additional capability is requested.

```sh
# 12 synthetic cases on an isolated TLS endpoint
bash audit/scripts/replay.sh --fixture

# All 77 cases, including those same 12
bash audit/scripts/replay.sh --live
```

Each invocation prints a fresh output directory. Setup downloads a digest-pinned Node image, hashed Debian packages and lockfile-pinned npm dependencies. Installation uses `npm ci --ignore-scripts`. Measurement starts after installation. Images, registries and vendor endpoints can change or become unavailable.

The live run makes public documentation searches, a legacy SSE connection attempt and authentication checks with synthetic values. Use a disposable test host with an appropriate outbound policy. The CONNECT logger limits proxy destinations. The open-network cases also allow direct connections from third-party packages. Do not supply real credentials. Review fresh logs before sharing them. Keep server responses and synthetic test files out of version control.

Once a full replay completes, substitute its printed directory for `REPLAY_DIR` in the following command.

```sh
node audit/verify.mjs REPLAY_DIR/derived/matrix.json
```

This checks the run IDs, versions, tools, response categories and presence of each route and failure mode. IPs, timings and connection pool counts can change. To inspect newly generated transport events, run `node audit/scripts/trace.mjs REPLAY_DIR/runs`. The replay does not replace the records in this checkout. If the service changes its response or the check fails, inspect the run's local logs before interpreting the difference.

## Measurement design

The fixed Node runtime was 22.24.0 on Debian Bookworm, with npm 10.9.9, strace 6.1 and Node's bundled Undici 6.29.2. The driver starts the installed entry point without npx. It sends JSON-RPC over stdio or uses an SDK transport directly. Sentry's CLI telemetry and update check were disabled in both arms. Credentials are synthetic. The Cloudflare Docs query is anonymous.

The harness checks a local proxy on `127.0.0.1:8888`, isolates that control record, then traces the tested process and its descendants. The logger and fixture server are outside the trace. A nonblocking `EINPROGRESS` alone is a connection attempt. Check `SO_ERROR=0`, the application response and the proxy log together. DNS and UDP port zero are outside the TCP 443 count. No TLS interception is performed.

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
