import path from 'node:path'
import { binaries, known } from './packages'
import type { Environment } from './model'

type ContainerAccess =
  | { kind: 'privileged' | 'host-pid' | 'host-network' | 'host-ipc' | 'host-env' }
  | { kind: 'device' | 'profile' | 'cap' | 'env-file', value: string }
  | { kind: 'mount', source: string, readOnly: boolean }

type ContainerOption = ContainerAccess & {
  index: number
  valueIndex: number
}

export const tlsVariables = ['NODE_TLS_REJECT_UNAUTHORIZED', 'PYTHONHTTPSVERIFY', 'GIT_SSL_NO_VERIFY']
const containerNetworkVariables = new Set([...tlsVariables, 'NO_PROXY', 'no_proxy'])

export type PackageSpec = { ecosystem: 'npm' | 'PyPI', name: string, version: string, index: number }

export interface Launch {
  packages?: PackageSpec[]
  targetIndex?: number
  floatingIndex?: number
  shellIndex?: number
  name: string
  runner: string
  version?: string
  floating: boolean
  offset: number
  containerOptions?: ContainerOption[]
  containerEnv?: Map<string, { index: number, value: string }>
  denoAllIndex?: number
  denoWriteIndex?: number
  denoWrites?: boolean
  useEnvProxy?: boolean
  scriptIndex?: number
  inlineIndex?: number
  shellCommand?: string
}

export interface Context {
  command: string
  start: number
  env: Record<string, string>
  host: Environment
  positions: Map<string, number>
  unset?: Set<string>
  commands: number[]
  reset?: number
  unresolved?: number
}

export const basename = (s: string) => path.win32.basename(s).replace(/\.(cmd|exe|bat|ps1)$/i, '')

const exact = /^v?\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/
function specOf(text: string) {
  const clean = text.replace(/^(?:npm|jsr):/, '')
  const m = /^((?:@[\w.-]+\/)?[\w./-]+?)(?:(?:@|==)([^<>=~!^]+)|[<>=~!^].*)?$/.exec(clean)
  return { name: m?.[1] || '', version: m?.[2] || '' }
}

// Keep ecosystem and package syntax together. A binary, image or similarly
// named package from another registry is insufficient evidence for a match.
function packageSpec(text: string, index: number, python: boolean, version = '', uvShorthand = false): PackageSpec | null {
  if (python) {
    const request = uvShorthand ? text.replace(/^([a-zA-Z0-9_.-]+)@/, '$1==') : text
    const m = /^([a-zA-Z0-9_.-]+)(?:==([^=]+)|[<>=~!].*)?$/.exec(request)
    if (!m) return null
    const name = m[1].toLowerCase().replace(/[-_.]+/g, '-')
    return { ecosystem: 'PyPI', index, name, version: version && text !== m[1] ? '' : version || m[2] || '' }
  }
  const m = /^((?:@[\w.-]+\/)?[\w.-]+)(?:@(.+))?$/.exec(text)
  return m ? { ecosystem: 'npm', index, name: m[1], version: m[2] || '' } : null
}

const containerValueFlags = new Set([
  '-v', '--volume', '--mount', '-e', '--env', '--env-file', '--network', '--net',
  '--name', '-w', '--workdir', '-u', '--user', '-p', '--publish', '--entrypoint',
  '--cap-add', '--cap-drop', '--pid', '--ipc', '--uts', '--security-opt', '--label',
  '--add-host', '--dns', '--platform', '--pull', '--cpus', '--cpu-shares', '--memory', '-m',
  '--memory-swap', '--pids-limit', '--shm-size', '--ulimit', '--tmpfs', '--device', '--group-add',
  '--hostname', '-h', '--restart', '--runtime', '--gpus', '--userns', '--log-driver', '--log-opt',
  '--label-file', '-l', '--network-alias', '--volumes-from', '--stop-signal', '--stop-timeout',
])

