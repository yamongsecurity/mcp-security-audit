import fs from 'node:fs'
import { parse } from '../cli.mjs'
import { sha256 } from '../corpus.mjs'
import { parents, prepareV2 } from '../v2/corpus.mjs'

const contexts = {
  ...parents, BROAD_DIRECTORY_APPROVAL: 'AUTO_APPROVE', UNPINNED_PRIVILEGED: 'DOCKER_PRIVILEGED',
  TLS_DISABLED_CREDENTIAL: 'TLS_DISABLED',
}
const actions = new Set(['NARROW_ROOTS', 'PIN_IMAGE', 'LIMIT_DENO_WRITE', 'SECURE_URL', 'VERIFY_TLS',
  'UPDATE_REQUEST', 'UPDATE_LOCK', 'UPDATE_DEPENDENCY', 'REVIEW_HEADER'])
const only = (v, fields) => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every(k => fields.includes(k))
const strings = v => Array.isArray(v) && v.length > 0 && v.every(s => typeof s === 'string' && s.trim())
const words = v => [v.mentions, v.avoids].every(a => a === undefined || strings(a))
const count = v => Number.isSafeInteger(v) && v >= 0

// Resolve one-based ordinals against the corresponding list, never against
// a filtered or sorted view. Each group needs two distinct observations.
export function resolve(group, findings) {
  const { addresses, related } = group
  if (!Array.isArray(addresses) || !addresses.length || !Array.isArray(related))
    throw new Error('Invalid priority members')
  const ids = [...addresses, ...related]
  if (ids.length < 2 || new Set(ids).size !== ids.length ||
    ids.some(i => !Number.isSafeInteger(i) || i < 1 || i > findings.length))
    throw new Error('Invalid priority reference')
  return { addresses: addresses.map(i => findings[i - 1]), related: related.map(i => findings[i - 1]) }
}

function review(row, item) {
  const fail = key => { throw new Error('Invalid ' + key + ' for ' + item.id) }
  const { actions: groups, delta, reviews } = row
  const findings = row.findings.map(f => {
    if (!only(f, ['label', 'at', 'context', 'advisory', 'dependencyPath', 'mentions', 'avoids']) || !words(f))
      fail('finding')
    const { label, at, context, advisory, dependencyPath } = f
    const rule = label.split(':')[0]
    if (context !== undefined && (typeof context !== 'string' || !Object.hasOwn(contexts, context) || contexts[context] !== rule))
      fail('context parent')
    if (rule === 'PACKAGE_ADVISORY') {
      if (!item.lockfile || typeof advisory !== 'string' || !/^GHSA-[a-z0-9]{4}(-[a-z0-9]{4}){2}$/.test(advisory))
        fail('advisory')
    } else if (advisory !== undefined) fail('advisory')
    if (dependencyPath !== undefined && (!advisory || !strings(dependencyPath) || dependencyPath.length < 3 ||
      !dependencyPath.slice(1, -1).every(s => /^(?:dependencies|optionalDependencies)\[[1-9]\d*\]$/.test(s))))
      fail('dependency path')
    const match = typeof at === 'string' && /^(Previous list )?(tools|mcpServers)\[([1-9]\d*)\](?:\.\w+(?:\[\d+\])?)*$/.exec(at)
    if (!match || (match[2] === 'tools') !== Boolean(item.lists) || (match[1] && !item.previous) ||
      +match[3] > (match[1] ? row.previous.tools.length : item.tools ?? item.servers)) fail('location')
    return { ...f, location: match[1] ? at : (item.lists ? 'List #1 ' : 'Custom #1 ') + at }
  })
  if (!Array.isArray(groups)) fail('actions')
  for (const group of groups) {
    if (!only(group, ['action', 'addresses', 'related', 'mentions', 'avoids']) || !actions.has(group.action) || !words(group))
      fail('action')
    const { addresses, related } = resolve(group, findings)
    if (new Set([...addresses, ...related].map(f => f.at.split('.')[0])).size !== 1) fail('cross-declaration action')
  }
  if (item.lockfile ? !Array.isArray(reviews) || reviews.length !== item.servers ||
    reviews.some(s => !['TRACED', 'UNLINKED', 'INCOMPLETE', 'LIMIT'].includes(s)) : reviews !== undefined)
    fail('dependency review')
  if (item.previous && !item.errors.length ? !Array.isArray(delta) || delta.length !== 3 ||
    !delta.every(count) : delta !== undefined) fail('tool change counts')
  return { findings, actions: groups, delta, reviews }
}

export function prepareV3(sets) {
  const labels = new Map()
  const inputs = {}
  for (const [split, rows] of Object.entries(sets)) {
    if (!Array.isArray(rows) || !rows.length) throw new Error('Empty v3 input set')
    for (const row of rows) {
      const { findings, actions, delta, reviews, ...input } = row
      if (!Array.isArray(findings) || 'expected' in input || 'contexts' in input || 'package' in input)
        throw new Error('Invalid v3 case')
      labels.set(input.id, row)
      // Reuse the existing CLI input allowlist and corpus-wide duplicate checks.
      const kind = split === 'controls' ? 'controls' : input.lists ? 'tools' : 'config'
      const cases = inputs[kind] ??= []
      cases.push({ ...input, expected: findings.map(f => f.label) })
    }
  }
  const data = prepareV2(inputs)
  for (const item of [...data.cases, ...data.controls]) item.review = review(labels.get(item.id), item)
  return data
}

export function corpusV3() {
  const sets = {}, digests = {}
  for (const name of ['access.json', 'network.json', 'ranking.json', 'supply.json', 'tools.json', 'controls.json', 'criteria.md']) {
    const data = fs.readFileSync(new URL(name, import.meta.url))
    digests[name] = sha256(data)
    if (name.endsWith('.json')) sets[name.slice(0, -5)] = parse(data)
  }
  return { ...prepareV3(sets), digests }
}
