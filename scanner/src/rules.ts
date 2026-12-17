import path from 'node:path'
import { launch, unwrapEnv, type Context, type Launch } from './launch'
import { checkArguments, checkEndpoints, checkEnvironment } from './credentials'
import type { AddFinding as Add, Environment, Finding, Options, Server } from './model'
import type { Locate } from './source-lines'
import { direct, known, retired } from './packages'

export function normalizePosixPath(input: string) {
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
  const i = args.findIndex((s) => s === '--' || s === opt || s.startsWith(opt + '='))
  if (i < 0 || args[i] === '--') return ''
  const val = args[i] === opt ? args[i + 1] : args[i].slice(opt.length + 1)
  return val && !val.startsWith('-') ? val.trim() : ''
}

export const scopeEnvKey = /^(?:ALLOWED_(?:DIRECTORIES|PATHS|ROOTS)|ROOT_(?:DIR|PATH)|WORKSPACE(?:_DIR|_ROOT)?|BASE_DIR)$/i
export function splitScopePaths(value: string): string[] {
  const paths: string[] = []
  let start = 0
  for (let i = 0; i < value.length; i++) {
    if (!',;:'.includes(value[i])) continue
    const part = value.slice(start, i).trim()
    // Drive letters and client variable references contain literal colons.
    if (value[i] === ':' && (
      (/^[a-z]$/i.test(part) && /[\\/]/.test(value[i + 1] || '')) || /^\$\{?env$/i.test(part)
    )) continue
    paths.push(part)
    start = i + 1
  }
  paths.push(value.slice(start).trim())
  return paths.filter(Boolean)
}

const destructiveToolName =
  /(?:^|[_.:/-])(?:run|exec|execute|shell|bash|sh|cmd|powershell|pwsh|write|edit|delete|remove|drop|sql|query|eval|evaluate|unsafe)(?:$|[_.:/-])/i

export function containerAccess(key: string, value: string) {
  if (key === '--privileged' && /^(?:true|1|t)?$/i.test(value)) return 'privileged'
  if (key === '--pid' && value.toLowerCase() === 'host') return 'host-pid'
  if (key === '--cap-add' && /^(?:all|(?:cap_)?sys_admin)$/i.test(value)) return 'admin'
  if ((key === '--net' || key === '--network') && value.toLowerCase() === 'host') return 'host-network'
  return null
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
        undefined, launchInfo.shellIndex ?? cmdIndex + 1,
      )
    } else {
      add(
        'WARN',
        'SHELL_WRAPPER',
        '.args',
        'Inline shell wrapper obscures the executed binary and arguments. Invoke the server directly.',
        undefined, launchInfo.shellIndex ?? cmdIndex + 1,
      )
    }
  }

  for (const { index, key, value, valueIndex } of launchInfo.containerOptions ?? []) {
    const access = containerAccess(key, value)
    if (access && access !== 'host-network') {
      add('HIGH', 'DOCKER_PRIVILEGED', '.args[' + index + ']',
        'A privileged container option weakens isolation. Remove host privileges and grant only required capabilities.')
    } else if (access === 'host-network') {
      add('WARN', 'DOCKER_HOST_NET', '.args[' + index + ']',
        'The container shares the host network. Use an isolated network if possible.')
    } else if (key === '--mount' || key === '--volume' || key === '-v') {
      const source = mountSource(key, value)
      if (broadDirectory(source, home) ||
        (/[\\/]/.test(source) && (/(?:^|[\\/])docker\.sock$/i.test(source) || sensitiveHostPath(source, home)))) {
        add('HIGH', 'DOCKER_PRIVILEGED', '.args[' + valueIndex + ']',
          'A bind mount exposes a sensitive host path. Mount only a dedicated project directory.')
      }
    }
  }
}

