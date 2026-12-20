import { binaries } from './packages'
import { pathPrefixColon, type PathSyntax } from './filesystem'
import type { Launch, LaunchOptions } from './launch'
import { tlsVariables } from './model'

type ContainerAccess =
  | { kind: 'privileged' | 'host-pid' | 'host-network' | 'host-ipc' | 'host-env' }
  | { kind: 'device' | 'profile' | 'cap' | 'env-file', value: string }
  | { kind: 'mount', source: string, readOnly: boolean, host?: 'socket' | 'path' }

export type ContainerOption = ContainerAccess & {
  index: number
  valueIndex: number
}

const containerNetworkVariables = new Set([...tlsVariables, 'NO_PROXY', 'no_proxy'])

const containerValueFlags = new Set([
  '-v', '--volume', '--mount', '-e', '--env', '--env-file', '--network', '--net',
  '--name', '-w', '--workdir', '-u', '--user', '-p', '--publish', '--entrypoint',
  '--cap-add', '--cap-drop', '--pid', '--ipc', '--uts', '--security-opt', '--label',
  '--add-host', '--dns', '--platform', '--pull', '--cpus', '--cpu-shares', '--memory', '-m',
  '--memory-swap', '--pids-limit', '--shm-size', '--ulimit', '--tmpfs', '--device', '--group-add',
  '--hostname', '-h', '--restart', '--runtime', '--gpus', '--userns', '--log-driver', '--log-opt',
  '--health-cmd', '--health-interval', '--health-retries', '--health-timeout', '--health-start-period',
  '--cpuset-cpus', '--cpuset-mems', '--cpu-period', '--cpu-quota', '--cidfile', '--cgroup-parent',
  '--memory-reservation', '--memory-swappiness', '--oom-score-adj', '--dns-search', '--dns-option',
  '--ip', '--ip6', '--mac-address', '--expose', '--sysctl', '--storage-opt', '--device-cgroup-rule',
  '--label-file', '-l', '--network-alias', '--volumes-from', '--stop-signal', '--stop-timeout',
])

// Only cross global options with known arity. A later "run" can be a
// container name, an option value or an argument of another subcommand.
const dockerGlobalValues = new Set([
  '--config', '--context', '-c', '--host', '-H', '--log-level', '-l', '--tlscacert', '--tlscert', '--tlskey',
])
const podmanGlobalValues = new Set(['--connection', '-c', '--url', '--identity', '--log-level', '--root', '--runroot'])
const dockerSwitches = new Set(['--debug', '-D', '--tls', '--tlsverify'])
const podmanSwitches = new Set(['--remote', '-r'])

function runStart(runner: string, args: string[], start: number) {
  const docker = runner === 'docker'
  const values = docker ? dockerGlobalValues : podmanGlobalValues
  const switches = docker ? dockerSwitches : podmanSwitches
  let i = start
  while (args[i]?.startsWith('-')) {
    const flag = args[i++]
    const eq = flag.indexOf('=')
    const key = eq < 0 ? flag : flag.slice(0, eq)
    if (values.has(key)) {
      if (eq < 0) i++
    } else if (!switches.has(key)) return
  }
  if (args[i] === 'container') i++
  if (args[i] === 'run') return i + 1
}

// Docker --mount is one CSV record. A comma inside a quoted source does
// not introduce a mount option. Keep this pass linear even for long values.
function* mountFields(spec: string) {
  let start = 0
  while (start < spec.length) {
    if (spec[start] === '"') {
      let i = start + 1
      for (; i < spec.length; i++) {
        if (spec[i] !== '"') continue
        if (spec[i + 1] !== '"') break
        i++
      }
      if (i === spec.length || (i + 1 < spec.length && spec[i + 1] !== ',')) return
      yield spec.slice(start + 1, i).replaceAll('""', '"')
      start = i + 2
    } else {
      const comma = spec.indexOf(',', start)
      yield spec.slice(start, comma < 0 ? undefined : comma)
      if (comma < 0) return
      start = comma + 1
    }
  }
}

function longMount(runner: string, spec: string) {
  const docker = runner === 'docker'
  let bind = !docker, source = '', readOnly = false
  for (const field of mountFields(spec.trim())) {
    const eq = field.indexOf('=')
    const key = (eq < 0 ? field : field.slice(0, eq)).trim().toLowerCase()
    const value = eq < 0 ? '' : field.slice(eq + 1).trim()
    if (key === 'type') bind = value.toLowerCase() === 'bind'
    else if (key === 'src' || key === 'source') source = value
    else if (key === 'readonly' || key === 'ro')
      readOnly = eq < 0 || value.toLowerCase() === 'true' || (docker && /^(?:1|t)$/i.test(value))
    else if (!docker && key === 'rw') readOnly = value.toLowerCase() === 'false'
  }
  return bind ? { source, readOnly } : undefined
}

function volumeMount(spec: string, syntax: PathSyntax) {
  let separator = spec.indexOf(':')
  if (separator >= 0 && pathPrefixColon(spec.slice(0, separator), spec.slice(separator + 1), syntax))
    separator = spec.indexOf(':', separator + 1)
  if (separator < 0) return
  const mode = spec.lastIndexOf(':')
  const readOnly = mode > separator && /(?:^|,)ro(?:,|$)/.test(spec.slice(mode + 1))
  return { source: spec.slice(0, separator), readOnly }
}

