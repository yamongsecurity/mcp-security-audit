import { createHash, randomBytes } from 'node:crypto'
import {
  directoryPath, maxAncestors, maxGrants, scopeEnvKey, splitScopePaths, type FilesystemAccess, type PathSyntax,
} from './filesystem'
import { inputError, MAX_BYTES } from './inputs'
import { declaredEnabled } from './inventory'
import { serverName, type Context, type Launch } from './launch'
import { isMap, type Origin, type Server, type TargetReview } from './model'
import type { NetworkLaunch } from './network'
import type { Locate, Point } from './source-lines'
import { genericApprovalLists, type ToolPolicy } from './approvals'

interface Observation {
  server: Server
  policy?: ToolPolicy
  raw: Record<string, unknown>
  launch: Launch
  network: NetworkLaunch
  context: Context
  location: string
  origin: Origin
  container: string
  project?: string
  capabilities: number[]
  syntax: PathSyntax
  filesystem?: FilesystemAccess
  targetReview?: TargetReview
  unrestrictedGit: boolean
  locate?: Locate
}
export type Observer = (entry: Observation) => void

export interface State {
  target: string | null
  enabled: boolean
  approvals: string[]
  restricted: boolean
  tools: string[]
  forwarded: string[]
  roots: string[]
  capabilities: string[]
}

export interface Baseline {
  baselineVersion: 1
  scope: 'file' | 'workspace'
  salt: string
  servers: State[]
}

type ToolPermission = 'CODEX_TOOLS' | 'MCP_TOOLS'
export type Permission = 'ENABLEMENT' | 'AUTO_APPROVE' | ToolPermission | 'FORWARDED_ENV' | 'DIRECTORY' | 'CAPABILITY'
export interface Current {
  state: State
  targetReview?: TargetReview
  toolPermission?: ToolPermission
  location: string
  ancestors: Map<string, string[]>
  writable?: Map<string, string[]>
  writableBinds: string[]
  points: Map<string, Point>
}

