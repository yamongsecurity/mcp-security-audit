import type { Layout } from './clients'
import type { NetworkLaunch } from './network'
import { notionHeaders } from './packages'
import { decodeJsonField, isMap, type AddFinding as Add, type Options, type RemoteAuth, type Server, type TargetReview } from './model'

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

export function hasMaskedCredentials(server: Server, network: NetworkLaunch, layout?: Layout) {
  if (layout !== 'langflow') return false
  const args = server.args ?? []
  const headers = network.authArgs
  // Langflow masks --headers even when the command itself is unrecognized.
  return [server.env, server.headers].some(values => Object.values(values ?? {}).some(value => masked(value, layout))) ||
    args.some((value, i) => masked(value, layout) && (args[i - 2] === '--headers' || headers?.has(i)))
}

function credentialHeader(key: string, value: string) {
  return sensitive.test(key) || /^(?:Bearer|Basic|Token)\s+\S/i.test(value) || knownTokenLiteral.test(value)
}

function headerBinding(key: string, value: string, layout?: Layout) {
  return Boolean(value.trim() && !masked(value, layout) && credentialHeader(key, credentialValue(value.trim(), layout)))
}

function literalHeader(key: string, value: string, layout?: Layout) {
  if (masked(value, layout)) return false
  const v = credentialValue(value.trim(), layout)
  return v && !isCredentialReference(v, layout) && credentialHeader(key, v)
}

// A JSON argument occupies one source value. Keep checking its shape after
// a match, and keep a visible credential even if a sibling is invalid.
function serializedCredentials(raw: string, layout?: Layout, kind: 'headers' | 'clientInfo' = 'headers'):
  { invalid: boolean, literal: boolean, binding?: boolean } {
  // mcp-remote reads @file itself. Never open a file mentioned inside argv.
  if (kind === 'clientInfo' && raw.startsWith('@')) return { invalid: false, literal: false }
  if (masked(raw, layout) || valueReference(credentialValue(raw.trim(), layout), layout))
    return { invalid: false, literal: false }
  const data = decodeJsonField(raw)
  if (!isMap(data)) return { invalid: true, literal: false }
  if (kind === 'clientInfo') {
    const value = data.client_secret
    return {
      invalid: value !== undefined && typeof value !== 'string',
      literal: typeof value === 'string' && Boolean(value.trim()) &&
        !valueReference(credentialValue(value.trim(), layout), layout),
    }
  }
  let invalid = false
  let literal = false
  let binding = false
  for (const [key, value] of Object.entries(data)) {
    if (typeof value !== 'string' || !key.trim()) invalid = true
    if (typeof value !== 'string') continue
    if (literalHeader(key, value, layout)) literal = true
    if (headerBinding(key, value, layout)) binding = true
  }
  return { invalid, literal, binding: !invalid && binding }
}

export function checkNotionHeaders(raw: string, add: Add, layout?: Layout, index?: number) {
  // Notion falls back to NOTION_TOKEN for an empty string, but parses whitespace.
  const checked = raw ? serializedCredentials(raw, layout) : { invalid: false, literal: false }
  if (checked.literal)
    add('HIGH', 'REMOTE_SECRET', index === undefined ? '.env' : '.args[' + index + ']',
      'Literal credential in Notion headers. Use a client-supported secret reference and keep tokens out of arguments.',
      { value: MASK }, index === undefined ? notionHeaders : undefined)
  return checked
}

