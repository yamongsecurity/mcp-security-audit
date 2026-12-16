import path from 'node:path'
import { containerValueFlags, launch, unwrapEnv, type Context, type Launch } from './launch'
import type { Environment, Finding, FindingDetails, Options, Server, Severity } from './model'
import { direct, known, retired } from './packages'

type Add = (severity: Severity, rule: string, field: string, message: string, details?: FindingDetails) => void

const MASK = '<redacted>'
function normalizePosixPath(input: string) {
  return path.posix.normalize(input.replaceAll('\\', '/')).replace(/\/+$/, '')
}

// Match macOS system aliases lexically, even when reviewing a config on another OS.
function hostPathForRules(input: string) {
  return normalizePosixPath(input).toLowerCase().replace(/^\/private(?=\/(?:etc|tmp|var)(?:\/|$))/, '')
}

function broadDirectory(value: string, home: string) {
  const trimmed = value.trim()
  if (!trimmed) return false
  if (/^\/+$/.test(trimmed) || /^[a-z]:[\\/]*$/i.test(trimmed)) return true
  const v = normalizePosixPath(trimmed)
  return (
    v === '' ||
    v === '/' ||
    /^[a-z]:$/i.test(v) ||
    /^(~|\$HOME|\$\{(?:env:)?(?:HOME|USERPROFILE|userHome)\}|%USERPROFILE%|\$env:USERPROFILE)$/i.test(
      v,
    ) ||
    (home &&
      (process.platform === 'win32'
        ? v.toLowerCase() === normalizePosixPath(home).toLowerCase()
        : v === normalizePosixPath(home)))
  )
}

