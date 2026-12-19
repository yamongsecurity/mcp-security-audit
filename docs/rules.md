# MCP scanner rule guide

**English** · [한국어](ko/rules.md) · [日本語](ja/rules.md) · [简体中文](zh-CN/rules.md) · [Español](es/rules.md)

[Documentation](README.md) · [Credentials](#credentials) · [Access](#access-and-approvals) · [Execution](#launch-and-execution) · [Connections](#connections-and-containers) · [Packages](#package-advisories) · [Changes](#baseline-comparison) · [Supply chain](#supply-chain)

Use the rule ID to find a check, its trigger and a comparison case. Examples are synthetic configuration fragments. The scanner reads them locally and never starts a server. A comparison case can still trigger a *different* rule.

## Verify a change

1. Locate the server and field using the finding's `location`. Server numbers start at 1 and argument indexes start at 0.
2. Edit a local copy. Use the change suggested below to narrow the setting, then repeat the same scan with the same environment and flags.

```sh
node scanner/check-mcp-posture.mjs --path ./config.json --inventory --json
```

3. Confirm `coverage.status` is `COMPLETE` and the expected servers are present. Check the affected server for the original rule ID and review any new findings. Positions can shift when you edit the file.
4. A few findings call for review even after mitigation. For example, check `literalCount` for `ENV_CREDENTIALS` and verify the browser profile separately for `BROWSER_SCOPE`. Removing or disabling a server is a different change from fixing its settings. Disabled declarations are still inspected.

## Baseline comparison

These rules describe changes relative to a trusted baseline. They complement the configuration findings below. An unchanged risky setting can still produce its original finding.

| Rule | Trigger | Change and recheck | Limit |
| --- | --- | --- | --- |
| `NEW_SERVER` · WARN by default | A new target appears or an additional instance remains after matching unchanged profiles. | Review its source, launch target and permissions. Approve the change only after verifying the server. | Depends on a stable target identity. Opaque targets are reported as ambiguous. |
| `PERMISSION_EXPANSION` · WARN by default | A matched target gains declared access, such as being enabled, a broader directory, [write access to a previously read-only directory](policy.md#how-changes-are-matched), an added forwarded environment variable, an available MCP tool or capability. | Review the reported permission categories and configuration location. Narrow the access if it is unnecessary. | Compares selected declarations. It cannot observe effective permissions or runtime behavior. |
| `AMBIGUOUS_SERVER` · WARN by default | The scanner cannot safely match an opaque target, or multiple changed instances share an identity. | Review the declarations manually and compare one explicit configuration at a time where possible. | The scanner does not guess using aliases or list order. Policy exceptions cannot suppress this rule. |

Removed targets are recorded as `SERVER_REMOVED` changes and do not create a finding by themselves. New baselines use a new salt, so comparison digests and exception IDs change. See [baseline and policy guidance](policy.md) for generation, policy severity and exception handling.

## Supply chain

| Rule | Trigger example | Change and recheck | Limit |
| --- | --- | --- | --- |
| `PACKAGE_ADVISORY` · HIGH or WARN | With `--supply-chain`, `npx mcp-remote@0.1.15` matches [GHSA-6xpm-ggf7-wc3p](https://github.com/advisories/GHSA-6xpm-ggf7-wc3p). A declared high or critical match gives HIGH. Moderate or lockfile-only matches give WARN. | Check the upstream fix, update the declaration and relevant lockfile, and repeat the scan. `0.1.16` falls outside this advisory's range. | Only [selected ranges](supply-chain.md#included-advisories) and exact numeric versions are compared. Review the snapshot date and both evidence sources. |

## Credentials

| Rule | Trigger example | Change and recheck | Limit |
| --- | --- | --- | --- |
| `DB_PASSWORD` · HIGH | A database URI such as `postgres://user:demo@db.invalid/app` in a server's launch arguments or environment contains a password. | Configure a credential provider and use a password-free URI such as `postgres://user@db.invalid/app`. | Checks common database and broker URI formats and password query fields in launch arguments and environment values, regardless of the environment variable name. An environment value already reported as `DB_PASSWORD` is not also counted as `ENV_CREDENTIALS`. HTTP endpoint credentials use `REMOTE_SECRET`. |
| `ARG_SECRET` · HIGH | `--token demo`, a literal authorization header, a token assignment, or a credential passed as separate `--headers NAME VALUE` or `-H NAME VALUE` arguments to a recognized `mcp-proxy` command can expose a credential in process arguments. | Move authentication out of the argument list. Compare with an argument list containing only a non-secret option such as `--project-key ENG`. | A reference in a secret flag can expand into argv, so it still triggers HIGH. The message identifies the reference. A supported header placeholder such as `Authorization: Bearer ${env:TOKEN}` is treated as a reference. |
| `REMOTE_SECRET` · HIGH | A URL containing `?access_token=demo`, a literal `Authorization` header, a Continue `apiKey`, a [RAGFlow token or header variable](scanning.md#ragflow-and-weknora), Codex `oauth.client_secret`, Gemini CLI `oauth.clientSecret`, OpenCode remote `oauth.clientSecret` or `oauth.client_secret`, or LibreChat `oauth.client_secret`, `oauth_headers` or admin-sourced `apiKey.key` stores a credential in configuration. | Remove the literal. Use a client-supported secret reference where available, and keep required OAuth secrets private. | Matches URL user info, credential query names and selected headers. Profiles recognize their documented references, including OpenCode `{env:NAME}` and `{file:PATH}`, [Flowise `{{$vars.token}}`](scanning.md#flowise-and-langflow), Continue YAML `${{ secrets.TOKEN }}` and `${{ inputs.TOKEN }}`, and Sim `{{TOKEN}}`. In ordinary headers, LibreChat supports declared `customUserVars` such as `{{TOKEN}}` and [OpenID and Microsoft Graph token references](scanning.md#librechat-token-references). Check that you trust the server receiving the token. Unknown references are not assumed safe. The scanner does not resolve values. |
| `ENV_CREDENTIALS` · INFO | `API_KEY=demo` in a server's `env` contributes one possible literal. | Use a client-supported reference or a credential provider. With `API_KEY=${env:API_KEY}`, expect INFO with `literalCount` of 0. | Matches variable names heuristically. It counts complete references, including `Bearer ${env:TOKEN}`, separately from possible literals. It never fetches the referenced value. |

Credential checks recognize selected token shapes, including GitHub, Slack, AWS and JWT formats. A match gives no information about whether a credential works. Reports can include conservative environment variable names. Review them before sharing.

A credential reference can have different consequences depending on where it appears. For example, `Bearer ${env:TOKEN}` in an authorization header is a reference. A reference supplied to `--token` can expand into process arguments, so the scanner still reports `ARG_SECRET` and explains why. The scanner never expands either form.

## Access and approvals

| Rule | Trigger example | Change and recheck | Limit |
| --- | --- | --- | --- |
| `FILESYSTEM_SCOPE` · HIGH | An argument or scope variable grants `/`, `C:\`, a whole home directory or a credential store such as `~/.ssh` or a [Git credential store](https://github.com/git/git/blob/2b8f67cf026274450a444a363100d33b45040298/Documentation/git-credential-store.adoc#L47-L56) at `~/.git-credentials` or `~/.config/git/credentials`. Sharing `~/.config/git` also exposes the latter. | Replace broad access with a dedicated directory. Check every path in a list. | Checks path text, including macOS aliases and Windows drive letters. It does not resolve links or inspect access controls. |
| `GIT_SCOPE` · HIGH | `mcp-server-git` has no explicit repository limit. | Set `--repository ./checkout` or `-r ./checkout` before the option terminator. Check for a separate filesystem finding too. | An explicit argument gives no assurance about the actual repository contents. |
| `MEMORY_PATH` · HIGH | `@modelcontextprotocol/server-memory` has no nonempty `MEMORY_FILE_PATH`. | Choose an absolute path in a private directory you manage, then check the file permissions separately. | Considers the configured and inherited launch environment. The [server resolves relative paths against its own directory](https://github.com/modelcontextprotocol/servers/blob/27190e142ff46b7795382ebdb54bff916d751726/src/memory/README.md#L282-L296). The scanner never opens the memory file. |
| `AUTO_APPROVE` · HIGH or WARN | `autoApprove`, `alwaysAllow`, [Gemini CLI or Qwen Code trust, or Codex approval modes](scanning.md#tool-approval-settings) bypass confirmation. Open-ended approval, `*` or a name such as `writeFile` gives HIGH. A finite selection such as `["readFile"]` gives WARN. | Remove unnecessary approvals. Set Gemini CLI or Qwen Code `trust` to `false`, or set the relevant Codex mode to `prompt`. | A tool allowlist alone does not establish approval. Gemini CLI and Qwen Code exclusions and Kiro disabled tools are considered before approval is reported. The scanner cannot verify active workspace trust or runtime prompts. |
| `UNSAFE_CAPABILITY` · HIGH or WARN | Deno `run -A`, `--allow-all`, `--no-sandbox`, `--unsafe` or `--dangerously-skip-permissions` gives HIGH. Broad `--allow-write` or `--allow-private-ips` gives WARN. | Keep isolation enabled. Compare `deno run -A server.ts` with `deno run server.ts` and grant only the necessary permissions. | [Deno runtime options](https://docs.deno.com/runtime/getting_started/command_line_interface/) precede the entry point. Other programs can give similar flags different meanings. |

## Launch and execution

| Rule | Trigger example | Change and recheck | Limit |
| --- | --- | --- | --- |
| `TEMP_EXECUTABLE` · HIGH | `node /tmp/server.js` starts an executable or entry script from a temporary directory or Downloads. | Move the verified file to a protected directory such as `/opt/mcp/server.js`. | A data argument such as `--log-file /tmp/app.log` is outside the entry point check. The scanner cannot verify file ownership. |
| `INLINE_CODE` · WARN | `node -e` or `python -c` evaluates an inline program. | Move reviewed code to a versioned file such as `node ./server.js`. | Recognizes selected interpreter options. It neither prints nor evaluates the code. |
| `SHELL_WRAPPER` · WARN | `sh -c`, `powershell -Command` or `npm exec --call` hides the direct invocation. | Set `command` to the executable, for example `node`, and pass `["./server.js"]` as `args`. | A matching `REMOTE_CODE_PIPE` takes precedence. Shell quoting and substitutions are not evaluated. |
| `REMOTE_CODE_PIPE` · HIGH | An inline shell command pipes a download from a recognized utility into an interpreter. | Remove the download step from startup. Reference a verified local entry point directly. | Looks for command patterns. It cannot verify what any download contains. |
| `ENV_WRAPPER` · WARN | `env -S` requires splitting a string before the executable can be identified. | Pass the executable and its arguments separately. Compare with `env node ./server.js`. | Handles literal assignments, `-i`, `-u` and selected options. Ambiguous wrappers can prevent package identification. |
| `UNPINNED` · WARN | `npx demo@latest`, an unversioned `uvx` tool or an untagged container selects a floating target. | Use an exact package version such as `demo@1.2.3` or an image digest. Check the selected target in the inventory where available. | Recognizes common npm, Python, Deno, Go and container launch forms. Recognized launcher options are skipped before the package target, including `npm exec` / `npm x` options and selected uv index and cache options. Parsing stops at `--` or the target. A non-latest image tag can still change. No installed code is inspected. |

## Connections and containers

| Rule | Trigger example | Change and recheck | Limit |
| --- | --- | --- | --- |
| `INSECURE_REMOTE_URL` · HIGH | A non-loopback MCP URL uses HTTP or WS, or a [Gemini CLI or LibreChat OAuth token URL](scanning.md#oauth-token-endpoints) uses non-loopback HTTP. | Use HTTPS for token exchange and HTTPS or WSS for MCP. Keep certificate verification enabled. | Checks declared endpoints and selected bridge arguments. Browser callbacks are outside the token check. No DNS lookup or connection test is performed. |
| `TLS_DISABLED` · HIGH | `NODE_TLS_REJECT_UNAUTHORIZED=0`, `PYTHONHTTPSVERIFY=0`, `GIT_SSL_NO_VERIFY=1`, `--insecure` or `--no-check-certificate` disables verification. | Remove the setting and configure trusted certificates. Recheck the identified argument or environment block. | Only recognized settings are checked. The TLS handshake is outside the scan. |
| `PROXY_REVIEW` · WARN | `NO_PROXY=*`, a missing proxy with `--require-proxy` or missing opt-in on selected launchers requires review. | Check the actual launch environment. Compare a supported Node launch with `HTTPS_PROXY` alone and with `NODE_USE_ENV_PROXY=1` as well. Selected bridges support `--enable-proxy`. | Inherited variables can change the result. Only runtime measurements establish actual routing. |
| `DOCKER_PRIVILEGED` · HIGH | `docker run` or `podman run` requests `--privileged`, host PID access, `ALL` or `SYS_ADMIN` capabilities, a sensitive host bind mount, or a [Podman API socket](https://github.com/podman-container-tools/podman/blob/3c558105028b70830fc29552b6d2edd7d65b7f52/docs/source/markdown/podman-system-service.1.md#L60-L72) bind such as `/run/podman/podman.sock`. This includes read-only mounts of Git credential files or their containing directory. | Drop broad privileges and mount only a project directory. Do not expose the container engine API socket to an MCP server. Compare a host root mount with `-v ./docs:/docs:ro`. | Only recognized run options before the image count. Named volumes do not reveal an underlying host path. A matching socket path describes a requested mount. The scanner does not establish that a service is listening. |
| `DOCKER_HOST_NET` · WARN | A container requests `--network=host` or `--net host`. | Use an isolated network. Recheck with `--network=bridge` if it suits the deployment. | Checks launch flags. An argument after the image belongs to the server. Network policy is outside the scan. |
| `DOCKER_SECURITY_PROFILE` · HIGH | `--security-opt seccomp=unconfined`, `apparmor=unconfined` or `label=disable`. | Keep the container's seccomp, AppArmor and SELinux confinement enabled. If the application needs an exception, choose and review a scoped profile. | Recognizes these explicit disable values in selected Docker and Podman options. It does not inspect host profiles or prove which profile the engine applies. |
| `DOCKER_DEVICE` · WARN | `--device /dev/example:/dev/example` requests host device access. | Remove the device mapping when it is unnecessary. Otherwise limit the mapped device and access mode. | Reports a declared device option. It does not inspect hardware, CDI definitions, rootless mode or effective access. |
| `DOCKER_HOST_IPC` · WARN | `--ipc=host` shares the host IPC namespace. | Use the default private IPC namespace unless sharing is required. | Checks the declared namespace mode. It does not assess other IPC options or runtime behavior. |
| `DOCKER_CAPABILITY` · WARN | `--cap-add NET_ADMIN`, `SYS_PTRACE`, `SYS_MODULE`, `SYS_RAWIO` or `DAC_READ_SEARCH` adds a sensitive Linux capability. | Remove capabilities the server does not need. Grant the narrowest set required by its documented behavior. | The listed capability additions receive WARN. Existing `ALL` and `SYS_ADMIN` checks remain HIGH. The scanner does not evaluate user namespaces or the effective kernel policy. |
| `DOCKER_ENV_PASSTHROUGH` · INFO or WARN | `--env-file ./server.env` gives Docker or Podman a declared environment file (INFO). Podman's [`--env-host`](https://github.com/podman-container-tools/podman/blob/3c558105028b70830fc29552b6d2edd7d65b7f52/docs/source/markdown/options/env-host.md#L8-L11) or `--env '*'` requests the host environment (WARN). | Review the selected file yourself and pass only required variables. Avoid forwarding the full host environment. | This check does not read the file or look up the variables. `--env KEY=value` for one variable does not trigger this rule. |

Container rules inspect selected Docker and Podman `run` options before the image. A separate value such as `--ipc host` is associated with its option. Arguments after the image belong to the server. Values consumed by these options do not trigger `TLS_DISABLED` or `UNSAFE_CAPABILITY` as server flags. See [container permission comparisons](policy.md#how-changes-are-matched).

## Package advisories

These checks use the [bundled list of recognized packages](https://github.com/yamongsecurity/mcp-security-audit/blob/main/scanner/src/packages.ts). The names below describe the scanner's advisory list. It does not fetch current registry or maintenance information.

For registry requests, the scanner matches the package name and ecosystem. For example, `RETIRED` applies to `mcp-server-sqlite` on PyPI and does not apply to the npm package of the same name. See [launcher options and package names](supply-chain.md#two-sources-of-evidence).

| Rule | Trigger example | Change and recheck | Limit |
| --- | --- | --- | --- |
| `RETIRED` · HIGH | A configured package appears on the retired list, for example `@modelcontextprotocol/server-postgres`. | Select a reviewed, maintained replacement. Confirm the old declaration is gone. An unrelated package such as `@modelcontextprotocol/server-filesystem` does not match this advisory. | Pinning the same package leaves the advisory in place. Absence from the list provides no maintenance guarantee. |
| `UNMAINTAINED` · WARN | The local `@notionhq/notion-mcp-server` triggers a maintenance notice. | Evaluate a supported integration. An HTTPS-only declaration without the local launcher clears this advisory. | Does not assess a hosted service or verify its operator. |
| `BROWSER_SCOPE` · WARN | `@playwright/mcp` exposes browser functionality. A server without this package does not trigger this advisory. | Verify profile isolation and available tools. Expect this review reminder to remain even with `--isolated`. Remove `--no-sandbox` and check that the separate HIGH clears. | The scanner cannot observe browser sessions or determine the contents of a snapshot. |
| `RUNTIME_INSTALL` · WARN | `mcp-server-fetch` omits `--no-readability-js`. HTML processing may install dependencies on first use. | Add `--no-readability-js` if compatible with the use case and rescan. | Uses the known launch option. It cannot establish whether an installation actually occurred. |