function mountSource(key: string, spec: string) {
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

// Findings and baseline grants share this interpretation of host options.
// Keep only the evidence needed for review. Never resolve a file or device.
function containerAccess(runner: string, key: string, value: string): ContainerAccess | undefined {
  const enabled = /^(?:true|1|t)$/i.test(value)
  if (key === '--privileged' && enabled) return { kind: 'privileged' }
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
    const readOnly = key === '--mount' ? /(?:^|,)(?:readonly|ro)(?:=true)?(?:,|$)/i.test(value)
      : /(?:^|,)ro(?:,|$)/.test(value.split(':').at(-1)!)
    return { kind: 'mount', source: mountSource(key, value), readOnly }
  }
}

function parseContainerLaunch(runner: string, args: string[], start: number): Launch {
  if (args[start] !== 'run') {
    return { name: runner, runner, floating: false, offset: start }
  }
  // Parse the host options once. Values and server arguments can look like flags.
  const containerOptions: ContainerOption[] = []
  const containerEnv: Launch['containerEnv'] = new Map()
  let i = start + 1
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
        if (containerNetworkVariables.has(name)) containerEnv.set(name, { index: i, value: value.slice(equal + 1) })
      }
    }
    const access = containerAccess(runner, key, value)
    if (access) containerOptions.push({ ...access, index, valueIndex: i })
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

export const pythonBin = /^(?:python(?:\d+(?:\.\d+)?)?|py)$/

function recognizedPackage(spec: PackageSpec) {
  return known.get(spec.name) === spec.ecosystem
}

// Direct binaries and local modules have no package request. For launchers,
// a public name alone does not establish which server's rules apply.
export function serverName({ name, packages }: Launch) {
  return packages ? packages.find(recognizedPackage)?.name ?? '' : name
}

// An explicit --package can install one package and invoke a different binary.
export function invokesPackage(launch: Launch, args: string[], name: string) {
  if (!launch.packages || launch.targetIndex === launch.offset - 1) return true
  const binary = args[launch.offset - 1]
  return (binaries.get(binary) ?? binary) === name
}

// An explicit package source (uvx --from or pipx --spec) can expose a
// different executable. Check the invoked tool as well as the package.
export function runsPythonTool(launch: Launch, args: string[], name: string) {
  if (launch.name !== name) return false
  if (launch.packages) {
    return launch.packages.some(pkg => pkg.ecosystem === 'PyPI' && pkg.name === name) &&
      (launch.targetIndex === launch.offset - 1 || args[launch.offset - 1] === name)
  }
  return launch.runner === name || launch.runner === 'uv' || pythonBin.test(launch.runner)
}

const shellBins = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'cmd', 'powershell', 'pwsh'])
const launchers = new Set([
  'npx', 'npm', 'pnpm', 'pnpx', 'yarn', 'bunx', 'bun', 'node', 'python', 'python3',
  'uvx', 'uv', 'pipx', 'docker', 'podman', 'deno', 'go',
])

// A basename may still contain private identifiers. Only report recognized runners.
export function publicRunner(runner: string) {
  if (!runner) return null
  if (pythonBin.test(runner)) return 'python'
  return launchers.has(runner) || shellBins.has(runner) || runner === 'tsx' || runner === 'ts-node'
    ? runner : 'custom'
}

const nodeValueFlags = new Set([
  '-r', '--require', '--import', '--loader', '--experimental-loader', '--env-file',
  '--env-file-if-exists', '--conditions', '-C', '--inspect-port', '--title',
])
const denoValueFlags = new Set([
  '--config', '-c', '--import-map', '--lock', '--cert', '--location',
])
const npmExecValueFlags = new Set(['--loglevel', '--userconfig', '--workspace', '-w'])
const uvToolValueFlags = new Set(['--index', '--default-index', '--cache-dir', '-w', '-p'])
const uvValueFlags = new Set([
  '--python', '-p', '--with', '--with-editable', '--with-requirements',
  '--project', '--directory', '--env-file', '--package', '--group', '--extra',
])

