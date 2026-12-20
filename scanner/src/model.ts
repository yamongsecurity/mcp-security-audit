import type { Layout } from './clients'
import type { Observer } from './baseline'
import type { Point, SourceLines } from './source-lines'
import type { SupplyInputs } from './supply-chain'
import type { Cause } from './priorities'

export const isMap = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && !(value instanceof Date)

// Decode a documented JSON string without propagating parser errors or input fragments.
export function decodeJsonField(value: string): unknown {
  try {
    return JSON.parse(value)
  } catch {
    return undefined
  }
}

export const tlsVariables = ['NODE_TLS_REJECT_UNAUTHORIZED', 'PYTHONHTTPSVERIFY', 'GIT_SSL_NO_VERIFY']
export type Environment = Record<string, string | undefined>
export type Scope = 'user' | 'project' | 'managed' | 'unknown'
export type Origin = {
  client: string | null
  scope: Scope
  clientHint?: 'Gemini CLI' | 'LibreChat' | 'Qwen Code' | 'Kiro' | 'Roo Code' | 'Cursor' | 'VS Code' | 'Claude Code' | 'GitHub Copilot CLI'
}
export interface Options {
  requireProxy?: boolean
  inventory?: boolean
  origin?: Origin
  layout?: Layout
  supplyChain?: SupplyInputs
  lines?: SourceLines
  observe?: Observer
  causes?: Cause[]
}

export interface RemoteAuth {
  client: 'Gemini CLI' | 'Qwen Code' | 'LibreChat' | 'Codex' | 'OpenCode'
  invalid?: boolean
  clientSecret?: { key: 'clientSecret' | 'client_secret', value: string }
  endpoints?: { key: 'authorizationUrl' | 'authorization_url' | 'tokenUrl' | 'token_url', value: string }[]
  adminKey?: { value: string, header: boolean }
  bearerTokenEnvVar?: string
  envHttpHeaders?: Record<string, string>
  oauthHeaders?: Record<string, string>
  customUserVars?: unknown
}

// Only fixed categories may reach a comparison message. These facts belong to
// the current declaration and are never serialized into baseline state.
export interface TargetReview {
  destination: 'MCP endpoint' | 'bridge upstream'
  sources: ('URL credentials' | 'request headers' | 'environment-backed headers' | 'bearer token variable' |
    'API key' | 'authorization token' | 'access token' | 'bearer token' | 'Basic authentication')[]
  transport?: 'http' | 'ws' | 'unverified'
  transportFinding?: Finding
  urlSecret?: Finding
  related: Finding[]
  oauth?: boolean
  listenerKey?: boolean
}

export interface Server {
  command?: string
  args?: string[]
  env?: Record<string, string>
  headers?: Record<string, string>
  ragflowVariables?: Readonly<Record<string, unknown>>
  apiKey?: string
  url?: string
  serverUrl?: string
  httpUrl?: string
  type?: unknown
  enabled?: unknown
  disabled?: unknown
  autoApprove?: unknown
  alwaysAllow?: unknown
}

export type Severity = 'HIGH' | 'WARN' | 'INFO'

export interface FindingDetails {
  riskContext?: 'BROAD_FILE_APPROVAL' | 'BROAD_DIRECTORY_APPROVAL' | 'UNPINNED_WRITE' | 'UNPINNED_PRIVILEGED' |
    'CLEARTEXT_CREDENTIAL' | 'TLS_DISABLED_CREDENTIAL' | 'NEW_TARGET_CREDENTIAL'
  value?: '<redacted>'
  count?: number
  keys?: string[]
  literalCount?: number
}

export interface Finding extends FindingDetails {
  severity: Severity
  rule: string
  location: string
  package?: string
  advisory?: string
  dependencyPath?: string[]
  point?: Point
  message: string
}

export type AddFinding = (
  severity: Severity, rule: string, field: string, message: string, details?: FindingDetails, member?: string | number,
) => Finding
