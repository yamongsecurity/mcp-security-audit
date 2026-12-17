# Security policy

## Reporting a vulnerability

Please [report a vulnerability privately on GitHub](https://github.com/yamongsecurity/mcp-security-audit/security/advisories/new). Do not include credentials, customer data, or working exploit details in a public issue.

Include the affected commit or version, Node.js version, operating system, impact, and steps to reproduce when safe. Use a minimal synthetic configuration. Do not attach live tokens, customer data, private paths or unredacted logs. GitHub private vulnerability reporting sends the report to repository maintainers.

For a [release candidate](https://github.com/yamongsecurity/mcp-security-audit/releases), include the exact tag and filename. For a source checkout or CI build, include the full commit SHA. [Verify release files](docs/reporting.md#verify-a-github-release) before use. Maintainers review reports as availability permits. No response time or older-version support policy is published.

## Scope

The posture scanner reads local MCP configuration files and, when explicitly supplied, an npm lockfile, a baseline or a comparison policy. It does not start configured servers or make network requests. Its findings are static indicators. They cannot establish how a running process routes traffic or what code inside a dependency does.

The [SQLite snapshot reader](docs/scanning.md#sqlite-snapshots) runs only with `--cherry-snapshot FILE`, `--deepchat-snapshot FILE` or `--chatwise-snapshot FILE`. Give it a private, consistent SQLite snapshot that no process is using. The snapshot can contain messages and credentials. The scanner queries the schema, migration history, MCP registry and, for DeepChat, its global MCP setting through a read-only virtual filesystem. It rejects WAL format, journal companions and detected changes. It cannot authenticate the source, confirm every lock or prove that the copy includes the latest changes. Never attach real snapshots to issues or upload them to CI.

The optional [supply chain checks](docs/supply-chain.md) use selected version ranges bundled with the scanner. Verify the scanner's source and review the snapshot date. Its embedded digest checks data consistency. It cannot authenticate a modified executable, verify installed files or detect every vulnerable dependency.

Baseline comparison is also local and static. Baselines omit raw aliases, URLs, commands, arguments, paths and permission names. The file includes a salt and SHA-256 hashes. Anyone with the file can test guesses for predictable values. Keep baselines and local change IDs private. Protect baseline and policy files from unauthorized edits. In CI, never let an untrusted pull request replace the baseline or policy used to evaluate it. Policy exceptions are scoped to one change digest and expire on a UTC date. Review them as security decisions.

Repository SARIF (`--sarif --repository-root DIR`) and either GitHub reporting input expose relative filenames and line numbers. Choose only project files intended for review. The scanner does not check Git tracking or whether a file has local changes. GitHub can show the referenced source lines to repository readers even though the report omits snippets. Keep credentials out of source control.

For untrusted pull requests, use a [pinned action with read-only permissions](docs/reporting.md#pull-request-annotations). Reserve `security-events: write` for trusted upload jobs. The optional uploader sends SARIF to GitHub and can derive fingerprints from the checkout. No GitHub credentials are needed by the scanner.

The Docker replay harness runs third-party packages. Use synthetic credentials and a disposable test environment, especially for live mode. Report concerns in the harness without attaching private logs or real service credentials.

## Replay dependencies

The [original study inputs](https://github.com/yamongsecurity/mcp-security-audit/tree/1e4908bc33798091790c8b118b2ce6c2214927fa/audit/installs) contain vulnerable versions of Zod and the MCP TypeScript SDK. Keep them for reference only. The scanner, tests and offline verifier do not install these packages.

Current replays use patched dependencies for Firecrawl, GitHub and Slack. See the [replay guide](https://github.com/yamongsecurity/mcp-security-audit/blob/main/audit/README.md#what-you-can-reproduce) for the differences from the published study. The GitHub and Slack servers are no longer maintained upstream.

Treat a replay as execution of untrusted software. Even fixture mode downloads dependencies during setup. Use a disposable host without credentials or sensitive mounts, and discard it after the experiment. Avoid installing replay packages on a workstation or using them in production.