function nodePackage(entry: string) {
  // Only the innermost package containing the entry point owns the launch.
  const parts = entry.replaceAll('\\', '/').split('/')
  const index = parts.lastIndexOf('node_modules')
  if (index === -1) return ''
  const first = parts[index + 1] || ''
  if (first === '.bin') return binaries.get(basename(entry)) || basename(entry)
  return first.startsWith('@') ? first + '/' + parts[index + 2] : first
}

// Never read a module or follow a path supplied by the configuration.
function scriptLaunch(runner: string, args: string[], start: number): Launch {
  let i = start
  const base: Launch = { runner, name: runner, floating: false, offset: start }
  const uv = runner === 'uv'
  const node = runner === 'node'
  if (uv) i++
  const python = pythonBin.test(runner)
  while (i < args.length) {
    const flag = args[i]
    if (flag === '--') {
      i++
      break
    }
    if (!flag.startsWith('-')) break
    if ((python || uv) && (flag === '-m' || (uv && flag === '--module'))) {
      const module = (args[i + 1] || '').replaceAll('_', '-')
      return { ...base, name: module, offset: i + 2 }
    }
    if ((python && flag.startsWith('-c')) || (node && /^(?:-e|-p|--eval|--print)(?:=|$)/.test(flag))) {
      const joined = python ? flag.length > 2 : flag.includes('=')
      const codeIndex = joined ? i : i + 1
      const code = joined ? flag.slice(python ? 2 : flag.indexOf('=') + 1) : args[codeIndex]
      return { ...base, inlineIndex: code?.trim() ? i : undefined, offset: codeIndex + 1 }
    }
    if (node && flag === '--use-env-proxy') base.useEnvProxy = true
    if (node && nodeValueFlags.has(flag)) i++
    if (python && (flag === '-W' || flag === '-X')) i++
    if (uv && uvValueFlags.has(flag)) i++
    i++
  }
  if (uv && pythonBin.test(basename(args[i] || '').toLowerCase()))
    return scriptLaunch('python', args, i + 1)
  const entry = args[i] || ''
  const name = node ? nodePackage(entry) : uv ? basename(entry) : ''
  return { ...base, name: name || runner, scriptIndex: i, targetIndex: i, offset: i + 1 }
}

// Keep argv intact so nested findings point to the original argument positions.
// Only interpret literal env options and assignments. Never split or expand strings.
export function unwrapEnv(
  command: string,
  args: string[],
  configured: Record<string, string>,
  host: Environment,
): Context {
  const context: Context = { command, start: 0, env: configured, host, positions: new Map(), commands: [] }
  if (basename(command) !== 'env') return context
  context.env = Object.assign(Object.create(null), configured)
  while (basename(context.command) === 'env') {
    let i = context.start
    while (i < args.length && args[i].startsWith('-')) {
      const flag = args[i++]
      if (flag === '--') break
      if (flag === '-i' || flag === '--ignore-environment' || flag === '-') {
        context.env = Object.create(null)
        context.host = {}
        context.positions.clear()
        context.unset?.clear()
        context.reset = i - 1
        if (flag === '-') break
      } else if (flag === '-u' || flag === '--unset' || /^(-u.|--unset=)/.test(flag)) {
        const key = flag === '-u' || flag === '--unset' ? args[i++] : flag.replace(/^(-u|--unset=)/, '')
        if (!key) break
        // Mask inherited values, but distinguish absence from explicit NAME=.
        context.env[key] = ''
        context.unset ??= new Set()
        context.unset.add(key)
        context.positions.set(key, i - 1)
      } else if (flag === '-C' || flag === '--chdir') {
        i++
      } else if (!/^(?:-C.|--chdir=)/.test(flag)) {
        return { ...context, unresolved: i - 1 }
      }
    }
    while (i < args.length) {
      const eq = args[i].indexOf('=')
      if (eq <= 0) break
      const key = args[i].slice(0, eq)
      context.env[key] = args[i].slice(eq + 1)
      context.unset?.delete(key)
      context.positions.set(key, i++)
    }
    if (!args[i]) return { ...context, unresolved: context.start - 1 }
    context.commands.push(i)
    context.command = args[i]
    context.start = i + 1
  }
  return context
}

