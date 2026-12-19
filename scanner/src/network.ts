import { runsPythonTool, serverName, tlsVariables, type Context, type Launch } from './launch'
import { binaries, direct, known } from './packages'
import type { AddFinding as Add, Options } from './model'

type Argument = { index: number, value: string }

export interface NetworkLaunch {
  upstream?: Argument
  tokenUrl?: Argument
  headerValues?: Set<number>
  wildcard?: number
  tlsDisabled?: number
}

function wildcard(host?: Argument) {
  if (host?.value === '0.0.0.0' || host?.value === '::') return host.index
}

// Preserve the original argument index for both --key=value and --key value.
function option(args: string[], i: number, end: number) {
  const arg = args[i]
  const eq = arg.indexOf('=')
  if (eq >= 0) return { key: arg.slice(0, eq), index: i, value: arg.slice(eq + 1) }
  if (i + 1 < end && !args[i + 1].startsWith('-')) return { key: arg, index: i + 1, value: args[i + 1] }
  return { key: arg, index: i, value: '' }
}

const proxyValues = new Set([
  '--transport', '--client-id', '--client-secret', '--token-url', '--username', '--password',
  '--cwd', '--log-level', '--named-server-config', '--port', '--host', '--auth-bearer-token',
  '--initialization-timeout', '--sse-port', '--sse-host', '--allowed-host', '--expose-header',
])

