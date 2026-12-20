import { launch, requestedName, serverName, unwrapEnv, type Context, type Launch } from './launch'
import {
  filesystemAccess, normalizePosixPath, scopeEnvKey, splitScopePaths, xdgGitPath, type PathSyntax,
} from './filesystem'
import { checkApprovals, filesystemToolLimits, type ToolPolicy } from './approvals'
import { checkArguments, checkEndpoints, checkEnvironment, checkNotionHeaders } from './credentials'
import type { AddFinding as Add, Environment, Finding, Options, RemoteAuth, Server } from './model'
import type { Locate } from './source-lines'
import { known, notionHeaders, notionServer, retired } from './packages'
import { checkProxy, checkTransport, networkLaunch } from './network'
import { remoteCodePipe } from './shell'

// Match macOS system aliases lexically, even when reviewing a config on another OS.
function hostPathForRules(input: string) {
  return normalizePosixPath(input).toLowerCase().replace(/^\/private(?=\/(?:etc|tmp|var)(?:\/|$))/, '')
}

const homeReference = /^(~|\$HOME|\$\{(?:env:)?(?:HOME|USERPROFILE|userHome)\}|%USERPROFILE%|\$env:USERPROFILE)$/i
const profileRoot = /^(?:\/home|(?:[a-z]:)?\/users)\/[^/]+$/i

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
    if (homeReference.test(root) || (home && root === hostPathForRules(home)) || profileRoot.test(root)) return true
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

type ScopeSeverity = 'HIGH' | 'WARN'

// A CI runner's home can differ from the author's. A conventional profile path
// alone cannot distinguish a user home from a shared folder. Never resolve it.
function scopeSeverity(
  value: string, home: string, syntax: PathSyntax,
  { declaredHome, envField, mount }: { declaredHome?: string, envField?: boolean, mount?: boolean } = {},
): ScopeSeverity | undefined {
  if (xdgGitPath(value, syntax, envField) || broadDirectory(value, home) ||
    ((!mount || /[\\/]/.test(value)) && sensitiveHostPath(value, home)) ||
    (declaredHome && (broadDirectory(value, declaredHome) || sensitiveHostPath(value, declaredHome)))) return 'HIGH'

  const raw = value.trim()
  // Only absolute paths with a single leading separator or a drive prefix.
  // Normalizing first would turn a UNC share into a local profile.
  if (!/^(?:[a-z]:[\\/]|[\\/](?![\\/]))/i.test(raw)) return
  const path = normalizePosixPath(raw)
  if (!profileRoot.test(path) || /[$%{}*?]/.test(path)) return
  if (path.startsWith('/home/') || path.startsWith('/Users/') || path[1] === ':') return 'WARN'
}

const possibleHome = 'This path may expose an entire home directory. Check the path and limit access to a project folder.'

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

const reviewCapabilities = new Set(['NET_ADMIN', 'SYS_PTRACE', 'SYS_MODULE', 'SYS_RAWIO', 'DAC_READ_SEARCH'])

