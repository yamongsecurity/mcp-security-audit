import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { parse } from './cli.mjs'

export const sha256 = data => createHash('sha256').update(data).digest('hex')
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
export const label = value => typeof value === 'string' && /^[A-Z][A-Z_]+:(HIGH|WARN|INFO)$/.test(value)
const fields = ['id', 'why', 'format', 'config', 'baseline', 'servers', 'requireProxy', 'supplyChain', 'lockfile', 'expected']

function fixture(name) {
  if (typeof name !== 'string' || !/^[a-z-]+\.(jsonc?|toml)$/.test(name)) throw new Error('Invalid fixture name')
  const url = new URL('../tests/fixtures/' + name, import.meta.url)
  if (!fs.lstatSync(url).isFile()) throw new Error('Expected a regular fixture')
  return fs.readFileSync(url, 'utf8')
}

function document(value, format) {
  if (format === 'json' ? object(value) : typeof value === 'string' && value.trim())
    return format === 'json' ? JSON.stringify(value) : value
  throw new Error('Invalid ' + format + ' input')
}

// Normalize trusted, checked-in data only. No case can supply CLI flags,
// executable paths, environment variables or output filenames.
export function prepare(rows, split) {
  if (!Array.isArray(rows) || !rows.length) throw new Error('Empty or invalid corpus')
  const controls = split === 'coverage'
  const regression = split === 'regression'
  const allowed = controls ? ['id', 'config', 'format', 'workspace', 'status', 'servers', 'errors']
    : regression ? ['id', 'why', 'fixture', 'lockFixture', 'servers', 'expected', 'supplyChain'] : fields
  const ids = new Set()
  const inputs = new Set()
  return rows.map((row, i) => {
    if (!object(row) || typeof row.id !== 'string' || !/^[a-z][a-z0-9-]{1,70}$/.test(row.id) || ids.has(row.id))
      throw new Error('Invalid or duplicate case ID at row ' + (i + 1))
    ids.add(row.id)
    const { id, servers = 1, expected, supplyChain = false, requireProxy = false, workspace = false } = row
    const format = regression ? row.fixture?.split('.').at(-1) : row.format ?? 'json'
    if (Object.keys(row).some(key => !allowed.includes(key)) ||
      !['json', 'jsonc', 'toml'].includes(format) || !Number.isInteger(servers) || servers < (controls ? 0 : 1) ||
      [supplyChain, requireProxy, workspace].some(flag => typeof flag !== 'boolean'))
      throw new Error('Invalid case settings for ' + id)
    if (controls) {
      if (!['ERROR', 'PARTIAL', 'UNSUPPORTED', 'NO_INPUTS', 'NO_SERVERS'].includes(row.status) ||
        workspace !== (row.status === 'NO_INPUTS') || !Array.isArray(row.errors))
        throw new Error('Invalid coverage control for ' + id)
    } else if (!Array.isArray(expected) || !expected.every(label) || typeof row.why !== 'string' || !row.why.trim()) {
      throw new Error('Invalid labels or rationale for ' + id)
    }

    const config = workspace ? undefined : regression ? fixture(row.fixture) : document(row.config, format)
    const baseline = row.baseline === undefined ? undefined : document(row.baseline, format)
    const lockfile = row.lockFixture !== undefined ? fixture(row.lockFixture)
      : row.lockfile === undefined ? undefined : document(row.lockfile, 'json')
    if (lockfile && !supplyChain) throw new Error('Lockfile without supply chain scan for ' + id)
    const key = JSON.stringify([format, config, baseline, lockfile, supplyChain, requireProxy])
    if (inputs.has(key)) throw new Error('Duplicate input at ' + id)
    inputs.add(key)
    return { id, servers, format, config, baseline, lockfile, supplyChain, requireProxy, workspace,
      expected, status: row.status ?? 'COMPLETE', errors: row.errors ?? [] }
  })
}

export function corpus(split) {
  const data = fs.readFileSync(new URL('./' + split + '.json', import.meta.url))
  const cases = prepare(parse(data), split)
  // Include referenced fixture contents so replacing a file changes the corpus ID.
  return { cases, digest: sha256(JSON.stringify([sha256(data), cases])) }
}
