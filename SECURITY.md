# Security policy

## Reporting a vulnerability

Please [report a vulnerability privately on GitHub](https://github.com/yamongsecurity/mcp-security-audit/security/advisories/new). Do not include credentials, customer data, or working exploit details in a public issue.

Include the affected commit, Node.js version, operating system, a minimal synthetic configuration, expected behavior, and observed behavior. Redact all live tokens and private paths.

## Scope

The posture scanner reads local MCP configuration files and does not start configured servers or make network requests. Its findings are static indicators. They cannot establish how a running process routes traffic or what code inside a dependency does.

The Docker replay harness runs third-party packages. Use synthetic credentials and a disposable test environment, especially for live mode. Report concerns in the harness without attaching private logs or real service credentials.

## Historical replay dependencies

The lockfiles under `audit/installs/` preserve the versions used in the study. On December 14, 2026, Dependabot flagged seven entries across the Firecrawl, GitHub and Slack lockfiles, involving `zod` and `@modelcontextprotocol/sdk`. Several alerts cover the same package in different lockfiles. These packages are outside the scanner's dependency graph. Running the scanner, its tests or the offline verifier does not install them.

Treat a replay as execution of untrusted software. Even fixture mode downloads dependencies during setup. Use a disposable host without credentials or sensitive mounts, and discard it after the experiment. Avoid installing these historical packages on a workstation or reusing the lockfiles in production.

To evaluate patched packages, run a separate experiment and record the new versions and hashes. Keep the historical inputs alongside the measurements they produced.
