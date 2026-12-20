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
npm run benchmark -- --v2 --check
npm run benchmark -- --supplement --check
npm run benchmark -- --v3 --check
npm run verify:package
```

CI builds the scanner, validates the packaged schemas and checks the four benchmark datasets on Linux with Node.js 24. Each job in the Node.js 18, 22, 24 and 26 matrix on Linux, macOS and Windows [verifies and installs the same tarball offline](docs/reporting.md#package-verification). None of these checks starts an MCP server or requires the Docker replay experiments.

Windows tests use directory junctions for linked profiles and file symlinks for linked exports. If Windows denies file symlink creation locally, the export test reports a skip and directory tests still run. To run all link checks locally, use a Windows environment with file symlink permission. CI requires both link types.

The build type-checks the TypeScript sources and bundles one ES module. The standalone script includes [smol-toml 1.9.1](https://www.npmjs.com/package/smol-toml/v/1.9.1) with its BSD-3-Clause notice and the parsers from [yaml 2.9.1](https://www.npmjs.com/package/yaml/v/2.9.1) and [semver 7.8.6](https://www.npmjs.com/package/semver/v/7.8.6) with their ISC notices. Use Node.js 24 to build. CI checks that the committed bundle matches the build. You can run `node --test` and `node audit/verify.mjs` offline from a checkout with Node.js alone.

To reproduce the CI package step after `npm ci`, run `npm run build -- --distribution ../mcp-dist` from a clean checkout with a new output directory. The build writes the three files used by the offline verifier to `candidate/` and the license, CycloneDX SBOM and checksums to `evidence/`. The SBOM uses the bundler's input list and locked package metadata. Each SBOM gets its own UUID, so its digest and `SHA256SUMS` change even for identical scanner builds. CI also records the workflow URL.

Maintainers can select **attest** in a manual CI run on protected `main`. Leave **verify-upload** off. After the package and all 12 installation jobs pass, a separate job checks the downloaded files and signs provenance for all six files and the SBOM for both installable artifacts. This creates public GitHub and Sigstore records. It creates no tag or release and leaves npm private. [Verify the signed build](docs/reporting.md#verify-build-attestations) and retain the exact files from that run before the artifacts expire in seven days.

## Make a client profile easy to use

New profiles inspect documented MCP configuration files or an explicitly selected export. Do not discover or query application databases, support them as scan inputs, or access browser storage, credential stores, account sessions or service APIs. If a client requires sign-in, the user performs it in the client and selects a file containing only the intended MCP configuration.

Before adding a profile, establish its native settings path or JSON layout from pinned product documentation or source. Record whether the scanner discovers a known path, a shared project file, an environment-selected location or a user-selected input. Explain preparation, an exact command and coverage limits. Run `node scanner/check-mcp-posture.mjs --client-info ID` to review its static guidance. Keep `--list-clients` stable for scripts.

Add synthetic CLI cases for the selected layout, expected findings, location, redaction, exit code and invalid or incomplete entries. Verify default and workspace discovery where relevant. `COMPLETE` describes the selected input scope and does not establish that the application has no other settings.

## Update the documentation

Start with the [documentation index](docs/README.md). English reference pages describe input formats, limits and output contracts. Keep the localized guides focused on tasks and the rule tables on what to review and how to fix it.

When a change affects a documented command, rule or safety limit, update the affected language guides. Keep CLI flags, rule IDs, JSON keys and expected terminal output unchanged in translations. Run the example with synthetic data, check the exit code and follow links in both directions. Include new language guides in the package file list and package verification.

## Make a change

- Keep the scanner offline and read-only. It does not run configured commands or contact MCP servers.
- Implement scanner rules and normalization in strict TypeScript. Rebuild `scanner/check-mcp-posture.mjs` with `npm run build` and commit both source and generated file.
- For a new client, cite its settings path and layout in [the catalog](docs/clients.md), add the profile to `scanner/src/clients.ts` and exercise it in the CLI tests. Check the actual on-disk format, which can differ from a JSON import. Use a shared convention for a common project file and the selected-input mode for private stores or unverified locations.
- Add synthetic trigger and near-miss cases to the existing relevant domain tests. Check expected rule IDs, severity, location, redaction and exit status.
- Update the rule guide, report schemas or other documentation when behavior or output contracts change.
- Keep public benchmark cases synthetic. Expected labels come from documented behavior and are reviewed independently of scanner output. Keep the [v1](benchmark/README.md), [v2](benchmark/v2/README.md) [supplement](benchmark/supplement/README.md) and [v3](benchmark/v3/README.md) inputs fixed. Document discrepancies before refreshing measured results.
- Treat `audit/` as a separate research harness. Its Docker replay runs third-party packages and is not required for normal scanner changes.

## Open a pull request

Use the repository pull request template. Write the title and description in English for reviewers. Explain the behavior, design, reason, validation results and any security or compatibility impact. Use synthetic examples only and omit credentials, private paths and raw logs.
