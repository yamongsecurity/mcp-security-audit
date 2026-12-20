# Offline MCP supply chain checks

[Documentation](README.md) · [Quickstart](../README.md#quickstart) · [Included advisories](#included-advisories) · [Freshness](#freshness-and-updates)

Use `--supply-chain` to compare MCP package declarations with a snapshot bundled in the standalone scanner. No registry, package manager, server or update service runs during the scan.

```sh
node scanner/check-mcp-posture.mjs --path tests/fixtures/supply-chain.json --supply-chain
node scanner/check-mcp-posture.mjs --path tests/fixtures/supply-chain.json \
  --supply-chain --lockfile tests/fixtures/npm-evidence.json --json
```

Both examples intentionally exit 1. In the second example, `mcp-remote` matches the same advisory in both files. Playwright matches only in the lockfile. Check which version your project will use before deciding what to update.

## Two sources of evidence

**Declared** is the version in a recognized package request. Examples include `npx mcp-remote@0.1.15`, `deno run npm:@playwright/mcp@0.0.39` and `uvx --from mcp-server-git==2025.12.18 mcp-server-git`. Selected npm, pnpm, Yarn, Bun, uv and pipx launch forms are supported. The comparison accepts three numeric components with up to nine digits each and an optional leading `v`. It skips ranges, labels, prereleases, build metadata and components padded with zeros. PyPI names are normalized for case and runs of `-`, `_` and `.`.

In `npx --loglevel error mcp-remote@0.1.15`, the scanner checks `mcp-remote@0.1.15`. It skips the values of selected launcher options, whether passed separately or with `=`. Launcher option parsing stops at `--` or the first positional argument.

| Launcher | Examples of options that take a value |
| --- | --- |
| `npx`, `npm exec`, `npm x` | `--loglevel`, `--userconfig`, `--workspace`, `-w` (workspace) |
| `uvx`, `uv tool run` | `--index`, `--default-index`, `--cache-dir`, `-w` (additional dependency) |

Use `uvx mcp-server-git@2025.12.18` or `uvx --from mcp-server-git==2025.12.18 mcp-server-git` to declare a version. The [uvx version flag](https://github.com/astral-sh/uv/blob/3f339bd8176a51e7cc1d810b81a0dac46e79b722/crates/uv-cli/src/lib.rs#L5239-L5246) prints the launcher's version and exits. Before a tool name, `--version`, `-V`, `--help` and `-h` on `uvx`, `uv tool run` or `pipx run` display launcher information or are invalid. The scanner reports no package, marks declared evidence `UNSUPPORTED` and cannot match a baseline target. Credentials in the arguments are still checked. After the tool name, these flags leave the package request intact.

Inventory and package-specific checks use the same normalized PyPI names. For example, `RETIRED` applies to [PyPI's archived `mcp-server-sqlite`](https://pypi.org/project/mcp-server-sqlite/). The [npm package](https://github.com/madnh/mcp-server-sqlite) is a separate project. Both declarations can appear in the inventory. Check `supplyChain.entries[].ecosystem` for the registry family. Both packages return `NO_DATA` for exact versions because the snapshot contains no advisories for either project. Local commands and modules retain their existing checks.

### npm aliases and Git sources

- For `npx`, `npm exec` and `npm x`, the [npm alias](https://github.com/npm/cli/blob/bfacd33ccbcd908480610703b60455d2da5b57a9/docs/lib/content/using-npm/package-spec.md#L31-L41) `demo@npm:mcp-remote@0.1.15` requests `mcp-remote@0.1.15`. That version triggers HIGH with `--supply-chain`. A tag or range remains unpinned. Nested aliases and non-registry alias targets do not supply package evidence.
- A package requested with `--package`, `--from` or `--spec` can provide more than one executable. Advisory checks still apply to the package. Server-specific scope checks require a matching executable.
- For direct `git+https://` and `git+ssh://` requests, the scanner recognizes a full 40-digit hexadecimal commit ID after `#` in an [npm Git spec](https://github.com/npm/cli/blob/bfacd33ccbcd908480610703b60455d2da5b57a9/docs/lib/content/using-npm/package-spec.md#L75-L87) or after `@` in [uvx or uv tool run with --from](https://github.com/astral-sh/uv/blob/3f339bd8176a51e7cc1d810b81a0dac46e79b722/docs/guides/tools.md#L122-L143). Branches, tags, abbreviated IDs and URLs with a query or extra fragment still trigger `UNPINNED`.
- A declared Git pin only suppresses the floating-version warning for that request. The scanner does not verify the commit or its contents. A Git URL alone leaves registry evidence `UNSUPPORTED` and baseline identity unresolved.

### npm lockfile evidence

**Locked** is optional evidence from a single [npm package-lock v2 or v3](https://docs.npmjs.com/cli/v11/configuring-npm/package-lock-json/#packages). Pass `--lockfile` with `--supply-chain` and exactly one `--path`. Choose the matching project yourself. The scanner never discovers lockfiles, follows paths in a configuration or reads installed packages.

- Only `packages["node_modules/<name>"]` for a recognized npm request is eligible. An alias uses its own installation directory and the entry must explicitly name the registry package. For `demo@npm:mcp-remote@0.1.15`, check `node_modules/demo` with `"name": "mcp-remote"`. The scanner never substitutes `node_modules/mcp-remote` for that alias.
- Nested dependencies and unrelated records are ignored. The scanner skips links, mismatched names and resolved locations outside the expected npm registry tarball URL. npm can omit the URL. A matching record cannot establish the registry used at runtime.
- `locked.integrity` is `RECORDED` for a recognized SHA-512 or SHA-1 metadata shape, `MISSING` for an absent field, `UNRECOGNIZED` for other values and `null` without usable evidence. The scanner never downloads or hashes package contents.
- `conflict` is true when both exact versions are known and differ. Keep both in view. A launcher can resolve packages independently of the supplied lockfile.
- The same 8 MiB limit and local file protections apply to both inputs. An unreadable or malformed lockfile or unsupported format gives exit 2. Findings from the configuration remain available.

## Reading the result

`PACKAGE_ADVISORY` gives HIGH for a declared version in a high or critical advisory range. A moderate advisory or a match solely in the lockfile gives WARN. Each advisory is reported once per distinct package request at a server, even if the lockfile corroborates the match. See the [rule guide](rules.md#supply-chain) for an example fix.

JSON v1 adds `supplyChain` only when requested. SARIF includes it under `runs[0].properties`. Check `snapshot` first, then `entries`. Each server has at least one entry. A launcher with multiple recognized requests can have several. Use the logical `location` to join with `--inventory` in JSON. The `advisory` on a finding identifies the corresponding GitHub advisory. Each matching source lists its own `advisories`.

| Status on `declared` or `locked` | Meaning |
| --- | --- |
| `MATCH` | This version falls in at least one included range. Check the advisory for conditions and fixes. |
| `NO_MATCH` | The version falls outside the listed ranges for this package in the current snapshot. Other vulnerabilities may exist. |
| `NO_DATA` | Exact version available, no included records for this ecosystem and package. |
| `UNKNOWN_VERSION` | No comparable exact version. |
| `UNSUPPORTED` | No attributable public package request or unsupported lock evidence. This includes remote endpoints and container images. |
| `NOT_PROVIDED` / `MISSING` | No lockfile requested / no matching top-level lock entry. |
| `EXPIRED` | An expired snapshot cannot give a current negative result. |
| `INVALID` | The snapshot or requested lockfile failed validation. Review `errors`. |

The CLI keeps the [usual exit codes](reporting.md#json-v1). Configuration coverage can be `COMPLETE` while package evidence is missing. In the [GitHub Action](reporting.md#github-actions), `supply-chain: 'true'` additionally requires a fresh snapshot. It does not require every package to be covered.

## Included advisories

This is a curated subset of the [GitHub Advisory Database at the pinned revision](https://github.com/github/advisory-database/tree/b68ccbd9838c45d3be058a589fb7fd088d3e9ae4/advisories/github-reviewed), reviewed on **2026-12-17**. The table covers eight GitHub-reviewed records for four packages. The scanner does not evaluate transitive dependencies, package contents, exploitability or unpublished advisories.

| Ecosystem and package | Included versions | Advisory |
| --- | --- | --- |
| npm `mcp-remote` | `>=0.0.5` and `<0.1.16` | [CVE-2025-6514](https://github.com/advisories/GHSA-6xpm-ggf7-wc3p) |
| npm `@modelcontextprotocol/server-filesystem` | `<=0.6.2` or from `2025.1.14` up to but excluding `2025.7.1` | [CVE-2025-53109](https://github.com/advisories/GHSA-q66q-fx2p-7w4m), [CVE-2025-53110](https://github.com/advisories/GHSA-hc55-p739-j48w) |
| npm `@playwright/mcp` | `<0.0.40` | [CVE-2025-9611](https://github.com/advisories/GHSA-6fg3-hvw7-2fwq) |
| PyPI `mcp-server-git` | `<2025.9.25` | [CVE-2025-68143](https://github.com/advisories/GHSA-5cgr-j3jf-jw3v) |
| PyPI `mcp-server-git` | `<2025.12.18` | [CVE-2025-68144](https://github.com/advisories/GHSA-9xwc-hfwc-8w59), [CVE-2025-68145](https://github.com/advisories/GHSA-j22h-9j4x-23w5) |
| PyPI `mcp-server-git` | `<2026.1.14` | [CVE-2026-27735](https://github.com/advisories/GHSA-vjqx-cfc4-9h6v) |

## Freshness and updates

`snapshot` contains the upstream source and revision, review date (`asOf`), exclusive expiry date (`expires`) and SHA-256 of the compact JSON. The digest checks consistency with the scanner's embedded pin. Verify the scanner revision separately. Anyone who can replace the script could replace both the data and the pin.

The 90-day review window uses UTC. The snapshot is `FRESH` until **2027-03-17 00:00 UTC**, then `EXPIRED`. Positive matches remain visible after expiry. A digest mismatch or system date before the review date gives `INVALID` and exit 2. Use an updated, reviewed scanner to refresh the data. There are no automatic updates.

Maintainers adapting a newer [GitHub Advisory Database](https://github.com/github/advisory-database) revision should review non-withdrawn records, retain the ecosystem, package, GHSA, CVE, severity and each affected range, and update the dates and revision in `scanner/src/advisories.json`. The data is adapted under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Preserve separate ranges and the inclusive `last_affected` or exclusive `fixed` boundary. Only stable three-part bounds and the special start marker `0` are supported.

From the source checkout, compute the new pin after checking the ranges against the upstream records.

```sh
node -e "const data = require('./scanner/src/advisories.json'); console.log(require('node:crypto').createHash('sha256').update(JSON.stringify(data)).digest('hex'))"
```

Update the pin in `scanner/src/supply-chain.ts`, the range tests and this table together. Rebuild and follow the [package verification steps](reporting.md#package-verification).