function inspectShellAndContainer(
  command: string, args: string[], launchInfo: Launch, context: Context, home: string, add: Add, syntax: PathSyntax,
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
    if (remoteCodePipe(launchInfo, args, cmdIndex)) {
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

  if (!launchInfo.containerOptions) return
  let writable = false
  const imageAccess: Finding[] = []
  const advice = new Set<string>()
  const isolation = 'Review the container isolation and host access options.'
  for (const option of launchInfo.containerOptions) {
    const flag = '.args[' + option.index + ']'
    const value = '.args[' + option.valueIndex + ']'
    if (option.kind === 'privileged' || option.kind === 'host-pid' ||
      (option.kind === 'cap' && (option.value === 'ALL' || option.value === 'SYS_ADMIN'))) {
      const combined = launchInfo.floating && option.kind === 'privileged'
      advice.add(option.kind === 'privileged' ? 'Remove --privileged to reduce host access.' : isolation)
      const message = option.kind === 'host-pid'
        ? 'The container shares the host process namespace. Remove --pid=host to isolate process visibility.'
        : option.kind === 'cap'
          ? 'A powerful capability weakens isolation. Remove the broad --cap-add grant.'
          : 'Privileged mode weakens host isolation. Remove --privileged and grant only required capabilities.'
      const finding = add('HIGH', 'DOCKER_PRIVILEGED', flag,
        combined ? message + ' The image is also unpinned. Pin a reviewed image digest before granting privileges.' : message,
        combined ? { riskContext: 'UNPINNED_PRIVILEGED' } : undefined)
      if (combined) imageAccess.push(finding)
    } else if (option.kind === 'host-network') {
      advice.add(isolation)
      add('WARN', 'DOCKER_HOST_NET', flag,
        'The container shares the host network. Use an isolated network if possible.')
    } else if (option.kind === 'host-ipc') {
      advice.add(isolation)
      add('WARN', 'DOCKER_HOST_IPC', value,
        'The container requests host shared memory and IPC resources. Use a private IPC namespace.')
    } else if (option.kind === 'profile') {
      advice.add(isolation)
      add('HIGH', 'DOCKER_SECURITY_PROFILE', value,
        'A container security option disables confinement. Keep the default protection or use a reviewed profile.')
    } else if (option.kind === 'cap' && reviewCapabilities.has(option.value)) {
      advice.add(isolation)
      add('WARN', 'DOCKER_CAPABILITY', value,
        'The container requests ' + option.value + '. Remove this capability unless the server needs it.')
    } else if (option.kind === 'device') {
      advice.add(isolation)
      add('WARN', 'DOCKER_DEVICE', value,
        'The container requests device access. Review the device and restrict the requested permissions.')
    } else if (option.kind === 'env-file') {
      add('INFO', 'DOCKER_ENV_PASSTHROUGH', value,
        'An environment file is passed to the container. Review its variables separately. The scanner does not read it.')
    } else if (option.kind === 'host-env') {
      add('WARN', 'DOCKER_ENV_PASSTHROUGH', value,
        'Podman requests the entire host environment. Pass only the variables required by the server.')
    } else if (option.kind === 'mount') {
      const { source, host, readOnly } = option
      const engine = host === 'socket'
      if (host && !readOnly) writable = true
      if (engine) advice.add('Remove the engine socket mount to limit API access.')
      else if (host) advice.add(readOnly ? 'Narrow read-only host binds to limit disclosure.'
        : 'Use :ro or readonly on each writable host bind that needs no writes.')
      const severity = engine ? 'HIGH' : scopeSeverity(source, home, syntax, { mount: true })
      if (severity) {
        let message
        if (severity === 'WARN')
          message = possibleHome + (readOnly ? ' A read-only bind still allows reads.' : ' Use a read-only bind if writes are unnecessary.')
        else if (engine) message = 'Remove the engine socket mount. A read-only bind can still allow API calls to the engine.'
        else message = readOnly
          ? 'This read-only bind can still disclose sensitive host data. Remove it or narrow the source directory.'
          : 'This host bind can expose sensitive data to reads and changes. Narrow it first. Use a read-only bind to limit writes.'
        const finding = add(severity, 'DOCKER_PRIVILEGED', value, message)
        if (host && !readOnly) imageAccess.push(finding)
      }
    }
  }

  // An image name cannot establish which tools reach a particular bind.
  // Describe the independent process permissions on this launch instead.
  const approvalAdvice = advice.size
    ? ' Tool confirmation does not restrict the container process. ' + [...advice].join(' ') : ''
  return { writable, approvalAdvice, imageAccess }
}

// Only constants, ordinal locations and conservative variable names can reach a report.
export function checkServer(
  server: Server,
  location: string,
  inherited: Environment,
  home: string,
  findings: Finding[],
  options: Options,
  { auth, policy, syntax }: { auth?: RemoteAuth, policy?: ToolPolicy, syntax: PathSyntax },
  locate?: Locate,
) {
  const configured = server.env || {}
  const args = server.args || []
  const command = server.command || ''
  // A later assignment may override the value but cannot erase it from argv.
  let headerArgs: Map<number, string> | undefined
  const onAssignment = (key: string, value: string, index: number) => {
    if (key === notionHeaders) (headerArgs ??= new Map()).set(index, value)
  }
  const context = unwrapEnv(command, args, configured, inherited, onAssignment)
  const { start, env, host, positions, unresolved } = context
  const envLocation = (...keys: (string | undefined)[]) => {
    const key = keys.find((k) => k !== undefined && positions.has(k))
    const index = key === undefined ? context.reset : positions.get(key)
    return index === undefined ? '.env' : '.args[' + index + ']'
  }
  const launchInfo: Launch = command && unresolved === undefined
    ? launch(context.command, args, start, { onAssignment, syntax })
    : { name: '', runner: '', floating: false, offset: 0 }
  const { runner, floating, offset } = launchInfo
  const requested = requestedName(launchInfo)
  const name = serverName(launchInfo, args)
  const toolArgs = args.slice(offset)
  const add: Add = (severity, rule, field, message, details = {}, member) => {
    const maintenance = rule === 'RETIRED' || rule === 'UNMAINTAINED'
    const subject = maintenance ? requested : name
    const target = launchInfo.targetIndex
    const index = rule === 'UNPINNED' ? launchInfo.floatingIndex ?? target : target
    const source = field || (index === undefined ? '.command' : '.args')
    const finding = {
      severity,
      rule,
      location: location + field,
      ...(locate && { point: locate(source, member ?? (source === '.args' ? index : undefined)) }),
      ...(known.has(subject) ? { package: subject } : {}),
      message,
      ...details,
    }
    findings.push(finding)
    return finding
  }

  if (unresolved !== undefined) {
    add(
      'WARN',
      'ENV_WRAPPER',
      unresolved < 0 ? '.command' : '.args[' + unresolved + ']',
      'Could not identify the command inside env. Review the launch arguments directly.',
    )
  }
  if (retired.has(requested))
    add('HIGH', 'RETIRED', '', 'Archived or retired package. Review a supported replacement.')
  if (requested === notionServer)
    add('WARN', 'UNMAINTAINED', '', 'Local Notion support ended. Review the hosted alternative.')

  const directReview = checkEndpoints(server, options, add, auth)
  const container = command ? inspectShellAndContainer(command, args, launchInfo, context, home, add, syntax) : undefined

  const network = networkLaunch(launchInfo, args)
  const notion = name === notionServer
  const { invalid, bridgeReview } = checkArguments(server, env, add, network, options.layout, notion ? headerArgs : undefined)
  const targetReview = directReview ?? bridgeReview
  let invalidHeaders = invalid
  if (notion && Object.hasOwn(configured, notionHeaders)) {
    const checked = checkNotionHeaders(configured[notionHeaders], add, options.layout)
    if (checked.invalid) invalidHeaders = true
  }

  const serverScope = (value: string, envField = false) =>
    scopeSeverity(value, home, syntax, { declaredHome: env.HOME, envField })
  const filesystem = name === '@modelcontextprotocol/server-filesystem' && !launchInfo.containerOptions
    ? filesystemAccess(args, offset, syntax) : undefined
  const roots = typeof filesystem === 'object' && launchInfo.shellCommand === undefined ? filesystem : undefined
  const rootModes = new Map(roots?.directories.map(dir => [dir.index, dir.restricted]))
  const toolLimits = roots ? filesystemToolLimits(policy) : ''
  let broadScope: 'read' | 'write' | undefined
  const sensitiveRoots: Finding[] = []
  if (runner !== 'docker' && runner !== 'podman') {
    toolArgs.forEach((arg, i) => {
      const a = arg.replace(/^--?[\w.-]+=/, '')
      if (!a || a.startsWith('-') || /^[a-z][a-z0-9+.-]*:\/\//i.test(a)) return
      const severity = serverScope(a)
      if (severity) {
        const restricted = rootModes.get(offset + i)
        let message = severity === 'WARN' ? possibleHome
          : 'A root, home, system or credential path is in scope. Limit access to a dedicated project folder.'
        if (restricted !== undefined) {
          if (broadScope !== 'write') broadScope = restricted ? 'read' : 'write'
          if (!restricted) message += ' Use --read-only-dir to limit changes to this root.'
          else if (severity === 'WARN') message += ' Read-only access can still disclose files.'
          else message = 'This broad or sensitive root is read-only. Narrow it to limit disclosure.'
          message += toolLimits
        }
        const finding = add(severity, 'FILESYSTEM_SCOPE', '.args[' + (offset + i) + ']', message)
        if (restricted !== undefined) sensitiveRoots.push(finding)
      }
    })
  }
  // Keep one finding for the effective scope variables. An earlier possible
  // home must not mask a later confirmed grant or steal its SARIF location.
  let scopeVariable: { key: string, severity: ScopeSeverity } | undefined
  for (const [ek, ev] of Object.entries(env)) {
    if (!scopeEnvKey.test(ek) || !ev.trim()) continue
    for (const value of splitScopePaths(ev, syntax)) {
      const severity = serverScope(value, !positions.has(ek))
      if (severity && (!scopeVariable || severity === 'HIGH')) scopeVariable = { key: ek, severity }
      if (severity === 'HIGH') break
    }
    if (scopeVariable?.severity === 'HIGH') break
  }
  if (scopeVariable) {
    const { key, severity } = scopeVariable
    const message = severity === 'WARN' ? possibleHome
      : 'Directory scope includes a root, home, system or credential path. Restrict the variable to project paths.'
    add(severity, 'FILESYSTEM_SCOPE', envLocation(key), message, undefined, key)
  }

  const unrestrictedGit = name === 'mcp-server-git' && !optionValue(toolArgs, '--repository') && !optionValue(toolArgs, '-r')
  if (unrestrictedGit)
    add('HIGH', 'GIT_SCOPE', '.args', 'Set --repository to the intended checkout.')
  if (name === '@playwright/mcp') {
    add(
      'WARN',
      'BROWSER_SCOPE',
      '.args',
      'Review browser tools and plaintext snapshots. Use a dedicated profile. Even --isolated can load cookies via --storage-state.',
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
      'Set MEMORY_FILE_PATH to a private absolute path. Relative paths resolve from the server directory.',
    )

  // Runtime option values and inline code are not server flags.
  checkTransport(args, offset, launchInfo, network, context, envLocation, add, bridgeReview)
  if (targetReview?.transportFinding) {
    const { transport, transportFinding, urlSecret, related } = targetReview
    const addresses = [transportFinding]
    if (urlSecret) {
      if (transport === 'unverified') related.push(urlSecret)
      else addresses.push(urlSecret)
    }
    options.causes?.push({ action: transport === 'unverified' ? 'VERIFY_TLS' : 'SECURE_URL', addresses, related })
  }

  let unrestricted = launchInfo.denoAllIndex ?? -1
  let broad = launchInfo.denoWriteIndex ?? -1
  const capabilities: number[] = []
  args.forEach((arg, i) => {
    if (i < offset && i !== launchInfo.denoAllIndex && i !== launchInfo.denoWriteIndex) return
    const flag = arg.toLowerCase()
    if (i === launchInfo.denoAllIndex || ['--dangerously-skip-permissions', '--no-sandbox', '--unsafe'].includes(flag)) {
      if (unrestricted < 0) unrestricted = i
    } else if (i === launchInfo.denoWriteIndex || flag === '--allow-private-ips' ||
      (runner !== 'deno' && flag === '--allow-write')) {
      if (broad < 0) broad = i
    } else return
    if (options.observe) capabilities.push(i)
  })
  let denoGrant: Finding | undefined
  if (unrestricted !== -1 || broad !== -1) {
    const index = unrestricted !== -1 ? unrestricted : broad
    const grant = add(
      unrestricted !== -1 ? 'HIGH' : 'WARN',
      'UNSAFE_CAPABILITY',
      '.args[' + index + ']',
      unrestricted !== -1
        ? 'Unrestricted runtime permission or sandbox override. Restore isolation and grant only required access.'
        : 'Broad network or write capability. Restrict access to the required destinations or directories.',
    )
    if (index === launchInfo.denoAllIndex || index === launchInfo.denoWriteIndex) denoGrant = grant
  }

  let writeAccess: string | undefined
  if (roots?.writable.size && launchInfo.floatingIndex === launchInfo.targetIndex)
    writeAccess = 'a filesystem directory without a read-only restriction'
  const approval = checkApprovals(server, policy, add, roots?.directories.length ? {
    broad: broadScope, writable: roots.writable.size > 0, protected: roots.protectedRoots.size > 0,
    possibleHome: sensitiveRoots.some(f => f.severity === 'WARN'),
  } : undefined, container?.approvalAdvice)

  checkProxy(launchInfo, network, context, args, options, envLocation, add)
  const rootLinks = approval ? [approval] : []
  if (floating) {
    if (launchInfo.denoWrites) writeAccess = 'Deno write permission'
    if (container?.writable)
      writeAccess = 'a host bind mount without a read-only restriction'
    const message = 'Pin the runner package or image to an exact version.'
    const pin = add('WARN', 'UNPINNED', '.args',
      writeAccess ? message + ' This launch also requests ' + writeAccess + '. Limit writes to required paths.' : message,
      writeAccess ? { riskContext: 'UNPINNED_WRITE' } : undefined)
    if (container?.imageAccess.length)
      options.causes?.push({ action: 'PIN_IMAGE', addresses: [pin], related: container.imageAccess })
    else if (denoGrant && launchInfo.denoWrites)
      options.causes?.push({ action: 'LIMIT_DENO_WRITE', addresses: [denoGrant], related: [pin] })
    else if (broadScope === 'write' && writeAccess && launchInfo.floatingIndex === launchInfo.targetIndex)
      rootLinks.push(pin)
  }
  if (sensitiveRoots.length)
    options.causes?.push({ action: 'NARROW_ROOTS', addresses: sensitiveRoots, related: rootLinks })
  if (name === 'mcp-server-fetch' && !toolArgs.includes('--no-readability-js'))
    add(
      'WARN',
      'RUNTIME_INSTALL',
      '.args',
      'HTML parsing may launch npm install. Review --no-readability-js.',
    )

  checkEnvironment(configured, env, args, command, add, options.layout)
  return { launch: launchInfo, context, capabilities, unrestrictedGit, network, syntax, filesystem, targetReview, invalidHeaders }
}
