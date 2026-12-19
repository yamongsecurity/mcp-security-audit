import type { Layout } from './clients'
import { runsPythonTool, type Launch } from './launch'
import { isMap, type AddFinding as Add, type Options, type RemoteAuth, type Server } from './model'

const MASK = '<redacted>'
const sensitive =
  /token$|password$|passwd$|secret$|auth(?:orization|_header)?$|credentials?$|private[_-]?key$|api[_-]?key$|access[_-]?key$|(^|_)key$|^DATABASE_URL$|_DSN$|^COOKIE$|^(?:TOKEN|SECRET|PASSWORD|API_KEY)_/i
const reference = /^(?:\$\{(?:env:|input:|config:)?[\w.-]+\}|\$[\w]+|%[\w]+%)$/
const secretFlag =
  /^--(?:key|(?:[\w-]+-)?(?:(?:api|access|private|secret|signing)[-_]?key|token|pat|secret|password|passwd|credential|authorization|bearer))(?:=(.*))?$/i
const dbScheme =
  /(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|mssql|sqlserver|amqps?|cockroachdb|clickhouse)(?:\+\w+)?:\/\//i
const dbPassword = new RegExp(dbScheme.source + /[^/@:\s]*:([^/@\s]+)@/.source, 'i')
const knownTokenLiteral =
  /(?:^|[\s=:'"])(?:sk-ant-[A-Za-z0-9_-]{12,}|sk-(?:proj|live|test)-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{12,}|AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|glpat-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{35}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})(?:$|[\s'"])/

// Normalize only for credential checks. Keep baseline comparisons unchanged
// and never look up a variable or contact a secret store.
function credentialValue(value: string, layout?: Layout) {
  if (layout === 'flowise') return value.replace(/\{\{\$vars\.([a-zA-Z_]\w*(?:\.[a-zA-Z_]\w*)*)\}\}/g, '${$1}')
  if (layout === 'sim') return value.replace(/\{\{\s*([a-z_]\w*)\s*\}\}/gi, '${$1}')
  if (layout === 'continue')
    return value.replace(/\$\{\{\s*(?:secrets|inputs)\.([\w.-]+)\s*\}\}/g, '${$1}')
  return value
}

const authScheme = /^(?:Bearer|Basic|Token)\s+/i

function valueReference(token: string, layout?: Layout) {
  const braceEnv = layout === 'opencode' || layout === 'mcp'
  return reference.test(token) || (braceEnv && /^\{env:[a-z_][a-z0-9_]*\}$/i.test(token)) ||
    (layout === 'opencode' && /^\{file:[^{}\r\n]+\}$/.test(token) && Boolean(token.slice(6, -1).trim()))
}

function isCredentialReference(value: string, layout?: Layout) {
  return valueReference(value.replace(authScheme, ''), layout)
}

// Langflow's editor replaces stored values with exactly eight asterisks.
// Keep the visible configuration in scope and flag the missing evidence.
function masked(value: string, layout?: Layout) {
  return layout === 'langflow' && value === '********'
}

function proxyHeaders(args: string[], launch: Launch) {
  if (!runsPythonTool(launch, args, 'mcp-proxy')) return
  const values = new Set<number>()
  // Each option consumes a name and a value. Arguments after -- belong to the child.
  const separator = args.indexOf('--', launch.offset)
  const end = separator < 0 ? args.length : separator
  for (let i = launch.offset; i + 2 < end; i++) {
    if (args[i] !== '--headers' && args[i] !== '-H') continue
    values.add(i + 2)
    i += 2
  }
  return values
}

export function hasMaskedCredentials(server: Server, launch: Launch, layout?: Layout) {
  if (layout !== 'langflow') return false
  const args = server.args ?? []
  const headers = proxyHeaders(args, launch)
  // Langflow masks --headers even when the command itself is unrecognized.
  return [server.env, server.headers].some(values => Object.values(values ?? {}).some(value => masked(value, layout))) ||
    args.some((value, i) => masked(value, layout) && (args[i - 2] === '--headers' || headers?.has(i)))
}

function literalHeader(key: string, value: string, layout?: Layout) {
  if (masked(value, layout)) return false
  const v = credentialValue(value.trim(), layout)
  return v && !isCredentialReference(v, layout) &&
    (sensitive.test(key) || /^(?:Bearer|Basic|Token)\s+\S/i.test(v) || knownTokenLiteral.test(v))
}

// Inspect the stored value once per variable, even when many headers refer
// to it. Never construct expanded headers or follow a second reference.
function checkRagflowBindings(variables: Readonly<Record<string, unknown>>, headers: Server['headers'], add: Add) {
  const token = variables.authorization_token
  if (typeof token === 'string' && literalHeader('Authorization', token))
    add('HIGH', 'REMOTE_SECRET', '.authorization_token',
      'Literal RAGFlow authorization token. Remove the token and keep exports private.', { value: MASK })

  const bindings = new Map<string, boolean>()
  for (const [key, value] of Object.entries(headers ?? {})) {
    const match = /^(?:(Bearer|Basic|Token)\s+)?\$(?:([a-z_]\w*)|\{([a-z_]\w*)\})$/i.exec(value.trim())
    if (!match) continue
    const name = match[2] ?? match[3]
    // The importer excludes these fields. The dedicated token is checked above.
    if (['type', 'url', 'tools', 'headers', 'authorization_token'].includes(name) || !Object.hasOwn(variables, name)) continue
    bindings.set(name, Boolean(match[1]) || sensitive.test(key) || bindings.get(name) === true)
  }
  for (const [name, credentialHeader] of bindings) {
    const value = variables[name]
    if (typeof value === 'string' && literalHeader(credentialHeader ? 'Authorization' : name, value)) {
      add('HIGH', 'REMOTE_SECRET', '.variables',
        'A RAGFlow header references a credential stored in the same server entry. Remove the literal value.',
        { value: MASK }, name)
      break
    }
  }
}

// Avoid matching "auth" in "author" or "sig" in "design".
function hasSecretQuery(params: URLSearchParams, layout?: Layout) {
  for (const [key, value] of params) {
    if (!value.trim() || isCredentialReference(value.trim(), layout)) continue
    if (knownTokenLiteral.test(value)) return true
    const name = key.replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    if (/^(?:key|accesstoken|authtoken|clientsecret)$/i.test(name) ||
      /(?:^|[-_.])(?:token|secret|password|passwd|auth|authorization|sig|signature|(?:api|access|private)[_-]?key)$/i.test(name))
      return true
  }
  return false
}

function isLoopbackHost(hostname: string) {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '')
  // URL normalizes IPv4 literals. A DNS name starting with "127." can still be remote.
  return h === 'localhost' || h === '::1' || /^127(?:\.\d{1,3}){3}$/.test(h)
}

function literalUserInfo(value: string, layout?: Layout) {
  if (!value || valueReference(value, layout)) return false
  try {
    return !valueReference(decodeURIComponent(value), layout)
  } catch {
    // A stray percent sign in a credential must not abort the rest of the file.
    return true
  }
}

function parseUrl(rawUrl: string) {
  try {
    return new URL(rawUrl)
  } catch {
    return undefined
  }
}

function inspectRemoteUrl(rawUrl: string, field: string, add: Add, layout?: Layout) {
  const parsed = parseUrl(rawUrl)
  if (!parsed) return
  const proto = parsed.protocol.toLowerCase()
  if ((proto === 'http:' || proto === 'ws:') && !isLoopbackHost(parsed.hostname)) {
    add(
      'HIGH',
      'INSECURE_REMOTE_URL',
      field,
      'Unencrypted remote MCP endpoint. Use HTTPS or WSS for non-loopback hosts.',
    )
  }
  if (literalUserInfo(parsed.password || parsed.username, layout) || hasSecretQuery(parsed.searchParams, layout)) {
    add(
      'HIGH',
      'REMOTE_SECRET',
      field,
      'Credential embedded in remote endpoint URL. Move authentication to variable-backed headers.',
      { value: MASK },
    )
  }
}

// Match exact LibreChat placeholders. Unknown names can remain literal.
const libreChatUserFields = new Set([
  'ID', 'NAME', 'USERNAME', 'EMAIL', 'PROVIDER', 'ROLE', 'GOOGLEID', 'FACEBOOKID', 'OPENIDID',
  'SAMLID', 'LDAPID', 'GITHUBID', 'DISCORDID', 'APPLEID', 'IDONTHESOURCE', 'EMAILVERIFIED',
  'TWOFACTORENABLED', 'TERMSACCEPTED', 'TERMSACCEPTEDAT',
])
const libreChatHeaderTokens = new Set([
  'LIBRECHAT_OPENID_ACCESS_TOKEN', 'LIBRECHAT_OPENID_ID_TOKEN', 'LIBRECHAT_OPENID_TOKEN',
  'LIBRECHAT_GRAPH_ACCESS_TOKEN',
])

type HeaderField = '.headers' | '.http_headers' | '.oauth_headers'

function libreChatReference(value: string, field: HeaderField | '.oauth.client_secret', variables?: unknown) {
  const name = /^\{\{([a-zA-Z_]\w*)\}\}$/.exec(value)?.[1]
  if (!name) return false
  const prefix = 'LIBRECHAT_USER_'
  if (name.startsWith(prefix) && libreChatUserFields.has(name.slice(prefix.length))) return true
  // LibreChat's OAuth fields have a narrower set of placeholders than MCP headers.
  if (field !== '.headers') return false
  if (libreChatHeaderTokens.has(name)) return true
  if (!isMap(variables) || !Object.hasOwn(variables, name)) return false
  const spec = variables[name]
  return isMap(spec) && typeof spec.title === 'string' && Boolean(spec.title.trim()) &&
    typeof spec.description === 'string' && Boolean(spec.description.trim()) &&
    (spec.sensitive === undefined || typeof spec.sensitive === 'boolean')
}

function checkHeaders(headers: Server['headers'], field: HeaderField, add: Add, layout?: Layout, auth?: RemoteAuth) {
  for (const [key, value] of Object.entries(headers ?? {})) {
    if (!literalHeader(key, value, layout)) continue
    if (auth?.client === 'LibreChat' &&
      libreChatReference(value.trim().replace(authScheme, ''), field, auth.customUserVars)) continue
    add('HIGH', 'REMOTE_SECRET', field,
      'Literal credential in remote headers. Reference an environment or input variable instead.',
      { value: MASK }, key)
    break
  }
}

export function checkEndpoints(server: Server, options: Options, add: Add, auth?: RemoteAuth) {
  const codex = options.origin?.client === 'Codex'
  const { layout } = options
  for (const urlField of ['url', 'serverUrl', 'httpUrl'] as const) {
    if (typeof server[urlField] === 'string' && server[urlField].trim()) {
      inspectRemoteUrl(credentialValue(server[urlField].trim(), layout), '.' + urlField, add, layout)
    }
  }

  // A configured token endpoint is independent of the MCP transport and
  // the browser callback. Clients may reject the URL before authentication.
  if (auth?.tokenEndpoint) {
    const { key, value } = auth.tokenEndpoint
    const token = parseUrl(value.trim())
    if (token?.protocol === 'http:' && !isLoopbackHost(token.hostname) && !reference.test(token.hostname))
      add('HIGH', 'INSECURE_REMOTE_URL', '.oauth.' + key,
        'The configured OAuth token endpoint uses HTTP outside loopback. Use an HTTPS token URL.')
  }

  const secret = auth?.clientSecret?.value.trim()
  if (auth?.clientSecret && secret && !valueReference(secret, layout) &&
    !(auth.client === 'LibreChat' && libreChatReference(secret, '.oauth.client_secret'))) {
    add(
      'HIGH',
      'REMOTE_SECRET',
      '.oauth.' + auth.clientSecret.key,
      'OAuth client secret stored in configuration. Keep this file private and out of version control.',
      { value: MASK },
    )
  }

  const key = auth?.adminKey?.trim()
  if (key && !reference.test(key))
    add('HIGH', 'REMOTE_SECRET', '.apiKey.key', 'Literal admin API key. Use an environment variable reference.', { value: MASK })
  if (auth?.oauthHeaders) checkHeaders(auth.oauthHeaders, '.oauth_headers', add, layout, auth)

  if (layout === 'continue' && server.url && server.apiKey && literalHeader('Authorization', server.apiKey, layout))
    add('HIGH', 'REMOTE_SECRET', '.apiKey', 'Literal API key for a remote MCP server. Use a secret reference.', { value: MASK })

  if (layout === 'ragflow' && server.ragflowVariables)
    checkRagflowBindings(server.ragflowVariables, server.headers, add)

  checkHeaders(server.headers, codex ? '.http_headers' : '.headers', add, layout, auth)
}

function argumentHeader(arg: string) {
  const header = arg.replace(/^(?:--header=|-H=?)/, '')
  const colon = header.indexOf(':')
  if (colon < 1) return false
  const name = header.slice(0, colon).trim()
  return /^[\w-]+$/.test(name) && literalHeader(name, header.slice(colon + 1))
}

const passwordQuery = /[?&](?:password|passwd)=([^&\s]+)/i
const assignment = /^(?:--)?[\w-]*(?:TOKEN|SECRET|PASSWORD|PASSWD|API_KEY|PRIVATE_KEY|ACCESS_KEY)=(.+)/i
const inlineFlag = /(?:^|\s)--(?:[\w-]+-)?(?:api[-_]?key|token|pat|secret|password)(?:=|\s+(?!-))(\S+)/i

export function checkArguments(command: string, args: string[], add: Add, launch: Launch, layout?: Layout) {
  const headers = proxyHeaders(args, launch)
  const argument = (value: string) => layout === 'flowise' ? credentialValue(value, layout) : value
  // A secret flag can still expose a reference after client-side expansion.
  const expansion = 'A credential reference may expand into process arguments. Use a credential provider outside argv.'
  let lastSecretIndex: number | undefined
  for (let i = -1; i < args.length; i++) {
    const arg = argument(i === -1 ? command : args[i])
    if (!arg) continue
    const at = i === -1 ? '.command' : '.args[' + i + ']'
    const headerValue = headers?.has(i) && literalHeader(args[i - 1], arg, layout)
    const url = arg.replace(/^--(?:url|endpoint|server-url|mcp-url|sse-url)=/i, '')
    if (!headerValue && /^(?:https?|wss?):\/\//i.test(url)) {
      inspectRemoteUrl(url, at, add)
      continue
    }
    const password = (dbPassword.exec(arg) ?? passwordQuery.exec(arg))?.[1]
    if (password) {
      add('HIGH', 'DB_PASSWORD', at,
        literalUserInfo(password) ? 'Database password in process arguments. Use a credential provider.' : expansion,
        { value: MASK })
      continue
    }
    const flag = secretFlag.exec(arg)
    const separate = flag && flag[1] === undefined && i >= 0
    const candidate = separate ? argument(args[i + 1] ?? '') : flag?.[1]
    const flagValue = separate && /^--?[\w-]+(?:=|$)/.test(candidate ?? '') ? undefined : candidate
    const value = flagValue || assignment.exec(arg)?.[1] || inlineFlag.exec(arg)?.[1]
    if (!value && !headerValue && !argumentHeader(arg) && !knownTokenLiteral.test(arg)) continue
    const index = separate && flagValue ? i + 1 : i
    // A raw token may also be the value of the preceding flag.
    if (index === lastSecretIndex) continue
    lastSecretIndex = index
    add('HIGH', 'ARG_SECRET', index === i ? at : '.args[' + index + ']',
      value && isCredentialReference(value.trim()) ? expansion :
        'A secret argument can appear in process listings. Move it out of argv.',
      { value: MASK })
  }
}

function hasDatabasePassword(value: string, layout?: Layout) {
  if (dbScheme.exec(value)?.index !== 0) return false
  // A reference may itself contain URI delimiters, e.g. ${env:USER}.
  // Keep mixed literals intact and never resolve the referenced value.
  const uri = credentialValue(value, layout).replace(/\$?\{[^{}]*\}/g, token =>
    valueReference(token, layout) ? '${REF}' : token).split('#', 1)[0]
  const query = uri.indexOf('?')
  const password = dbPassword.exec(query < 0 ? uri : uri.slice(0, query))
  if (password?.index === 0 && literalUserInfo(password[1], layout)) return true
  if (query < 0) return false
  for (const [key, item] of new URLSearchParams(uri.slice(query + 1))) {
    if (/^(?:password|passwd)$/i.test(key) && item.trim() && !valueReference(item.trim(), layout)) return true
  }
  return false
}

export function checkEnvironment(
  configured: Record<string, string>, env: Record<string, string>, args: string[], command: string, add: Add, layout?: Layout,
) {
  // Wrapper assignments are process arguments. Only summarize keys from the configured env block.
  const vars: string[] = []
  let database: string | undefined
  for (const [key, raw] of Object.entries(configured)) {
    const value = raw.trim()
    if (hasDatabasePassword(value, layout)) database ??= key
    else if (value && sensitive.test(key)) vars.push(key)
  }
  if (database !== undefined)
    add('HIGH', 'DB_PASSWORD', '.env',
      'Database password in a configured environment value. Use a password-free URI and a credential provider.',
      { value: MASK }, database)
  if (vars.length) {
    const values = new Set([...Object.values(configured), ...Object.values(env), ...args, command])
    const keys = vars.map((k) =>
      !values.has(k) && /^[a-zA-Z_][a-zA-Z_0-9]{0,63}$/.test(k) ? k : MASK,
    )
    const literalCount = vars.filter(k => !masked(configured[k], layout) &&
      !isCredentialReference(credentialValue(configured[k].trim(), layout), layout)).length
    add('INFO', 'ENV_CREDENTIALS', '.env', 'Review credential lifetime and storage.', {
      count: keys.length,
      keys,
      literalCount,
      value: MASK,
    }, vars[0])
  }
}
