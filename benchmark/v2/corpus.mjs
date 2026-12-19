import fs from 'node:fs'
import { parse } from '../cli.mjs'
import { label, prepare, sha256 } from '../corpus.mjs'

// This taxonomy belongs to the frozen evaluation. Keep new scanner findings
// visible as extra predictions without silently enlarging the labeled set.
export const areas = {
  credentials: ['ARG_SECRET', 'DB_PASSWORD', 'REMOTE_SECRET', 'ENV_CREDENTIALS'],
  approvals: ['AUTO_APPROVE'],
  filesystem: ['FILESYSTEM_SCOPE', 'GIT_SCOPE', 'MEMORY_PATH', 'BROWSER_SCOPE'],
  supply: ['UNPINNED', 'RETIRED', 'UNMAINTAINED', 'RUNTIME_INSTALL', 'PACKAGE_ADVISORY'],
  runtime: ['UNSAFE_CAPABILITY', 'TEMP_EXECUTABLE', 'INLINE_CODE', 'SHELL_WRAPPER', 'REMOTE_CODE_PIPE',
    'ENV_WRAPPER', 'DOCKER_PRIVILEGED', 'DOCKER_HOST_NET', 'DOCKER_SECURITY_PROFILE', 'DOCKER_DEVICE',
    'DOCKER_HOST_IPC', 'DOCKER_CAPABILITY', 'DOCKER_ENV_PASSTHROUGH'],
  network: ['INSECURE_REMOTE_URL', 'TLS_DISABLED', 'PROXY_REVIEW', 'WILDCARD_BIND'],
  tools: ['TOOL_INSTRUCTION', 'TOOL_NAME_COLLISION', 'TOOL_HEADER_EXPOSURE', 'TOOL_DEFINITION_CHANGE'],
  comparison: ['NEW_SERVER', 'PERMISSION_EXPANSION', 'AMBIGUOUS_SERVER'],
}
export const parents = {
  BROAD_FILE_APPROVAL: 'AUTO_APPROVE',
  UNPINNED_WRITE: 'UNPINNED',
  CLEARTEXT_CREDENTIAL: 'INSECURE_REMOTE_URL',
  NEW_TARGET_CREDENTIAL: 'NEW_SERVER',
}

const rules = new Set(Object.values(areas).flat())
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v)
const count = v => Number.isSafeInteger(v) && v >= 0
const validClient = v => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(v)

function normalize(row, split) {
  if (!object(row) || typeof row.id !== 'string' || !/^[a-z][a-z0-9-]{1,70}$/.test(row.id))
    throw new Error('Invalid v2 case ID')
  const { id, why, expected, contexts = [], status, errors, client, package: pkg, ...input } = row
  const control = split === 'controls'
  const fail = field => { throw new Error('Invalid ' + field + ' for ' + id) }
  if (typeof why !== 'string' || !why.trim() || !Array.isArray(expected) ||
    !expected.every(v => label(v) && rules.has(v.split(':')[0]))) fail('labels or rationale')
  if (!Array.isArray(contexts)) fail('contexts')
  const available = expected.map(v => v.split(':')[0])
  for (const context of contexts) {
    if (typeof context !== 'string' || !Object.hasOwn(parents, context)) fail('context ID')
    const index = available.indexOf(parents[context])
    if (index < 0) fail('context parent')
    available.splice(index, 1)
  }
  if (control) {
    if (!['ERROR', 'PARTIAL', 'UNSUPPORTED', 'NO_SERVERS'].includes(status) ||
      !Array.isArray(errors) || !errors.every(e => typeof e === 'string' && /^[A-Z_]+$/.test(e)) ||
      (errors.length > 0) !== ['ERROR', 'PARTIAL'].includes(status)) fail('control status')
  } else if (status !== undefined || errors !== undefined) fail('scored coverage')
  if (split === 'supply') {
    if ((pkg !== null && (typeof pkg !== 'string' || !pkg.trim())) || (input.servers ?? 1) !== 1) fail('package label')
  } else if (pkg !== undefined) fail('unexpected package label')

  const common = { id, expected, contexts, status: status ?? 'COMPLETE', errors: errors ?? [] }
  if (split === 'tools' || (control && 'lists' in input)) {
    const { lists, previous, tools, files = lists?.length } = input
    if (client !== undefined || Object.keys(input).some(key => !['lists', 'previous', 'tools', 'files'].includes(key)) ||
      !Array.isArray(lists) || !lists.length || lists.length > 16 || !lists.every(object) ||
      (previous !== undefined && (!object(previous) || lists.length !== 1)) || !count(tools) ||
      !count(files) || files > lists.length || (!control && files !== lists.length)) fail('tool input')
    return { ...common, lists: lists.map(v => JSON.stringify(v)), previous: JSON.stringify(previous), tools, files, servers: 0 }
  }

  if (client !== undefined && !validClient(client)) fail('client')
  const [config] = prepare([control ? { id, ...input, status, errors } : { id, ...input, why, expected }],
    control ? 'coverage' : 'evaluation')
  return { ...config, ...common, client, package: pkg }
}

export function inputKey(item) {
  return JSON.stringify([item.client, item.format, item.config, item.baseline, item.lockfile,
    item.supplyChain, item.requireProxy, item.lists, item.previous])
}

export function prepareV2(sets) {
  const ids = new Set()
  const inputs = new Set()
  const cases = []
  const controls = []
  for (const [split, rows] of Object.entries(sets)) {
    if (!Array.isArray(rows) || !rows.length) throw new Error('Empty v2 input set')
    for (const row of rows) {
      const item = normalize(row, split)
      if (ids.has(item.id)) throw new Error('Duplicate case ID ' + item.id)
      ids.add(item.id)
      const key = inputKey(item)
      if (inputs.has(key)) throw new Error('Duplicate input at ' + item.id)
      inputs.add(key)
      if (split === 'controls') controls.push(item)
      else cases.push(item)
    }
  }
  return { cases, controls }
}

export function corpusV2(supplement = false) {
  const sets = {}
  const digests = {}
  const directory = new URL(supplement ? '../supplement/' : './', import.meta.url)
  const files = supplement ? ['runtime.json', 'contexts.json', 'criteria.md']
    : ['access.json', 'runtime.json', 'supply.json', 'tools.json', 'controls.json', 'criteria.md']
  for (const name of files) {
    const data = fs.readFileSync(new URL(name, directory))
    digests[name] = sha256(data)
    if (name.endsWith('.json')) sets[name.slice(0, -5)] = parse(data)
  }
  return { ...prepareV2(sets), digests }
}