// Parse runner options separately so a package-like value after a tool flag cannot spoof rule selection.
export function launch(command: string, args: string[], start: number): Launch {
  let bin = basename(command)
  if (bin.toLowerCase() === 'cmd' && args[start]?.toLowerCase() === '/c' && args[start + 1]) {
    const nextBin = basename(args[start + 1]).toLowerCase()
    if (launchers.has(nextBin)) {
      bin = basename(args[start + 1])
      start += 2
    }
  }
  const runner = bin.toLowerCase()
  if (runner === 'node' || pythonBin.test(runner) || (runner === 'uv' && args[start] === 'run'))
    return scriptLaunch(runner, args, start)
  if (shellBins.has(runner) && runner !== 'cmd') {
    const shell = { name: runner, runner, floating: false, offset: start }
    for (let i = start; i < args.length; i++) {
      if (!args[i].startsWith('-')) return { ...shell, scriptIndex: i }
      if (/^-(?:[a-z]*c|command)$/i.test(args[i]))
        return { ...shell, shellCommand: args.slice(i + 1).join(' '), shellIndex: i + 1 }
    }
    return shell
  }
  if (runner === 'docker' || runner === 'podman') {
    return parseContainerLaunch(runner, args, start)
  }
  if (runner === 'go' && args[start] === 'run') {
    let i = start + 1
    while (i < args.length && args[i].startsWith('-')) i++
    const target = args[i] || ''
    const atIdx = target.lastIndexOf('@')
    const pkg = atIdx > 0 ? target.slice(0, atIdx) : target
    const ver = atIdx > 0 ? target.slice(atIdx + 1) : ''
    const localTarget = pkg.startsWith('.') || pkg.startsWith('/') || /^[a-z]:[\\/]/i.test(pkg)
    const floating = Boolean(pkg) && !localTarget && !exact.test(ver)
    return { name: pkg || 'go', runner, version: ver, floating, offset: i + 1, scriptIndex: i, targetIndex: i }
  }
  if (runner === 'deno' && (args[start] === 'run' || args[start]?.startsWith('-'))) {
    let i = args[start] === 'run' ? start + 1 : start
    let denoAllIndex: number | undefined
    let denoWriteIndex: number | undefined
    let scopedWrite = false, denyWrite = false
    // Deno passes arguments following the entry point through to the program.
    while (i < args.length && args[i].startsWith('-')) {
      const flag = args[i++]
      if (flag === '--') break
      if (flag === '-A' || flag === '--allow-all') denoAllIndex = i - 1
      if (flag === '--allow-write') denoWriteIndex = i - 1
      // The capability rule only counts unrestricted long-form grants.
      // For context also recognize scoped grants, declining mixed allow/deny sets.
      if (flag === '-W' || /^(?:-W|--allow-write)=.+/.test(flag)) scopedWrite = true
      if (flag === '--deny-write' || flag.startsWith('--deny-write=')) denyWrite = true
      if (denoValueFlags.has(flag)) i++
    }
    const target = args[i] || ''
    const spec = target.startsWith('npm:') ? packageSpec(target.slice(4), i, false) : null
    const dynamicDeno = /^(?:npm|jsr):/.test(target) || /^https?:\/\//i.test(target)
    const parsed = dynamicDeno && !/^https?:\/\//i.test(target) ? specOf(target) : { name: '', version: '' }
    const floating =
      /^https?:\/\//i.test(target) ? !/@v?\d+\.\d+\.\d+/i.test(target) : dynamicDeno && !exact.test(parsed.version)
    return {
      name: parsed.name || 'deno', runner, version: parsed.version, floating, offset: i + 1,
      denoWrites: !denyWrite && (scopedWrite || denoWriteIndex !== undefined || denoAllIndex !== undefined),
      scriptIndex: i, targetIndex: i, denoAllIndex, denoWriteIndex, packages: spec ? [spec] : [],
    }
  }

  const uvTool = runner === 'uv' && args[start] === 'tool' && args[start + 1] === 'run'
  const pipxRun = runner === 'pipx' && args[start] === 'run'
  const python = runner === 'uvx' || uvTool || pipxRun
  const npmExec = runner === 'npm' && (args[start] === 'exec' || args[start] === 'x')
  const npmLauncher = runner === 'npx' || npmExec
  const pnpmDlx = runner === 'pnpm' && args[start] === 'dlx'
  const yarnDlx = runner === 'yarn' && args[start] === 'dlx'
  const bunX = runner === 'bun' && args[start] === 'x'
  const npm = npmLauncher || runner === 'pnpx' || runner === 'bunx' || pnpmDlx || yarnDlx || bunX
  if (!python && !npm) {
    const name = known.has(command) ? command : binaries.get(bin) || bin
    return { name, runner, floating: false, offset: start }
  }
  if (uvTool) start += 2
  if (npmExec || pnpmDlx || yarnDlx || bunX || pipxRun) start++
  let version = ''
  let versionIndex: number | undefined
  let shellCommand
  let shellIndex: number | undefined
  const specs: { text: string, index: number, request: boolean }[] = []
  const uv = runner === 'uvx' || uvTool
  let i = start
  for (; i < args.length; i++) {
    const arg = args[i]
    if (!arg.startsWith('-')) break
    if (arg === '--') {
      i++
      break
    }
    const k = arg.split('=')[0]
    const val = () => (arg.includes('=') ? arg.slice(k.length + 1) : args[++i] || '')
    if (npmLauncher && (k === '-c' || k === '--call')) {
      shellCommand = val()
      shellIndex = i
    }
    // -p selects Python for uvx, requests parseable output for npm and selects a package for npx.
    else if ((uv && uvToolValueFlags.has(k)) || (npmLauncher && npmExecValueFlags.has(k))) val()
    else if (k === '-p' && npmExec) continue
    else if (['--from', '--package', '-p', '--spec'].includes(k)) {
      const value = val()
      // Attribute explicit requests only to launchers that own that option.
      const request = (k === '--from' && uv) || (k === '--spec' && pipxRun) || (k === '--package' && npm) ||
        (k === '-p' && (runner === 'npx' || yarnDlx || bunX || runner === 'bunx'))
      specs.push({ text: value, index: i, request })
    } else if (k === '--version' && python) {
      version = val()
      versionIndex = i
    } else if (
      [
        '--with',
        '--with-requirements',
        '--python',
        '--index-url',
        '--registry',
        '--cache',
        '--prefix',
        '--directory',
        '--config-file',
      ].includes(k)
    )
      val()
  }
  const source = specs.length ? specs : args[i] && shellCommand === undefined
    ? [{ text: args[i], index: i, request: true }] : []
  // Use the same normalized request for inventory, rules and advisory evidence.
  // A separate version flag locates the advisory, not the package argument.
  const packages: PackageSpec[] = []
  const parsed = source.map(({ text, index, request }) => {
    const spec = request && packageSpec(text, versionIndex ?? index, python, uv ? version : '', uv && !specs.length)
    if (!spec) return { ...specOf(text), index, recognized: false }
    packages.push(spec)
    return { name: spec.name, version: spec.version, index, recognized: recognizedPackage(spec) }
  })
  const selected = parsed.find(p => p.recognized) ?? parsed[0]
  const floating = parsed.find(p => !exact.test(version || p.version))
  return {
    name: selected?.name ?? '', packages, runner, version: version || selected?.version,
    targetIndex: selected?.index, floating: Boolean(floating), floatingIndex: floating?.index,
    offset: i + 1, shellCommand, shellIndex,
  }
}
