import { writeFileSync } from 'node:fs'
import { build } from 'esbuild-wasm'

const { outputFiles } = await build({
  write: false,
  entryPoints: ['scanner/src/cli.ts'],
  outfile: 'scanner/check-mcp-posture.mjs',
  platform: 'node',
  format: 'esm',
  target: 'node18',
  bundle: true,
  // The bundled range parser must never log untrusted lockfile data to stderr.
  define: { 'process.env.NODE_DEBUG': 'undefined' },
  alias: { yaml: './node_modules/yaml/browser/index.js' },
  banner: { js: '// Generated from scanner/src/cli.ts by npm run build. Node.js 18+, no packages to install.' },
})
const [script] = outputFiles
writeFileSync(script.path, script.contents, { mode: 0o755 })
