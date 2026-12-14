# Working on mcp-security-audit

- Keep the scanner in `scanner/check-mcp-posture.mjs` dependency-free and offline. Never execute commands from the configuration being inspected. Use synthetic inputs in `tests/fixtures/`.
- Preserve the historical replay inputs and published measurements under `audit/`. See [SECURITY.md](SECURITY.md#historical-replay-dependencies) before working with third-party packages.
- Run `node --test` for scanner and comparison tests and `node audit/verify.mjs` to verify the published records. Both work without installing packages. See [audit/README.md](audit/README.md) for the separate Docker replay procedure.
- Follow the [pull request template](.github/pull_request_template.md). Report vulnerabilities privately through the process in [SECURITY.md](SECURITY.md).
