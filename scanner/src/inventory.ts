import type { ToolPolicySummary } from './approvals'
import { publicRunner, type Launch } from './launch'
import type { Origin, Server } from './model'
import { known } from './packages'

export interface InventoryEntry extends Origin {
  location: string
  transport: 'stdio' | 'sse' | 'http' | 'remote' | 'unknown'
  runner: string | null
  package: string | null
  declaredVersion: string | null
  enabled: boolean | null
  findingCount: number
  toolPolicy?: ToolPolicySummary
}

function transportOf(server: Server, client: string | null): InventoryEntry['transport'] {
  const remote = server.url?.trim() || server.serverUrl?.trim() || server.httpUrl?.trim()
  if (server.command?.trim()) return remote ? 'unknown' : 'stdio'
  if (server.type === 'sse') return 'sse'
  if (client === 'Codex' || server.httpUrl?.trim() || server.type === 'http' || server.type === 'streamable-http')
    return 'http'
  return 'remote'
}

export function declaredEnabled({ enabled, disabled }: Server) {
  if (disabled === undefined) return typeof enabled === 'boolean' ? enabled : null
  if (typeof disabled !== 'boolean' || (enabled !== undefined && enabled !== !disabled)) return null
  return !disabled
}

export function inventoryEntry(
  server: Server, launch: Launch, location: string, origin: Origin, findingCount: number, toolPolicy?: ToolPolicySummary,
): InventoryEntry {
  const name = known.has(launch.name) ? launch.name : null
  // Free-form version tags, including prerelease/build labels, can contain private data.
  const version = name && launch.version && /^v?\d{1,9}\.\d{1,9}\.\d{1,9}$/.test(launch.version)
    ? launch.version : null
  return {
    location,
    client: origin.client,
    scope: origin.scope,
    transport: transportOf(server, origin.client),
    runner: publicRunner(launch.runner),
    package: name,
    declaredVersion: version,
    enabled: declaredEnabled(server),
    findingCount,
    ...(toolPolicy && { toolPolicy }),
  }
}