// Inspect the stored value once per variable, even when many headers refer
// to it. Never construct expanded headers or follow a second reference.
function ragflowCredentials(variables: Readonly<Record<string, unknown>>, headers: Server['headers']) {
  const token = variables.authorization_token
  const tokenSet = typeof token === 'string' && Boolean(token.trim())
  // An explicit headers object, even an empty one, replaces the token fallback.
  let bound = headers === undefined && tokenSet
  const tokenLiteral = tokenSet && literalHeader('Authorization', token)
  let variable: string | undefined
  const bindings = new Map<string, boolean>()
  for (const [key, value] of Object.entries(headers ?? {})) {
    const match = /^(?:(Bearer|Basic|Token)\s+)?\$(?:([a-z_]\w*)|\{([a-z_]\w*)\})$/i.exec(value.trim())
    if (!match) continue
    const name = match[2] ?? match[3]
    if (name === 'authorization_token') {
      if (tokenSet) bound = true
      continue
    }
    if (['type', 'url', 'tools', 'headers'].includes(name) || !Object.hasOwn(variables, name)) continue
    bindings.set(name, Boolean(match[1]) || sensitive.test(key) || bindings.get(name) === true)
  }
  for (const [name, credential] of bindings) {
    const value = variables[name]
    if (typeof value !== 'string') continue
    const key = credential ? 'Authorization' : name
    if (headerBinding(key, value)) bound = true
    if (literalHeader(key, value)) {
      variable = name
      break
    }
  }
  return { bound, tokenLiteral, variable }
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
  // URL normalizes IPv4 literals and compresses IPv4-mapped IPv6 addresses.
  // A DNS name starting with "127." can still be remote.
  return /^localhost\.?$/.test(h) || h === '::1' || /^127(?:\.\d{1,3}){3}$/.test(h) ||
    /^::ffff:7f[\da-f]{2}:[\da-f]{1,4}$/.test(h)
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

function inspectRemoteUrl(rawUrl: string, field: string, add: Add, layout?: Layout,
  kind: 'mcp' | 'oauth' | 'header' = 'mcp', review?: TargetReview) {
  const parsed = parseUrl(rawUrl)
  if (!parsed) return
  const proto = parsed.protocol.toLowerCase()
  const hostnameReference = kind === 'oauth' && reference.test(parsed.hostname)
  const embedded = literalUserInfo(parsed.password || parsed.username, layout) || hasSecretQuery(parsed.searchParams, layout)
  if (embedded) review?.sources.unshift('URL credentials')
  const credential = embedded || Boolean(review?.sources.length)
  if (kind !== 'header' && (proto === 'http:' || (kind === 'mcp' && proto === 'ws:')) &&
    !isLoopbackHost(parsed.hostname) && !hostnameReference) {
    const message = kind === 'oauth'
      ? 'OAuth authorization or token endpoint uses HTTP outside loopback. Use HTTPS for authorization and token exchange.'
      : 'Unencrypted remote MCP endpoint. Use HTTPS or WSS for non-loopback hosts.'
    const evidence = embedded ? 'A credential in this URL' : 'A credential configured for this endpoint'
    if (review) review.transport = proto === 'ws:' ? 'ws' : 'http'
    const finding = add('HIGH', 'INSECURE_REMOTE_URL', field,
      credential ? message + ' ' + evidence + ' could travel in cleartext. Require TLS before sending credentials.' : message,
      credential ? { riskContext: 'CLEARTEXT_CREDENTIAL' } : undefined)
    if (review && credential) review.transportFinding = finding
  }
  if (embedded) {
    const finding = add(
      'HIGH',
      'REMOTE_SECRET',
      field,
      'Credential embedded in remote endpoint URL. Move authentication to variable-backed headers.',
      { value: MASK },
    )
    if (review) review.urlSecret = finding
  }
  return review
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
    return add('HIGH', 'REMOTE_SECRET', field,
      'Literal credential in remote headers. Reference an environment or input variable instead.',
      { value: MASK }, key)
  }
}

