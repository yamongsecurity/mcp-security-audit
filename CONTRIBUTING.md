# Contributing

Thanks for helping improve MCP Security Audit. This guide covers changes to the scanner, its tests and documentation.

## Report a problem

Use the [scanner feedback form](https://github.com/yamongsecurity/mcp-security-audit/issues/new?template=scanner-feedback.yml) for bugs, false positives, missed findings and documentation issues. Provide a minimal synthetic example, the scanner commit, operating system, Node.js version, expected result and observed result. Do not post real MCP configuration, credentials, private paths or raw logs.

Use the private vulnerability reporting link in [SECURITY.md](SECURITY.md) for security vulnerabilities. Do not report them in a public issue or pull request.

## Set up and run checks

The scanner runs on Node.js 18 or newer. Use Node.js 24 to rebuild it. From the repository root, install the locked development tools and run the scanner checks.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm test
npm run benchmark -- --check
npm run verify:package
```

CI builds the scanner, validates the packaged schemas and checks the benchmark on Linux with Node.js 24. Each job in the Node.js 18, 22, 24 and 26 matrix on Linux, macOS and Windows [verifies and installs the same tarball offline](docs/reporting.md#package-verification). None of these checks starts an MCP server or requires the Docker replay experiments.

The build type-checks the TypeScript sources and bundles one ES module. The standalone script includes [smol-toml 1.9.1](https://www.npmjs.com/package/smol-toml/v/1.9.1) with its BSD-3-Clause notice and the ESM parser from [yaml 2.9.1](https://www.npmjs.com/package/yaml/v/2.9.1) with its ISC notice. The build also embeds [SQLite WASM 3.55.0-build1](https://www.npmjs.com/package/@sqlite.org/sqlite-wasm/v/3.55.0-build1) and its notices. Use Node.js 24 to build. The snapshot worker supplies the WASM bytes directly, so the standalone script needs no external WASM file or package. CI checks that the committed bundle matches the build. You can run `node --test` and `node audit/verify.mjs` offline from a checkout with Node.js alone.

### Verify the Cherry Studio schema

Use the [pinned migration journal](https://github.com/CherryHQ/cherry-studio/blob/c7f224673d6e9e1e56344232308daee827d8091b/migrations/sqlite-drizzle/meta/_journal.json) and SQL files from the same revision. For each migration, pair its `when` timestamp with the lowercase SHA-256 of the SQL file bytes. The reader checks the SHA-256 of the UTF-8 `JSON.stringify` representation of the ordered array of pairs. Check any previously accepted revisions against the [restore verifier](https://github.com/CherryHQ/cherry-studio/blob/c7f224673d6e9e1e56344232308daee827d8091b/src/main/data/db/restore/appliedChain.ts). Confirm the column definitions and server behavior before accepting another database version.

`tests/fixtures/cherry.snapshot.sqlite` is a synthetic `VACUUM INTO` database with the 52 migration pairs, a reduced registry and an unrelated message. Use synthetic data for every fixture. The CLI tests use the bundled reader across the support matrix. On Node.js 24 and later, the tests also use built-in SQLite to generate malformed and oversized variants.

### Verify the DeepChat and ChatWise schemas

Use a new, isolated profile with networking disabled. Compare the scanner's inventory before adding a synthetic MCP server, after saving it, after editing it and after deleting it. Keep app data outside the repository. Generate test fixtures from empty SQLite databases using reduced tables, synthetic values and `VACUUM INTO`. Never check in a database made by the app.

- **DeepChat v1.1.5** uses [separate settings and registry tables](https://github.com/ThinkInAIXYZ/deepchat/blob/caa527192234da2574310a0126af3f01832feae5/src/main/mcp/data/settingsTable.ts#L40-L75). Compare the maximum schema version and sorted configuration migration IDs with a fresh install. Check [the shipped presets](https://github.com/ThinkInAIXYZ/deepchat/blob/caa527192234da2574310a0126af3f01832feae5/src/main/mcp/settings.ts#L254-L444) against `scanner/src/deepchat.ts`. Verify that a new profile reports no external servers and editing a preset's credentials brings it into scope.
- **ChatWise 26.9.1** uses SQLx. The [Linux x64 AppImage](https://releases.chatwise.app/26.9.1/ChatWise-26.9.1.AppImage) SHA-512 was `513d42d1e3331dce3cd46b4c939e66e779fecfd384b3cb08626be309673ae1279853e8b294d793303772506b4142544c60e7db8471c25d6d82d20ae3b7bb2425`. Verify it against the [release manifest](https://releases.chatwise.app/releases). The migration fingerprint is the SHA-256 of the UTF-8 `JSON.stringify` representation of the 36 arrays `[version, success, hex(checksum)]` in ascending version order. Versions and success flags are numbers. Each checksum is a 48-byte blob rendered as uppercase hexadecimal.

## Update the documentation

Start with the [documentation index](docs/README.md). English reference pages describe input formats, limits and output contracts. Keep the localized guides focused on tasks and the rule tables on what to review and how to fix it.

When a change affects a documented command, rule or safety limit, update the affected language guides. Keep CLI flags, rule IDs, JSON keys and expected terminal output unchanged in translations. Run the example with synthetic data, check the exit code and follow links in both directions. Include new language guides in the package file list and package verification.

## Make a change

- Keep the scanner offline and read-only. It does not run configured commands or contact MCP servers.
- Implement scanner rules and normalization in strict TypeScript. Rebuild `scanner/check-mcp-posture.mjs` with `npm run build` and commit both source and generated file.
- For a new client, cite its settings path and layout in [the catalog](docs/clients.md), add the profile to `scanner/src/clients.ts` and exercise it in the CLI tests. Check the actual on-disk format, which can differ from a JSON import. Use a shared convention for a common project file and the export mode for private stores or unverified locations.
- Add synthetic trigger and near-miss cases to the existing relevant domain tests. Check expected rule IDs, severity, location, redaction and exit status.
- Update the rule guide, report schemas or other documentation when behavior or output contracts change.
- Keep public benchmark cases synthetic. Expected labels come from documented behavior and are reviewed independently of scanner output. Use the benchmark reference procedure when measured results change.
- Treat `audit/` as a separate research harness. Its Docker replay runs third-party packages and is not required for normal scanner changes.

## Open a pull request

Use the repository pull request template. Write the title and description in English for reviewers. Explain the behavior, design, reason, validation results and any security or compatibility impact. Use synthetic examples only and omit credentials, private paths and raw logs.
