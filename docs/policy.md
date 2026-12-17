# Baselines and change policy

Baselines help teams review changes to MCP server declarations and selected permissions over time. They supplement the scanner's existing findings. They do not attest to runtime behavior or replace review of a configuration.

## Create and compare a baseline

Create a baseline from exactly one explicit file or workspace. The JSON is emitted on standard output so the caller can decide where to store it.

```sh
umask 077
tmp=$(mktemp .mcp-baseline.json.XXXXXX) || exit 2
if node scanner/check-mcp-posture.mjs --path .mcp.json --emit-baseline > "$tmp"; then
  mv "$tmp" .mcp-baseline.json
else
  rm -f "$tmp"
  exit 1
fi
```

The temporary file is created in the destination directory so the final rename stays on one filesystem. The strict umask limits access, and the baseline replaces the destination only after generation succeeds. Exit 1 means HIGH findings were present. Review them before deciding whether to retain that baseline.

Use a trusted baseline with a later scan.

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --baseline /trusted/mcp-baseline.json --json
```

The [baseline v1 schema](../schemas/baseline-v1.json) defines the file format. A baseline is scoped to `file` or `workspace`. Use the same scope when comparing. Generate it again when the intended scope changes. Each new baseline uses a new random salt, so its digests cannot be compared with those from an older baseline. Baselines contain no server aliases, raw URLs, commands, arguments, paths or permission names. They do contain the salt alongside stable digests and grant counts. The salt limits cross-baseline correlation, but anyone with the file can test guesses for predictable values offline. These digests are not anonymization. Protect the baseline as security metadata.

The comparison identifies targets only when the scanner can derive a sufficiently stable identity. Opaque or duplicate targets are reported as ambiguous instead of being guessed by position or alias. A removed target is recorded as `SERVER_REMOVED`. Removal by itself does not create an active finding. New targets and permission expansions can create findings. Existing scan findings remain active independently of comparison results.

## Policy format

An optional policy JSON file can raise or lower the default severity for comparison rules and define narrowly scoped exceptions. The [policy v1 schema](../schemas/policy-v1.json) defines the JSON structure.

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

`policyVersion` must be integer `1`. Each rule severity is `HIGH` or `WARN`. Omitted severities default to `WARN`. Exceptions are limited to `NEW_SERVER` and `PERMISSION_EXPANSION`, and their `changeId` must be a 64-character lowercase hexadecimal digest from the comparison. Expiration is an ISO date. The exception is expired at 00:00 UTC on that date. A nonblank reason is required and must contain 1–512 characters. The policy accepts at most 1,000 exception entries. Invalid policy data is an input error.

Exceptions do not apply to ambiguous targets. When multiple identical new instances are detected, each gets its own change ID and can have a separate exception. A new baseline changes the salt and therefore produces different change IDs. Changing a target profile, including widening its permissions, also changes the ID. Review and update exceptions deliberately after either change. Expired exceptions are reported and no longer suppress their matching change.

## Use in CI safely

The baseline and policy are trusted decision inputs. Store them outside the branch being scanned, for example in a protected CI variable, protected artifact, or trusted workflow checkout. Do not read them from the pull request's proposed revision. A contributor who can change the baseline or policy can hide the change being evaluated. Verify the trust boundary and repository path restrictions of the workflow or action that supplies these files. Keep write permissions and credentials out of untrusted pull request jobs.

The GitHub Action accepts repository-relative `baseline` and optional `policy` inputs. `policy` requires `baseline`. These paths must remain inside the checkout. A checked-out file is not trusted merely because the action accepts it. Arrange for protected workflow logic to provide trusted contents when evaluating untrusted changes.

See [report fields and exit behavior](reporting.md#baseline-comparison) for local JSON, SARIF and action output.
