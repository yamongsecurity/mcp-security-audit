# MCP scanner benchmark v2

**158 of 164 synthetic cases matched the frozen labels.** The first run matched 157. The [review of all seven original differences](#what-the-seven-differences-mean) explains the corrected Python pipeline, five labeling errors and one proxy scope mismatch. The [63-case supplement](../supplement/README.md) is scored separately. These samples cannot estimate production detection rates.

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

Remeasured on 2026-12-20 with the [updated scanner](https://github.com/yamongsecurity/mcp-security-audit/blob/34299af00e52fdb0205b771b7728b9b10cd5b7ad/scanner/check-mcp-posture.mjs) on Linux x64 with Node.js 24.21.0 in a network-isolated environment. The [reference](reference.json) records input and scanner digests, advisory snapshot, case differences, scores, timings and peak memory. The [original reference](https://github.com/yamongsecurity/mcp-security-audit/blob/e310c3605b3be1d614565b624269497aed2703ff/benchmark/v2/reference.json) preserves the first measurement with scanner `30553ba`.

| Measure | Result |
| --- | ---: |
| Matched / expected occurrences | 139 / 141 |
| Extra / missing occurrences | 4 / 2 |
| Precision / recall against labels | 97.20% / 98.58% |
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
| Execution and containers | 30 | 0 | 0 |
| Network and authentication | 10 | 4 | 2 |
| MCP tool definitions | 18 | 0 | 0 |
| Baseline comparison | 8 | 0 | 0 |

The groups use the [v2 rule map](corpus.mjs). Combined risks have a separate score because they annotate existing findings. Each of the 38 rule IDs has at least two positive cases, but 20 have only two. An exact match on those examples gives limited evidence for other clients, versions and input variants. The JSON field `results.evaluation.byRule[rule].positiveCases` counts distinct labeled cases.

### What the seven differences mean

Only `remote-pipe-wget` changed in the current measurement. All six input and criteria digests match the original reference. The scores still include the five label errors and one scope mismatch below.

| Case IDs | Evidence and interpretation |
| --- | --- |
| `remote-pipe-wget` | The [original implementation](https://github.com/yamongsecurity/mcp-security-audit/blob/30553baa5d8cb0b8b6fcc78e868224f6f1bc9759/scanner/src/rules.ts#L139-L160) reported only `SHELL_WRAPPER:WARN`. The [updated rule](../../docs/rules.md#launch-and-execution) recognizes the direct download into Python program input and produces `REMOTE_CODE_PIPE:HIGH` alone. The default exit changed from 0 to 1. |
| `proxy-required-python` | The label assumes a direct Python script needs proxy variables. The [documented scope](../../docs/scanning.md#proxy-checks) covers selected Node tools and custom Node launches. Direct Python remains outside this check. A wildcard bypass can still warn. |
| `supply-advisory-declared-high`, `supply-advisory-declared-second`, `supply-advisory-fixed`, `supply-advisory-both-sources-once` | All four labels omitted the separate [proxy opt-in reminder](../../docs/rules.md#connections-and-containers) for `mcp-remote`. Advisory predictions agreed. The fixed-version case accounts for the single apparent false alarm on a clean label. Adding the documented proxy opt-in removed the reminder in the high, fixed and corroborated cases. Disabling advisory checks in the other case left the reminder. |
| `extra-access-separated-remote-headers` | Both addresses in the frozen input use HTTPS, despite the rationale and extra HTTP label. The literal header alert is correct. Repeating the check with HTTP on the second declaration produced both alerts and no cross-server credential context. |

The [supplement](../supplement/README.md) tests the Python boundaries, proxy opt-in and HTTP/HTTPS separation with new configurations. It contributes no points to this score.

## Scope and scoring

Three separate authors drafted the evaluation cases from public documentation without reading scanner source, scanner tests, previous results or CLI output. The project reviewed the drafts, edited inputs and labels, checked duplicates and froze them with the [scoring criteria](criteria.md) in commit `c228715` before the first measured run. Coverage controls were prepared separately. The review missed the labeling problems above. This is a project-authored benchmark. Treat future runs on the published cases as regression evidence.

- **Detection** uses 139 JSON, one JSONC and three TOML configurations with 149 declarations, plus 21 saved-list cases with 25 current tool definitions. Twelve configurations compare a baseline and six tool cases compare a prior snapshot. The runner [matches](../score.mjs) each case, rule and severity once per occurrence, preserving duplicates. An extra duplicate counts as an extra prediction. A wrong severity counts as one extra and one missing. Exact cases match all labels. Findings on different servers with the same label can still match within a case.
- **Combined risks** require the documented parent rule. Each code has two positives. The [context scorer](score.mjs) separately counts unexpected explanations on parent-only controls, including a read-only filesystem and approvals on a different server. A missing context leaves a correct parent prediction intact. One mislabeled parent in the HTTPS case above limits the cleartext control count.
- **Packages** compare the public inventory field with 17 expected names and six expected nulls. Only the supply set participates. This check cannot establish which version was installed or whether a particular advisory ID was attributed correctly.
- **Coverage** is mandatory. Any incomplete scored scan aborts the run. The eight separate controls verify unsupported, empty, malformed and partial inputs, including retained warnings and incomplete comparisons. They do not raise the detection score.
- **Reports and privacy** compare JSON with repository SARIF across all cases and controls, including rule, severity, logical location, advisory, context and presence of a positive line number. Actual line accuracy and remediation text are outside the score. For marked inputs the harness also runs text output and probes stdout and stderr using the [v1 marker convention](../README.md#redaction). This sample has 33 marked invocations per format and no marked baseline exports. Partial or transformed disclosures may escape these probes.
- **Resources** are descriptive. In this run median CLI wall time was 31.30 ms for one server and 45.71 ms for 1,000 servers. Peak RSS p95 was 54,852 and 67,864 KiB respectively. System load can affect these numbers.

## Reproducibility

CI runs this dataset alongside [v1](../README.md), the [supplement](../supplement/README.md) and [v3](../v3/README.md) with `--check` on Linux and Node.js 24. The check compares the deterministic result sections, including input and criteria digests. The scanner byte digest, snapshot freshness and performance samples are reported separately. Changes in either direction warrant review. Keep the original evidence and explain any new measurement. A corrected input or a new expected decision belongs in a separate set. V1 retains both shell labels. V2 and its supplement use the [specific warning first](criteria.md).
