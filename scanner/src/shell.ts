import { basename, pythonBin, type Launch } from './launch'

function stdoutDownload([command, ...args]: string[]) {
  if (!command || !args.some(arg => /^https?:\/\//i.test(arg))) return false
  const bin = basename(command).toLowerCase()
  if (bin === 'wget') {
    return args.some((arg, i) => /^-[a-zA-Z]*O-$/.test(arg) || arg === '--output-document=-' ||
      ((/^-[a-zA-Z]*O$/.test(arg) || arg === '--output-document') && args[i + 1] === '-'))
  }
  if (bin !== 'curl') return false
  for (const [i, arg] of args.entries()) {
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
  for (const arg of args) {
    if (arg === '-') return true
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
    } else if ('<>()\x60'.includes(c)) {
      // Redirections, subshells and substitutions need a full shell parser.
      return false
    } else if (' \t\r\n|;&'.includes(c)) {
      if (word !== undefined) words.push(word)
      word = undefined
      if (' \t\r'.includes(c)) continue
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
  return (literal && pythonPipe(literal)) ||
    /(?:curl|wget|iwr|invoke-webrequest|invoke-restmethod)\b[\s\S]*(?:\|\s*(?:ba|z|da|k)?sh\b|\|\s*(?:iex|invoke-expression)\b)/i.test(script) ||
    /eval\s+["']?\$\(\s*(?:curl|wget)\b/i.test(script)
}
