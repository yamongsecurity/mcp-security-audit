import path from 'node:path'
import { launch, serverName, unwrapEnv, type Context, type Launch } from './launch'
import { checkApprovals, type ToolPolicy } from './approvals'
import { checkArguments, checkEndpoints, checkEnvironment } from './credentials'
import type { AddFinding as Add, Environment, Finding, Options, RemoteAuth, Server } from './model'
import type { Locate } from './source-lines'
import { direct, known, retired } from './packages'

export function normalizePosixPath(input: string) {
  return path.posix.normalize(input.replaceAll('\\', '/')).replace(/\/+$/, '')
}

// Match macOS system aliases lexically, even when reviewing a config on another OS.
function hostPathForRules(input: string) {
  return normalizePosixPath(input).toLowerCase().replace(/^\/private(?=\/(?:etc|tmp|var)(?:\/|$))/, '')
}

const homeReference = /^(~|\$HOME|\$\{(?:env:)?(?:HOME|USERPROFILE|userHome)\}|%USERPROFILE%|\$env:USERPROFILE)$/i

function broadDirectory(value: string, home: string) {
  const trimmed = value.trim()
  if (!trimmed) return false
  if (/^\/+$/.test(trimmed) || /^[a-z]:[\\/]*$/i.test(trimmed)) return true
  const v = normalizePosixPath(trimmed)
  return (
    v === '' ||
    v === '/' ||
    /^[a-z]:$/i.test(v) ||
    homeReference.test(v) ||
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
  // Match Git's default credential stores only at a user home. A project's
  // .config/git tree or a sample file is not evidence of a credential grant.
  const git = /\/(?:\.git-credentials|\.config\/git(?:\/credentials)?)$/.exec(lower)
  if (git) {
    const root = lower.slice(0, git.index)
    if (homeReference.test(root) || (home && root === hostPathForRules(home)) ||
      /^(?:\/home|(?:[a-z]:)?\/users)\/[^/]+$/.test(root)) return true
  }
  return (
    // A grant to an entire system tree is broader than a project below it.
    /^\/(?:private|var|var\/db)$/.test(lower) ||
    /^\/(?:etc|root|var\/run\/docker\.sock)(?:\/|$)/.test(lower) ||
    /^[a-z]:\/windows\/system32(?:\/|$)/.test(lower) ||
    /(?:^|\/)\.(?:ssh|aws|gnupg|kube)(?:\/|$)/.test(lower) ||
    /(?:^|\/)\.config\/gcloud(?:\/|$)/.test(lower) ||
    /(?:^|\/)\.azure(?:\/|$)/.test(lower)
  )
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

const reviewCapabilities = new Set(['NET_ADMIN', 'SYS_PTRACE', 'SYS_MODULE', 'SYS_RAWIO', 'DAC_READ_SEARCH'])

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

  for (const option of launchInfo.containerOptions ?? []) {
    const flag = '.args[' + option.index + ']'
    const value = '.args[' + option.valueIndex + ']'
    if (option.kind === 'privileged' || option.kind === 'host-pid' ||
      (option.kind === 'cap' && (option.value === 'ALL' || option.value === 'SYS_ADMIN'))) {
      add('HIGH', 'DOCKER_PRIVILEGED', flag,
        'A privileged container option weakens isolation. Remove host privileges and grant only required capabilities.')
    } else if (option.kind === 'host-network') {
      add('WARN', 'DOCKER_HOST_NET', flag,
        'The container shares the host network. Use an isolated network if possible.')
    } else if (option.kind === 'host-ipc') {
      add('WARN', 'DOCKER_HOST_IPC', value,
        'The container requests host shared memory and IPC resources. Use a private IPC namespace.')
    } else if (option.kind === 'profile') {
      add('HIGH', 'DOCKER_SECURITY_PROFILE', value,
        'A container security option disables confinement. Keep the default protection or use a reviewed profile.')
    } else if (option.kind === 'cap' && reviewCapabilities.has(option.value)) {
      add('WARN', 'DOCKER_CAPABILITY', value,
        'The container requests ' + option.value + '. Remove this capability unless the server needs it.')
    } else if (option.kind === 'device') {
      add('WARN', 'DOCKER_DEVICE', value,
        'The container requests device access. Review the device and restrict the requested permissions.')
    } else if (option.kind === 'env-file') {
      add('INFO', 'DOCKER_ENV_PASSTHROUGH', value,
        'An environment file is passed to the container. Review its variables separately. The scanner does not read it.')
    } else if (option.kind === 'host-env') {
      add('WARN', 'DOCKER_ENV_PASSTHROUGH', value,
        'Podman requests the entire host environment. Pass only the variables required by the server.')
    } else if (option.kind === 'mount') {
      const { source } = option
      if (broadDirectory(source, home) ||
        (/[\\/]/.test(source) && (/[\\/](?:docker|podman)\.sock$/i.test(source) || sensitiveHostPath(source, home)))) {
        add('HIGH', 'DOCKER_PRIVILEGED', value,
          'A bind mount exposes a sensitive host path. Mount only a dedicated project directory.')
      }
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
  { auth, policy }: { auth?: RemoteAuth, policy?: ToolPolicy },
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
  const { runner, floating, offset } = launchInfo
  const name = serverName(launchInfo)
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

  checkEndpoints(server, options, add, auth)
  if (command) {
    inspectShellAndContainer(command, args, launchInfo, context, home, add)
  }

  checkArguments(command, args, add, launchInfo, options.layout)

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

  // Host option values can look like server flags. Keep the original argument indexes.
  const serverFlagStart = launchInfo.containerOptions ? offset : 0
  const tlsIndex = args.findIndex((a, i) => i >= serverFlagStart && (a === '--insecure' || a === '--no-check-certificate'))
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
    if (i < serverFlagStart) return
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

  checkApprovals(server, policy, add)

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

  checkEnvironment(configured, env, args, command, add, options.layout)
  return { launch: launchInfo, context, capabilities, unrestrictedGit }
}
