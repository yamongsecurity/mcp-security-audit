# Evaluation v2 label policy

Use the public [rule guide](../../docs/rules.md), [input guide](../../docs/scanning.md), [baseline policy](../../docs/policy.md), [supply chain guide](../../docs/supply-chain.md) and [report contracts](../../docs/reporting.md) at [30553ba](https://github.com/yamongsecurity/mcp-security-audit/tree/30553baa5d8cb0b8b6fcc78e868224f6f1bc9759/docs). All inputs are inert synthetic data. No live endpoint or installed application is part of the evaluation.

## Before measurement

1. Write a new configuration or saved list and a rationale for each case, independently of scanner code, tests, earlier measurements and scan outputs. Include realistic variations and matched controls. Use reserved example hosts and synthetic markers for private data.
2. Label **every** documented finding, including repeated occurrences, with its rule ID and severity. An empty list means no alert is expected in this mode. For the same inline shell pipeline, label only the specific `REMOTE_CODE_PIPE:HIGH` finding. Separate risks keep their own labels. The original [v1](../README.md) labels stay fixed.
3. Label each combined risk separately with its context code. It requires its own corresponding parent finding. Include cases where the parent warning remains but the combination should disappear. Score these explanations separately from rule detections.
4. For the supply set, label the public inventory package or an explicit `null` for an unknown name. Score exact identity, keeping unknowns visible. Do not infer installed versions.
5. Check structural validity and duplication, then freeze the input files, labels and this policy in Git before running the CLI. Keep coverage controls separate from detection scoring. These controls must reproduce status, error codes, retained findings, counts and exit behavior, including incomplete comparisons.

## After measurement

Match occurrences by case, rule and severity. Order does not matter. Extra predictions count as false positives, missing predictions as false negatives. A severity mismatch counts as both. A wrong or missing context affects the separate context score. Check that its parent is correct. Treat an invalid report, incomplete scored run or privacy failure as a benchmark failure.

Identify disagreements by ID and retain them even if investigation suggests the label or documentation needs clarification. Keep limited sample counts visible alongside misleadingly perfect scores. Review each discrepancy against the pinned contract before treating it as a scanner defect. Do not use this public corpus as an unseen test set for subsequent releases.
