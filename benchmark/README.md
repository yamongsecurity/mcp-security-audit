# MCP scanner benchmark v1

[Benchmark v3](v3/README.md) checks finding locations, dependency paths, tool changes and remediation priorities in 100 cases. Reproduce it with `npm run benchmark -- --v3 --check`.

[Benchmark v2](v2/README.md) adds a separate 164-case evaluation covering 38 rules and four combined risk explanations. Run it with `npm run benchmark -- --v2 --check`. The [63-case supplement](supplement/README.md) has its own score and command. The commands and reference below reproduce v1.

How often does the scanner report the expected rule at the expected severity? This benchmark runs the [standalone CLI](../scanner/check-mcp-posture.mjs) against synthetic configurations with public labels. It also checks whether marked values appear in reports and measures the cost of starting and running the CLI.

[Evaluation cases](evaluation.json) · [Regression cases](regression.json) · [Coverage controls](coverage.json) · [Machine-readable results](reference.json) · [Scoring code](score.mjs)

## Reproduce the results

Run from the repository root with Node.js 18+ and no package installation. The commands below run the same benchmark with different reporting options.

```sh
npm run benchmark
node benchmark/run.mjs --check
node benchmark/run.mjs --performance --json
```

The harness writes synthetic inputs in temporary directories and removes them on exit. Each scan starts a fresh Node process with an explicit input and an isolated home and environment. No configured command runs. No registry, MCP server, GitHub token or network access is needed. Treat all configuration strings as inert test data.

## Reference results

Measured on 2026-12-17 with the [scanner at `6fb969f`](https://github.com/yamongsecurity/mcp-security-audit/blob/6fb969ff3c63022d731e15f290b05fdb1d319552/scanner/check-mcp-posture.mjs). The [reference JSON](reference.json) records the scanner SHA-256, input digests, advisory snapshot, per-rule and per-severity counts, every discrepancy and the measurement environment.

| Set | Exact cases | Servers | TP | FP | FN | Precision | Recall | False alarms on clean cases |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Evaluation | 67/68 | 70 | 47 | 0 | 1 | 100% | 97.92% | 0/27 |
| Regression | 6/6 | 17 | 18 | 0 | 0 | 100% | 100% | 0/2 |

**One discrepancy** occurred in `remote-code-pipe`. The labels expected both `REMOTE_CODE_PIPE:HIGH` and `SHELL_WRAPPER:WARN`. The scanner emitted the specific HIGH finding, which takes precedence over the general shell warning. The original labels stand, so the missing WARN counts as a false negative. The evaluation matched 22/22 HIGH, 22/23 WARN and 3/3 INFO labels.

### What the sample covers

- **Evaluation** includes 66 JSON cases, one JSONC case and one Codex TOML case. A separate author used the public rule, policy and supply chain guides without reading the scanner implementation, existing tests or scan outputs. Input structure, duplicate cases and label consistency were reviewed before the first scored run. The inputs and expected labels were frozen before measurement.
- **Regression** reuses six [existing fixtures](../tests/fixtures/) with known behavior. The supply chain case includes the npm lockfile fixture. Their scores stay separate from the evaluation.
- **Coverage** tests six additional inputs. An empty workspace, empty server list, unrecognized document, mixed valid and invalid entries, broken JSON and broken TOML must produce their expected statuses, server counts, error codes and exits. All six passed. These cases are excluded from detection scores.

The 68 evaluation cases exercise the 28 rule IDs available when v1 was frozen. The [five newer container rules and `WILDCARD_BIND`](../docs/rules.md#connections-and-containers) and the [four tool list rules](../docs/rules.md#mcp-tool-lists) are outside this benchmark. **17 rules have only one positive example.** These numbers describe agreement with a small, deliberately constructed sample. They cannot estimate production detection rates or establish which vulnerabilities a running server exposes. The cases share the project's rule definitions, and the published set can now influence future development. Fresh independent evaluation requires new pre-labeled cases.

### Scoring

The runner reads JSON v1 with inventory enabled. Every scored case must have `COMPLETE` coverage, the expected number of declarations, no input errors and a consistent exit code. Comparisons must complete. Package cases use the [bundled advisory snapshot](../docs/supply-chain.md). An invalid snapshot stops the run. An expired snapshot can still reproduce historical matches and cannot certify current coverage.

One predicted finding matches one expected occurrence of the **same case, rule ID and severity**. Order is irrelevant. A duplicate beyond the expected count is an extra prediction. A wrong severity gives one missing and one extra finding. The unit is a configuration, so two findings with the same label within one configuration can match regardless of their server or line. This benchmark does not grade attribution, individual advisory IDs or remediation text.

| Metric | Calculation |
| --- | --- |
| Precision | Matched predictions (TP) divided by all predictions (TP + FP) |
| Recall | Matched labels (TP) divided by all expected labels (TP + FN) |
| False alarm rate | Cases with any prediction among cases with an empty expected list |
| Exact cases | Configurations whose entire set of labels matches, including repeated occurrences |

Totals pool occurrences within each set. Undefined ratios are `null` in JSON. Every extra and missing label appears under `differences`. A case with an empty expected list means no documented finding was expected in the selected mode.

### Redaction

**0 failures in 101 marked invocations.** The harness checked 33 JSON reports with inventory, 33 text reports with inventory, 33 repository SARIF reports and two baseline exports. These counts include the scored sets and coverage controls.

A probe checks stdout and stderr for synthetic `BENCH_…_PRIVATE` or `DEMO_…_PRIVATE` markers in inputs, including previous configurations and lock evidence. One invocation counts once even if several markers appear. The failure rate is the fraction of marked invocations that exposed a marker. Failures identify the case and format without printing values. A passing result cannot exclude partial disclosures, transformed values or leaks of unmarked data.

### CLI resource measurements

Linux x64 on WSL2, Intel Core i5-14600KF, Node.js 24.21.0. Each workload is one JSON configuration with local Node launches and automatic approval of a read tool on alternating entries, starting with the first.

| Servers | Input bytes | Warnings | Wall p50 | Wall p95 | Peak RSS p95 | Highest peak RSS |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 93 | 1 | 24.88 ms | 27.52 ms | 51,520 KiB | 51,680 KiB |
| 1,000 | 67,406 | 500 | 36.13 ms | 37.33 ms | 64,712 KiB | 64,800 KiB |

For each size, [the runner](resources.mjs) discards two warm-ups and measures 20 fresh CLI processes sequentially with `--path config.json --json`. Wall time includes process startup, loading the memory probe, reading, scanning, report transfer and exit. Input generation and parent-side validation are excluded. An exit hook sends the child's [`process.resourceUsage().maxRSS`](https://nodejs.org/docs/latest-v24.x/api/process.html#processresourceusage) over a separate pipe. Each sample must pass coverage and finding checks. Percentiles use nearest rank. OS caching and machine load can change these results substantially.

## CI and contributions

`--check` compares deterministic `results` with [reference.json](reference.json), including corpus digests and per-case differences. CI runs it once on Linux with Node.js 24. The existing discrepancy is visible on every run. Any change to measured decisions, including an improvement, requires review. A leak, invalid input contract or failed measurement also exits nonzero. Timing, machine details, the scanner byte digest and changing snapshot freshness are recorded separately from the score check.

Keep the public evaluation inputs and labels fixed for comparable runs. Add discovered regressions to the [domain tests](../tests/) and document any new evaluation set separately. Use synthetic data with a rationale for each label. Reproduce changes with `node benchmark/run.mjs --json --performance` and review the affected cases before updating the reference. Never derive expected labels from scanner output.
