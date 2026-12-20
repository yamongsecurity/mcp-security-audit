# How v3 grades remediation guidance

Use the public [rules](../../docs/rules.md), [report fields](../../docs/reporting.md#shared-action-priorities), [supply chain guide](../../docs/supply-chain.md) and [comparison policy](../../docs/policy.md) at [61195b8](https://github.com/yamongsecurity/mcp-security-audit/tree/61195b8b9e1096b830aec8c018f5410bcd597ead/docs). This is an open, contract-based regression evaluation. The examples are synthetic. The label review uses the implementation to check field names, logical locations, representative findings and English message fragments.

Freeze inputs, explanations, labels and these criteria in Git before measuring. Keep disagreements visible, including label mistakes. Preserve all earlier datasets and report each separately.

## Units and comparisons

Every complete case has a rationale, all expected findings and an ordered list of shared actions. Compare each case independently. One exact case must pass all applicable checks below. Count each axis once per eligible case, even if it has many warnings. The axes overlap. Do not average their scores.

| Check | Expected result |
| --- | --- |
| Detection | Match the multiset of rule and severity pairs using the [original metric](../README.md#scoring). Keep this score separate from full agreement. |
| Attribution | Each label belongs to the specified logical location. Prefix server locations with `Custom #1` and current tools with `List #1`. A removal has the explicit `Previous list` prefix. Declaration positions start at one and argument indices at zero. |
| Context | Match each risk code to its parent label and location. Include cases with no expected context to catch invented associations. |
| Dependencies | For lockfile cases, match each declaration's review status in order. Match advisory IDs and complete ordered dependency paths on the right findings, including the absence of a path for a direct match. The lockfile can describe a project without establishing what actually ran. |
| Tool changes | Compare `delta` as counts of added, changed and removed definitions in that order. Check the individual findings separately. |
| Actions | Resolve one-based `addresses` and `related` against each side's own findings. Match the action ID and both sets of members by label, location, advisory and dependency path. Member order is immaterial. Related warnings can remain after a change. An empty action list forbids all grouping, even when multiple findings look alike. |
| Order | For cases with multiple expected actions, compare the sequence of those fully resolved groups. Rank by direct HIGH count, direct count, related count, then first direct finding. Related HIGH findings do not count as direct fixes. |
| Guidance | Where supplied, require every `mentions` fragment and reject every `avoids` fragment on the corresponding message. Use literal case-sensitive substrings. Check finding messages and action messages independently. These probes can flag harmless wording changes and miss misleading prose. |

## Measurement gates

Use the shipped CLI with explicit inputs and an isolated home. Require complete scored scans, expected inventory and tool counts, completed comparisons, consistent counts and exits. Check JSON and repository SARIF in report order, including messages, dependency paths and priority references. Check that the text view preserves finding messages and shows the first five ranked groups or all groups if fewer. Exercise [marker probes](../README.md#redaction) on marked inputs. Fail on a malformed report, inconsistent views, privacy failure or unexpected coverage.

Run the separate partial controls through the same checks. Require the expected errors, exit 2 and retained findings and actions. An incomplete tool comparison cannot justify a removal or a shared action. Controls never add points to an evaluation score.

Record every mismatch by case ID and axis without copying scanner messages or input values. Pin all six input files and this policy by SHA-256. Future improvements and regressions both require review before replacing a reference.
