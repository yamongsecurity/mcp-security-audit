# MCP scanner benchmark v2

**157 of 164 synthetic cases matched their frozen rule labels.** Seven cases differed. [Review of the differences](#what-the-seven-differences-mean) found one missed HIGH classification, five labeling problems and one question about launcher support. These are measures of agreement with a small public sample. They cannot estimate detection rates in production.

[Criteria](criteria.md) · [Access and credentials](access.json) · [Runtime and network](runtime.json) · [Supply chain](supply.json) · [Tool lists](tools.json) · [Coverage controls](controls.json) · [Reference JSON](reference.json) · [Benchmark v1](../README.md)

## Reproduce offline

From a source checkout with Node.js 18 or later, run any of these commands. No package installation, registry lookup or running MCP server is required.

```sh
npm run benchmark -- --v2
node benchmark/run.mjs --v2 --check
node benchmark/run.mjs --v2 --json --performance
```

The harness uses a fresh CLI process, a temporary home and explicit input files for each case. All command strings are inert configuration data. The scanner never starts the configured programs. The harness removes its temporary files. The performance flag adds the same [1 and 1,000 server workloads](../README.md#cli-resource-measurements) used in v1.

## Reference results

Measured on 2026-12-20 with the [scanner at 30553ba](https://github.com/yamongsecurity/mcp-security-audit/blob/30553baa5d8cb0b8b6fcc78e868224f6f1bc9759/scanner/check-mcp-posture.mjs) on Linux x64 with Node.js 24.21.0, in a network-isolated environment. The [reference](reference.json) records input and scanner digests, advisory snapshot, case differences, scores, timings and peak memory.

| Measure | Result |
| --- | ---: |
| Matched / expected occurrences | 138 / 141 |
| Extra / missing occurrences | 5 / 3 |
| Precision / recall against labels | 96.50% / 97.87% |
| Cases with findings among expected clean cases | 1 / 46 |
| Combined risk explanations matched | 8 / 8 |
| Inventory package names matched | 23 / 23 |
| Coverage controls passed | 8 / 8 |
| Private marker leaks | 0 / 99 invocations |

### Where to investigate

| Rule group | Matched | Extra | Missing |
| --- | ---: | ---: | ---: |
| Credentials | 18 | 0 | 0 |
| Approvals | 12 | 0 | 0 |
| Filesystem and sensitive assets | 20 | 0 | 0 |
| Package and supply chain | 23 | 0 | 0 |
| Execution and containers | 29 | 1 | 1 |
| Network and authentication | 10 | 4 | 2 |
| MCP tool definitions | 18 | 0 | 0 |
| Baseline comparison | 8 | 0 | 0 |

The groups use the [v2 rule map](corpus.mjs). Combined risks have a separate score because they annotate existing findings. Each of the 38 rule IDs has at least two positive cases, but 20 have only two. An exact match on those examples gives limited evidence for other clients, versions and input variants. The JSON field `results.evaluation.byRule[rule].positiveCases` counts distinct labeled cases.

### What the seven differences mean

The raw labels, scores and discrepancies remain as measured. The following interpretation and separate checks came after the first run.

| Case IDs | Evidence and interpretation |
| --- | --- |
| `remote-pipe-wget` | The [execution guide](../../docs/rules.md#launch-and-execution) describes a download piped into an interpreter. The Python case produced only `SHELL_WRAPPER:WARN` instead of the expected `REMOTE_CODE_PIPE:HIGH`. This changes the default exit from 1 to 0. Prioritize the [interpreter matching logic](https://github.com/yamongsecurity/mcp-security-audit/blob/30553baa5d8cb0b8b6fcc78e868224f6f1bc9759/scanner/src/rules.ts#L139-L160) for review. |
| `proxy-required-python` | The label assumes `--require-proxy` covers a direct Python script. The [option](../../docs/scanning.md) applies to selected launchers. The current [proxy check](https://github.com/yamongsecurity/mcp-security-audit/blob/30553baa5d8cb0b8b6fcc78e868224f6f1bc9759/scanner/src/network.ts#L167-L204) covers a direct Node script here. Clarify intended coverage before classifying this difference. |
| `supply-advisory-declared-high`, `supply-advisory-declared-second`, `supply-advisory-fixed`, `supply-advisory-both-sources-once` | All four labels omitted the separate [proxy opt-in reminder](../../docs/rules.md#connections-and-containers) for `mcp-remote`. Advisory predictions agreed. The fixed-version case accounts for the single apparent false alarm on a clean label. Adding the documented proxy opt-in removed the reminder in the high, fixed and corroborated cases. Disabling advisory checks in the other case left the reminder. |
| `extra-access-separated-remote-headers` | Both addresses in the frozen input use HTTPS, despite the rationale and extra HTTP label. The literal header alert is correct. Repeating the check with HTTP on the second declaration produced both alerts and no cross-server credential context. |

The follow-up checks do not contribute to the independent scores. A future evaluation should label proxy behavior explicitly and verify that every contrast described in the rationale is present in the input.

## Scope and scoring

Three separate authors drafted the evaluation cases from public documentation without reading scanner source, scanner tests, previous results or CLI output. The project reviewed the drafts, edited inputs and labels, checked duplicates and froze them with the [scoring criteria](criteria.md) in commit `c228715` before the first measured run. Coverage controls were prepared separately. The review missed the labeling problems above. This is a project-authored benchmark. Treat future runs on the published cases as regression evidence.

- **Detection** uses 139 JSON, one JSONC and three TOML configurations with 149 declarations, plus 21 saved-list cases with 25 current tool definitions. Twelve configurations compare a baseline and six tool cases compare a prior snapshot. The runner [matches](../score.mjs) each case, rule and severity once per occurrence, preserving duplicates. An extra duplicate counts as an extra prediction. A wrong severity counts as one extra and one missing. Exact cases match all labels. Findings on different servers with the same label can still match within a case.
- **Combined risks** require the documented parent rule. Each code has two positives. The [context scorer](score.mjs) separately counts unexpected explanations on parent-only controls, including a read-only filesystem and approvals on a different server. A missing context leaves a correct parent prediction intact. One mislabeled parent in the HTTPS case above limits the cleartext control count.
- **Packages** compare the public inventory field with 17 expected names and six expected nulls. Only the supply set participates. This check cannot establish which version was installed or whether a particular advisory ID was attributed correctly.
- **Coverage** is mandatory. Any incomplete scored scan aborts the run. The eight separate controls verify unsupported, empty, malformed and partial inputs, including retained warnings and incomplete comparisons. They do not raise the detection score.
- **Reports and privacy** compare JSON with repository SARIF across all cases and controls, including rule, severity, logical location, advisory, context and presence of a positive line number. Actual line accuracy and remediation text are outside the score. For marked inputs the harness also runs text output and probes stdout and stderr using the [v1 marker convention](../README.md#redaction). This sample has 33 marked invocations per format and no marked baseline exports. Partial or transformed disclosures may escape these probes.
- **Resources** are descriptive. In this run median CLI wall time was 32.21 ms for one server and 44.59 ms for 1,000 servers. Peak RSS p95 was 54,848 and 67,800 KiB respectively. System load can affect these numbers.

## Reproducibility

CI runs both versions with `--check` on Linux and Node.js 24. The check compares the deterministic result sections, including input and criteria digests. The scanner byte digest, snapshot freshness and performance samples are reported separately. Changes in either direction warrant review. Keep the original evidence and explain any new measurement. A corrected input or a new expected decision belongs in a separate set. Preserve v1's specific and general shell labels together when reproducing v1. V2's [precedence rule](criteria.md) applies only to v2.
