export const isMap = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export type Environment = Record<string, string | undefined>
export type Options = { requireProxy?: boolean }

export interface Server {
  command?: string
  args?: string[]
  env?: Record<string, string>
  headers?: Record<string, string>
  url?: string
  serverUrl?: string
  httpUrl?: string
  autoApprove?: unknown
  alwaysAllow?: unknown
}

export type Severity = 'HIGH' | 'WARN' | 'INFO'

export interface FindingDetails {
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
  message: string
}