export function checkEndpoints(server: Server, options: Options, add: Add, auth?: RemoteAuth) {
  const codex = options.origin?.client === 'Codex'
  const { layout } = options
  // A reference binds authentication to an endpoint without revealing a
  // literal. Do not assign headers to one of several possible recipients.
  const fields = (['url', 'serverUrl', 'httpUrl'] as const).filter(key => server[key]?.trim())
  const direct = !server.command && fields.length === 1
  const ragflow = layout === 'ragflow' && server.ragflowVariables
    ? ragflowCredentials(server.ragflowVariables, server.headers) : undefined
  const key = auth?.adminKey?.value.trim()
  let review: TargetReview | undefined
  if (direct) {
    const sources: TargetReview['sources'] = []
    if (auth?.bearerTokenEnvVar?.trim()) sources.push('bearer token variable')
    if (Object.entries(auth?.envHttpHeaders ?? {}).some(([name, value]) => sensitive.test(name) && value.trim()))
      sources.push('environment-backed headers')
    if (ragflow?.bound && !server.headers) sources.push('authorization token')
    if ((auth?.adminKey?.header && key) || (layout === 'continue' && server.url && server.apiKey?.trim()))
      sources.push('API key')
    if ((ragflow?.bound && server.headers) ||
      Object.entries(server.headers ?? {}).some(([name, value]) => headerBinding(name, value, layout)))
      sources.push('request headers')
    const oauth = Boolean(auth?.clientSecret?.value.trim() || auth?.endpoints?.some(e => e.value.trim()) ||
      Object.entries(auth?.oauthHeaders ?? {}).some(([name, value]) => headerBinding(name, value, layout)))
    review = { destination: 'MCP endpoint', sources, oauth, related: [] }
  }
  for (const field of fields) {
    const url = credentialValue(server[field]!.trim(), layout)
    review = inspectRemoteUrl(url, '.' + field, add, layout, 'mcp', review)
  }

  // Check each endpoint independently of the MCP transport and browser callback.
  for (const { key, value } of auth?.endpoints ?? [])
    inspectRemoteUrl(credentialValue(value.trim(), layout), '.oauth.' + key, add, layout, 'oauth')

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

  if (key && !reference.test(key)) {
    const finding = add('HIGH', 'REMOTE_SECRET', '.apiKey.key', 'Literal admin API key. Use an environment variable reference.', { value: MASK })
    if (auth?.adminKey?.header) review?.related.push(finding)
  }
  if (auth?.oauthHeaders) checkHeaders(auth.oauthHeaders, '.oauth_headers', add, layout, auth)

  if (layout === 'continue' && server.url && server.apiKey && literalHeader('Authorization', server.apiKey, layout)) {
    const finding = add('HIGH', 'REMOTE_SECRET', '.apiKey', 'Literal API key for a remote MCP server. Use a secret reference.', { value: MASK })
    review?.related.push(finding)
  }

  if (ragflow?.tokenLiteral) {
    const finding = add('HIGH', 'REMOTE_SECRET', '.authorization_token',
      'Literal RAGFlow authorization token. Remove the token and keep exports private.', { value: MASK })
    if (ragflow.bound && !server.headers) review?.related.push(finding)
  }
  if (ragflow?.variable) {
    const finding = add('HIGH', 'REMOTE_SECRET', '.variables',
      'A RAGFlow header references a credential stored in the same server entry. Remove the literal value.',
      { value: MASK }, ragflow.variable)
    review?.related.push(finding)
  }

  const header = checkHeaders(server.headers, codex ? '.http_headers' : '.headers', add, layout, auth)
  if (header) review?.related.push(header)
  return review
}

function parseHeaderLine(header: string) {
  const colon = header.indexOf(':')
  if (colon < 1) return
  const name = header.slice(0, colon).trim()
  if (/^[\w-]+$/.test(name)) return { name, value: header.slice(colon + 1) }
}

function argumentHeader(arg: string) {
  const header = parseHeaderLine(arg.replace(/^(?:--header=|-H=?)/, ''))
  return header && literalHeader(header.name, header.value)
}

// Headers can follow the URL. Resolve the destination evidence first, then
// report every original argument in order, including overridden literals.
function bridgeHeaders(network: NetworkLaunch, env: Record<string, string>, layout?: Layout) {
  const parsed = new Map<number, ReturnType<typeof serializedCredentials>>()
  const headers = new Map<string, { value: string, index: number }>()
  const bindings = new Set<number>()
  const proxy = network.bridge === 'mcp-proxy'
  const token = proxy ? env.API_ACCESS_TOKEN : network.bearer?.value
  const sources: TargetReview['sources'] = []
  if (token && headerBinding('Authorization', token, layout)) {
    sources.push(proxy ? 'access token' : 'bearer token')
    if (network.bearer) bindings.add(network.bearer.index)
  }
  if (network.basicPassword?.value && headerBinding('Authorization', network.basicPassword.value, layout)) {
    sources.push('Basic authentication')
    bindings.add(network.basicPassword.index)
  }
  let oauth = Boolean(network.oauthClient || network.oauthUrl?.value.trim())
  let serialized: number | undefined
  for (const { value, index } of network.headerLines ?? []) {
    const header = parseHeaderLine(value)
    if (header) headers.set(header.name.toLowerCase(), { value: header.value, index })
  }
  for (const [index, auth] of network.authArgs ?? []) {
    if (auth.kind === 'headers') {
      const result = serializedCredentials(auth.value, layout)
      parsed.set(index, result)
      serialized = result.binding ? index : undefined
    } else if (auth.kind === 'clientInfo' && auth.value.trim()) {
      oauth = true
    } else if (auth.kind === 'header') {
      const name = auth.key.toLowerCase()
      // The AWS signer owns these fields regardless of the supplied value.
      if (network.bridge === 'aws' && /^(authorization|date|x-amz-date|x-amz-security-token)$/.test(name)) continue
      headers.set(name, { value: auth.value, index })
    }
  }
  let bound = serialized !== undefined
  if (serialized !== undefined) bindings.add(serialized)
  for (const [key, { value, index }] of headers) {
    if (!headerBinding(key, value, layout)) continue
    bound = true
    bindings.add(index)
  }
  if (bound) sources.push('request headers')
  const review: TargetReview = { destination: 'bridge upstream', sources, oauth, listenerKey: network.listenerKey, related: [] }
  return { parsed, review, bindings }
}