function sensitiveHostPath(value: string, home: string) {
  const trimmed = value.trim()
  if (!trimmed || trimmed.startsWith('-') || /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return false
  const lower = hostPathForRules(trimmed)
  if (
    // A grant to an entire system tree is broader than a project below it.
    /^\/(?:private|var|var\/db)$/.test(lower) ||
    /^\/(?:etc|root|var\/run\/docker\.sock)(?:\/|$)/.test(lower) ||
    /^[a-z]:\/windows\/system32(?:\/|$)/.test(lower) ||
    /(?:^|\/)\.(?:ssh|aws|gnupg|kube)(?:\/|$)/.test(lower) ||
    /(?:^|\/)\.config\/gcloud(?:\/|$)/.test(lower) ||
    /(?:^|\/)\.azure(?:\/|$)/.test(lower)
  ) {
    return true
  }
  if (home) {
    const h = hostPathForRules(home)
    for (const sub of ['.ssh', '.aws', '.gnupg', '.kube', '.config/gcloud', '.azure']) {
      if (lower === h + '/' + sub || lower.startsWith(h + '/' + sub + '/')) return true
    }
  }
  return false
}

function isTempOrDownloadsPath(value: string, home: string) {
  const trimmed = value.trim()
  if (!trimmed || /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return false
  const lower = hostPathForRules(trimmed)
  if (
    /^(?:\/(?:tmp|var\/tmp|dev\/shm)|%temp%)\//.test(lower) ||
    /(?:^|\/)appdata\/local\/temp\//.test(lower) ||
    /^(?:~|\$home|%userprofile%)\/downloads\//.test(lower)
  ) {
    return true
  }
  if (home) {
    const dl = hostPathForRules(home) + '/downloads/'
    if (lower.startsWith(dl)) return true
  }
  return false
}

function optionValue(args: string[], opt: string) {
  const i = args.findIndex((s) => s === opt || s.startsWith(opt + '='))
  if (i < 0) return ''
  const val = args[i] === opt ? args[i + 1] : args[i].slice(opt.length + 1)
  return val && !val.startsWith('-') ? val.trim() : ''
}

const sensitive =
  /token$|password$|passwd$|secret$|auth(?:orization|_header)?$|credentials?$|private[_-]?key$|api[_-]?key$|access[_-]?key$|(^|_)key$|^DATABASE_URL$|_DSN$|^COOKIE$|^(?:TOKEN|SECRET|PASSWORD|API_KEY)_/i
const reference = /^(?:\$\{(?:env:|input:|config:)?[\w.-]+\}|\$[\w]+|%[\w]+%)$/
const bearerReference = /^(?:Bearer|Basic|Token)\s+(?:\$\{(?:env:|input:|config:)?[\w.-]+\}|\$[\w]+|%[\w]+%)$/i
const secretFlag =
  /^--(?:key|(?:[\w-]+-)?(?:(?:api|access|private|secret|signing)[-_]?key|token|pat|secret|password|passwd|credential|authorization|bearer))(?:=(.*))?$/i
const dbPassword =
  /(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|mssql|sqlserver|amqps?|cockroachdb|clickhouse)(?:\+\w+)?:\/\/[^/@:\s]*:[^/@\s]+@/i
const knownTokenLiteral =
  /(?:^|[\s=:'"])(?:sk-ant-[A-Za-z0-9_-]{12,}|sk-(?:proj|live|test)-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{12,}|AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|glpat-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{35}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})(?:$|[\s'"])/
const scopeEnvKey = /^(?:ALLOWED_(?:DIRECTORIES|PATHS|ROOTS)|ROOT_(?:DIR|PATH)|WORKSPACE(?:_DIR|_ROOT)?|BASE_DIR)$/i
function splitScopePaths(value: string): string[] {
  const paths: string[] = []
  let start = 0
  for (let i = 0; i < value.length; i++) {
    const delimiter = value[i] === ',' || value[i] === ';' ||
      (value[i] === ':' && !(i === start + 1 && /^[a-z]$/i.test(value[start]) && /[\\/]/.test(value[i + 1] || '')))
    if (!delimiter) continue
    paths.push(value.slice(start, i).trim())
    start = i + 1
  }
  paths.push(value.slice(start).trim())
  return paths.filter(Boolean)
}
const destructiveToolName =
  /(?:^|[_.:-])(?:run|exec|execute|shell|bash|sh|cmd|powershell|pwsh|write|edit|delete|remove|drop|sql|query|eval|evaluate|unsafe)(?:$|[_.:-])/i

function isLoopbackHost(hostname: string) {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '')
  // URL normalizes IPv4 literals. A DNS name starting with "127." can still be remote.
  return h === 'localhost' || h === '::1' || /^127(?:\.\d{1,3}){3}$/.test(h)
}

function literalUserInfo(value: string) {
  if (!value) return false
  try {
    return !reference.test(decodeURIComponent(value))
  } catch {
    // A stray percent sign in a credential must not abort the rest of the file.
    return true
  }
}

function inspectRemoteUrl(rawUrl: string, field: string, add: Add) {
  let parsed
  try {
    parsed = new URL(rawUrl)
  } catch {
    return
  }
  const proto = parsed.protocol.toLowerCase()
  if ((proto === 'http:' || proto === 'ws:') && !isLoopbackHost(parsed.hostname)) {
    add(
      'HIGH',
      'INSECURE_REMOTE_URL',
      field,
      'Unencrypted remote MCP endpoint. Use HTTPS or WSS for non-loopback hosts.',
    )
  }
  if (
    literalUserInfo(parsed.password) ||
    (!parsed.password && literalUserInfo(parsed.username)) ||
    Array.from(parsed.searchParams.entries()).some(
      ([k, v]) =>
        /(?:token|api[_-]?key|key|secret|password|passwd|auth|sig|signature)/i.test(k) &&
        v &&
        !reference.test(v),
    )
  ) {
    add(
      'HIGH',
      'REMOTE_SECRET',
      field,
      'Credential embedded in remote endpoint URL. Move authentication to variable-backed headers.',
      { value: MASK },
    )
  }
}

function inspectShellAndContainer(
  command: string, args: string[], launchInfo: Launch, context: Context, home: string, add: Add,
) {
  const { runner, scriptIndex, shellCommand, inlineIndex } = launchInfo
  if (isTempOrDownloadsPath(command, home)) {
    add(
      'HIGH',
      'TEMP_EXECUTABLE',
      '.command',
      'Executable resides in a temporary or Downloads directory. Move verified binaries to a protected path.',
    )
  }
  if (scriptIndex !== undefined && args[scriptIndex] && isTempOrDownloadsPath(args[scriptIndex], home)) {
    add(
      'HIGH',
      'TEMP_EXECUTABLE',
      '.args[' + scriptIndex + ']',
      'Script resides in a temporary or Downloads directory. Use a protected, versioned path.',
    )
  }
  for (const index of context.commands) {
    if (!isTempOrDownloadsPath(args[index], home)) continue
    add(
      'HIGH',
      'TEMP_EXECUTABLE',
      '.args[' + index + ']',
      'The wrapped executable runs from a temporary or Downloads directory.',
    )
  }
  if (inlineIndex !== undefined) {
    add(
      'WARN',
      'INLINE_CODE',
      '.args[' + inlineIndex + ']',
      'The interpreter runs inline code. Review the code and the permissions it inherits.',
    )
  }
  const cmdIndex = runner === 'cmd' ? args.findIndex((a) => a.toLowerCase() === '/c') : -1
  if (shellCommand !== undefined || cmdIndex !== -1) {
    const script = shellCommand ?? args.slice(cmdIndex + 1).join(' ')
    if (
      /(?:curl|wget|iwr|invoke-webrequest|invoke-restmethod)\b[\s\S]*(?:\|\s*(?:ba|z|da|k)?sh\b|\|\s*(?:iex|invoke-expression)\b)/i.test(
        script,
      ) ||
      /eval\s+["']?\$\(\s*(?:curl|wget)\b/i.test(script)
    ) {
      add(
        'HIGH',
        'REMOTE_CODE_PIPE',
        '.args',
        'Shell command pipes downloaded content directly into an interpreter.',
      )
    } else {
      add(
        'WARN',
        'SHELL_WRAPPER',
        '.args',
        'Inline shell wrapper obscures the executed binary and arguments. Invoke the server directly.',
      )
    }
  }

  if (runner === 'docker' || runner === 'podman') {
    const imageIndex = launchInfo.containerImageIndex
    if (imageIndex === undefined) return
    for (let i = context.start; i < imageIndex; i++) {
      const a = args[i]
      if (a === '--') break
      const lower = a.toLowerCase()
      const key = lower.split('=')[0]
      const hasInlineValue = a.includes('=')
      const takesValue = containerValueFlags.has(key)
      const value = hasInlineValue ? a.slice(a.indexOf('=') + 1) : args[i + 1] || ''
      const valueIndex = hasInlineValue ? i : Math.min(i + 1, imageIndex - 1)
      if (
        lower === '--privileged' ||
        lower === '--pid=host' ||
        (lower === '--pid' && value.toLowerCase() === 'host') ||
        /^--cap-add=(?:all|sys_admin)$/i.test(a) ||
        (lower === '--cap-add' && /^(?:all|sys_admin)$/i.test(value))
      ) {
        add(
          'HIGH',
          'DOCKER_PRIVILEGED',
          '.args[' + i + ']',
          'Privileged container flag weakens host isolation.',
        )
      } else if (
        lower === '--network=host' ||
        lower === '--net=host' ||
        ((lower === '--network' || lower === '--net') && value.toLowerCase() === 'host')
      ) {
        add(
          'WARN',
          'DOCKER_HOST_NET',
          '.args[' + i + ']',
          'Container shares the host network namespace.',
        )
      } else if (
        lower === '-v' ||
        lower === '--volume' ||
        lower.startsWith('-v=') ||
        lower.startsWith('--volume=') ||
        lower === '--mount' ||
        lower.startsWith('--mount=')
      ) {
        const spec = value
        const pos = '.args[' + valueIndex + ']'
        let hostSide = ''
        if (lower.startsWith('--mount')) {
          const type = /(?:^|,)type=([^,]+)/i.exec(spec)?.[1]
          const m = /(?:^|,)(?:source|src)=([^,]+)/i.exec(spec)
          const source = m?.[1] || ''
          if (
            type?.toLowerCase() === 'bind' ||
            (!type && /^(?:\/|\.\.?[\\/]|~(?:[\\/]|$)|[a-z]:[\\/])/i.test(source))
          ) hostSide = source
        } else {
          const winDrive = /^[a-z]:[\\/]/i.test(spec)
          const sepIdx = spec.indexOf(':', winDrive ? 2 : 0)
          const source = sepIdx >= 0 ? spec.slice(0, sepIdx) : ''
          // Docker treats non-path sources as named volumes. Only path-shaped sources bind host paths.
          if (/^(?:\/|\.\.?[\\/]|~(?:[\\/]|$)|[a-z]:[\\/])/i.test(source)) hostSide = source
        }
        if (
          /docker\.sock$/i.test(hostSide) ||
          broadDirectory(hostSide, home) ||
          sensitiveHostPath(hostSide, home)
        ) {
          add(
            'HIGH',
            'DOCKER_PRIVILEGED',
            pos,
            'Container mounts the Docker socket, host root, home directory, or a credential store.',
          )
        }
      }
      if (takesValue && !hasInlineValue) i++
    }
  }
}

// Only constants, ordinal locations and conservative variable names can reach a report.
export function checkServer(
  server: Server,
  location: string,
  inherited: Environment,
  home: string,
  findings: Finding[],
  options: Options,
) {
  const configured = server.env || {}
  const args = server.args || []
  const command = server.command || ''
  const headers = server.headers ?? {}
  const context = unwrapEnv(command, args, configured, inherited)
  const { start, env, host, positions, unresolved } = context
  const envLocation = (...keys: (string | undefined)[]) => {
    const key = keys.find((k) => k !== undefined && positions.has(k))
    const index = key === undefined ? context.reset : positions.get(key)
    return index === undefined ? '.env' : '.args[' + index + ']'
  }
  const launchInfo: Launch = command && unresolved === undefined
    ? launch(context.command, args, start)
    : { name: '', runner: '', floating: false, offset: 0 }
  const { name, runner, floating, offset } = launchInfo
  const toolArgs = args.slice(offset)
  const add: Add = (severity, rule, field, message, details = {}) => {
    findings.push({
      severity,
      rule,
      location: location + field,
      ...(known.has(name) ? { package: name } : {}),
      message,
      ...details,
    })
  }

  if (unresolved !== undefined) {
    add(
      'WARN',
      'ENV_WRAPPER',
      unresolved < 0 ? '.command' : '.args[' + unresolved + ']',
      'Could not identify the command inside env. Review the launch arguments directly.',
    )
  }
  if (retired.has(name))
    add('HIGH', 'RETIRED', '', 'Archived or retired package. Review a supported replacement.')
  if (name === '@notionhq/notion-mcp-server')
    add('WARN', 'UNMAINTAINED', '', 'Local Notion support ended. Review the hosted alternative.')

  for (const urlField of ['url', 'serverUrl', 'httpUrl'] as const) {
    if (typeof server[urlField] === 'string' && server[urlField].trim()) {
      inspectRemoteUrl(server[urlField].trim(), '.' + urlField, add)
    }
  }

  const codex = options.origin?.client === 'Codex'
  if (codex && typeof server.oauthClientSecret === 'string' && server.oauthClientSecret.trim() &&
    !reference.test(server.oauthClientSecret.trim())) {
    add(
      'HIGH',
      'REMOTE_SECRET',
      '.oauth.client_secret',
      'OAuth client secret stored in configuration. Keep this file private and out of version control.',
      { value: MASK },
    )
  }

  for (const [hk, hv] of Object.entries(headers)) {
    if (typeof hv !== 'string' || !hv.trim()) continue
    const trimmedVal = hv.trim()
    const isRef = reference.test(trimmedVal) || bearerReference.test(trimmedVal)
    if (!isRef && (sensitive.test(hk) || /^(?:Bearer|Basic|Token)\s+\S+/i.test(trimmedVal) || knownTokenLiteral.test(trimmedVal))) {
      add(
        'HIGH',
        'REMOTE_SECRET',
        codex ? '.http_headers' : '.headers',
        'Literal credential in remote headers. Reference an environment or input variable instead.',
        { value: MASK },
      )
      break
    }
  }

  if (command) {
    inspectShellAndContainer(command, args, launchInfo, context, home, add)
  }

  for (let i = -1; i < args.length; i++) {
    const a = i === -1 ? command : args[i]
    if (!a) continue
    const at = i === -1 ? '.command' : '.args[' + i + ']'
    if (i >= 0 && /^(?:https?|wss?):\/\//i.test(a)) {
      inspectRemoteUrl(a, at, add)
    }
    if (dbPassword.test(a) || /[?&](?:password|passwd)=[^&\s]+/i.test(a)) {
      add(
        'HIGH',
        'DB_PASSWORD',
        at,
        'Database password in process arguments. Use a credential provider.',
        { value: MASK },
      )
    } else {
      const match = secretFlag.exec(a)
      const header =
        /^(?:authorization|x-api-key|proxy-authorization)\s*:\s*\S+/i.test(a) &&
        !reference.test(a.slice(a.indexOf(':') + 1).trim()) &&
        !bearerReference.test(a.slice(a.indexOf(':') + 1).trim())
      const assignment = /^(?:--)?[\w-]*(?:TOKEN|SECRET|PASSWORD|API_KEY|PRIVATE_KEY|ACCESS_KEY)=.+/i.test(a)
      const inline = /(?:^|\s)--(?:[\w-]+-)?(?:api[-_]?key|token|pat|secret|password)(?:=|\s+(?!-))\S/i.test(
        a,
      )
      const rawToken = knownTokenLiteral.test(a)
      const nextVal = match && match[1] === undefined ? args[i + 1] : match?.[1]
      const flagHasSecret =
        match && nextVal && (match[1] !== undefined || !/^--?[\w-]+(?:=|$)/.test(nextVal))
      if (header || assignment || inline || rawToken || flagHasSecret) {
        const pos = match && match[1] === undefined && i >= 0 ? '.args[' + (i + 1) + ']' : at
        add(
          'HIGH',
          'ARG_SECRET',
          pos,
          'A secret argument can appear in process listings. Move it out of argv.',
          { value: MASK },
        )
      }
    }
  }

  // Universal filesystem & credential-directory scope checks across all MCP servers
  if (runner !== 'docker' && runner !== 'podman') {
    toolArgs.forEach((arg, i) => {
      const a = arg.replace(/^--?[\w.-]+=/, '')
      if (!a || a.startsWith('-') || /^[a-z][a-z0-9+.-]*:\/\//i.test(a)) return
      const isBroad = broadDirectory(a, home) || (env.HOME && broadDirectory(a, env.HOME))
      const isSens = sensitiveHostPath(a, home) || (env.HOME && sensitiveHostPath(a, env.HOME))
      if (isBroad || isSens) {
        add(
          'HIGH',
          'FILESYSTEM_SCOPE',
          '.args[' + (offset + i) + ']',
          'A root, home, system or credential path is in scope. Limit access to a dedicated project folder.',
        )
      }
    })
  }
  for (const [ek, ev] of Object.entries(env)) {
    if (!scopeEnvKey.test(ek) || !ev.trim()) continue
    const parts = splitScopePaths(ev)
    if (parts.some((p) => broadDirectory(p, home) || sensitiveHostPath(p, home))) {
      add(
        'HIGH',
        'FILESYSTEM_SCOPE',
        envLocation(ek),
        'Directory scope variable includes a root, home, system or credential path.',
      )
      break
    }
  }

  if (
    name === 'mcp-server-git' &&
    !optionValue(toolArgs, '--repository') &&
    !optionValue(toolArgs, '-r')
  )
    add('HIGH', 'GIT_SCOPE', '.args', 'Set --repository to the intended checkout.')
  if (name === '@playwright/mcp') {
    add(
      'WARN',
      'BROWSER_SCOPE',
      '.args',
      'Review exposed browser tools and plaintext snapshots. Confirm profile isolation and access controls.',
    )
  }
  if (
    name === '@modelcontextprotocol/server-memory' &&
    !(env.MEMORY_FILE_PATH ?? host.MEMORY_FILE_PATH)?.trim()
  )
    add(
      'HIGH',
      'MEMORY_PATH',
      envLocation('MEMORY_FILE_PATH'),
      'Choose a private MEMORY_FILE_PATH. The tested default stored plaintext in the package directory.',
    )

  // Universal TLS verification checks
  const tlsKey = ['NODE_TLS_REJECT_UNAUTHORIZED', 'PYTHONHTTPSVERIFY', 'GIT_SSL_NO_VERIFY'].find(
    (key) => key === 'GIT_SSL_NO_VERIFY' ? /^(?:1|true)$/i.test(env[key] || '') : env[key] === '0',
  )
  if (tlsKey || args.some((a) => a === '--insecure' || a === '--no-check-certificate')) {
    add(
      'HIGH',
      'TLS_DISABLED',
      tlsKey ? envLocation(tlsKey) : '.args',
      'TLS certificate verification is disabled.',
    )
  }

  // Universal dangerous runtime & capability flags
  if (
    (runner === 'deno' && args.some((a) => a === '-A' || a === '--allow-all')) ||
    args.some((a) =>
      ['--dangerously-skip-permissions', '--no-sandbox', '--unsafe'].includes(a.toLowerCase()),
    )
  ) {
    add(
      'HIGH',
      'UNSAFE_CAPABILITY',
      '.args',
      'Unrestricted runtime permission or sandbox-disable flag enabled.',
    )
  } else if (
    args.some((a) => ['--allow-private-ips', '--allow-write'].includes(a.toLowerCase()))
  ) {
    add(
      'WARN',
      'UNSAFE_CAPABILITY',
      '.args',
      'Broad network or write capability flag enabled. Confirm least-privilege scope.',
    )
  }

  // Universal client tool auto-approval checks
  for (const field of ['autoApprove', 'alwaysAllow'] as const) {
    const list = server[field]
    if (!Array.isArray(list) || !list.length) continue
    const highRisk = list.some(
      (item) => typeof item === 'string' && (item.trim() === '*' || destructiveToolName.test(item)),
    )
    add(
      highRisk ? 'HIGH' : 'WARN',
      'AUTO_APPROVE',
      '.' + field,
      highRisk
        ? 'Wildcard or write/exec tool auto-approval allows silent execution on prompt injection.'
        : 'Static tool auto-approval bypasses interactive confirmation.',
    )
  }

  const proxyKeys = ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy']
  const proxy = proxyKeys.find((k) => (env[k] ?? host[k])?.trim())
  const wildcardNoProxy = ['NO_PROXY', 'no_proxy'].find((k) => (env[k] ?? host[k])?.trim() === '*')
  const nodeEnabled =
    (env.NODE_USE_ENV_PROXY ?? host.NODE_USE_ENV_PROXY) === '1' ||
    (env.NODE_OPTIONS ?? host.NODE_OPTIONS ?? '').split(/\s+/).includes('--use-env-proxy') ||
    launchInfo.useEnvProxy
  const bridgeEnabled =
    (name === 'mcp-remote' || name === 'supergateway') && toolArgs.includes('--enable-proxy')
  const nodeLauncher = [
    'node',
    'npm',
    'npx',
    'pnpm',
    'pnpx',
    'yarn',
    'bunx',
    'bun',
    'tsx',
    'ts-node',
  ].includes(runner)
  const unknownNode = !known.has(name) && nodeLauncher
  if (wildcardNoProxy) {
    add('WARN', 'PROXY_REVIEW', envLocation(wildcardNoProxy), 'NO_PROXY=* disables proxy routing for all destinations.')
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
    )
  }
  if (floating) add('WARN', 'UNPINNED', '.args', 'Pin the runner package or image to an exact version.')
  if (name === 'mcp-server-fetch' && !toolArgs.includes('--no-readability-js'))
    add(
      'WARN',
      'RUNTIME_INSTALL',
      '.args',
      'HTML parsing may launch npm install. Review --no-readability-js.',
    )

  // Wrapper assignments are process arguments. Only summarize keys from the configured env block.
  const vars = Object.keys(configured).filter((k) => sensitive.test(k) && configured[k].trim())
  if (vars.length) {
    const values = new Set([...Object.values(configured), ...Object.values(env), ...args, command])
    const keys = vars.map((k) =>
      !values.has(k) && /^[a-zA-Z_][a-zA-Z_0-9]{0,63}$/.test(k) ? k : MASK,
    )
    const literalCount = vars.filter((k) => !reference.test(configured[k].trim())).length
    add('INFO', 'ENV_CREDENTIALS', '.env', 'Review credential lifetime and storage.', {
      count: keys.length,
      keys,
      literalCount,
      value: MASK,
    })
  }
  return launchInfo
}
