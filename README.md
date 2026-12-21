# MCP Security Audit

**English** · [한국어](docs/ko/README.md) · [日本語](docs/ja/README.md) · [简体中文](docs/zh-CN/README.md) · [Español](docs/es/README.md)

[![CI](https://github.com/yamongsecurity/mcp-security-audit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/yamongsecurity/mcp-security-audit/actions/workflows/ci.yml)
[![Node.js 18 or newer](https://img.shields.io/badge/Node.js-18%2B-356427)](https://github.com/yamongsecurity/mcp-security-audit/blob/main/package.json)
[![MIT license](https://img.shields.io/badge/license-MIT-365681)](LICENSE)

**See what your AI tools can launch and which permissions deserve a closer look.**

MCP Security Audit reads Model Context Protocol (MCP) settings before you start a server. Use it to find passwords in launch arguments, spot overly broad file access and review new permissions in a pull request.

- **Offline and read-only.** The scanner never starts configured commands, contacts servers, discovers or queries application databases, or modifies files. Application databases are not supported scan inputs.
- **Private by default.** Reports mask secret values and omit server aliases, configured URLs and private paths. You choose whether to include repository locations or upload a report.
- **Explainable findings.** Each finding points to a setting and a [rule](docs/rules.md). When several findings share a cause, [action priorities](docs/reporting.md#shared-action-priorities) show what to change first and what still needs attention.

[Quickstart](#quickstart) · [All guides](docs/README.md) · [GitHub Actions](docs/reporting.md#github-actions) · [Benchmark](#public-benchmark) · [Research](#container-measurements) · [Security](SECURITY.md)

## Offline MCP posture scanner

### Quickstart

Use a [supported Node.js LTS](https://nodejs.org/en/about/previous-releases) such as 24 on Linux, macOS or Windows. The minimum is Node.js 18. The [single script](scanner/check-mcp-posture.mjs) needs no package installation, account or API key.

| Choose a build | What you get |
| --- | --- |
| **[Release candidate v1.0.0-rc.2](https://github.com/yamongsecurity/mcp-security-audit/releases)** | 111 client profiles and 38 rules. [Download and verify](docs/reporting.md#verify-a-github-release) the standalone script and license, then run `node check-mcp-posture.mjs --list-clients`. |
| **Repository checkout** | Includes the scanner and synthetic examples. Try the first scan below without reading your own settings. |

**Upgrading from rc.1?** The first candidate covered 11 clients and 28 rules. Compare results on trusted settings before switching CI. New checks can change exit codes, and older baselines may omit permissions.

[Install or upgrade](docs/reporting.md#install-and-upgrade) · [Refresh an existing baseline](docs/policy.md#upgrade-a-baseline) · [Pin the GitHub Action](docs/reporting.md#github-actions)

Clone the repository or use an existing checkout. The first scan reads only a [synthetic example](https://github.com/yamongsecurity/mcp-security-audit/blob/main/tests/fixtures/risky.json).

```sh
git clone https://github.com/yamongsecurity/mcp-security-audit.git
cd mcp-security-audit
node scanner/check-mcp-posture.mjs --path tests/fixtures/risky.json --inventory
```

**Exit code 1 is expected.** Two servers were inspected. Here is one of the HIGH findings.

```text
[HIGH] DB_PASSWORD | Custom #1 mcpServers[1].args[2] | @modelcontextprotocol/server-postgres
  Database password in process arguments. Use a credential provider. <redacted>
```

The **third argument of the first server** contains a database password. Move authentication out of the command line, then scan again. Check the [other findings](docs/rules.md) separately. The example also uses a retired package.

### Scan your own settings

Run these commands from the repository root. If you copy the script elsewhere, adjust its path and run it from the project you want to inspect.

```sh
node scanner/check-mcp-posture.mjs --inventory
```

With no explicit paths, the scanner checks known user, managed and current-project settings. To limit the scan, add `--path` for one file or `--workspace` for a project tree. Either option replaces automatic discovery.

| Task | Arguments to add to `node scanner/check-mcp-posture.mjs` |
| --- | --- |
| [Find a client ID and discovery mode](docs/clients.md) | `--list-clients` |
| [See how to check Cherry Studio without starting a scan](docs/scanning.md#client-input-details) | `--client-info cherry-studio` |
| Inspect an OpenCode file with a custom name | `--client opencode --path settings.jsonc --inventory` |
| [List servers](docs/scanning.md#server-inventory), including those without findings | `--path .mcp.json --inventory` |
| [Search a project](docs/scanning.md#auto-discovered-client-locations) and export JSON | `--workspace . --json` |
| [Compare permissions](docs/policy.md) with a trusted private baseline | `--path .mcp.json --baseline .mcp-baseline.json` |
| [Check selected package versions](docs/supply-chain.md) and an npm lockfile | `--path .mcp.json --supply-chain --lockfile package-lock.json` |
| [Inspect a saved tool list](docs/scanning.md#tool-list-snapshots) | `--tools-list tests/fixtures/tools-list.json` |
| [Export SARIF](docs/reporting.md#sarif-210) with logical locations | `--path .mcp.json --sarif` |

### Server inventory

`--inventory` lists every inspected declaration, even if it has no findings. It shows the launch method, recognized packages, declared versions and explicit enablement when available. Disabled servers are still inspected. See [inventory fields](docs/scanning.md#server-inventory).

### Client discovery and selected inputs

**95 of the [111 client profiles](docs/clients.md) need no extra setup** when their files are in the expected locations. Run the default scan from your project. It checks 89 profiles at known paths and 6 that use shared project files. Each shared file is scanned once, regardless of how many apps use it.

[**See what to prepare for your client**](docs/clients.md#what-to-prepare) for the remaining 16 profiles. The scanner looks for llama.cpp paths in its environment. For mcpo and Browser Use WebUI, select an existing configuration file. The other 13 profiles use MCP JSON or an export. Run `--client-info ID` for an example and known limits.

The scanner reads [local configuration files](docs/scanning.md#scanning-dotfiles). It never requests sign-in credentials or inspects application databases or browser storage.

## Scanner rules

The scanner has [38 rules](docs/rules.md). The default scan checks 30. `--supply-chain` adds one package check and a baseline comparison adds three. A separate tool list mode provides four checks, including one for changes against a trusted list. These rules cover credentials, file access, automatic approvals, shell commands, containers, network settings, package risks and selected signals in tool definitions. Findings describe declared settings. They cannot establish which files a server reads or where it connects at runtime.

To review a tool list you saved from a trusted client or Inspector, use `--tools-list FILE`. The scanner reads the file offline and never contacts the MCP server. [Tool-list input and comparison limits](docs/scanning.md#tool-list-snapshots) explain how to save and review a complete list.

### Compare configuration changes

A [baseline comparison](docs/policy.md) flags new servers, broader permissions and ambiguous matches. For example, widening access from `/docs/public` to `/docs` triggers review. A policy can raise the severity or allow one specific change until a UTC date.

### Offline supply chain checks

The [offline supply chain check](docs/supply-chain.md) compares exact npm and PyPI versions with a dated selection of advisories. Supply an npm lockfile to see version conflicts and [trace affected dependencies](docs/supply-chain.md#trace-an-npm-dependency) from a matching launch request. The scanner never inspects installed code.

### Interpreting results in CI

Check both the exit code and [scan coverage](docs/reporting.md#coverage). A complete scan can find a HIGH issue. An empty scan can exit successfully.

| Exit | Meaning |
| --- | --- |
| `0` | No HIGH finding or input error. Check coverage, server counts and remaining warnings. |
| `1` | At least one HIGH finding. Review the indicated setting. |
| `2` | Input or usage error. Fix it and repeat the scan. |

### SARIF and GitHub Actions

The [GitHub Action](docs/reporting.md#github-actions) requires a zero exit code and `COMPLETE` coverage. It can also [annotate pull requests](docs/reporting.md#pull-request-annotations) or [upload SARIF to GitHub Code Scanning](docs/reporting.md#github-code-scanning). Both options are off by default and include relative paths and line numbers when enabled. Only the upload step sends the SARIF file to GitHub.

## Public benchmark

[Benchmark v3](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/v3) checks which setting to change first and what risk remains. All 100 synthetic cases matched their published expectations, including 35 with shared actions and 65 where no grouping was justified. Seven cases check the order of multiple actions. Run `npm run benchmark -- --v3 --check` from a source checkout.

[Benchmark v2](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/v2) covers 38 rules and four combined risk explanations. The scanner matched 158 of 164 synthetic cases. The [six remaining differences](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/v2#what-the-seven-differences-mean) reflect five labeling errors and one proxy scope mismatch. A separate [targeted supplement](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/supplement) matched 62 of 63 cases. The remaining label expects a Git server to run during a `uvx` version query. These results measure agreement with fixed examples. Production detection rates remain unknown.

Run `npm run benchmark -- --v2 --check` and `npm run benchmark -- --supplement --check` separately from a source checkout. The [original 68-case evaluation](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark) remains available with `npm run benchmark`.

## Container measurements

Does a proxy setting change where a server connects? In [one recorded comparison](https://github.com/yamongsecurity/mcp-security-audit/blob/main/audit/README.md#reading-one-result), the same search succeeded twice. The proxy recorded zero CONNECT requests in one run and two in the other.

[Explore the study](https://yamong.io/blog/we-audited-14-popular-mcp-servers-under-strace) or [inspect the observed routes and 77-run experiment](https://github.com/yamongsecurity/mcp-security-audit/blob/main/audit/README.md#observed-routes). Verify the published records offline with `node audit/verify.mjs`. The separate Docker replay runs third-party code and can access the network. Read the [replay precautions](SECURITY.md#replay-dependencies) first.

## Contributing

[Send synthetic feedback](https://github.com/yamongsecurity/mcp-security-audit/issues/new?template=scanner-feedback.yml) · [Build, test or translate](https://github.com/yamongsecurity/mcp-security-audit/blob/main/CONTRIBUTING.md) · [Report a vulnerability privately](SECURITY.md)

[Verify a candidate build](docs/reporting.md#package-verification) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE) © 2026 Yamong Security
