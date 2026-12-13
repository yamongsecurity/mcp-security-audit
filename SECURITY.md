# Security policy

## Reporting a vulnerability

Please [report a vulnerability privately on GitHub](https://github.com/yamongsecurity/mcp-security-audit/security/advisories/new). Do not include credentials, customer data, or working exploit details in a public issue.

Include the affected commit, Node.js version, operating system, a minimal synthetic configuration, expected behavior, and observed behavior. Redact all live tokens and private paths.

## Scope

The posture scanner reads local MCP configuration files and does not start configured servers or make network requests. Its findings are static indicators. They cannot establish how a running process routes traffic or what code inside a dependency does.

The Docker replay harness runs third-party packages. Use synthetic credentials and a disposable test environment, especially for live mode. Report concerns in the harness without attaching private logs or real service credentials.
