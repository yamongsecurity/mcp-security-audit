import { nodeOptionsProxy, runsPythonTool, serverName, type Context, type Launch } from './launch'
import { direct, known } from './packages'
import { tlsVariables, type AddFinding as Add, type Options, type TargetReview } from './model'

type Argument = { index: number, value: string }
type AuthArgument =
  | { kind: 'header', key: string, value: string }
  | { kind: 'headers' | 'clientInfo' | 'secret', value: string }

export interface NetworkLaunch {
  upstream?: Argument
  bridge?: 'mcp-proxy' | 'mcp-remote' | 'aws' | 'mcpo' | 'supergateway'
  headerLines?: Argument[]
  bearer?: Argument
  basicPassword?: Argument
  oauthUrl?: Argument
  oauthClient?: boolean
  listenerKey?: boolean
  authArgs?: Map<number, AuthArgument>
  enableProxy?: boolean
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
  const authArgs = new Map<number, AuthArgument>()
  let target: Argument | undefined
  let tokenUrl: Argument | undefined
  let host: Argument | undefined
  let legacyHost: Argument | undefined
  let tlsDisabled: number | undefined
  let named = false
  let username = ''
  let password: Argument | undefined
  let basic = true
  let oauthClient = false
  for (let i = start; i < end; i++) {
    const arg = args[i]
    if (!arg.startsWith('-')) {
      target ??= { value: arg, index: i }
      continue
    }
    if (arg === '--headers' || arg === '-H' || arg === '--env' || arg === '-e' || arg === '--named-server') {
      if (i + 2 >= end) break
      if (arg === '--headers' || arg === '-H')
        authArgs.set(i + 2, { kind: 'header', key: args[i + 1], value: args[i + 2] })
      if (arg === '--named-server') named = true
      i += 2
      continue
    }
    if (arg === '--allow-origin') {
      while (i + 1 < end && !args[i + 1].startsWith('-')) i++
      continue
    }
    if (arg === '--digest') basic = false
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
    // OAuth takes precedence over username/password. Digest does not send
    // a Basic credential, even though both modes take the same two flags.
    if (key === '--client-id' || key === '--client-secret' || key === '--token-url') {
      basic = false
      if (value.trim()) oauthClient = true
    }
    if (key === '--username') username = value
    if (key === '--password') password = { value, index }
    if (key === '--token-url') tokenUrl = { value, index: i }
  }
  if (!target && args[end + 1]) target = { value: args[end + 1], index: end + 1 }
  if (target && /^https?:\/\//.test(target.value)) {
    const basicPassword = basic && username.trim() ? password : undefined
    return { bridge: 'mcp-proxy', authArgs, upstream: target, oauthUrl: tokenUrl, oauthClient, tlsDisabled, basicPassword }
  }
  return { authArgs, wildcard: target || named ? wildcard(host ?? legacyHost) : undefined }
}

// mcp-remote removes header options and their values before taking the first
// argument as the server URL and checking for the proxy switch.
function mcpRemote(args: string[], start: number): NetworkLaunch {
  const authArgs = new Map<number, AuthArgument>()
  let upstream: Argument | undefined
  let oauthUrl: Argument | undefined
  const headerLines: Argument[] = []
  let enableProxy = false
  for (let i = start; i < args.length; i++) {
    const arg = args[i]
    if (arg === '--header' || arg === '--header-command' || arg === '--header-file') {
      if (arg === '--header' && args[i + 1]) headerLines.push({ value: args[i + 1], index: i + 1 })
      i++
      continue
    }
    upstream ??= { index: i, value: arg }
    if (arg === '--enable-proxy') enableProxy = true
    if (i + 1 >= args.length) continue
    if (arg === '--static-oauth-client-info')
      authArgs.set(i + 1, { kind: 'clientInfo', value: args[i + 1] })
    if (arg === '--token-endpoint' || arg === '--authorization-server')
      oauthUrl = { index: i + 1, value: args[i + 1] }
  }
  return { bridge: 'mcp-remote', upstream, oauthUrl, enableProxy, authArgs, headerLines }
}

const awsValues = new Set([
  '--service', '--region', '--log-level', '--retries', '--timeout', '--connect-timeout',
  '--read-timeout', '--write-timeout', '--tool-timeout',
])

