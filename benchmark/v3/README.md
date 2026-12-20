# Benchmark v3 · Which setting should I change first?

A server can send a literal credential over HTTP. Switching to HTTPS protects the connection. The credential still sits in the configuration. A useful report should point to the right server, distinguish these two risks and tell the developer what to check next.

**All 100 synthetic cases matched the published expectations.** This measures agreement with a small set of reviewed examples. It cannot estimate how often the scanner finds real vulnerabilities or whether a suggested change works in a running deployment.

[Label policy](criteria.md) · [Reference JSON](reference.json) · [Scorer](score.mjs) · [Action contract](../../docs/reporting.md#shared-action-priorities)

## Reproduce the result

From a source checkout with Node.js 18 or later, run either command. The second prints the measurement as JSON. Neither command requires installing packages.

```sh
node benchmark/run.mjs --v3 --check
node benchmark/run.mjs --v3 --json
```

The runner creates temporary files and starts a fresh copy of the [standalone CLI](../../scanner/check-mcp-posture.mjs) with an isolated home for each output. It passes explicit inputs, never launches the configured servers and needs no network access. The reference was measured on Linux x64 with Node.js 24.21.0 and networking disabled, using the [scanner at 61195b8](https://github.com/yamongsecurity/mcp-security-audit/blob/61195b8b9e1096b830aec8c018f5410bcd597ead/scanner/check-mcp-posture.mjs) on 2026-12-20.

## What the cases test

| Dataset | Cases | Example comparison |
| --- | ---: | --- |
| [Access and execution](access.json) | 25 | Read-only roots can still disclose names or contents. Pinning an image leaves its host privileges in place. |
| [Network and credentials](network.json) | 21 | A literal header, a variable reference and a credential on a different declaration call for different advice. |
| [npm dependency evidence](supply.json) | 27 | An affected record needs a supported path. A nearer copy can shadow it. A missing sibling can leave a valid path intact. |
| [Tool changes](tools.json) | 18 | Redirecting a credential header differs from changing its case, another property or the output schema. |
| [Ranking and isolation](ranking.json) | 9 | A directly addressed HIGH outweighs a related HIGH. Two servers can emit the same warnings and need separate changes. |

### Reading the results

The 82 configurations declare 100 servers. The 18 list comparisons contain 21 current tools. All **165 expected findings** matched by rule and severity, with no extras. The scorer also matched each finding to its logical location. Of the 100 cases, 29 expect at least one of seven risk contexts. The remaining cases check for unexpected contexts.

| Additional check | Matched cases | What would fail |
| --- | ---: | --- |
| Shared actions | 35/35 | A missing action or a warning assigned to the wrong action or role |
| No shared action | 65/65 | An unsupported link, including in 52 cases with at least one finding |
| Priority order | 7/7 | The same groups in the wrong order |
| Dependency evidence | 27/27 | A different review status, advisory ID or path, including a spurious path |
| Tool comparison | 18/18 | A change classified as an addition or removal |
| Selected finding messages | 74/74 | Missing or misleading wording on the specified finding |
| Selected action messages | 35/35 | A missing instruction about a remaining risk |

The rows overlap. These cases include 46 groups across all nine action IDs, 11 cases with transitive paths and one six-action report that exercises the text limit. The [four partial controls](controls.json) also passed. They require exit 2 and preserve observed findings. They contribute no points. None of the [199 marked invocations](reference.json) exposed a complete synthetic marker in either output stream. This check cannot detect every form of disclosure.

For example, compare `net-header-literal`, `net-header-secured` and `net-header-removed` in [network.json](network.json). In the first, `SECURE_URL` targets the transport warning and lists the stored credential as related. Changing only the transport leaves the credential finding. Removing only the credential leaves the transport finding. Neither remaining singleton qualifies for a shared action.

## Interpretation and maintenance

Separate authors drafted scenarios from the public guides. The project reviewed and extended those drafts against the implementation, including precise locations and message fragments. Inputs, labels and criteria were frozen in Git before the first CLI measurement. This is a public regression suite with known examples. English substring checks are sensitive to wording and cannot establish that every explanation is correct. Seven ranking cases and a single positive directory-approval context leave substantial room for new independent samples.

`--check` compares the deterministic results and the digests of the inputs and criteria. A mismatch reports the case and affected checks. Review both the expected behavior and the scanner before updating a measurement. Preserve the published cases. The scanner digest and advisory freshness are recorded separately. A historical snapshot cannot establish current vulnerability coverage.

Run [v2](../v2/README.md) for the broader 38-rule evaluation, its [supplement](../supplement/README.md) for selected edge cases and [v1](../README.md) for the original evaluation and resource measurement method. Each has its own reference. The denominators and scoring criteria differ.
