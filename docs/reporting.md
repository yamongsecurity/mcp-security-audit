# Reports and GitHub Actions

[Documentation](README.md) · [JSON v1](#json-v1) · [Coverage](#coverage) · [Baseline comparison](#baseline-comparison) · [SARIF 2.1.0](#sarif-210) · [GitHub Actions](#github-actions) · [PR annotations](#pull-request-annotations) · [Code Scanning](#github-code-scanning) · [Package verification](#package-verification)

Run commands from the repository root. Sample inputs are in the source checkout. Each format uses the same inspection and exit codes. Reports go to standard output. The examples below use shell redirection to save them.

## JSON v1

```sh
node scanner/check-mcp-posture.mjs --path tests/fixtures/codex.toml --inventory --json > report.json
```

The [JSON Schema](../schemas/report-v1.json) describes a scan report, including the optional inventory and reports produced on input errors. `schemaVersion` is an integer independent of the npm version. Existing pre-versioned reports have no `schemaVersion` field.

- Check `schemaVersion === 1` before interpreting v1 data. Within v1, readers should ignore new fields, expect new rule IDs or error codes and avoid matching human-readable messages. Required field removal, incompatible types or new severity and coverage categories require a new report version.
- Interpret `coverage.status` and `counts` separately. For example, a partial scan can still find a HIGH issue. Review `coverage.empty`, `coverage.unsupported`, `coverage.limits` and `errors` before deciding a configuration passed. If you expect a specific number of servers, check `servers` as well.
- `--inventory` adds an `inventory` array with one entry per inspected declaration. Locations use file and server ordinals. They can change across scans.
- [`--supply-chain`](supply-chain.md) adds `supplyChain.snapshot` and `supplyChain.entries`. `coverage.status` describes configuration inspection. Consult the separate snapshot and per-source statuses for package coverage. With an npm lockfile, check [`dependencyReview.status`](supply-chain.md#trace-an-npm-dependency) on each applicable entry. Transitive findings include `dependencyPath`, an array with the public request, one-based field positions and the affected public package.
- [`--tools-list`](#tool-list-reports) selects a separate offline review of saved tool definitions. Check `toolLists.tools` for its scope.
- `findings` can include recognized public package names and credential variable names. Review reports before sharing. Values are masked. The schema describes structure and cannot verify redaction.
- A finding may include the optional `riskContext` string for [combined risks](rules.md#combined-risk-context) within one declaration. It adds explanatory context without changing rule IDs or counts. SARIF may expose the same value in `result.properties.riskContext`. Consumers should keep the parent finding when they encounter an unfamiliar context code and ignore unknown optional fields.

| CLI exit | Scan output | CI interpretation |
| --- | --- | --- |
| `0` | No HIGH or input error | Check scope before passing. Even `NO_INPUTS` can exit 0. |
| `1` | At least one HIGH | Review findings and any coverage gaps. |
| `2` | At least one input error | Resolve the error. Findings from readable inputs remain available. |

A usage error also exits 2. It prints usage on standard error and leaves standard output empty. A missing or invalid report must fail the job.

### Tool permission summary

For [recognized tool policies](scanning.md#tool-approval-settings), `--inventory` can show a `toolPolicy` summary for each server. It is present when the scanner recognizes explicit, usable policy fields for Codex, Gemini CLI, Qwen Code, Kiro or Roo Code. A missing summary leaves those permissions unknown.

The scanner counts each distinct tool name in the declaration once, after applying visibility filters and then approval settings. It omits the names. The counts also cover declarations for disabled servers. Check `enabled` separately and verify the actual server, workspace trust and global settings before relying on a prompt.

| `named` count | `otherTools` value | Meaning |
| --- | --- | --- |
| `blocked` | `BLOCKED` | A deny rule or an allowlist excludes the tool. Approval settings cannot restore access. |
| `autoApprove` | `AUTO_APPROVE` | The declaration can skip confirmation if the client permits it. |
| `prompt` | `PROMPT` | The Codex configuration explicitly requests confirmation. |
| `clientPolicy` | `CLIENT_POLICY` | Other client policy or tool metadata determines confirmation. This includes Codex `auto` and `writes`. |

For example, a Roo Code server with `"alwaysAllow": ["read", "write"]` and `"disabledTools": ["write"]` has one blocked name and one potential automatic approval. Unnamed tools follow the client policy. A wildcard in an approval list sets the default for unnamed tools without contributing a name to the counts.

```json
{
  "toolPolicy": {
    "otherTools": "CLIENT_POLICY",
    "named": { "blocked": 1, "autoApprove": 1, "prompt": 0, "clientPolicy": 0 }
  }
}
```

### Coverage

Compare the report from this hardened example with the [quickstart](../README.md#quickstart).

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

**Check coverage and severity independently.** The [quickstart example](../README.md#quickstart) also reports `COMPLETE` and exits with code `1`. If CI expects to inspect servers, require `coverage.status` to be `COMPLETE` and check the expected file and server counts.

| `coverage.status` | What the scanner observed |
| --- | --- |
| `COMPLETE` | At least one server inspected, with no reported gaps in the selected scope. |
| `NO_SERVERS` | Recognized MCP lists were empty. Default discovery also counts a client file with no content as an empty list. |
| `NO_INPUTS` | Discovery found no applicable inputs. Discovery ignores shared settings without MCP entries. |
| `UNSUPPORTED` | Parsed configurations contained no recognized MCP lists. For example, try `--path package.json`. |
| `PARTIAL` | A workspace limit omitted a subtree, or some recognized inputs were usable alongside unsupported or failed inputs. Review retained findings. |
| `ERROR` | Input errors prevented inspection of any valid list. A missing explicit file or malformed JSON, TOML or YAML produces this status when scanned alone. |

`coverage.empty` and `coverage.unsupported` contain file labels. `coverage.limits` lists workspace labels and `DEPTH_LIMIT` or `DIRECTORY_LIMIT` codes. Workspace and file numbers start at 1. Files with the same resolved path are counted once. See `errors` for invalid entries, read failures and [unresolved Flowise server IDs or masked Langflow values](scanning.md#flowise-and-langflow). Invalid CLI arguments produce a usage error before scanning.

> [!IMPORTANT]
> **Empty or incomplete scans can exit with code 0.** Unrecognized configurations and workspace limits alone do not change the exit code.

### Tool list reports

```sh
node scanner/check-mcp-posture.mjs --tools-list tests/fixtures/tools-list.json --json
```

For [saved tool lists](scanning.md#tool-list-snapshots), `files` counts usable current lists, including empty lists. `servers` is always zero because the scan reads no configuration declarations. `toolLists.tools` counts inspected current definitions, including repeated names. The previous list contributes to none of these counts. In SARIF, the same summary appears under `runs[0].properties`.

| Result | Interpretation |
| --- | --- |
| `COMPLETE` | All selected lists were inspected. A complete empty list is valid. Check the tool count before passing a job. |
| `PARTIAL` | Some current input was usable. A page, invalid entry, unreadable file or ambiguous comparison prevented full inspection. |
| `ERROR` | No current list was usable. |

The four tool rules use WARN. Input errors exit 2 and preserve warnings from usable current entries. When comparing, `toolLists.comparison.status` is `COMPARED` with `added`, `changed` and `removed` counts, or `INCOMPLETE` with no counts. Duplicate names within either list prevent comparison. The scanner checks definitions as parsed JSON, without fetching references or validating the entire JSON Schema dialect. Duplicate JSON object keys, non-finite numbers and integers outside the JavaScript safe range are input errors.

Each added, changed or removed tool produces one `TOOL_DEFINITION_CHANGE` finding. Its message summarizes each [input change](scanning.md#review-tool-input-changes) category once, even if several fields changed. The message omits tool, property and header names. Use the rule ID and comparison counts for automation. The wording can change.

Locations use one-based file and tool positions, for example `List #2 tools[1].inputSchema`. One representative match per instruction or header rule is reported for each tool. Removed tools point into the previous list. Repository SARIF includes relative filenames and lines for both current and previous inputs. Keep private snapshots outside published repositories and reports.

## Shared action priorities

When at least two findings point to a shared action, the scanner suggests what to change first. It uses evidence from one declaration or tool. Separate servers, files and package requests stay separate even if their names match. A single HIGH still deserves review even if it has no shared action.

For example, consider this configuration.

```json
{
  "servers": {
    "files": {
      "command": "npx",
      "args": ["@modelcontextprotocol/server-filesystem", "/", "~/.ssh"],
      "autoApprove": ["read_file"]
    }
  }
}
```

The first action is `NARROW_ROOTS`. Replacing the two broad or sensitive roots with a dedicated directory addresses findings 1 and 2. The tool can still read that directory without confirmation, and the package version can still change. Review automatic approval and pin the version separately. Then run the scan again.

| Action | Evidence and first change |
| --- | --- |
| `NARROW_ROOTS` | Narrow the filesystem server's reported roots. Check related tool approvals and writable unpinned launches separately. |
| `SECURE_URL` | Switch the credentialed endpoint to HTTPS or WSS. Remove any credential embedded in that URL. A literal header or argument still needs separate attention. |
| `VERIFY_TLS` | Restore certificate verification on the identified HTTPS bridge. Check the credential source and any newly observed recipient separately. |
| `PIN_IMAGE` | Pin a reviewed image digest. Privileged mode and sensitive writable host mounts still need their own restrictions. |
| `LIMIT_DENO_WRITE` | Restrict broad Deno permissions. Pin the launch target as well. |
| `UPDATE_REQUEST` | Review multiple advisories against one requested version. Refresh affected lock entries separately. |
| `UPDATE_LOCK` | Check multiple lock-only matches on one selected package. Verify what runs before updating the lockfile. |
| `UPDATE_DEPENDENCY` | Review the parent requirement for multiple advisories on the same traced dependency. |
| `REVIEW_HEADER` | Review the reported credential input whose HTTP header mapping was added or redirected. Review other changes to the tool separately. |

The scanner ranks actions by the number of directly addressed HIGH findings, then all directly addressed findings, then related findings. Ties follow the first direct finding in report order. This is a way to plan a review. A static scan cannot measure the likelihood of harm or confirm that a change resolved a finding.

The CLI and GitHub job summary show up to five actions. JSON v1 exposes the full ordered list as `priorities`. SARIF uses `runs[0].properties.priorities`. Both omit the field when no action qualifies.

- `action` identifies the recommendation. `message` explains the change, and `location` points to the first directly addressed finding.
- `addresses` lists findings the action targets directly. `related` lists findings that may remain after the change. Both arrays use **one-based positions** in this report's `findings` or SARIF `results`. For the example above, they are `[1, 2]` and `[3, 4]`. Resolve positions before filtering or reordering the report.
- Only reported findings count. An applied policy exception or an unavailable comparison contributes no links. Partial scans can show priorities for observed findings. Check coverage before drawing conclusions.
- Priorities do not add alerts, change severity or locations, affect exit codes, or enter the baseline. Consumers can ignore unfamiliar actions and still process individual findings.

## Baseline comparison

Use [`--emit-baseline`](policy.md#create-and-compare-a-baseline) with one explicit input. It prints a private baseline on stdout and exits 0 on success. HIGH findings still produce a baseline, a warning on stderr and exit 1. Input and usage errors exit 2 with empty stdout.

Add `--baseline FILE` and optionally `--policy FILE` to a later scan. The JSON `comparison` object contains the following fields.

| Field | Meaning |
| --- | --- |
| `status` | `COMPARED` after a complete comparison. `INCOMPLETE` indicates an input or coverage problem and exits 2. Counts are unusable in this state. |
| `added`, `expanded`, `removed`, `ambiguous` | Counts of affected declarations before exceptions. Removals refer to the one-based position in the saved baseline. |
| `exceptionsApplied`, `exceptionsExpired` | Counts of applied exceptions and all expired policy entries. |
| `changes` | Rule, logical location, permission categories and, for eligible changes, a `changeId` and any applied exception index. |
| `exceptions` | One-based policy index, rule, expiry and `APPLIED`, `EXPIRED` or `UNUSED` status. Reasons stay in the policy file. |

SARIF keeps the status and counts in `runs[0].properties.comparison`. The action summary displays the same aggregates. Active findings retain their usual locations. Both outputs omit the two detail arrays, including change IDs and exception details.

The CLI prints an [upgrade reminder](policy.md#upgrade-a-baseline) after a completed text comparison. A v1 baseline cannot identify the scanner revision that created it. This is general guidance and does not affect the findings, JSON, SARIF or exit code.

## SARIF 2.1.0

```sh
node scanner/check-mcp-posture.mjs --path tests/fixtures/risky.json --sarif > report.sarif
```

This example intentionally exits 1. Use `--sarif` alone or with input, proxy, comparison and supply chain options. Combining it with `--json` or `--inventory` is a usage error.

| Scanner data | SARIF location |
| --- | --- |
| Rule and guidance | `runs[0].results[].ruleId` and `message.text`. The rule index references `tool.driver.rules`. |
| HIGH, WARN, INFO | `level` is `error`, `warning` or `note`, respectively. |
| Redacted configuration position | `locations[0].logicalLocations[0].fullyQualifiedName`, for example `Custom #1 mcpServers[1].args[2]`. |
| Versioned summary | `runs[0].properties` holds `schemaVersion`, `files`, `servers`, `counts`, `coverage` and optional `supplyChain` and `comparison` data. Advisory results also include `properties.advisory`. |
| Scan errors or gaps | `runs[0].invocations[0]` includes `exitCode`, `executionSuccessful` and `toolExecutionNotifications`. HIGH alone counts as successful execution. Input errors make execution unsuccessful. |

A report contains one run. There is one result per finding, even when multiple findings share a rule. By default the exporter leaves out physical paths. All modes omit source snippets, server aliases, environment keys and command lines. Consumers that require file locations may omit logical-only results.

The [OASIS SARIF 2.1.0 Errata 01 schema](https://docs.oasis-open.org/sarif/sarif/v2.1.0/errata01/os/schemas/sarif-schema-2.1.0.json) is the reference for the export. Its SHA-256 is `c3b4bb2d6093897483348925aaa73af03b3e3f4bd4ca38cef26dcb4212a2682e`. An offline JSON Schema draft-04 validator can use a local copy. The scanner never fetches the schema.

### Repository locations

```sh
node scanner/check-mcp-posture.mjs --path tests/fixtures/annotations.jsonc --sarif --repository-root .
```

The example reports `tests/fixtures/annotations.jsonc` at line 8. `--repository-root DIR` requires `--sarif` and an explicit `--path`, `--workspace` or `--tools-list`. Resolve arguments from the current directory. The root bounds every selected input, including previous tool lists, baselines, policies and npm lockfiles. Use a project directory on local storage and review filenames before sharing. This mode does not invoke Git or check whether files are tracked.

- `physicalLocation.artifactLocation.uri` is a percent-encoded relative file URI. `physicalLocation.region.startLine` starts at 1. Logical locations remain available. No absolute checkout path is included.
- The scanner uses the source of the selected setting or argument. A missing safeguard points to its containing declaration. An aggregate finding can point to a representative entry. A lockfile-only match points to the lockfile version. If both sources match, the launch declaration takes priority. For a transitive match, `result.properties.dependencyPath` gives the chain and the location points to the affected dependency’s version in the lockfile.
- [GitHub SARIF support](https://docs.github.com/en/code-security/reference/code-scanning/sarif-files/sarif-support) attaches security severity to a rule. In this mode the rule ID includes the advisory ID when present and ends with `/HIGH`, `/WARN` or `/INFO`. `result.properties.rule` preserves the original ID. HIGH and WARN map to the GitHub high and medium thresholds (7.0 and 4.0). These are display categories. They do not estimate CVSS scores. INFO remains a note.
- The root cannot be a filesystem root. The scanner rejects paths outside it, Git metadata paths, backslashes in path components, colons and control characters. The usual local file limits apply. Location indexing supports 64 levels of JSON nesting and up to 300,000 indexed fields or items per file. Input errors exit 2.

## GitHub Actions

The [composite action](https://github.com/yamongsecurity/mcp-security-audit/blob/main/action.yml) runs on Ubuntu with Bash, jq and Node.js 18+. Supply exactly one repository-relative `path` or `workspace`. The action does not search user settings. It requires a zero scanner exit code and `COMPLETE` coverage. A project with no MCP servers also fails the action gate. Review WARN and INFO in the job summary.

To compare changes, add repository-relative `baseline` and optional `policy` inputs. `policy` requires `baseline`. The action requires comparison status `COMPARED`. Its existing coverage gate also rejects an empty server inventory (`NO_SERVERS`). Ensure trusted workflow logic supplies baseline and policy contents that an untrusted pull request cannot modify. See [safe CI use](policy.md#use-in-ci-safely).

With a checked-in `.mcp.json`, add the workflow below to `.github/workflows/mcp.yml`. This example pins a reviewed commit with the same action and scanner as rc.2. To pin the release itself, use the full commit SHA from [release verification](#verify-a-github-release). Review each new revision before updating the pin. Keep the scanner revision stable across pull request and default branch runs so they use the same rules.

```yaml
name: MCP configuration
on: [push, pull_request]
permissions:
  contents: read
jobs:
  scan:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: 24
          package-manager-cache: false
      - uses: yamongsecurity/mcp-security-audit@520ed92f469d1c54fc3b3f5fbfff56c5c1394f77
        id: audit
        with:
          path: .mcp.json
```

Keep the workflow read-only and never give untrusted code secrets or write access. For trusted checkouts you can also vendor `action.yml`, `LICENSE` and `scanner/check-mcp-posture.mjs` from a reviewed revision under `.github/actions/mcp-audit/`, keeping the `scanner/` directory. Use `uses: ./.github/actions/mcp-audit` only when the checked-out code is trusted.

For a client-specific file, pass its repository-relative path and profile ID. This step selects the OpenCode layout. The pinned revision supports `client`. The action at `v1.0.0-rc.1` predates this input.

```yaml
- uses: yamongsecurity/mcp-security-audit@520ed92f469d1c54fc3b3f5fbfff56c5c1394f77
  with:
    path: opencode.jsonc
    client: opencode
```

Use an ID from the [catalog](clients.md). The `client` input requires `path` and cannot be combined with `workspace`. Keep the same profile when [creating or replacing the baseline](policy.md#upgrade-a-baseline) and comparing it. Switching profiles can make the same server appear as a removal and an addition.

To discover project settings, replace `path: .mcp.json` with `workspace: .`. Workspace discovery is bounded. A skipped subtree can make coverage partial. Choose smaller roots if necessary.

For the optional [supply chain check](supply-chain.md), use these inputs with the scan step. Omit `lockfile` for declaration-only checks or for `workspace` scans.

```yaml
with:
  path: .mcp.json
  supply-chain: 'true'
  lockfile: package-lock.json
```

The summary includes the snapshot status, review date and number of entries with a match or a current non-match in either source. Enabling this input requires a `FRESH` snapshot for the action to pass. Individual packages can still be unassessed. For stricter policies, inspect `runs[0].properties.supplyChain` in the SARIF file.

| Step output | Meaning |
| --- | --- |
| `steps.audit.outputs.coverage` | The scanner's coverage status |
| `steps.audit.outputs.exit-code` | The CLI exit code before the action applies its stricter coverage check |
| `steps.audit.outputs.sarif-file` | Path to the redacted report in runner temporary storage for later steps in the same job |
| `steps.audit.outputs.sarif-id` | GitHub upload ID when `upload-sarif` succeeds |

The summary includes counts, up to five [shared actions](#shared-action-priorities), 20 findings and 20 notifications. Checkout, action setup and reporting can use the network. The scan itself runs offline. The action publishes no workflow artifacts.

### Pull request annotations

Add `annotations: 'true'` to the scan step above. Use a pinned action for pull requests so a contributor cannot change the scanner that reviews the patch.

```yaml
- uses: yamongsecurity/mcp-security-audit@520ed92f469d1c54fc3b3f5fbfff56c5c1394f77
  with:
    path: .mcp.json
    annotations: 'true'
```

With a read-only checkout the action emits up to ten [workflow annotations](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands#setting-a-warning-message), prioritizing errors, then warnings, then notices. GitHub controls which annotations appear in the pull request diff. Review the job summary and report for findings outside changed lines. This input alone never uploads a SARIF file.

### GitHub Code Scanning

Use a separate trusted job for [SARIF uploads](https://docs.github.com/en/code-security/how-tos/find-and-fix-code-vulnerabilities/integrate-with-existing-tools/upload-sarif-file). This example runs on pushes to the default branch. It works alongside a read-only PR job. Keep the write permission scoped to the upload job. Never use `pull_request_target` to check out and run untrusted code.

```yaml
name: MCP Code Scanning
on:
  push:
    branches: [main]
permissions: {}
jobs:
  scan:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      contents: read
      security-events: write
      # Add actions: read for a private repository.
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: yamongsecurity/mcp-security-audit@520ed92f469d1c54fc3b3f5fbfff56c5c1394f77
        id: audit
        with:
          path: .mcp.json
          upload-sarif: 'true'
          category: mcp-project
```

Review the pinned action and use the path of your own MCP configuration. Code Scanning is available for public GitHub.com repositories. Eligible private and internal repositories need GitHub Code Security enabled. The action uses the built-in token and the pinned GitHub SARIF uploader. It waits for GitHub to process the analysis. Find alerts under **Security → Code scanning**. These alerts are separate from Dependabot and published security advisories.

| Result | Upload behavior when enabled |
| --- | --- |
| Complete scan with HIGH | Upload first, then fail the job. |
| Complete scan without HIGH | Upload even with zero findings so GitHub can close resolved alerts. |
| Input error, incomplete coverage or expired requested advisory data | Fail before uploading. The previous analysis remains in GitHub. |
| Upload rejected or missing upload ID | Fail the job. Check repository eligibility and token permissions. |

The default `category` is `mcp-security-audit`. Use a stable, unique category for each independent configuration scope. Use 1–64 ASCII letters, digits, dots, underscores or hyphens. Reusing one category for unrelated scans can replace earlier results. Keep the scan scope and flags consistent. Configuration coverage alone cannot guarantee full advisory coverage.

Both inputs are independent and default to `'false'`. Either enables [repository locations](#repository-locations). GitHub can display committed source around a finding and calculate fingerprints from it. Use only files intended to be visible in the repository. If you enable uploads for trusted pull requests, [GitHub can annotate new alerts in the diff](https://docs.github.com/en/code-security/how-tos/manage-security-alerts/manage-code-scanning-alerts/triage-alerts-in-pull-requests) independently of workflow annotations.

Maintainers can run the CI workflow manually on a disposable branch with `verify-upload` selected. That job uses a synthetic fixture and the `mcp-security-audit-verification` category. Regular pushes and pull requests never run the upload job.

## Package verification

### Install and upgrade

Use a [supported Node.js LTS](https://nodejs.org/en/about/previous-releases) such as 24. The scanner runs on Node.js 18 or newer. The project distributes pre-releases through [GitHub Releases](https://github.com/yamongsecurity/mcp-security-audit/releases). It does not publish a package to the npm registry.

| Choose a method | First run |
| --- | --- |
| Standalone script | [Verify the script and license](#verify-a-github-release) in a new directory. Run `node check-mcp-posture.mjs --help`. Keep the license alongside the file. |
| Repository checkout | Follow the [quickstart](../README.md#quickstart) to try the source examples. The built script is included. You can run `node scanner/check-mcp-posture.mjs --list-clients` without installing dependencies. |
| Local npm command | Use a verified release tarball to install the launcher, schemas and guides. See the commands below. |
| GitHub Actions | [Pin the scanner by full commit SHA](#github-actions) in your workflow. Review any baseline with that same revision. |

**Local npm installation.** Start in a new directory named `mcp-audit-cli` containing only the [verified](#verify-a-github-release) tarball. Use the exact file you downloaded. The example below installs rc.2 from disk.

```sh
npm init -y
npm install --offline --ignore-scripts --no-audit --no-fund ./yamongsecurity-mcp-security-audit-1.0.0-rc.2.tgz
./node_modules/.bin/check-mcp-posture --help
```

On Windows, run `.\node_modules\.bin\check-mcp-posture.cmd --help` for the last step. Run the installed launcher from the project you want to scan or pass an explicit `--path`. Keep the tarball with the installation for [offline reinstalls](https://docs.npmjs.com/cli/v11/commands/npm-ci/) using `npm ci --offline --ignore-scripts --no-audit --no-fund` in this dedicated directory.

**Upgrading from rc.1.** Keep the previous installation until the following checks pass.

1. Verify the replacement in its own directory. Identify a release by its tag and verified assets, or a [CI build](#check-a-build) by commit and digest. Development builds can share a release version and filename. Replacing a tarball under the old lockfile can cause `EINTEGRITY`. For npm, [install the new local file](https://docs.npmjs.com/cli/v11/commands/npm-install/) with its actual filename and keep the resulting lockfile with that installation.
2. Scan a trusted example with both versions using the same inputs. Check coverage, server counts, findings and exit codes. For example, a literal Notion authorization header in `OPENAPI_MCP_HEADERS` can now trigger HIGH and exit 1. Malformed header JSON can yield `PARTIAL` and exit 2. An empty scan can still exit 0.
3. If you compare permissions, [refresh the baseline and review exceptions](policy.md#upgrade-a-baseline) before switching. Update the script path, launcher or Action pin only after review. To roll back, switch back to the previous installation and its matching baseline and policy.

### Verify a GitHub release

Select `v1.0.0-rc.2` on [GitHub Releases](https://github.com/yamongsecurity/mcp-security-audit/releases). Try the scanner on a test project and [report issues with a synthetic example](https://github.com/yamongsecurity/mcp-security-audit/issues/new?template=scanner-feedback.yml). Start in an empty directory. Choose the script or the local npm package below.

Before running the file, use a recent GitHub CLI with [release verification](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/verify-release-integrity). Run each step only if the previous one succeeds. GitHub verification requires a connection. The scanner itself works offline.

```sh
gh release verify v1.0.0-rc.2 --repo yamongsecurity/mcp-security-audit
gh release download v1.0.0-rc.2 --repo yamongsecurity/mcp-security-audit --pattern check-mcp-posture.mjs --pattern LICENSE
gh release verify-asset v1.0.0-rc.2 check-mcp-posture.mjs --repo yamongsecurity/mcp-security-audit
gh release verify-asset v1.0.0-rc.2 LICENSE --repo yamongsecurity/mcp-security-audit
```

For the [local npm installation](#install-and-upgrade), download the release tarball and verify the release and this asset before installing it.

```sh
gh release verify v1.0.0-rc.2 --repo yamongsecurity/mcp-security-audit
gh release download v1.0.0-rc.2 --repo yamongsecurity/mcp-security-audit --pattern yamongsecurity-mcp-security-audit-1.0.0-rc.2.tgz
gh release verify-asset v1.0.0-rc.2 yamongsecurity-mcp-security-audit-1.0.0-rc.2.tgz --repo yamongsecurity/mcp-security-audit
```

GitHub's release attestation binds the tag, commit and uploaded assets. Use `verify-asset` for each download you plan to use. To transfer the full set offline, verify `SHA256SUMS` before transferring it through a trusted channel. Run `sha256sum -c SHA256SUMS` on Linux or `shasum -a 256 -c SHA256SUMS` on macOS in the directory with all listed files. The automatically generated source archives are separate from the uploaded files.

The `.tgz` contains the npm command, schemas, guides and license. `sbom.cdx.json` lists the scanner and bundled components. `candidate.json` records the CI build identity and the digests of the tarball and script. To repeat the [package check](#check-a-build), use the source revision from that manifest. Put only the tarball, script and manifest in the candidate directory. Use the validated SHA-256 for `candidate.json` from `SHA256SUMS`.

### Compatibility

| Surface | What CI checks |
| --- | --- |
| Standalone scanner and local npm install | Linux, macOS and Windows on Node.js 18, 22, 24 and 26. Each job uses the same two files and runs the installed command, including the Windows `.cmd` launcher. |
| CLI and reports | Exit codes 0, 1 and 2, [JSON v1](#json-v1) with and without inventory, and [SARIF 2.1.0](#sarif-210) with logical and repository locations. Input errors, policy changes and offline package evidence are included. |
| Saved data | [Baseline and policy v1](policy.md) have independent format versions. Synthetic data from [commit 6fb969f](https://github.com/yamongsecurity/mcp-security-audit/commit/6fb969ff3c63022d731e15f290b05fdb1d319552) checks that a saved exception still matches the original change and excludes a different grant. |

The matrix samples Node.js majors on hosted runners. It does not test every minor version, architecture, global npm installation or shell. The [GitHub Action](#github-actions) has its own Ubuntu requirements. The Docker replay is a separate Linux experiment.

Integrate through the documented CLI and versioned formats. Human-readable text, generated JavaScript internals, rule coverage and advisory data can change. Reject unknown format versions. If a baseline must be regenerated, review the new comparison and reapprove any exceptions because change IDs depend on its salt.

### Check a build

Use a trusted checkout of the exact revision. From the repository root, `npm run verify:package` packs and tests your working copy after you install the locked development tools. To also save a candidate, use a clean checkout and a new output directory.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm run verify:package -- --output ../mcp-candidate
```

The build checks npm's SHA-512 integrity value, the file list, installed contents and three packaged JSON schemas. It writes the standalone script, the tarball and `candidate.json`. The manifest records the Git revision, package identity, Node.js and npm versions and SHA-256 of both files.

To recheck a downloaded candidate, get the `candidate.json SHA-256` value from the trusted CI `package` job for that commit. CI retains the `mcp-candidate-<attempt>` artifact for seven days. Extract it into an empty directory and replace `SHA256_FROM_BUILD` below with the 64-character value. The verifier needs Git, Node.js and npm. It works without development packages. Use a writable temporary directory that permits execution of the npm launcher. On Linux and macOS, set `TMPDIR` to a suitable directory if the default uses `noexec`.

```sh
npm run verify:package -- --candidate ../mcp-candidate SHA256_FROM_BUILD
```

The verifier checks the manifest digest, revision and both file hashes before installing. It uses a temporary directory, a fresh npm cache, offline mode and disabled install scripts. It compares the installed `check-mcp-posture` command with `node check-mcp-posture.mjs` on synthetic inputs and removes the temporary install.

The verifier runs code from the candidate. Only use a reviewed revision and a build you trust. A checksum obtained alongside an untrusted download cannot establish who built it.

### Verify build attestations

For a manually attested `main` build, find the successful **attest** job in the [CI run](https://github.com/yamongsecurity/mcp-security-audit/actions). Download `mcp-candidate-<attempt>` and `mcp-evidence-<attempt>` from that run. Extract both into one empty directory. The second archive contains `LICENSE`, `SHA256SUMS` and a CycloneDX 1.6 software bill of materials (`sbom.cdx.json`). It identifies libraries included in the bundle and the selected advisory data. Node.js, build tools and the separate research harness are outside its scope.

Use a recent [GitHub CLI](https://cli.github.com/manual/gh_attestation_verify) with network access. Set `revision` to the full commit SHA you reviewed on GitHub. First authenticate the checksums against the expected workflow and revision, then verify the five listed files. Stop if any command fails. On macOS use `shasum -a 256 -c SHA256SUMS`.

```sh
repo=yamongsecurity/mcp-security-audit
revision=REVIEWED_40_CHARACTER_COMMIT_SHA
gh attestation verify SHA256SUMS --repo "$repo" \
  --signer-workflow "$repo/.github/workflows/ci.yml" \
  --source-ref refs/heads/main --source-digest "$revision"
sha256sum -c SHA256SUMS
gh attestation verify check-mcp-posture.mjs --repo "$repo" \
  --signer-workflow "$repo/.github/workflows/ci.yml" \
  --source-ref refs/heads/main --source-digest "$revision" \
  --predicate-type https://cyclonedx.org/bom
```

The last command verifies the signed SBOM for the script. Repeat it with the tarball filename for an npm installation. Regular push and pull request builds skip signing. A build attestation makes no claim about release status. For a GitHub download, [verify the release and its assets](#verify-a-github-release) first. With rc.2, you can also check build attestations using the six release assets and the commit SHA shown by `gh release verify`. For rc.1, only release verification applies.