function awsProxy(args: string[], start: number, end: number): NetworkLaunch {
  const authArgs = new Map<number, AuthArgument>()
  let upstream: Argument | undefined
  let profileUrl: Argument | undefined
  for (let i = start; i < end; i++) {
    const arg = args[i]
    if (!arg.startsWith('-')) {
      upstream ??= { index: i, value: arg }
      continue
    }
    // The AWS parser recovers a trailing URL consumed by --profile, but
    // --metadata collects only key=value pairs and does not set HTTP headers.
    if (arg === '--profile' || arg === '--metadata') {
      while (i + 1 < end && !args[i + 1].startsWith('-')) i++
      if (arg === '--profile' && args[i].includes('://')) profileUrl = { index: i, value: args[i] }
      continue
    }
    const { key, index, value } = option(args, i, end)
    if (key === '--header') {
      const eq = value.indexOf('=')
      if (eq > 0) authArgs.set(index, { kind: 'header', key: value.slice(0, eq).trim(), value: value.slice(eq + 1) })
      i = index
    } else if (awsValues.has(key)) i = index
  }
  if (!upstream && args[end + 1]) upstream = { index: end + 1, value: args[end + 1] }
  return { bridge: 'aws', upstream: upstream ?? profileUrl, authArgs }
}

function mcpoLaunch(args: string[], start: number, end: number): NetworkLaunch {
  const authArgs = new Map<number, AuthArgument>()
  const headers: Argument[] = []
  let host: Argument | undefined
  let config = false
  let remote = false
  let listenerKey = false
  for (let i = start; i < end; i++) {
    const arg = args[i]
    if (!arg.startsWith('-')) continue
    const { key, value, index } = /^-[Hk]./.test(arg)
      ? { key: arg.slice(0, 2), value: arg.slice(2), index: i }
      : option(args, i, end)
    if (key === '--host' || key === '-h') host = { index, value }
    if (key === '--config' || key === '-c') config = Boolean(value)
    if (key === '--type' || key === '--server-type') remote = /^(sse|streamable[-_]?http)$/.test(value)
    if (key === '--header' || key === '-H') headers.push({ index, value })
    if (key === '-k' || key === '--api-key') listenerKey = Boolean(value.trim())
    if (key === '-k') authArgs.set(index, { kind: 'secret', value })
  }
  const target = args[end + 1]
  let upstream: Argument | undefined
  if (!config && remote && target) {
    upstream = { index: end + 1, value: target }
    for (const { index, value } of headers) authArgs.set(index, { kind: 'headers', value })
  }
  return { bridge: 'mcpo', upstream, authArgs, listenerKey, wildcard: config || target ? wildcard(host) : undefined }
}

// Inspect only options owned by the recognized executable, before any child
// command. A remote input to Supergateway defaults to stdio output.
export function networkLaunch(launch: Launch, args: string[]): NetworkLaunch {
  if (launch.containerOptions || launch.shellCommand !== undefined) return {}
  const proxy = runsPythonTool(launch, args, 'mcp-proxy')
  const mcpo = runsPythonTool(launch, args, 'mcpo')
  const name = serverName(launch, args)
  const browser = name === '@playwright/mcp'
  const gateway = name === 'supergateway'
  if (name === 'mcp-remote') return mcpRemote(args, launch.offset)
  const aws = runsPythonTool(launch, args, 'mcp-proxy-for-aws') || runsPythonTool(launch, args, 'mcp-proxy-for-aws-cli')
  if (!proxy && !mcpo && !browser && !gateway && !aws) return {}
  const start = launch.offset
  const separator = args.indexOf('--', start)
  const end = separator < 0 ? args.length : separator
  if (proxy) return pythonProxy(args, start, end)
  if (aws) return awsProxy(args, start, end)
  if (mcpo) return mcpoLaunch(args, start, end)

  const authArgs = new Map<number, AuthArgument>()
  let host: Argument | undefined
  let upstream: Argument | undefined
  const headerLines: Argument[] = []
  let bearer: Argument | undefined
  let oauthClient = false
  let output: string | undefined
  let inactive = false
  let stdio = false
  let config = false
  let tlsDisabled: number | undefined
  let listen = false
  for (let i = start; i < end; i++) {
    const arg = args[i]
    if (browser && arg === '--ignore-https-errors') tlsDisabled = i
    if (!arg.startsWith('-')) continue
    const { key, value, index } = option(args, i, end)
    if (key === '--host') host = { value, index }
    if (browser && key === '--port') listen = /^\d{1,5}$/.test(value) && Number(value) <= 65535
    if (gateway) {
      if (key === '--header') headerLines.push({ value, index })
      if (key === '--oauth2Bearer' || key === '--oauth2-bearer') bearer = { value, index }
      if (key === '--oauthClientSecret' && value.trim()) oauthClient = true
      if (key === '--oauth2Bearer' || key === '--oauthClientSecret')
        authArgs.set(index, { kind: 'secret', value })
      if (/^--(?:printConfig|print-config|checkConfig|check-config)(?:=true)?$/.test(arg) &&
          (arg.includes('=') || args[i + 1] !== 'false')) inactive = true
      if (key === '--config') config = Boolean(value)
      if (key === '--stdio') stdio = Boolean(value)
      if (key === '--sse' || key === '--streamableHttp' || key === '--streamable-http') {
        if (upstream) inactive = true
        upstream = { value, index }
      }
      if (key === '--outputTransport' || key === '--output-transport') output = value
    }
  }
  if (gateway) {
    if (inactive) return { authArgs }
    // --host overrides the file, but --config rejects per-server transport flags.
    if (config) {
      if (stdio || upstream || output !== undefined) return { authArgs }
      listen = true
    } else {
      if (stdio ? upstream : !upstream?.value) return { authArgs }
      listen = output === undefined ? stdio : ['sse', 'streamableHttp', 'ws'].includes(output)
    }
    if (host?.value === '[::]') host.value = '::'
  }
  const listener = listen ? wildcard(host) : undefined
  return gateway
    ? { bridge: 'supergateway', upstream, authArgs, headerLines, bearer, oauthClient, wildcard: listener }
    : { wildcard: listener, tlsDisabled }
}

