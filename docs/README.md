# MCP Security Audit documentation

Choose a language for the first scan, interpreting a report and reviewing a rule. Commands, rule IDs and CLI messages stay in English so you can search for the exact text in your terminal.

| Language | Getting started | All 38 rules |
| --- | --- | --- |
| English | [Run a scan](../README.md#quickstart) | [Findings and fixes](rules.md) |
| 한국어 | [사용 가이드](ko/README.md) | [탐지 규칙과 조치 방법](ko/rules.md) |
| 日本語 | [使い方](ja/README.md) | [検出ルールと対処方法](ja/rules.md) |
| 简体中文 | [使用指南](zh-CN/README.md) | [检测规则与修复建议](zh-CN/rules.md) |
| Español | [Guía de uso](es/README.md) | [Reglas y soluciones](es/rules.md) |

## Technical reference

Detailed client profiles, scan behavior, reporting, baseline policies and supply-chain checks are documented in English. Each language guide above covers the main workflows and links to these references.

| Question | Where to look |
| --- | --- |
| Which build should I use? | [Install or upgrade the scanner](reporting.md#install-and-upgrade) and [refresh a trusted baseline](policy.md#upgrade-a-baseline) |
| Which clients and configuration formats can I inspect? | [Client IDs, file paths and sources](clients.md) |
| What does a client profile need? | Run `node scanner/check-mcp-posture.mjs --client-info ID` for its input type, discovery paths or file shape, example command and known limits. |
| Which files did the scanner read? | [Client paths](scanning.md#auto-discovered-client-locations), [inventory fields](scanning.md#server-inventory) and [troubleshooting](scanning.md#troubleshooting) |
| Did a server gain access? | [Save a baseline](policy.md#create-and-compare-a-baseline), [match changes](policy.md#how-changes-are-matched) and [review exceptions](policy.md#policy-format) |
| Which packages and versions are covered? | [Advisory list](supply-chain.md#included-advisories), [npm lockfile evidence](supply-chain.md#two-sources-of-evidence) and [expiration](supply-chain.md#freshness-and-updates) |
| Can CI accept this scan? | [Exit codes](reporting.md#json-v1), [coverage](reporting.md#coverage) and [GitHub Actions](reporting.md#github-actions) |
| How do I integrate with another tool? | [JSON v1](reporting.md#json-v1), [JSON Schema](../schemas/report-v1.json) and [SARIF 2.1.0](reporting.md#sarif-210) |
| What information leaves the checkout? | [Security policy](../SECURITY.md), [PR annotations](reporting.md#pull-request-annotations) and [Code Scanning](reporting.md#github-code-scanning) |
| How can I review MCP tool descriptions and schemas offline? | [Select and compare a saved tool list](scanning.md#tool-list-snapshots) |
| How do I check a downloaded build? | [Package verification and compatibility](reporting.md#package-verification) |

## In the source repository

- [Benchmark v3](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/v3) checks attribution, dependency paths, tool changes and the order of recommended actions.
- [Benchmark v2](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/v2) covers all 38 rules, with a separate [v1 reference](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark).
- [Proxy research](https://github.com/yamongsecurity/mcp-security-audit/tree/main/audit) records observed network behavior in specific environments.
- [Contributing](https://github.com/yamongsecurity/mcp-security-audit/blob/main/CONTRIBUTING.md) covers building the scanner, reporting mistakes and updating translations.
