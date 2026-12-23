# Changelog

## Unreleased

- Default discovery now reports a blank client settings file as an empty server list and skips a blank file shared with other settings. Blank JSON and YAML files previously reported an input error (`INVALID_JSON` or `INVALID_ENTRY`) and exited 2, for example when a client had created a zero-length MCP file. Results are unchanged for prepared copies, llama.cpp paths set in the environment and files selected with `--path` or `--workspace`.

## 1.0.0-rc.2 · 2026-12-21

The second release candidate expands coverage from 11 to 111 client profiles and from 28 to 38 rules. Try it on approved settings before updating CI. New HIGH findings can change a scan to exit 1. Incomplete inputs can lead to exit 2.

### Upgrading and verifying downloads

- [Upgrade the scanner](docs/reporting.md#install-and-upgrade) and [refresh a baseline](docs/policy.md#upgrade-a-baseline) from approved settings. Completed comparisons now include a reminder in the text report because older v1 exports may omit permissions. Existing baseline and policy files, machine-readable reports and exit codes remain compatible. The [Action examples](docs/reporting.md#github-actions) now pin a revision that accepts client profiles.
- CI now generates a CycloneDX SBOM and checksums alongside the tested package. Maintainers can sign a verified `main` build. [Check the build and SBOM attestations](docs/reporting.md#verify-build-attestations) before installing it.

### Client discovery and input formats

- Expand to [111 client profiles](docs/clients.md). `--list-clients` distinguishes 90 profiles with product-specific paths (`auto`, including one conditional on the environment), 6 that use common project files (`shared`) and 15 that need a selected input (`export`). Use `--client ID --path FILE` or the GitHub Action's optional `client` input for one file. The inventory now attributes the Copilot CLI user file to GitHub Copilot CLI.
- Add `--client-info ID` to print static input guidance for one profile without scanning. `--list-clients` keeps its existing three-column output and client counts.
- Explain [which client settings need preparation](docs/clients.md#what-to-prepare) and how to scan a deployment file or private export.
- Scan custom servers from Chatbox Desktop settings and MCP driver files from QwenPaw’s default workspace. Both profiles still accept their previous JSON inputs. An existing copy and a native file count separately.
- Discover [saved inputs](docs/clients.md#prepared-exports) by profile ID under `.mcp-security-audit/clients/` in the home or project directory. Workspace scans only check project locations. A new `DISCOVERY_LIMIT` error reports oversized directory listings.
- Read additional JSON layouts, TOML tables and arrays, and bounded YAML. Preserve physical source locations for normalized fields in repository SARIF.
- Workspace scans now look for more project settings. Check the inventory before adopting a new baseline. Use the same client selection for both scans.
- Recognize GitHub Copilot CLI bare project maps as well as `mcpServers` in project `.mcp.json` and `.github/mcp.json` files, selected client files and prepared inputs. Keep the existing `mcpServers` form for the user configuration.
- Document how to select one MCP tool's JSON settings from Msty Studio 3.x, including HTTP settings that need manual preparation.
- Retire `--cherry-snapshot`, `--deepchat-snapshot` and `--chatwise-snapshot` from development builds. These options appeared between rc.1 and rc.2. The three client profiles continue to inspect selected MCP JSON. DeepChat JSON also checks `customHeaders`.
- Inspect [Flowise flow exports and Langflow JSON imports](docs/scanning.md#flowise-and-langflow). Flowise variable references no longer count as literal credentials. Registered Flowise server IDs and masked Langflow values report incomplete coverage and exit 2.
- Detect literal tokens and credentials referenced by headers in [RAGFlow JSON exports](docs/scanning.md#ragflow-and-weknora). The WeKnora profile also accepts a single remote `url` entry. Both profiles continue to use private JSON files.
- Discover [editor-managed VS Code profiles, Insiders and Continue MCP directories](docs/scanning.md#vs-code-and-continue). `CONTINUE_GLOBAL_DIR` selects the user directory. Check the expanded workspace inventory before comparing with older baselines.
- Check Continue YAML keys and request headers, Hugging Face Chat UI custom headers and Sim URL entries. Recognize [client-specific secret references](docs/rules.md#credentials) without resolving them.
- Discover [llama.cpp deployment files](docs/scanning.md#llamacpp-deployments-and-web-ui) when their paths are set in the scanner’s environment. Inspect llama.cpp Web UI exports and [Browser Use WebUI saves](docs/scanning.md#browser-use-webui-and-mcpo) directly with `--client`. Repository SARIF points to the field containing embedded JSON.

### Permissions, baselines and remediation

- [Shared action priorities](docs/reporting.md#shared-action-priorities) now show which settings to change first and which findings may remain. The CLI and GitHub job summary show up to five actions. JSON v1 and SARIF include the full list when available. Individual findings, policy decisions and exit codes stay the same.
- [Access guidance](docs/scanning.md#review-tool-and-host-access) now explains how tool filters, confirmation prompts, filesystem restrictions and container options affect the same server. Baseline findings identify controls to restore when several permissions expand together. Rule IDs, severity and exit codes stay the same.
- [New server findings](docs/policy.md#review-authentication-for-a-new-target) now identify which credentials to review for a direct MCP endpoint or bridge upstream. Transport fixes come first. OAuth settings and inbound listener keys receive separate guidance. The comparison, policy and report formats are unchanged.
- Apply [tool visibility before automatic approval](docs/scanning.md#tool-approval-settings) in Roo Code and honor each supported client's approval settings even when they grant nothing. The optional [inventory summary](docs/reporting.md#tool-permission-summary) separates blocked tools, automatic approvals, explicit prompts and client-dependent decisions. Review older v1 baselines before comparing these permissions.
- Check Qwen Code trust and Kiro MCP tool approvals, and apply each client's exclusions before reporting automatic approval. Track available MCP tool changes for Gemini CLI, Qwen Code and Kiro as a separate `MCP_TOOLS` permission in v1 baseline comparisons. Older baselines lack these restrictions.
- Check [Gemini CLI trust and Codex tool approvals](docs/scanning.md#tool-approval-settings) in scans and v1 baseline comparisons. Existing baselines can surface previously unrecorded approvals on the first comparison.
- Expand [combined risk explanations](docs/rules.md#combined-risk-context) from four to seven. Review automatically approved directory access, privileged launches of unpinned images and credentials on HTTPS bridges with certificate verification disabled. Existing cleartext and new-target findings now account for recognized bridge credentials. Adding context to a finding preserves its rule, severity and baseline identity.
- Explain [combined risks](docs/rules.md#combined-risk-context) on existing approval, unpinned launch, cleartext endpoint and new target findings. JSON and SARIF include an optional `riskContext` field. Counts, severity, CI exit codes and baseline identities stay the same.

### Credentials and network settings

- Check [Notion headers stored as JSON](docs/scanning.md#notion-headers-in-environment-values) for literal credentials. `REMOTE_SECRET` (HIGH) can change the exit code to 1. Malformed header settings report partial coverage and exit 2 while retaining other findings.
- Detect literal database passwords in server environment connection strings as `DB_PASSWORD` (HIGH), regardless of the variable name. Check OpenCode remote OAuth secrets and recognize its complete `{env:NAME}` and `{file:PATH}` references without reading referenced values.
- Fix false `REMOTE_SECRET` findings for [LibreChat OpenID and Microsoft Graph token references](docs/scanning.md#librechat-token-references) in MCP headers. A literal key in a later header now points to the correct line in repository SARIF.
- Report literal credentials in [OAuth authorization and token URLs](docs/scanning.md#oauth-endpoints) as `REMOTE_SECRET` (HIGH) and non-loopback HTTP endpoints in Gemini CLI and LibreChat as `INSECURE_REMOTE_URL` (HIGH), even when the MCP server URL uses HTTPS.
- Detect credentials in Gemini CLI OAuth settings and LibreChat OAuth/API-key settings, including `oauth_headers`. Recognize declared LibreChat `customUserVars` references in ordinary headers.
- Detect literal credentials in [split headers for `mcp-proxy`](docs/scanning.md#mcp-proxy-command-line-headers) across client profiles. Both `--headers` and `-H` can now trigger `ARG_SECRET` (HIGH).
- Check [Qwen Code OAuth settings](docs/scanning.md#oauth-endpoints) and [bridge credentials](docs/scanning.md#bridge-credentials). Plaintext credentials and insecure remote URLs can now produce HIGH findings. Malformed inline authentication JSON can make a scan incomplete. Compare additional bridge destinations in [baselines](docs/policy.md#how-changes-are-matched) and honor explicit Node proxy overrides.
- Report explicit all-interface listeners with `WILDCARD_BIND` (WARN). Recognize more TLS and proxy settings and avoid HTTP warnings for `localhost.` and IPv4 loopback addresses mapped to IPv6. Compare WebSocket and selected bridge destinations and listener access in v1 baselines. Review [first comparison warnings](docs/policy.md#how-changes-are-matched) after upgrading.

### Local access, launchers and containers

- [Home directory checks](docs/scanning.md#home-directories-in-local-and-ci-scans) now report WARN for possible home directories in arguments, scope variables and Docker or Podman host binds. Exact home matches and sensitive paths retain HIGH. A WARN alone leaves the CLI exit code at 0 and can affect policies that block warnings.
- Detect Git credential storage paths as `FILESYSTEM_SCOPE` or `DOCKER_PRIVILEGED`. Track filesystem-server read-only restrictions as `DIRECTORY` permissions in baseline comparisons. Older v1 baselines do not contain these restrictions.
- Detect recognized client-specific XDG references to Git credential paths as `FILESYSTEM_SCOPE` (HIGH) or Docker/Podman host mounts as `DOCKER_PRIVILEGED` (HIGH). Clarify browser storage and memory path guidance. Older OpenCode baselines may report a `DIRECTORY` comparison on first use. See [filesystem and sensitive asset checks](docs/scanning.md#xdg-git-credential-paths).
- Detect weakened Docker and Podman security profiles, host device and IPC access, selected added capabilities, Podman API socket mounts and environment forwarding. Ignore container option values when checking ordinary server flags. Track the new declared permissions in baseline comparisons.
- Recognize additional Docker and Podman launch forms and bind-mount read-only settings, including boolean mount values. Distinguish container options from arguments after the image. Check Deno `-W` and Bun inline programs and local entry files. Older baselines may report changed targets or grants. See [runtime and container options](docs/scanning.md#runtime-and-container-option-boundaries).
- Use the [last valid `--privileged` option](docs/scanning.md#runtime-and-container-option-boundaries) for Docker and Podman. Repeated flags produce at most one privilege warning. Canceling the only HIGH can change the exit code from 1 to 0. Review [older baselines](docs/policy.md#runtime-and-container-baselines) that captured an overridden grant.
- Report a direct HTTP(S) download piped into Python program input as `REMOTE_CODE_PIPE` (HIGH). This replaces `SHELL_WRAPPER` (WARN) and can change the default exit code from 0 to 1. Clarify [which launches require proxy settings](docs/scanning.md#proxy-checks) without changing proxy decisions.

### Package checks

- With `--supply-chain --lockfile`, an exact npm request can now lead to [advisories on its dependencies](docs/supply-chain.md#trace-an-npm-dependency). These `PACKAGE_ADVISORY` findings are WARN. They can affect CI policies that block warnings. Direct findings now explain which version to review first. JSON v1 and SARIF add optional dependency review details. The standalone scanner still runs offline without installing packages.
- Resolve [npm aliases and full Git commit pins](docs/supply-chain.md#npm-aliases-and-git-sources). A declared alias can now trigger existing package findings, including HIGH with `--supply-chain`. Separate package requests from the executable used for server-specific checks.
- Stop treating Python tool launcher version queries as package requests. This removes false Git access and advisory findings. Review [affected baselines](docs/policy.md) and the [updated supplement score](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/supplement#the-uvx-version-query).
- Parse selected npm (`npx`, `npm exec` / `npm x`) and uv launcher options before identifying package targets. Normalize recognized PyPI package names consistently for package-specific findings and inventory. This can correct findings and baseline identities for previously misparsed launch arguments.

### MCP tool definitions

- Inspect user-selected MCP `tools/list` JSON snapshots offline. Add four opt-in WARN rules for suspicious instruction patterns, duplicate tool names, sensitive schema fields mapped to HTTP headers and differences from a reviewed complete list. Snapshot findings do not establish effective permissions or malicious intent. The existing configuration baseline remains separate.
- [Tool definition comparisons](docs/scanning.md#review-tool-input-changes) now explain when an input looks like a credential, becomes required or maps to a new or different HTTP header. These details use the existing `TOOL_DEFINITION_CHANGE` warning without disclosing input or header names.
- Recognize more direct [requests to disclose credentials](docs/scanning.md#tool-list-snapshots) in five languages, including descriptions inside input and output schemas. The existing `TOOL_INSTRUCTION` warning retains WARN severity.
- Expand [tool-list instruction checks](docs/scanning.md#tool-list-snapshots) to selected Japanese, Simplified Chinese and Spanish patterns, distinguish supported negated and explanatory quoted mentions, and inspect nested schema-valued draft-07 `dependencies`. The existing review warning remains a pattern-based signal.

### Public benchmarks

- Add an offline [benchmark v2](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/v2) with 164 labeled cases, eight coverage controls and separate checks for combined risks and package identity. Preserve the original benchmark.
- Add a [63-case supplement](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/supplement) for sparsely sampled rules, combined risks and proxy scope. Keep prior labels fixed and report the updated v2 measurement separately.
- Add [benchmark v3](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/v3) with 100 synthetic cases and four partial scans to check finding locations, dependency evidence, tool changes and remediation priorities. Earlier scores remain separate.

## 1.0.0-rc.1 · 2026-12-17

First public release candidate for the offline scanner and GitHub Action. This preview is for evaluating configuration coverage, findings and CI integration before 1.0.0. The [GitHub release](https://github.com/yamongsecurity/mcp-security-audit/releases/tag/v1.0.0-rc.1) includes the standalone script and an offline package. No npm registry publication is planned for this candidate.

### Documentation and verification

- Add Korean, Japanese, Simplified Chinese and Spanish [user guides and rule references](docs/README.md) to the source tree and offline package. The CLI and machine-readable formats remain unchanged.

- Verify one standalone scanner and npm tarball across Linux, macOS and Windows. [Check candidate digests and compatibility](docs/reporting.md#package-verification) before using a CI build. Test saved v1 baselines and policy exceptions against a previous scanner revision.
- Add a [contribution guide](https://github.com/yamongsecurity/mcp-security-audit/blob/main/CONTRIBUTING.md) and separate public feedback from [private security reports](SECURITY.md).

- Publish a [reproducible scanner benchmark](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark) with separate regression and evaluation sets, masking and coverage checks, and optional CLI resource measurements. CI checks the recorded decisions.

### Comparison and CI

- Add optional redacted baseline comparison for newly declared servers and permission expansions, with policy severities and expiring change-specific exceptions. See the [baseline guide](docs/policy.md) and [report contract](docs/reporting.md#baseline-comparison).

- Add [opt-in GitHub annotations and Code Scanning uploads](docs/reporting.md#github-actions). Repository SARIF maps findings to relative file paths and source lines. The action uploads complete scans before enforcing the HIGH gate. Logical locations and local-only reporting remain the defaults.

- Add opt-in [offline package checks](docs/supply-chain.md) for selected npm and PyPI MCP launches. Compare declarations and an optional npm lockfile separately. Expose advisory provenance, expiration and evidence gaps in text, JSON v1, SARIF and the GitHub Action.

- Add `schemaVersion: 1` to JSON scan reports and ship a [JSON Schema](schemas/report-v1.json). All prior fields and CLI exit codes remain available.
- Add `--sarif` for redacted SARIF 2.1.0 reports. Keep findings, coverage gaps and execution failures separate.
- Provide a [GitHub Action](docs/reporting.md#github-actions) that requires complete coverage and no HIGH findings, with a job summary and a local SARIF file.
- Verify the offline npm installation against the standalone scanner and check the packaged JSON contract in CI.

### Detection and discovery

- Distinguish references from possible literals in credential reports. Secret flags can still expose expanded values in argv and retain HIGH severity. Recognize joined header arguments, count each token argument once and avoid duplicate database findings for HTTP URLs.
- Match complete credential query names and suffixes. Ignore unrelated parameters such as `author` and `design`. Account for drive letters and variable references in directory lists.
- Interpret Docker and Podman host options before the image, Deno permissions before the entry point and `-p` according to its launcher. Report the relevant argument index for TLS and capability flags.
- Apply the existing HIGH auto-approval criteria to camel-case and slash-separated tool names such as `writeFile`. These previously received WARN. Other nonempty tool lists still receive WARN.
- Add a [rule guide](docs/rules.md) with comparison examples, remediation and recheck guidance for the configuration checks.

- Add `--inventory` for a redacted list of all inspected servers, including those with no findings. Report declared versions and explicit enablement when available.
- Scan Codex user and project TOML settings, including static HTTP headers and OAuth client secrets. Bundle the TOML parser in the standalone script.
- Discover VS Code Copilot and Cline CLI settings. Ignore shared Claude Code settings without MCP lists during discovery.

- Report coverage separately from findings in text and JSON. Distinguish empty lists, no inputs, unrecognized configurations, incomplete scans and input failures. Preserve the existing exit codes for findings and input errors.
- Report workspace limits when they skip a subtree, distinguish files across workspace roots and count overlapping paths once. Treat whitespace-only launch targets as invalid entries.
- Build the standalone scanner from strict TypeScript. The checked-in script still runs with Node.js alone.

- Apply package and proxy checks through Unix `env` wrappers. Preserve the original argument indexes and report ambiguous commands as `ENV_WRAPPER`.
- Recognize macOS paths under `/private` for sensitive directories, the Docker socket and temporary executables.
- Warn about inline Node.js and Python code without printing or running it.
- Explain incomplete scans of symlinked editor settings and how to check the real file.

- Resolve linked scanner entry points before deciding whether to run the CLI.
- Report input errors by safe category and preserve findings from other readable files.
- Recognize Node package entry points, Python modules, `uv run`, and inline shell launch forms.
- Inspect `--option=value` filesystem scopes and distinguish script paths from data paths.
- Classify Playwright browser scope as a review warning that remains visible after configuration changes.

### Research and testing

- Compare both the 12-run offline fixture and 77-run live replay by run identity, route, and outcome.
- Add CI coverage for supported Node.js versions on Linux, macOS, and Windows.
- Retrieve the audited Debian tracing tools from content-addressed snapshot records with mirror fallback.