const passwordQuery = /[?&](?:password|passwd)=([^&\s]+)/i
const assignment = /^(?:--)?[\w-]*(?:TOKEN|SECRET|PASSWORD|PASSWD|API_KEY|PRIVATE_KEY|ACCESS_KEY)=(.+)/i
const inlineFlag = /(?:^|\s)--(?:[\w-]+-)?(?:api[-_]?key|token|pat|secret|password)(?:=|\s+(?!-))(\S+)/i

export function checkArguments(
  server: Server, env: Record<string, string>, add: Add, network: NetworkLaunch, layout?: Layout,
  headerArgs?: ReadonlyMap<number, string>,
) {
  const { command = '', args = [] } = server
  const headers = network.upstream && bridgeHeaders(network, env, layout)
  const unique = !server.url?.trim() && !server.serverUrl?.trim() && !server.httpUrl?.trim()
  let bridgeReview: TargetReview | undefined
  let invalid = false
  const argument = (value: string) => layout === 'flowise' ? credentialValue(value, layout) : value
  // A secret flag can still expose a reference after client-side expansion.
  const expansion = 'A credential reference may expand into process arguments. Use a credential provider outside argv.'
  let lastSecretIndex: number | undefined
  const reportSecret = (index: number, reference = false) => {
    // A raw token may also be the value of the preceding flag.
    if (index === lastSecretIndex) return
    lastSecretIndex = index
    const finding = add('HIGH', 'ARG_SECRET', index === -1 ? '.command' : '.args[' + index + ']',
      reference ? expansion : 'A secret argument can appear in process listings. Move it out of argv.',
      { value: MASK })
    if (headers?.bindings.has(index)) headers.review.related.push(finding)
  }
  for (let i = -1; i < args.length; i++) {
    const arg = argument(i === -1 ? command : args[i])
    const auth = network.authArgs?.get(i)
    if (!arg && !auth) continue
    const raw = headerArgs?.get(i)
    if (raw !== undefined) {
      const checked = checkNotionHeaders(raw, add, layout, i)
      if (checked.invalid) invalid = true
      if (checked.literal) continue
    }
    const at = i === -1 ? '.command' : '.args[' + i + ']'
    if (auth?.kind === 'secret') {
      if (auth.value.trim()) reportSecret(i, isCredentialReference(credentialValue(auth.value.trim(), layout), layout))
      continue
    }
    if (auth?.kind === 'header') {
      // An AWS header such as X-Token=$TOKEN is not a variable assignment.
      const value = credentialValue(auth.value.trim(), layout)
      if (isCredentialReference(value, layout)) continue
      if (literalHeader(auth.key, auth.value, layout)) {
        reportSecret(i)
        continue
      }
      // A link in a header can contain a secret without being an MCP destination.
      if (/^(?:https?|wss?):\/\//i.test(value)) {
        inspectRemoteUrl(value, at, add, layout, 'header')
        continue
      }
    } else if (auth) {
      const checked = headers?.parsed.get(i) ?? serializedCredentials(auth.value, layout, auth.kind)
      if (checked.invalid) invalid = true
      if (checked.literal) reportSecret(i)
      if (!checked.invalid || checked.literal) continue
    }
    const token = network.oauthUrl?.index === i
    const endpoint = token ? network.oauthUrl : network.upstream?.index === i ? network.upstream : undefined
    const url = endpoint ? argument(endpoint.value) : arg.replace(/^--(?:url|endpoint|server-url|mcp-url|sse-url)=/i, '')
    if (/^(?:https?|wss?):\/\//i.test(url)) {
      const upstream = unique && !token && network.upstream?.index === i && /^https?:\/\//i.test(url)
      const review = inspectRemoteUrl(url, at, add, layout, token ? 'oauth' : 'mcp', upstream ? headers?.review : undefined)
      if (upstream) bridgeReview = review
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
    if (!value && !argumentHeader(arg) && !knownTokenLiteral.test(arg)) continue
    reportSecret(separate && flagValue ? i + 1 : i, Boolean(value && isCredentialReference(value.trim())))
  }
  return { invalid, bridgeReview }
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
