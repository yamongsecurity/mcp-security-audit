# Reports and GitHub Actions

[JSON v1](#json-v1) · [SARIF 2.1.0](#sarif-210) · [GitHub Actions](#github-actions) · [Package verification](#package-verification)

Run commands from the repository root. Each format uses the same inspection and exit codes. Reports go to standard output. The examples below use shell redirection to save them.

## JSON v1

```sh
node scanner/check-mcp-posture.mjs --path tests/fixtures/codex.toml --inventory --json > report.json
```

The [JSON Schema](../schemas/report-v1.json) describes a scan report, including the optional inventory and reports produced on input errors. `schemaVersion` is an integer independent of the npm version. Existing pre-versioned reports have no `schemaVersion` field.

- Check `schemaVersion === 1` before interpreting v1 data. Within v1, readers should ignore new fields, expect new rule IDs or error codes and avoid matching human-readable messages. Required field removal, incompatible types or new severity and coverage categories require a new report version.
- Interpret `coverage.status` and `counts` separately. For example, a partial scan can still find a HIGH issue. Review `coverage.empty`, `coverage.unsupported`, `coverage.limits` and `errors` before deciding a configuration passed. If you expect a specific number of servers, check `servers` as well.
- `--inventory` adds an `inventory` array with one entry per inspected declaration. Locations use file and server ordinals. They can change across scans.
- [`--supply-chain`](supply-chain.md) adds `supplyChain.snapshot` and `supplyChain.entries`. `coverage.status` describes configuration inspection. Consult the separate snapshot and per-source statuses for package coverage.
- `findings` can include recognized public package names and credential variable names. Review reports before sharing. Values are masked. The schema describes structure and cannot verify redaction.

| CLI exit | Scan output | CI interpretation |
| --- | --- | --- |
| `0` | No HIGH or input error | Check scope before passing. Even `NO_INPUTS` can exit 0. |
| `1` | At least one HIGH | Review findings and any coverage gaps. |
| `2` | At least one input error | Resolve the error. Findings from readable inputs remain available. |

A usage error also exits 2. It prints usage on standard error and leaves standard output empty. A missing or invalid report must fail the job.

## SARIF 2.1.0

```sh
node scanner/check-mcp-posture.mjs --path tests/fixtures/risky.json --sarif > report.sarif
```

This example intentionally exits 1. Use `--sarif` alone or with input, proxy and supply chain options. Combining it with `--json` or `--inventory` is a usage error.

| Scanner data | SARIF location |
| --- | --- |
| Rule and guidance | `runs[0].results[].ruleId` and `message.text`. The rule index references `tool.driver.rules`. |
| HIGH, WARN, INFO | `level` is `error`, `warning` or `note`, respectively. |
| Redacted configuration position | `locations[0].logicalLocations[0].fullyQualifiedName`, for example `Custom #1 mcpServers[1].args[2]`. |
| Versioned summary | `runs[0].properties` holds `schemaVersion`, `files`, `servers`, `counts`, `coverage` and the optional `supplyChain`. Advisory results also include `properties.advisory`. |
| Scan errors or gaps | `runs[0].invocations[0]` includes `exitCode`, `executionSuccessful` and `toolExecutionNotifications`. HIGH alone counts as successful execution. Input errors make execution unsuccessful. |

A report contains one run. There is one result per finding, even when multiple findings share a rule. The exporter leaves out physical paths, source snippets, aliases, environment keys and command lines. A consumer that requires physical locations may omit these results. In particular, [GitHub Code Scanning](https://docs.github.com/en/code-security/reference/code-scanning/sarif-files/sarif-support) needs repository file locations for annotations. This action uses a job summary and does not upload code scanning alerts.

The [OASIS SARIF 2.1.0 Errata 01 schema](https://docs.oasis-open.org/sarif/sarif/v2.1.0/errata01/os/schemas/sarif-schema-2.1.0.json) is the reference for the export. Its SHA-256 is `c3b4bb2d6093897483348925aaa73af03b3e3f4bd4ca38cef26dcb4212a2682e`. An offline JSON Schema draft-04 validator can use a local copy. The scanner never fetches the schema.

## GitHub Actions

The [composite action](https://github.com/yamongsecurity/mcp-security-audit/blob/main/action.yml) runs on Ubuntu with Bash, jq and Node.js 18+. Supply exactly one repository-relative `path` or `workspace`. The action does not search user settings. It fails if the scan exits nonzero or coverage is anything except `COMPLETE`. Review WARN and INFO in the job summary.

For a local action, copy `action.yml`, `LICENSE` and `scanner/check-mcp-posture.mjs` from a reviewed revision into `.github/actions/mcp-audit/`, keeping the `scanner/` directory. With a checked-in `.mcp.json`, add this workflow to `.github/workflows/mcp.yml`.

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
      - uses: ./.github/actions/mcp-audit
        id: audit
        with:
          path: .mcp.json
```

For the hosted action, replace the local `uses` line with `uses: yamongsecurity/mcp-security-audit@FULL_COMMIT_SHA`. Substitute the full 40-character SHA of a reviewed commit containing `action.yml`. Prefer a pinned action when scanning untrusted pull requests. Keep the workflow read-only and never give checked-out code secrets or write access.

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

The summary includes counts and up to 20 findings and 20 notifications. The job does not publish artifacts. The checkout and Node setup steps can use the network. The scan itself runs offline.

## Package verification

On Linux with Node.js 24, run `npm ci --ignore-scripts`, `npm run build`, `npm test` and `npm run verify:package`. The last command packs the local repository and installs the tarball with npm in offline mode using an empty cache. It checks the packaged JSON schema and compares the installed executable with a standalone copy on synthetic clean, HIGH and failed inputs. It never publishes the package.
