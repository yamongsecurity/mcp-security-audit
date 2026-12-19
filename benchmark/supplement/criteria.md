# Targeted evaluation criteria

Use the [rule guide](../../docs/rules.md), [proxy scope](../../docs/scanning.md#proxy-checks) and [baseline guide](../../docs/policy.md) reviewed with this dataset. Use the [v2 occurrence and explanation scoring rules](../v2/criteria.md). Keep all earlier inputs and their expected decisions fixed.

- Add a positive example for each rule with just two positive cases in v2. Include contrasting controls. For every combined risk, include an example with the explanation and a control that retains the parent finding without the explanation.
- Count a direct HTTP(S) download sent to Python's program input as one HIGH. Keep the wrapper warning when a file or module consumes the pipe as data or when the download goes to disk.
- Treat missing proxy settings, opt-in reminders and wildcard bypass as distinct reasons for one proxy warning. Count this warning independently of package findings. A direct Python script does not require a proxy variable. Keep a credential on another HTTPS declaration separate from an HTTP endpoint.
- Use inert synthetic inputs. Review all rule IDs, severities, repetitions and contexts and freeze these files before the first CLI measurement. Score the supplement separately. It targets known gaps and cannot serve as a blind estimate of accuracy.
- Require complete scans, expected declaration counts, valid CLI exits, JSON and SARIF agreement, and no marked values in reports. The original v2 run retains the separate incomplete-input controls, package identity checks and tool-list coverage.
