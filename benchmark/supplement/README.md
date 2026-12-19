# Targeted scanner evaluation

**63 of 63 synthetic configurations matched their rule and severity labels.** The [v2 evaluation](../v2/README.md) exposed a missed Python pipeline, an unclear proxy boundary and 20 rules with only two positive examples each. This supplement adds a positive example for each of those 20 rules and tests when a warning should disappear. It is a targeted check of known questions. Keep its score separate from v2.

[Execution and network cases](runtime.json) · [Access, supply, baseline and combined cases](contexts.json) · [Criteria](criteria.md) · [Measured JSON](reference.json)

## Reproduce offline

Run from a source checkout with Node.js 18 or later. No install, registry lookup or MCP server is required.

```sh
npm run benchmark -- --supplement --check
node benchmark/run.mjs --supplement --json
```

The runner uses the same [isolated CLI invocations](../cli.mjs), [report checks](../scan.mjs) and [v2 scoring](../v2/score.mjs). CI checks the supplement against its own input digests and deterministic results. Run `--v2` separately for tool lists, inventory package labels and incomplete-input controls.

## What the contrasts test

| Setting | Risk case | Control |
| --- | --- | --- |
| Python program input | A direct HTTP(S) download feeds the interpreter's stdin | A local script or module reads data, or the download goes to a file. Only the shell warning remains. |
| Proxy | A custom Node launch lacks required settings, a bridge lacks opt-in or a wildcard bypasses the proxy | A direct Python script lacks a proxy variable, or a bridge opts in with a proxy configured. |
| Container | The runtime receives a host device mapping | An identical argument follows the image and belongs to the application. |
| Combined risks | Both conditions apply to the same declaration | A read-only grant limits a write approval or mount, a credential belongs to a separate HTTPS server, or a new target has no authentication. Each parent alert remains. |

The initial drafts used the public guides without consulting scanner code, tests or results. Project review revised examples and labels, checked for duplicate inputs and committed the [frozen inputs and criteria](https://github.com/yamongsecurity/mcp-security-audit/tree/4f476c66fef1d306fd98f4f9b1e4d938e92bcfdb/benchmark/supplement) before measuring them. Reviewers knew the v2 findings. The first run and the current reference agree on every scored outcome.

## Results and limitations

Measured on 2026-12-20 with Node.js 24.21.0 on Linux x64 with networking disabled. Each configuration must scan completely. The 63 configurations contain 66 declarations and six baseline comparisons. They exercise 27 rule IDs.

| Measure | Result |
| --- | ---: |
| Expected occurrences matched | 46 / 46 |
| Extra or missing occurrences | 0 / 0 |
| Expected-clean configurations with an alert | 0 / 23 |
| Combined explanations matched | 4 / 4 |
| Unexpected explanations on parent-only controls | 0 / 4 |
| Marker leaks in JSON, SARIF and text | 0 / 18 invocations |

The harness compares findings within each case by rule and severity. Contexts are scored separately against their expected parent rules. A match cannot prove correct attribution to a particular server or line. The small, synthetic sample cannot establish production accuracy, effective permissions, actual network routing or full shell semantics.