export function mountSource(key: string, spec: string) {
  if (key === '--mount') {
    const type = /(?:^|,)\s*type=([^,]+)/i.exec(spec)?.[1].trim().toLowerCase()
    if (type && type !== 'bind') return ''
    return /(?:^|,)\s*(?:source|src)=([^,]+)/i.exec(spec)?.[1].trim() ?? ''
  }
  // The drive letter or variable prefix can have its own colon.
  const prefix = /^(?:[a-z]:(?=[\\/])|\$\{?env:)/i.exec(spec)?.[0] ?? ''
  const separator = spec.indexOf(':', prefix.length)
  return separator < 0 ? '' : spec.slice(0, separator)
}

// Only constants, ordinal locations and conservative variable names can reach a report.
export function checkServer(
  server: Server,
  location: string,
  inherited: Environment,
  home: string,
  findings: Finding[],
  options: Options,
  locate?: Locate,
) {
  const configured = server.env || {}
  const args = server.args || []
  const command = server.command || ''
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
  const add: Add = (severity, rule, field, message, details = {}, member) => {
    const target = launchInfo.targetIndex
    const index = rule === 'UNPINNED' ? launchInfo.floatingIndex ?? target : target
    const source = field || (index === undefined ? '.command' : '.args')
    findings.push({
      severity,
      rule,
      location: location + field,
      ...(locate && { point: locate(source, member ?? (source === '.args' ? index : undefined)) }),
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

  // OpenCode and Kilo support {env:NAME} in server headers and environment values.
  const braceEnv = options.layout === 'opencode' || options.layout === 'mcp'
  checkEndpoints(server, options.origin?.client === 'Codex', add, braceEnv)
  if (command) {
    inspectShellAndContainer(command, args, launchInfo, context, home, add)
  }

  checkArguments(command, args, add)

  const unsafeScope = (value: string) =>
    broadDirectory(value, home) || sensitiveHostPath(value, home) ||
    (env.HOME && (broadDirectory(value, env.HOME) || sensitiveHostPath(value, env.HOME)))
  if (runner !== 'docker' && runner !== 'podman') {
    toolArgs.forEach((arg, i) => {
      const a = arg.replace(/^--?[\w.-]+=/, '')
      if (!a || a.startsWith('-') || /^[a-z][a-z0-9+.-]*:\/\//i.test(a)) return
      if (unsafeScope(a)) {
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
    if (parts.some(unsafeScope)) {
      add(
        'HIGH',
        'FILESYSTEM_SCOPE',
        envLocation(ek),
        'Directory scope includes a root, home, system or credential path. Restrict the variable to project paths.',
        undefined, ek,
      )
      break
    }
  }

  const unrestrictedGit = name === 'mcp-server-git' && !optionValue(toolArgs, '--repository') && !optionValue(toolArgs, '-r')
  if (unrestrictedGit)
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

  // Keep the original argument indexes, including any env wrapper.
  const tlsIndex = args.findIndex(a => a === '--insecure' || a === '--no-check-certificate')
  const tlsKey = ['NODE_TLS_REJECT_UNAUTHORIZED', 'PYTHONHTTPSVERIFY', 'GIT_SSL_NO_VERIFY'].find(
    (key) => key === 'GIT_SSL_NO_VERIFY' ? /^(?:1|true)$/i.test(env[key] || '') : env[key] === '0',
  )
  if (tlsKey || tlsIndex !== -1) {
    add(
      'HIGH',
      'TLS_DISABLED',
      tlsKey ? envLocation(tlsKey) : '.args[' + tlsIndex + ']',
      'A setting disables TLS verification. Remove the override and configure trusted certificates.',
      undefined, tlsKey,
    )
  }

  let unrestricted = launchInfo.denoAllIndex ?? -1
  let broad = launchInfo.denoWriteIndex ?? -1
  const capabilities: number[] = []
  args.forEach((arg, i) => {
    const flag = arg.toLowerCase()
    if (i === launchInfo.denoAllIndex || ['--dangerously-skip-permissions', '--no-sandbox', '--unsafe'].includes(flag)) {
      if (unrestricted < 0) unrestricted = i
    } else if (i === launchInfo.denoWriteIndex || flag === '--allow-private-ips' ||
      (runner !== 'deno' && flag === '--allow-write')) {
      if (broad < 0) broad = i
    } else return
    if (options.observe) capabilities.push(i)
  })
  if (unrestricted !== -1 || broad !== -1) {
    add(
      unrestricted !== -1 ? 'HIGH' : 'WARN',
      'UNSAFE_CAPABILITY',
      '.args[' + (unrestricted !== -1 ? unrestricted : broad) + ']',
      unrestricted !== -1
        ? 'Unrestricted runtime permission or sandbox override. Restore isolation and grant only required access.'
        : 'Broad network or write capability. Restrict access to the required destinations or directories.',
    )
  }

  // Universal client tool auto-approval checks
  for (const field of ['autoApprove', 'alwaysAllow'] as const) {
    const list = server[field]
    if (!Array.isArray(list)) continue
    const names = list.filter((item): item is string => typeof item === 'string' && Boolean(item.trim()))
    if (!names.length) continue
    const risky = names.find((name) => {
      const words = name.trim().replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      return words === '*' || destructiveToolName.test(words)
    })
    add(
      risky ? 'HIGH' : 'WARN',
      'AUTO_APPROVE',
      '.' + field,
      risky
        ? 'Automatic approval covers a wildcard or a potentially destructive tool. Require confirmation.'
        : 'A tool list bypasses interactive confirmation. Review each entry and remove unnecessary approvals.',
      undefined, list.indexOf(risky ?? names[0]),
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
    add('WARN', 'PROXY_REVIEW', envLocation(wildcardNoProxy), 'NO_PROXY=* disables proxy routing for all destinations.', undefined, wildcardNoProxy)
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
  if (floating) add('WARN', 'UNPINNED', '.args', 'Pin the runner package or image to an exact version.')
  if (name === 'mcp-server-fetch' && !toolArgs.includes('--no-readability-js'))
    add(
      'WARN',
      'RUNTIME_INSTALL',
      '.args',
      'HTML parsing may launch npm install. Review --no-readability-js.',
    )

  checkEnvironment(configured, env, args, command, add, braceEnv)
  return { launch: launchInfo, context, capabilities, unrestrictedGit }
}