type EnvLocation = (...keys: (string | undefined)[]) => string

// Git checks for the variable's presence, even when the assigned string is empty.
function disablesTLS(key: string, value?: string) {
  return key === 'GIT_SSL_NO_VERIFY' ? value !== undefined : value === '0'
}

export function checkTransport(
  args: string[], serverFlagStart: number, launch: Launch, network: NetworkLaunch, context: Context,
  envLocation: EnvLocation, add: Add, review?: TargetReview,
) {
  if (network.wildcard !== undefined)
    add('WARN', 'WILDCARD_BIND', '.args[' + network.wildcard + ']',
      'The listener requests all interfaces. Prefer a loopback address or review access controls and authentication.')

  const key = tlsVariables.find(k => !context.unset?.has(k) && disablesTLS(k, context.env[k]))
  const container = launch.containerEnv
  const containerKey = container && tlsVariables.find(k => disablesTLS(k, container.get(k)?.value))
  const index = (containerKey ? container?.get(containerKey)?.index : undefined) ?? network.tlsDisabled ??
    args.findIndex((a, i) => i >= serverFlagStart && (a === '--insecure' || a === '--no-check-certificate'))
  if (key || index !== -1) {
    // Only explain an override that applies to this upstream and the reported field.
    const node = network.bridge === 'mcp-remote' || network.bridge === 'supergateway'
    const affectsBridge = key
      ? node && key === 'NODE_TLS_REJECT_UNAUTHORIZED' && !['bun', 'bunx', 'deno'].includes(launch.runner)
      : network.bridge === 'mcp-proxy' && network.tlsDisabled !== undefined
    const combined = review?.sources.length && affectsBridge && /^https:\/\//i.test(network.upstream?.value ?? '')
    const message = 'A setting disables TLS verification. Remove the override and configure trusted certificates.'
    const finding = add('HIGH', 'TLS_DISABLED', key ? envLocation(key) : '.args[' + index + ']',
      combined ? message + ' Verify the HTTPS destination before forwarding configured credentials.' : message,
      combined ? { riskContext: 'TLS_DISABLED_CREDENTIAL' } : undefined, key)
    if (combined) {
      review.transport = 'unverified'
      review.transportFinding = finding
    }
  }
}

const nodeLaunchers = new Set(['node', 'npm', 'npx', 'pnpm', 'pnpx', 'yarn', 'bunx', 'bun', 'tsx', 'ts-node'])
const proxyKeys = ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy']
const noProxyKeys = ['NO_PROXY', 'no_proxy']

export function checkProxy(
  launchInfo: Launch, network: NetworkLaunch, context: Context, args: string[], options: Options, envLocation: EnvLocation, add: Add,
) {
  const { env, host } = context
  const name = serverName(launchInfo, args)
  const { runner, containerEnv } = launchInfo
  const value = (key: string) => env[key] ?? host[key]
  const proxy = proxyKeys.find(k => value(k)?.trim())
  const option = nodeOptionsProxy(value('NODE_OPTIONS') ?? '')
  const nodeEnabled = launchInfo.proxyFlag?.enabled ?? option ?? (value('NODE_USE_ENV_PROXY') === '1')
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
  } else if ((direct.has(name) || (proxy && unknownNode)) && !nodeEnabled && !network.enableProxy) {
    const flag = launchInfo.proxyFlag
    if (flag || option === false) {
      add('WARN', 'PROXY_REVIEW', flag ? '.args[' + flag.index + ']' : envLocation('NODE_OPTIONS'),
        'Node proxy opt-in is explicitly disabled. Review the launch options and proxy routing.',
        undefined, flag ? undefined : 'NODE_OPTIONS')
      return
    }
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
