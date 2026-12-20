import path from 'node:path'
import { binaries, known } from './packages'
import type { PathSyntax } from './filesystem'
import { parseContainerLaunch, type ContainerOption } from './container'
import type { Environment } from './model'

export type PackageSpec = {
  ecosystem: 'npm' | 'PyPI'
  name: string
  version: string
  index: number
  // Local npm install key. Only the registry name may appear in reports.
  alias?: string
}

export interface Launch {
  packages?: PackageSpec[]
  launcherOnly?: boolean
  targetIndex?: number
  floatingIndex?: number
  shellIndex?: number
  name: string
  runner: string
  version?: string
  floating: boolean
  offset: number
  containerOptions?: ContainerOption[]
  privilegedIndex?: number
  containerEnv?: Map<string, { index: number, value: string }>
  denoAllIndex?: number
  denoWriteIndex?: number
  denoWrites?: boolean
  proxyFlag?: { enabled: boolean, index: number }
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
function pythonSpec(text: string, index: number, uvShorthand: boolean): PackageSpec | null {
  const request = uvShorthand ? text.replace(/^([a-zA-Z0-9_.-]+)@/, '$1==') : text
  const m = /^([a-zA-Z0-9_.-]+)(?:==([^=]+)|[<>=~!].*)?$/.exec(request)
  if (!m) return null
  const name = m[1].toLowerCase().replace(/[-_.]+/g, '-')
  return { ecosystem: 'PyPI', index, name, version: m[2] || '' }
}

const npmRequest = /^((?:@[\w.-]+\/)?[\w.-]+)(?:@(.*))?$/

function npmSpec(text: string, index: number, aliases: boolean): PackageSpec | null {
  const request = npmRequest.exec(text)
  if (!request) return null
  const [, name, version = ''] = request
  if (!version.startsWith('npm:')) return { ecosystem: 'npm', index, name, version }
  // An alias can only point to a single registry spec. Never interpret a nested
  // alias, filesystem path or VCS source as a request for the outer name.
  const target = aliases && npmRequest.exec(version.slice(4))
  if (!target || /^[._]/.test(name) || /^[._]/.test(target[1]) || /[@:/\\#?]/.test(target[2] ?? '')) return null
  return { ecosystem: 'npm', index, alias: name === target[1] ? undefined : name,
    name: target[1], version: target[2] || '' }
}

// A full revision pins the declared source only. Repository names cannot
// identify a registry package, even if the last path segment looks familiar.
function pinnedGitSource(source: string, uv: boolean) {
  if (!/^git\+(?:https|ssh):\/\//.test(source) || /[\s\\?]/.test(source)) return false
  try {
    const url = new URL(source.slice(4))
    if (!url.hostname || url.pathname.length < 2) return false
    if (uv) return !url.hash && /^[^@]+[^/@]@[a-f\d]{40}$/i.test(url.pathname)
    return /^#[a-f\d]{40}$/i.test(url.hash)
  } catch {
    return false
  }
}

type Assignment = (key: string, value: string, index: number) => void

export type LaunchOptions = { onAssignment: Assignment, syntax: PathSyntax }

export const pythonBin = /^(?:python(?:\d+(?:\.\d+)?)?|py)$/

function recognizedPackage(spec: PackageSpec) {
  return known.get(spec.name) === spec.ecosystem
}

// Direct binaries and local modules have no package request. For launchers,
// a public name alone does not establish which server's rules apply.
export function requestedName({ name, packages }: Launch) {
  return packages ? packages.find(recognizedPackage)?.name ?? '' : name
}

// --package, --from and --spec can provide a different executable.
// The request still matters for maintenance and advisory checks.
export function serverName(launch: Launch, args: string[]) {
  if (!launch.packages || launch.targetIndex === launch.offset - 1) return requestedName(launch)
  const binary = args[launch.offset - 1]
  const name = binaries.get(binary) ?? binary
  return launch.packages.some(pkg => pkg.name === name && recognizedPackage(pkg)) ? name : ''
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

function proxyFlag(flag: string) {
  const normalized = flag.replaceAll('_', '-')
  if (normalized === '--use-env-proxy') return true
  if (normalized === '--no-use-env-proxy') return false
}

// NODE_OPTIONS uses spaces and double quotes, with escapes inside quotes.
// A proxy flag inside a title or other option value is data.
export function nodeOptionsProxy(options: string) {
  if (!options.includes('proxy')) return
  let enabled: boolean | undefined
  let quoted = false, skip = false, word = ''
  for (let i = 0; i <= options.length; i++) {
    const c = options[i]
    if (quoted && c === '\\') word += options[++i] ?? ''
    else if (c === '"') quoted = !quoted
    else if (i === options.length || (c === ' ' && !quoted)) {
      if (!word) continue
      if (!skip) enabled = proxyFlag(word) ?? enabled
      skip = !skip && nodeValueFlags.has(word)
      word = ''
    } else word += c
  }
  return quoted ? undefined : enabled
}

const bunValueFlags = new Set([
  '--cwd', '--env-file', '--config', '-c', '--preload', '--require', '--import', '-r', '--title',
])
const bunSwitches = new Set(['--smol', '--silent', '--watch', '--hot', '--bun', '--no-env-file', '--if-present'])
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
  const bun = runner === 'bun'
  let bunRun = false
  if (uv) i++
  const python = pythonBin.test(runner)
  while (i < args.length) {
    const flag = args[i]
    if (bun && !bunRun && flag === 'run') {
      bunRun = true
      i++
      continue
    }
    if (flag === '--') {
      i++
      break
    }
    if (!flag.startsWith('-')) break
    if ((python || uv) && (flag === '-m' || (uv && flag === '--module'))) {
      const module = (args[i + 1] || '').replaceAll('_', '-')
      return { ...base, name: module, offset: i + 2 }
    }
    if ((python && flag.startsWith('-c')) || ((node || bun) && /^(?:-e|-p|--eval|--print)(?:=|$)/.test(flag))) {
      const joined = python ? flag.length > 2 : flag.includes('=')
      const codeIndex = joined ? i : i + 1
      const code = joined ? flag.slice(python ? 2 : flag.indexOf('=') + 1) : args[codeIndex]
      return { ...base, inlineIndex: code?.trim() ? i : undefined, offset: codeIndex + 1 }
    }
    if (bun) {
      const key = flag.split('=', 1)[0]
      if (bunValueFlags.has(key)) {
        if (flag === key) i++
      } else if (!bunSwitches.has(key)) return base
    }
    if (node) {
      const enabled = proxyFlag(flag)
      if (enabled !== undefined) base.proxyFlag = { enabled, index: i }
    }
    if (node && nodeValueFlags.has(flag)) i++
    if (python && (flag === '-W' || flag === '-X')) i++
    if (uv && uvValueFlags.has(flag)) i++
    i++
  }
  if (uv && pythonBin.test(basename(args[i] || '').toLowerCase()))
    return scriptLaunch('python', args, i + 1)
  const entry = args[i] || ''
  // Bare names after "bun run" may be package scripts. Never consult package.json.
  if (bun && !/^(?:[a-z]:[\\/]|[\\/]|\.{1,2}[\\/])/i.test(entry) &&
    (bunRun || !/\.(?:[cm]?[jt]s|[jt]sx)$/.test(entry))) return base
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
  onAssignment: Assignment,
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
      onAssignment(key, context.env[key], i)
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
export function launch(command: string, args: string[], start: number, options: LaunchOptions): Launch {
  let bin = basename(command)
  if (bin.toLowerCase() === 'cmd' && args[start]?.toLowerCase() === '/c' && args[start + 1]) {
    const nextBin = basename(args[start + 1]).toLowerCase()
    if (launchers.has(nextBin)) {
      bin = basename(args[start + 1])
      start += 2
    }
  }
  const runner = bin.toLowerCase()
  if (runner === 'node' || pythonBin.test(runner) || (runner === 'uv' && args[start] === 'run') ||
    (runner === 'bun' && args[start] !== 'x'))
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
    return parseContainerLaunch(runner, args, start, options)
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
      if (flag === '--allow-write' || flag === '-W') denoWriteIndex = i - 1
      // Scoped grants contribute write context without a broad capability warning.
      if (/^(?:-W|--allow-write)=.+/.test(flag)) scopedWrite = true
      if (flag === '--deny-write' || flag.startsWith('--deny-write=')) denyWrite = true
      if (denoValueFlags.has(flag)) i++
    }
    const target = args[i] || ''
    const spec = target.startsWith('npm:') ? npmSpec(target.slice(4), i, false) : null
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
    } else if (python && ['--version', '-V', '--help', '-h'].includes(k)) {
      // These options display launcher information or fail before any tool runs.
      // Discard even an earlier --from/--spec, but still inspect credentials in argv.
      return { runner, name: '', packages: [], floating: false, offset: args.length, launcherOnly: true }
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
  const packages: PackageSpec[] = []
  const parsed = source.map(({ text, index, request }) => {
    const git = npmLauncher && text.includes('@git+') ? npmRequest.exec(text)?.[2] ?? text : text
    if (git.startsWith('git+')) {
      const pinned = request && (npmLauncher || (uv && specs.length > 0)) && pinnedGitSource(git, uv)
      return { name: '', version: '', index, recognized: false, pinned }
    }
    const spec = request && (python
      ? pythonSpec(text, index, uv && !specs.length)
      : npmSpec(text, index, npmLauncher))
    if (!spec) {
      const fallback = text.includes('@npm:') ? { name: '', version: '' } : specOf(text)
      return { ...fallback, index, recognized: false, pinned: exact.test(fallback.version) }
    }
    packages.push(spec)
    return { name: spec.name, version: spec.version, index, recognized: recognizedPackage(spec),
      pinned: exact.test(spec.version) }
  })
  const selected = parsed.find(p => p.recognized) ?? parsed[0]
  const floating = parsed.find(p => !p.pinned)
  return {
    name: selected?.name ?? '', packages, runner, version: selected?.version,
    targetIndex: selected?.index, floating: Boolean(floating), floatingIndex: floating?.index,
    offset: i + 1, shellCommand, shellIndex,
  }
}