const maxServers = 10_000
// Existing v1 approval names are strings. A structured marker unambiguously
// identifies a list of exclusions, even if a tool shares the marker's name.
export const allExcept = { allExcept: true } as const
const sorted = (items: string[]) => [...new Set(items)].sort()
export const digest = (...parts: unknown[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex')
export const isDigest = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)

export function newBaseline(scope: Baseline['scope']): Baseline {
  return { baselineVersion: 1, scope, salt: randomBytes(16).toString('hex'), servers: [] }
}

export function parseBaseline(doc: unknown, scope: Baseline['scope']): Baseline {
  if (!isMap(doc) || Object.keys(doc).length !== 4 || doc.baselineVersion !== 1 || doc.scope !== scope ||
    typeof doc.salt !== 'string' || !/^[a-f0-9]{32}$/.test(doc.salt) || !Array.isArray(doc.servers))
    inputError('INVALID_BASELINE')
  if (doc.servers.length > maxServers) inputError('COMPARISON_LIMIT')
  let grants = 0
  function list(values: unknown) {
    if (!Array.isArray(values) || !values.every(isDigest) || new Set(values).size !== values.length)
      inputError('INVALID_BASELINE')
    grants += values.length
    if (grants > maxGrants) inputError('COMPARISON_LIMIT')
    return values.sort()
  }
  // Reconstruct in canonical order, independent of the input object's key order.
  const servers = doc.servers.map((s: unknown) => {
    if (!isMap(s) || Object.keys(s).length !== 8 || !(s.target === null || isDigest(s.target)) ||
      typeof s.enabled !== 'boolean' || typeof s.restricted !== 'boolean') inputError('INVALID_BASELINE')
    return {
      target: s.target, enabled: s.enabled, approvals: list(s.approvals), restricted: s.restricted,
      tools: list(s.tools), forwarded: list(s.forwarded), roots: list(s.roots), capabilities: list(s.capabilities),
    }
  })
  return { baselineVersion: 1, scope, salt: doc.salt, servers }
}

export function serialize(baseline: Baseline, current: Current[]) {
  const text = JSON.stringify({ ...baseline, servers: current.map(c => c.state) })
  if (Buffer.byteLength(text) + 1 > MAX_BYTES) inputError('COMPARISON_LIMIT')
  return text
}

function endpoint(value: string, allowWebSocket = false) {
  try {
    const { protocol, host, pathname } = new URL(value)
    if (host && (protocol === 'http:' || protocol === 'https:' ||
      (allowWebSocket && (protocol === 'ws:' || protocol === 'wss:')))) return [protocol, host, pathname]
  } catch {
    // Template and malformed URLs lack a stable endpoint.
  }
  return null
}

// Use parsed targets only. Arguments can contain tokens, inline code and grants.
// Ordinals and aliases are deliberately absent even for duplicate launches.
function identity({ server, launch, context, network }: Observation) {
  const urls = [server.url, server.serverUrl, server.httpUrl].filter((v): v is string => Boolean(v?.trim()))
  if (urls.length) return !server.command && urls.length === 1 ? endpoint(urls[0], true) : null
  const { runner, packages, scriptIndex, targetIndex, name } = launch
  if (context.unresolved !== undefined || launch.inlineIndex !== undefined || launch.shellCommand !== undefined ||
    runner === 'cmd') return null
  const args = server.args ?? []
  const base = ['local', context.command, runner]
  if (launch.containerOptions) {
    const image = args[targetIndex!]?.split('@')[0].replace(/:[^/]*$/, '')
    return image ? [...base, 'image', image] : null
  }
  if (runner === 'docker' || runner === 'podman') return null
  if (!network.upstream && serverName(launch, args) === 'mcp-remote') return null
  const bridge = network.upstream && endpoint(network.upstream.value)
  if (bridge === null) return null
  if (packages?.length) {
    const requests = sorted(packages.map(p => p.ecosystem + ':' + p.name))
    const binary = targetIndex !== launch.offset - 1 ? args[launch.offset - 1] : undefined
    return [...base, 'package', requests, binary, bridge]
  }
  if (scriptIndex !== undefined) {
    const script = args[scriptIndex]
    if (!script) return null
    if (/^https?:\/\//i.test(script)) {
      const url = endpoint(script)
      return url && [...base, 'remote script', url]
    }
    return network.upstream ? [...base, 'script', script, bridge] : [...base, 'script', script]
  }
  if (packages) return null
  return [...base, 'command', name, bridge]
}

function names(value: unknown): string[] {
  if (value === undefined) return []
  if (!Array.isArray(value) || !value.every(v => typeof v === 'string' && v.trim()))
    inputError('INVALID_PERMISSIONS')
  return value
}

// Compare the host device and each requested right independently. A different
// container alias or a narrower mode alone does not grant new host access.
function deviceGrants(value: string) {
  const match = /^(\/[^:]+)(?::\/[^:]+)?(?::([rwm]{1,3}))?$/.exec(value)
  if (!match) return [['device', value]]
  return [...(match[2] ?? 'rwm')].map(right => ['device', match[1], right])
}

// In the v1 roots list, zero marks a read-only directory itself. Ordinals
// 1..N record how many disjoint read-only subtrees lie under an ancestor.
// This lets a later, narrower grant check for lost exclusions without
// storing paths or requiring the removed directory in the current config.
export const readOnlyGrant = (key: string, ordinal = 0) => ['read-only', key, ordinal]

function filesystemWrites(
  access: FilesystemAccess, ancestors: Map<string, string[]>,
  directory: (path: { root: string, parents: string[] }, index: number) => string,
  protect: (key: string, ordinal: number, source: string) => void,
) {
  if (typeof access === 'string') inputError(access)
  const writable = new Map<string, string[]>()
  const protectedRoots = new Set<string>()
  for (const dir of access.directories) {
    const key = directory(dir, dir.index)
    if (access.writable.has(dir.root)) writable.set(key, [])
    if (access.protectedRoots.has(dir.root)) protectedRoots.add(key)
  }
  const counts = new Map<string, number>()
  for (const key of protectedRoots) {
    protect(key, 0, key)
    const parents = ancestors.get(key)!
    const root = parents.find(p => writable.has(p))
    if (!root) continue
    writable.get(root)!.push(key)
    for (const parent of parents) {
      const count = (counts.get(parent) ?? 0) + 1
      counts.set(parent, count)
      protect(parent, count, key)
      if (parent === root) break
    }
  }
  return writable
}

export class Capture {
  readonly current: Current[] = []
  private grants = 0
  private ancestors = 0

  constructor(readonly baseline: Baseline) {}

  record(entry: Observation, relative: string) {
    if (this.current.length >= maxServers || (entry.project?.length ?? 0) > 4096) inputError('COMPARISON_LIMIT')
    const { server, origin, raw, launch, context, locate, location } = entry
    const { salt } = this.baseline
    const points = new Map<string, Point>()
    const ancestors = new Map<string, string[]>()
    function mark(key: string, point?: Point) {
      if (point) points.set(key, point)
      else if (locate) inputError('UNKNOWN_LOCATION')
    }
    const grant = (kind: Permission, value: unknown, point?: Point) => {
      if (++this.grants > maxGrants) inputError('COMPARISON_LIMIT')
      const id = digest(salt, kind, value)
      mark(id, point)
      return id
    }
    const target = identity(entry)
    const enabled = declaredEnabled(server)
    if (enabled === null && (server.enabled !== undefined || server.disabled !== undefined))
      inputError('INVALID_PERMISSIONS')
    const endpointField = server.command ? '.command' : server.url ? '.url' : server.httpUrl ? '.httpUrl' : '.serverUrl'
    mark('server', locate?.(endpointField))
    mark('ENABLEMENT', locate?.(server.disabled === undefined ? '.enabled' : '.disabled'))

    const { policy } = entry
    const approvals: string[] = []
    // Keep the original '*' digest for unrestricted approval. In a client
    // tool map a literal '*' key still denotes a single exact name.
    const toolName = (name: string) => name === '*' ? [name] : name
    if (policy?.broad) {
      const { field, member, except } = policy.broad
      const point = locate?.(field, member)
      approvals.push(grant('AUTO_APPROVE', except.size ? allExcept : '*', point))
      for (const name of except) approvals.push(grant('AUTO_APPROVE', toolName(name), point))
    } else if (policy) {
      for (const [name, source] of policy.approved)
        approvals.push(grant('AUTO_APPROVE', toolName(name), locate?.(source.field, source.member)))
    } else {
      for (const field of genericApprovalLists)
        names(server[field]).forEach((name, i) => approvals.push(grant('AUTO_APPROVE', name, locate?.('.' + field, i))))
    }
    const codex = origin.client === 'Codex'
    const restricted = policy?.tools.restricted ?? false
    const toolPermission = policy ? (codex ? 'CODEX_TOOLS' : 'MCP_TOOLS') : undefined
    const tools: string[] = []
    if (policy && toolPermission) {
      const { field, names } = policy.tools
      for (const [name, i] of names) tools.push(grant(toolPermission, name, locate?.(field, i)))
      mark(toolPermission, locate?.(field))
    }
    const forwarded: string[] = []
    if (codex && Array.isArray(raw.env_vars)) {
      raw.env_vars.forEach((value, i) => {
        const variable = typeof value === 'string' ? ['local', value] : [value.source, value.name]
        forwarded.push(grant('FORWARDED_ENV', variable, locate?.('.env_vars', i)))
      })
    }

    const roots: string[] = []
    const recordPath = ({ root, parents }: { root: string, parents: string[] }, point?: Point, mode = 'scope') => {
      const key = grant('DIRECTORY', [mode, root], point)
      roots.push(key)
      this.ancestors += parents.length
      if (this.ancestors > maxAncestors) inputError('COMPARISON_LIMIT')
      ancestors.set(key, parents.map(p => digest(salt, 'DIRECTORY', [mode, p])))
      return key
    }
    const directory = (value: string, point?: Point, mode?: string) => {
      if (!value) return
      const dir = directoryPath(value, entry.syntax)
      if (!dir) inputError('COMPARISON_LIMIT')
      return recordPath(dir, point, mode)
    }
    let writable: Current['writable']
    if (entry.filesystem) {
      writable = filesystemWrites(entry.filesystem, ancestors,
        (dir, i) => recordPath(dir, locate?.('.args', i)),
        (key, n, source) => roots.push(grant('DIRECTORY', readOnlyGrant(key, n), points.get(source))))
    }
    for (const [key, value] of Object.entries(context.env)) {
      if (!scopeEnvKey.test(key)) continue
      const index = context.positions.get(key)
      const point = index === undefined ? locate?.('.env', key) : locate?.('.args', index)
      for (const root of splitScopePaths(value, entry.syntax)) directory(root, point)
    }
    const capabilities: string[] = []
    if (entry.network.wildcard !== undefined)
      capabilities.push(grant('CAPABILITY', 'wildcard-bind', locate?.('.args', entry.network.wildcard)))
    const writableBinds: string[] = []
    for (const option of launch.containerOptions ?? []) {
      const point = locate?.('.args', option.valueIndex)
      if (option.kind === 'mount') {
        directory(option.source, point, 'mount-read')
        if (!option.readOnly) {
          const key = directory(option.source, point, 'mount-write')
          if (key && option.host === 'path') writableBinds.push(key)
        }
      } else if (option.kind === 'env-file' || option.kind === 'host-env') {
        const source = option.kind === 'env-file' ? ['env-file', option.value] : ['host-env']
        forwarded.push(grant('FORWARDED_ENV', source, point))
      } else if (option.kind === 'device') {
        for (const access of deviceGrants(option.value)) capabilities.push(grant('CAPABILITY', access, point))
      } else {
        const access = option.kind === 'cap' || option.kind === 'profile' ? [option.kind, option.value] : option.kind
        capabilities.push(grant('CAPABILITY', access, point))
      }
    }
    if (entry.unrestrictedGit) capabilities.push(grant('CAPABILITY', 'unrestricted-git', locate?.('.args')))
    for (const i of entry.capabilities) {
      const flag = i === launch.denoAllIndex ? '--allow-all' :
        i === launch.denoWriteIndex ? '--allow-write' : server.args![i].toLowerCase()
      capabilities.push(grant('CAPABILITY', flag, locate?.('.args', i)))
    }
    const state: State = {
      target: target && digest(salt, 'target', relative, origin.client, origin.scope, entry.container, entry.project, target),
      enabled: enabled !== false, approvals: sorted(approvals), restricted,
      tools: sorted(tools), forwarded: sorted(forwarded),
      roots: sorted(roots), capabilities: sorted(capabilities),
    }
    this.current.push({ state, targetReview: entry.targetReview, toolPermission, location, ancestors, writable,
      writableBinds, points })
  }
}
