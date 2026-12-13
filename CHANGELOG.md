# Changelog

## Unreleased

- Resolve linked scanner entry points before deciding whether to run the CLI.
- Report input errors by safe category and preserve findings from other readable files.
- Recognize Node package entry points, Python modules, `uv run`, and inline shell launch forms.
- Inspect `--option=value` filesystem scopes and distinguish script paths from data paths.
- Classify Playwright browser scope as a review warning that remains visible after configuration changes.
- Compare both the 12-run offline fixture and 77-run live replay by run identity, route, and outcome.
- Add CI coverage for supported Node.js versions on Linux, macOS, and Windows.
- Retrieve the audited Debian tracing tools from content-addressed snapshot records with mirror fallback.