// mcp-proxy uses the first positional argument to choose between a remote
// upstream and a local listener. Header and environment pairs consume two words.
function pythonProxy(args: string[], start: number, end: number): NetworkLaunch {
  const headerValues = new Set<number>()
  let target: Argument | undefined
  let tokenUrl: Argument | undefined
  let host: Argument | undefined
  let legacyHost: Argument | undefined
  let tlsDisabled: number | undefined
  let named = false
  for (let i = start; i < end; i++) {
    const arg = args[i]
    if (!arg.startsWith('-')) {
      target ??= { value: arg, index: i }
      continue
    }
    if (arg === '--headers' || arg === '-H' || arg === '--env' || arg === '-e' || arg === '--named-server') {
      if (i + 2 >= end) break
      if (arg === '--headers' || arg === '-H') headerValues.add(i + 2)
      if (arg === '--named-server') named = true
      i += 2
      continue
    }
    if (arg === '--allow-origin') {
      while (i + 1 < end && !args[i + 1].startsWith('-')) i++
      continue
    }
    if (arg === '--no-verify-ssl') {
      tlsDisabled = i
      continue
    }
    const { key, value, index } = option(args, i, end)
    if (key !== '--verify-ssl' && !proxyValues.has(key)) continue
    i = index
    if (key === '--verify-ssl') tlsDisabled = /^(?:0|no|off|false)$/i.test(value.trim()) ? i : undefined
    if (key === '--host') host = { value, index: i }
    if (key === '--sse-host') legacyHost = { value, index: i }
    if (key === '--named-server-config') named = Boolean(value)
    if (key === '--token-url') tokenUrl = { value, index: i }
  }
  if (!target && args[end + 1]) target = { value: args[end + 1], index: end + 1 }
  if (target && /^https?:\/\//.test(target.value))
    return { headerValues, upstream: target, tokenUrl, tlsDisabled }
  return { headerValues, wildcard: target || named ? wildcard(host ?? legacyHost) : undefined }
}

// Inspect only options owned by the recognized executable, before any child
// command. A remote input to Supergateway defaults to stdio output.
export function networkLaunch(launch: Launch, args: string[]): NetworkLaunch {
  if (launch.containerOptions || launch.shellCommand !== undefined) return {}
  const proxy = runsPythonTool(launch, args, 'mcp-proxy')
  const mcpo = runsPythonTool(launch, args, 'mcpo')
  const name = serverName(launch)
  const browser = name === '@playwright/mcp'
  const gateway = name === 'supergateway'
  if (!proxy && !mcpo && !browser && !gateway) return {}
  const start = launch.offset
  if ((browser || gateway) && launch.packages && launch.targetIndex !== start - 1) {
    const binary = args[start - 1]
    if ((binaries.get(binary) ?? binary) !== name) return {}
  }
  const separator = args.indexOf('--', start)
  const end = separator < 0 ? args.length : separator
  if (proxy) return pythonProxy(args, start, end)

  let host: Argument | undefined
  let upstream: Argument | undefined
  let output: string | undefined
  let stdio = false
  let config = false
  let tlsDisabled: number | undefined
  let listen = mcpo && Boolean(args[end + 1])
  for (let i = start; i < end; i++) {
    const arg = args[i]
    if (browser && arg === '--ignore-https-errors') tlsDisabled = i
    if (!arg.startsWith('-')) continue
    const { key, value, index } = option(args, i, end)
    if (key === '--host' || (mcpo && key === '-h')) host = { value, index }
    if (mcpo && (key === '--config' || key === '-c') && value) listen = true
    if (browser && key === '--port') listen = /^\d{1,5}$/.test(value) && Number(value) <= 65535
    if (gateway) {
      if (/^--(?:printConfig|print-config|checkConfig|check-config)(?:=true)?$/.test(arg) &&
          (arg.includes('=') || args[i + 1] !== 'false')) return {}
      if (key === '--config') config = Boolean(value)
      if (key === '--stdio') stdio = Boolean(value)
      if (key === '--sse' || key === '--streamableHttp' || key === '--streamable-http') {
        if (upstream) return {}
        upstream = { value, index }
      }
      if (key === '--outputTransport' || key === '--output-transport') output = value
    }
  }
  if (gateway) {
    // --host overrides the file, but --config rejects per-server transport flags.
    if (config) {
      if (stdio || upstream || output !== undefined) return {}
      listen = true
    } else {
      if (stdio ? upstream : !upstream?.value) return {}
      listen = output === undefined ? stdio : ['sse', 'streamableHttp', 'ws'].includes(output)
    }
    if (host?.value === '[::]') host.value = '::'
  }
  return { upstream, wildcard: listen ? wildcard(host) : undefined, tlsDisabled }
}

type EnvLocation = (...keys: (string | undefined)[]) => string

// Git checks for the variable's presence, even when the assigned string is empty.
function disablesTLS(key: string, value?: string) {
  return key === 'GIT_SSL_NO_VERIFY' ? value !== undefined : value === '0'
}

export function checkTransport(
  args: string[], serverFlagStart: number, launch: Launch, network: NetworkLaunch, context: Context,
  envLocation: EnvLocation, add: Add,
) {
  if (network.wildcard !== undefined)
    add('WARN', 'WILDCARD_BIND', '.args[' + network.wildcard + ']',
      'The listener requests all interfaces. Prefer a loopback address or review access controls and authentication.')

  const key = tlsVariables.find(k => !context.unset?.has(k) && disablesTLS(k, context.env[k]))
  const container = launch.containerEnv
  const containerKey = container && tlsVariables.find(k => disablesTLS(k, container.get(k)?.value))
  const index = (containerKey ? container?.get(containerKey)?.index : undefined) ?? network.tlsDisabled ??
    args.findIndex((a, i) => i >= serverFlagStart && (a === '--insecure' || a === '--no-check-certificate'))
  if (key || index !== -1)
    add('HIGH', 'TLS_DISABLED', key ? envLocation(key) : '.args[' + index + ']',
      'A setting disables TLS verification. Remove the override and configure trusted certificates.',
      undefined, key)
}

const nodeLaunchers = new Set(['node', 'npm', 'npx', 'pnpm', 'pnpx', 'yarn', 'bunx', 'bun', 'tsx', 'ts-node'])
const proxyKeys = ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy']
const noProxyKeys = ['NO_PROXY', 'no_proxy']

export function checkProxy(
  launchInfo: Launch, context: Context, toolArgs: string[], options: Options, envLocation: EnvLocation, add: Add,
) {
  const { env, host } = context
  const name = serverName(launchInfo)
  const { runner, containerEnv } = launchInfo
  const value = (key: string) => env[key] ?? host[key]
  const proxy = proxyKeys.find(k => value(k)?.trim())
  const nodeEnabled =
    value('NODE_USE_ENV_PROXY') === '1' ||
    (value('NODE_OPTIONS') ?? '').split(/\s+/).includes('--use-env-proxy') ||
    launchInfo.useEnvProxy
  const bridgeEnabled = name === 'mcp-remote' && toolArgs.includes('--enable-proxy')
  const nodeLauncher = nodeLaunchers.has(runner)
  const unknownNode = !known.has(name) && nodeLauncher
  // Node uses the first nonempty lower-case value before the upper-case one.
  let wildcardNoProxy: string | undefined
  if (nodeLauncher || direct.has(name)) {
    const key = value('no_proxy') ? 'no_proxy' : 'NO_PROXY'
    if (/(?:^|,)\s*\*\s*(?:,|$)/.test(value(key) ?? '')) wildcardNoProxy = key
  } else wildcardNoProxy = noProxyKeys.find(k => value(k)?.trim() === '*')
  const containerBypass = containerEnv && noProxyKeys.map(k => containerEnv.get(k)).find(e => e?.value.trim() === '*')
  if (containerBypass || wildcardNoProxy) {
    add('WARN', 'PROXY_REVIEW', containerBypass ? '.args[' + containerBypass.index + ']' : envLocation(wildcardNoProxy),
      'A wildcard in NO_PROXY can bypass the proxy for all destinations. Restrict the list to required hosts.',
      undefined, containerBypass ? undefined : wildcardNoProxy)
  } else if (options.requireProxy && !proxy && (direct.has(name) || unknownNode)) {
    add('WARN', 'PROXY_REVIEW', envLocation(...proxyKeys), 'No HTTP_PROXY or HTTPS_PROXY found. Check the launch environment.')
  } else if ((direct.has(name) || (proxy && unknownNode)) && !nodeEnabled && !bridgeEnabled) {
    add(
      'WARN',
      'PROXY_REVIEW',
      envLocation('NODE_USE_ENV_PROXY', 'NODE_OPTIONS', proxy),
      proxy
        ? 'Proxy variables found. Verify routing and Node support for NODE_USE_ENV_PROXY=1.'
        : 'No proxy opt-in found. If a proxy is required, check the actual Node launch environment.',
      undefined, proxy,
    )
  }
}
