import { readFileSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild-wasm'

const license = readFileSync('node_modules/@sqlite.org/sqlite-wasm/LICENSE.md', 'utf8')
const { outputFiles } = await build({
  write: false,
  entryPoints: ['scanner/src/cli.ts'],
  outfile: 'scanner/check-mcp-posture.mjs',
  platform: 'node',
  format: 'esm',
  target: 'node18',
  bundle: true,
  alias: { yaml: './node_modules/yaml/browser/index.js' },
  loader: { '.wasm': 'binary' },
  banner: { js: '// Generated from scanner/src/cli.ts by npm run build. Node.js 18+, no packages to install.' },
  footer: { js: '/* @sqlite.org/sqlite-wasm\n' + license + '\n*/' },
})
// Normalize whitespace-only lines in the bundled SQLite API documentation.
const [script] = outputFiles
writeFileSync(script.path, script.text.replace(/^[ \t]+$/gm, ''), { mode: 0o755 })
