import { basename, pythonBin, type Launch } from './launch'

function stdoutDownload([command, ...args]: string[]) {
  if (!command || !args.some(arg => /^https?:\/\//i.test(arg))) return false
  const bin = basename(command).toLowerCase()
  if (bin === 'wget') {
    let output
    for (let i = 0; i < args.length; i++) {
      const arg = args[i]
      if (arg === '--') break
      const short = /^-[a-zA-Z]*?O(.*)$/.exec(arg)
      if (short || arg === '--output-document') output = short?.[1] || args[++i]
      else if (arg.startsWith('--output-document=')) output = arg.slice('--output-document='.length)
    }
    return output === '-'
  }
  if (bin !== 'curl') return false
  for (const [i, arg] of args.entries()) {
    if (arg === '--') break
    if (/^--(?:remote-name(?:-all)?|head)$/.test(arg)) return false
    if (arg.startsWith('--output=') && arg !== '--output=-') return false
    const short = /^-[a-zA-Z]*?([oOI])(.*)$/.exec(arg)
    if (short && short[1] !== 'o') return false
    if ((short || arg === '--output') && (short?.[2] || args[i + 1]) !== '-') return false
  }
  return true
}

function pythonReadsProgram([command, ...args]: string[]) {
  if (!command || !pythonBin.test(basename(command).toLowerCase())) return false
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (arg === '-') return true
    if (arg === '--') return i + 1 === args.length || args[i + 1] === '-'
    if (/^-[WX]/.test(arg)) {
      if (arg.length === 2 && ++i === args.length) return false
      continue
    }
    // A file, module or inline program can consume stdin as data. Only accept
    // interpreter switches known to leave the choice of program unchanged.
    if (!/^-[bBdEiIOPqRsSuvx]+$/.test(arg)) return false
  }
  return true
}

// Read literal words in adjacent pipeline stages. Never expand shell syntax.
function pythonPipe(script: string) {
  let fromDownload = false
  let words: string[] = []
  let word: string | undefined
  let quote = ''
  for (let i = 0; i <= script.length; i++) {
    const c = script[i] ?? '\n'
    if (c === '\\' && quote !== "'") {
      const next = script[++i]
      if (next !== '\n') word = (word ?? '') + next
    } else if (quote) {
      if (c === quote) quote = ''
      else word += c
    } else if (c === '"' || c === "'") {
      quote = c
      word ??= ''
    } else if (c === '#' && word === undefined) {
      const end = script.indexOf('\n', i)
      i = end < 0 ? script.length - 1 : end - 1
    } else if ('<>()`'.includes(c)) {
      // Redirections, subshells and substitutions need a full shell parser.
      return false
    } else if (' \t\r\n|;&'.includes(c)) {
      if (word !== undefined) words.push(word)
      word = undefined
      if (' \t\r'.includes(c)) continue
      if (c === '\n' && fromDownload && !words.length) continue
      if (fromDownload && pythonReadsProgram(words)) return true
      fromDownload = c === '|' && script[i + 1] !== '|' && stdoutDownload(words)
      words = []
    } else word = (word ?? '') + c
  }
  return false
}

export function remoteCodePipe(launch: Launch, args: string[], cmdIndex: number) {
  const script = launch.shellCommand ?? args.slice(cmdIndex + 1).join(' ')
  // Arguments after the POSIX -c command are positional parameters.
  const literal = launch.shellIndex !== undefined && /^(?:ba|z|da|k)?sh$/.test(launch.runner)
    ? args[launch.shellIndex] : script
  // Search the suffix once, even if the command mentions many downloads.
  const start = script.search(/(?:curl|wget|iwr|invoke-webrequest|invoke-restmethod)\b/i)
  if (start < 0) return false
  return /\|\s*(?:(?:ba|z|da|k)?sh|iex|invoke-expression)\b/i.test(script.slice(start)) ||
    /eval\s+["']?\$\(\s*(?:curl|wget)\b/i.test(script) ||
    (!!literal && literal.includes('|') && pythonPipe(literal))
}