// Findings and baseline grants share this interpretation of host options.
// Keep only the evidence needed for review. Never resolve a file or device.
function containerAccess(runner: string, key: string, value: string, syntax: PathSyntax): ContainerAccess | undefined {
  const enabled = /^(?:true|1|t)$/i.test(value)
  if (key === '--pid' && value.toLowerCase() === 'host') return { kind: 'host-pid' }
  if (key === '--ipc' && value.toLowerCase() === 'host') return { kind: 'host-ipc' }
  if ((key === '--net' || key === '--network') && value.toLowerCase() === 'host') return { kind: 'host-network' }
  if (key === '--cap-add') return { kind: 'cap', value: value.toUpperCase().replace(/^CAP_/, '') }
  if (key === '--security-opt' && ['seccomp=unconfined', 'apparmor=unconfined', 'label=disable'].includes(value))
    return { kind: 'profile', value }
  if (key === '--device' && value.trim()) return { kind: 'device', value }
  if (key === '--env-file' && value.trim()) return { kind: 'env-file', value }
  if (runner === 'podman' && ((key === '--env-host' && enabled) ||
    ((key === '-e' || key === '--env') && value === '*'))) return { kind: 'host-env' }
  if (key === '--mount' || key === '--volume' || key === '-v') {
    const mount = key === '--mount' ? longMount(runner, value) : volumeMount(value, syntax)
    if (mount?.source) {
      const { source } = mount
      const host = /[\\/](?:docker|podman)\.sock$/i.test(source) ? 'socket'
        : source === '.' || source === '..' || /[\\/]/.test(source) ? 'path' : undefined
      return { kind: 'mount', ...mount, host }
    }
  }
}

// Both CLIs use pflag with Go's case-sensitive strconv.ParseBool spellings.
const enabledBooleans = new Set(['1', 't', 'T', 'true', 'True', 'TRUE'])
const disabledBooleans = new Set(['0', 'f', 'F', 'false', 'False', 'FALSE'])

export function parseContainerLaunch(runner: string, args: string[], start: number, { onAssignment, syntax }: LaunchOptions): Launch {
  const first = runStart(runner, args, start)
  if (first === undefined) {
    return { name: runner, runner, floating: false, offset: start }
  }
  // Parse the host options once. Values and server arguments can look like flags.
  const containerOptions: ContainerOption[] = []
  let privileged: { position: number, index: number } | undefined
  const containerEnv: Launch['containerEnv'] = new Map()
  let i = first
  for (; i < args.length; i++) {
    const a = args[i]
    if (a === '--') {
      i++
      break
    }
    if (!a.startsWith('-')) break
    const index = i
    const eq = a.indexOf('=')
    const attached = (a.startsWith('-v') || a.startsWith('-e')) && a.length > 2 && eq !== 2
    const key = attached ? a.slice(0, 2) : eq === -1 ? a : a.slice(0, eq)
    let value = ''
    if (attached) value = a.slice(2)
    else if (eq !== -1) value = a.slice(eq + 1)
    else if (key === '--privileged' || key === '--env-host') value = 'true'
    else if (containerValueFlags.has(key)) value = args[++i] ?? ''
    if (key === '-e' || key === '--env') {
      // A later bare name replaces a literal assignment with an unknown host value.
      const equal = value.indexOf('=')
      if (equal < 0) containerEnv.delete(value)
      else {
        const name = value.slice(0, equal)
        const raw = value.slice(equal + 1)
        onAssignment(name, raw, i)
        if (containerNetworkVariables.has(name)) containerEnv.set(name, { index: i, value: raw })
      }
    }
    if (key === '--privileged') {
      // Docker and Podman use the last valid explicit boolean value.
      // Keep earlier active evidence if a later value is malformed.
      if (enabledBooleans.has(value)) privileged = { position: containerOptions.length, index }
      else if (disabledBooleans.has(value)) privileged = undefined
      continue
    }
    const access = containerAccess(runner, key, value, syntax)
    if (access) containerOptions.push({ ...access, index, valueIndex: i })
  }
  // Insert once in source order, even when multiple switches override each other.
  if (privileged) {
    const { position, index } = privileged
    containerOptions.splice(position, 0, { kind: 'privileged', index, valueIndex: index })
  }
  const image = args[i] || ''
  const digestPinned = /@sha256:[a-f0-9]{64}$/i.test(image)
  const lastSlash = image.lastIndexOf('/')
  const tagSegment = image.slice(lastSlash + 1)
  const colonIdx = tagSegment.indexOf(':')
  const tag = colonIdx >= 0 ? tagSegment.slice(colonIdx + 1).replace(/@sha256:[a-f0-9]{64}$/i, '') : ''
  const floating = Boolean(image) && !digestPinned && (!tag || tag.toLowerCase() === 'latest')
  const baseImage = tagSegment.split(/[:@]/)[0] || runner
  const mappedName = binaries.get(baseImage) || baseImage
  return {
    name: mappedName,
    targetIndex: i,
    runner,
    floating,
    offset: i + 1,
    containerOptions,
    containerEnv,
  }
}
