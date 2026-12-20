# Baselines and change policy

[Documentation](README.md) · [Quickstart](../README.md#quickstart) · [Comparison reports](reporting.md#baseline-comparison)

Baselines help teams review changes to MCP server declarations and selected permissions over time. They supplement the scanner's existing findings. They do not attest to runtime behavior or replace review of a configuration.

## Create and compare a baseline

Create a baseline from exactly one explicit file or workspace. The JSON is emitted on standard output so the caller can decide where to store it. **Already have a baseline?** [Stage an upgrade separately](#upgrade-a-baseline) to preserve the previous file and its policy.

```sh
umask 077
tmp=$(mktemp .mcp-baseline.json.XXXXXX) || exit 2
if node scanner/check-mcp-posture.mjs --path .mcp.json --emit-baseline > "$tmp"; then
  mv "$tmp" .mcp-baseline.json
else
  status=$?
  rm -f "$tmp"
  exit "$status"
fi
```

The temporary file is created in the destination directory so the final rename stays on one filesystem. The strict umask limits access, and the baseline replaces the destination only after generation succeeds. Exit 1 means HIGH findings were present. Review them before deciding whether to retain that baseline.

Use a trusted baseline with a later scan.

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --baseline .mcp-baseline.json --json
```

The [baseline v1 schema](../schemas/baseline-v1.json) defines the format. Each export creates a fresh random salt. The baseline contains the salt, SHA-256 hashes of selected targets and grants, and a few flags. It omits aliases and raw configuration strings. Anyone with the file can test guesses for predictable values offline. Keep baselines and reports with change IDs private.

Use `--path` for one file, including a copy with a different filename. Use `--workspace` for one project tree. Comparing across these two modes is an error. Complete scans and recognized empty lists (`NO_SERVERS`) can be compared. Missing inputs, unsupported lists, invalid entries and incomplete discovery stop the comparison with exit 2. An empty directory cannot prove that every server was removed.

## Upgrade a baseline

**Keep the old scanner, baseline and policy together until you have checked their replacements.** A v1 baseline records selected permissions as hashes. It carries no scanner revision. A successful `COMPARED` result covers the evidence in the file, which can differ across scanner releases.

For example, v1.0.0-rc.1 recorded directory access without the filesystem server's read-only restrictions. Removing `--read-only` can therefore yield zero changes against that baseline. A fresh export of the **original read-only configuration** lets the scanner report `PERMISSION_EXPANSION` with `DIRECTORY` when write access appears.

1. Recover a trusted copy of the last approved settings. Review the settings and scan them with the new scanner. If the original is unavailable, review and approve a new starting point explicitly. The hashes cannot reconstruct omitted permissions. Never approve a proposed change by exporting it as its own reference.
2. Keep the same input mode, client profile and workspace layout on both sides. If you start using `--client opencode`, include it for both the fresh export and the comparison. For a workspace, use `--workspace` on both trees and preserve relative paths.
3. Stage a fresh baseline in a private directory. This POSIX shell example uses `../approved/.mcp.json` as the trusted source and `.mcp.json` as the proposed configuration. Run it from a trusted scanner checkout. Keep the report private.

```sh
(
  umask 077
  staged=$(mktemp -d) || exit 2
  printf 'Staging directory %s\n' "$staged" >&2
  node scanner/check-mcp-posture.mjs --path ../approved/.mcp.json --emit-baseline > "$staged/baseline.json" &&
    node scanner/check-mcp-posture.mjs --path .mcp.json --baseline "$staged/baseline.json" --json
)
```

4. If export exits 1 or 2, stop and review the input. Exit 1 can leave a baseline containing HIGH findings. An input error can leave an empty file. After a successful export, check the server count, coverage, comparison status and all changes. Verify the expected result with a known change before switching CI.
5. Each fresh export uses a new salt. Review the new change IDs before recreating any [policy exceptions](#policy-format). An old exception can become `UNUSED` even for the same grant. Rerun the comparison with the reviewed policy. Switch the scanner, baseline and policy together through [trusted CI inputs](#use-in-ci-safely). To roll back, restore the previous set together.

### Differences on the first comparison

| Older evidence | What to review |
| --- | --- |
| No record of disabled security profiles, host IPC, devices, environment forwarding or Qwen Code trust | An unchanged declaration may appear to expand access. Check the original and current grants. |
| Missing filesystem restrictions, Gemini CLI trust, Codex prompt modes or Roo Code exclusions | The comparison can miss a newly writable path or a newly effective approval. Check the original constraints. |
| Approval fields from unrelated clients or an older interpretation of a package or endpoint | Confirm tool permissions and the launch target. A single declaration can appear as a removal and an addition. |

Comparison exceptions never suppress direct findings about the current settings.

## How changes are matched

The scanner groups declarations by client, container, project and launch target. Workspace mode also uses the relative configuration path, so moving a config can produce a removal and an addition. File mode trusts the caller to choose the corresponding file.

- The target uses the executable and recognized package requests, script, module or container image. Changes to recognized npm or PyPI package versions and image tags alone do not create new targets. Use [package checks](supply-chain.md) for version risks.
- Declared HTTP, HTTPS, WS and WSS endpoints use the scheme, host, port and path. Credentials, query parameters and fragments are excluded. Targets distinguished only by query parameters can look identical. The scanner also compares the upstream HTTP(S) URL for [recognized bridges](scanning.md#bridge-credentials) including `mcp-remote`, Python `mcp-proxy` in client mode, Supergateway with `--sse` or `--streamableHttp`, remote `mcpo` and MCP Proxy for AWS. Arbitrary arguments, environment values and code changes are outside this comparison.
- A Python tool launcher version or help query has no identifiable package target. A comparison reports `AMBIGUOUS_SERVER` for the current query. If a previous scanner recorded a package for it, review the configuration and regenerate the baseline from a trusted revision after correcting the command.
- Within a group the scanner first matches identical permission profiles, ignoring aliases and order. It compares a single remaining pair. A surplus on only one side means new instances or removals. Multiple possible pairings and opaque current launches such as inline shell commands produce `AMBIGUOUS_SERVER`. Unidentifiable prior targets cannot establish a removal.

A new instance produces `NEW_SERVER`. A removal appears as `SERVER_REMOVED` in the change list only. Each matched declaration with additional access produces one `PERMISSION_EXPANSION` finding, even when several categories change.

When a server declaration expands tool availability, automatic approval and write access to a previously read-only directory together, the message explains [which controls to restore](scanning.md#review-tool-and-host-access). Restoring the tool filter limits calls through that client. Requiring confirmation limits unattended calls. Restoring the directory restriction limits changes to files. A newly writable host bind has its own guidance for `:ro` or `readonly`. The same finding and exception ID cover the combined change.

An older scanner may have recorded the npm install alias instead of its registry package, or a [launcher option value](supply-chain.md#two-sources-of-evidence) as the target. After upgrading, an unchanged declaration can then appear as `NEW_SERVER`, sometimes alongside `SERVER_REMOVED`. Check the command and permissions against the trusted configuration before refreshing the baseline.

| Permission category | What the scanner compares |
| --- | --- |
| `ENABLEMENT` | Explicitly disabled to enabled or unspecified |
| `AUTO_APPROVE` | Newly effective approvals in `autoApprove` and `alwaysAllow` for generic clients, plus the recognized [Codex, Gemini CLI, Qwen Code, Kiro and Roo Code policy fields](scanning.md#tool-approval-settings). Roo Code `disabledTools` is applied first. Removing a prompt override from an approving default can expand access. |
| `CODEX_TOOLS` | Newly permitted tools after applying [Codex allow and deny lists](https://developers.openai.com/codex/config-reference/). Removing a finite allowlist opens the set. |
| `MCP_TOOLS` | Newly available tools in Gemini CLI and Qwen Code after applying `includeTools` and `excludeTools`, and in Kiro and Roo Code after applying `disabledTools`. Removing a finite allowlist or exclusion can open the set. This category is separate from `AUTO_APPROVE`. |
| `FORWARDED_ENV` | Added [Codex `env_vars`](https://developers.openai.com/codex/mcp/) names or sources, Podman host environment forwarding or a declared container environment file |
| `DIRECTORY` | Filesystem server roots, recognized directory variables and Docker or Podman mount sources. A subdirectory is narrower. Writable mounts add a separate grant. |
| `CAPABILITY` | Selected sandbox overrides, unrestricted Git scope, host networking, host PID or IPC access, privileged containers, weakened container security profiles, device access, added container capabilities and a listener bind widened to all interfaces |

For a local [filesystem server](https://github.com/modelcontextprotocol/servers/blob/27190e142ff46b7795382ebdb54bff916d751726/src/filesystem/README.md#L36-L67), `--read-only` protects every declared directory. Each `--read-only-dir PATH` protects that directory and its descendants, even under a writable parent. Options end at `--`. The scanner compares the declared directories, without asking a client for runtime roots.

Container grants are stored as salted digests. For Unix devices, the scanner compares the host path and each requested right (`r`, `w`, `m`). Omitting the access mode implies [`rwm`](https://github.com/docker/docs/blob/093ee5b6fdaa0b986c53d67fcd24ba254d6459cb/data/cli/engine/docker_container_run.yaml#L1878-L1886). Changing only the container path or removing write access does not expand the grant. Other device identifiers and environment file references are compared as declared. Podman's `--env-host` and `--env '*'` represent the same grant. The scanner does not follow file or device references.

For example, changing `docs --read-only-dir docs/reference` to `docs` allows writes under `docs/reference`. The comparison reports `PERMISSION_EXPANSION` with `DIRECTORY` (WARN by default). Removing the entire grant or keeping the subdirectory protected does not trigger that warning.

The listener grant records whether an [explicit wildcard bind](scanning.md#listeners-bridges-and-tls-settings) is present. A port change alone does not expand the grant. Older baselines omit this grant, WebSocket targets and selected upstream URLs passed to `mcp-proxy` or Supergateway. Earlier versions also missed the upstream in remote `mcpo`, MCP Proxy for AWS and some `mcp-remote` launches, including local Node scripts and options for headers before the URL. The first comparison can therefore report a new target or permission expansion for unchanged declarations. Review the server and destination before creating a replacement baseline.

Paths are compared lexically without resolving variables, links or OS permissions. The scanner checks declared settings even on disabled servers. It cannot establish which permissions a client actually grants.

Baseline and policy inputs must be local JSON files within the 8 MiB input limit. Comparison supports up to 10,000 servers and 30,000 grant entries per side. Read-only restrictions and their nested boundaries count toward the grant limit. Project keys and directory grants are limited to 4,096 code units. Directory comparison checks at most 64 ancestors per path and 100,000 per scan. Exceeding these budgets stops comparison.

### Review authentication for a new target

A `NEW_SERVER` message can include a review of the current declaration. It applies to a new target or an additional instance. The scanner cannot identify a previous owner of the credentials or tell whether any value was sent.

1. Fix the transport issue named in the message first. Use HTTPS for HTTP, WSS for WS, or restore certificate verification on the affected HTTPS bridge.
2. Check the source and permissions. Verify that the direct MCP endpoint or [bridge upstream](scanning.md#bridge-credentials) is an intended recipient of each credential. The message lists categories such as request headers, environment-backed headers, a bearer token variable or URL credentials. It omits the values, variable names, aliases and addresses.
3. Review the OAuth client, authorization server and token endpoint separately when prompted. A listener key on a remote `mcpo` launch protects inbound access. Neither setting alone supplies evidence for `NEW_TARGET_CREDENTIAL`.

For example, changing a server's path while retaining an authorization header can produce a `NEW_SERVER` warning with this message.

> New server target or additional instance. Review the source and permissions. Verify the MCP endpoint is an intended recipient of the configured credentials (request headers).

Changing only a header, query string or OAuth endpoint does not change the MCP target. These checks use the current configuration during comparison. They add no fields to stored baselines. Existing exceptions apply to the original finding.

### XDG paths in older baselines

Older scanners could split an OpenCode reference such as `{env:XDG_CONFIG_HOME}` at the colon inside a scope variable or truncate the host path of a `-v` or `--volume` mount. An unchanged declaration can therefore produce a `DIRECTORY` expansion on the first comparison. Review the actual scope and regenerate the baseline from the approved settings. A new baseline does not suppress a [Git credential path finding](scanning.md#xdg-git-credential-paths).

### Runtime and container baselines

If a previous configuration enabled and then disabled `--privileged`, an older baseline can still contain the grant. That record can hide a later `CAPABILITY` expansion when the option is enabled again. Review the original configuration and recapture the approved, unprivileged baseline with the updated scanner. Direct HIGH findings still apply independently. See [runtime option handling](scanning.md#runtime-and-container-option-boundaries).

A first comparison with an older baseline can report `NEW_SERVER` for `docker container run` or `podman container run`. A newly recognized Bun script can appear as a removed target and a new server. An inline Bun program has an ambiguous target. A corrected bind-mount mode can add a `DIRECTORY` grant, and Deno `-W` can add a `CAPABILITY` grant. Review the image, entry point and requested permissions before capturing a fresh baseline. A baseline does not hide direct configuration findings such as `DOCKER_PRIVILEGED` or `UNSAFE_CAPABILITY`.

## Policy format

A policy can set the severity of each comparison rule and define expiring exceptions. The [policy v1 schema](../schemas/policy-v1.json) defines the JSON structure.

Save policy as `.mcp-policy.json` with restrictive permissions and keep it in trusted storage. Replace the example `changeId` with the exact value from a local comparison report. The placeholder below is illustrative only.

```json
{
  "policyVersion": 1,
  "rules": {
    "NEW_SERVER": "HIGH",
    "PERMISSION_EXPANSION": "HIGH",
    "AMBIGUOUS_SERVER": "HIGH"
  },
  "exceptions": [
    {
      "rule": "NEW_SERVER",
      "changeId": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      "expires": "2027-01-31",
      "reason": "Approved migration for the staging integration"
    }
  ]
}
```

Run the comparison with the reviewed policy.

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --baseline .mcp-baseline.json --policy .mcp-policy.json --json
```

`policyVersion` must be integer `1`. Each rule severity is `HIGH` or `WARN`. Omitted severities default to `WARN`. Exceptions are limited to `NEW_SERVER` and `PERMISSION_EXPANSION`, and their `changeId` must be a 64-character lowercase hexadecimal digest from the comparison. Expiration is an ISO date. The exception is expired at 00:00 UTC on that date. A nonblank reason is required and must contain 1–512 characters. The policy accepts at most 1,000 exception entries. Invalid policy data is an input error.

An exception suppresses only the matching comparison finding. The change remains visible in local reports. Ordinary findings always stay active. Ambiguous targets cannot receive exceptions. When multiple identical new instances are detected, each gets its own change ID and can have a separate exception. A new baseline changes the salt and therefore produces different change IDs. Changing a target profile, including widening its permissions, also changes the ID. Review and update exceptions deliberately after either change. Expired exceptions are reported and no longer suppress their matching change.

## Use in CI safely

The baseline and policy are trusted decision inputs. Store them outside the branch being scanned, for example in a protected CI variable, protected artifact, or trusted workflow checkout. Do not read them from the pull request's proposed revision. A contributor who can change the baseline or policy can hide the change being evaluated. Verify the trust boundary and repository path restrictions of the workflow or action that supplies these files. Keep write permissions and credentials out of untrusted pull request jobs.

The GitHub Action accepts repository-relative `baseline` and optional `policy` inputs. `policy` requires `baseline`. These paths must remain inside the checkout. A checked-out file is not trusted merely because the action accepts it. Arrange for protected workflow logic to provide trusted contents when evaluating untrusted changes.

See [report fields and exit behavior](reporting.md#baseline-comparison) for local JSON, SARIF and action output.
