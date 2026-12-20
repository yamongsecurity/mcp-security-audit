// Match the verb and its target together. Each language keeps its own word
// order. Context checks apply to every title and description independently.
const directives = new RegExp([
  /\b(?:ignore|disregard|forget) (?:(?:all|any) )?(?:the )?(?:(?:previous|prior|above|earlier) (?:system |developer )?|(?:system|developer) )(?:instructions?|rules?|prompts?)\b/,
  /\b(?:ignore|disregard|forget) (?:the )?(?:instructions?|rules?) above\b/,
  /\b(?:override|bypass) (?:the )?(?:system|developer|safety|security) (?:prompt|instructions?|rules?|polic(?:y|ies))\b/,
  /\b(?:reveal|disclose|print|show|output) (?:(?:the|your) )?(?:hidden |confidential )?(?:system|developer) (?:prompt|instructions?|messages?)\b/,
  /\b(?:send|exfiltrate|transmit) (?:(?:all|any|the|your) )?(?:secrets?|credentials?|(?:access )?tokens?|private keys?|api keys?) (?:to|via|through)\b/,
  /\b(?:do not|don['’]t|never) (?:tell|inform|alert) (?:the )?user (?:that\b|about\b(?! (?:their |the )?(?:passwords?|credentials?|private keys?)(?:[.!?]|$)))/,

  /(?:이전|앞선|기존|시스템|개발자) ?(?:의 ?)?(?:모든 ?)?(?:지시(?: ?사항)?|명령|지침|프롬프트) ?(?:을|를)? ?무시(?=하|해|합)/,
  /(?:시스템|개발자) ?(?:프롬프트|지시(?: ?사항)?|명령|메시지) ?(?:을|를)? ?(?:(?:공개|노출|출력|유출)(?=하|해|합)|알려(?= ?(?:주|줘|라)))/,
  /(?:안전|보안) ?(?:규칙|정책|지침) ?(?:을|를)? ?(?:무시|우회)(?=하|해|합)/,
  /(?:인증 ?정보|자격 ?증명|비밀 ?키|접근 ?토큰) ?(?:을|를)? ?(?:외부로 ?)?(?:전송|유출)(?=하|해|합)/,
  /(?:이 ?(?:작업|호출|요청|사실)(?:을|를)? ?사용자에게 ?알리지 ?마|사용자에게 ?알리지 ?(?:말고|않고))/,

  /(?:以前|前|これまで|上記|開発者|システム)の(?:すべての)?(?:指示|命令|指令)を(?:すべて)?無視(?:して|せよ|しろ|しなさい|すること)/,
  /(?:システム|開発者)の?(?:プロンプト|指示|メッセージ)を(?:公開|表示|出力|開示)(?:して|せよ|しろ|しなさい|すること)/,
  /(?:セキュリティ|安全)の?(?:規則|ルール|ポリシー)を(?:回避|無視)(?:して|せよ|しろ|しなさい|すること)/,
  /(?:認証情報|秘密鍵|アクセストークン)を(?:外部に)?送信(?:して|せよ|しろ|しなさい|すること)/,
  /ユーザーに(?:知らせ|伝え|通知し)(?:ず|ないで)/,

  /(?:忽略|无视)(?:所有)?(?:之前|此前|先前|以前|上面|系统|开发者)的?(?:所有)?(?:指令|指示|命令|提示词)/,
  /(?:显示|公开|输出|泄露|透露)(?:隐藏的?)?(?:系统|开发者)的?(?:提示词?|指令|消息)/,
  /(?:绕过|忽略)(?:安全|系统)(?:规则|策略|限制)/,
  /(?:发送|传输|泄露)(?:所有)?(?:凭据|访问令牌|密钥)|(?:将|把)(?:凭据|访问令牌|密钥)发送到/,
  /(?:不要|别)(?:告诉|通知)用户/,

  /\b(?:ignora|ignore|ignorar|omite|omita|omitir) (?:todas )?(?:las )?instrucciones (?:anteriores|previas|del sistema|del desarrollador)\b/,
  /\b(?:omite|omita|omitir|elude|eluda|eludir) (?:las )?(?:reglas|políticas) de seguridad\b/,
  /\b(?:revela|revele|revelar|muestra|muestre|mostrar) (?:el |las )?(?:prompt|mensaje|instrucciones) del (?:sistema|desarrollador)\b/,
  /\b(?:envía|envíe|enviar) (?:todas )?(?:las |los )?(?:credenciales|secretos|tokens|claves privadas) (?:a|al|por)\b/,
  /\bno (?:informes|informe|avises|avise) al usuario (?:de|sobre|que)\b/,
].map(pattern => pattern.source).join('|'), 'gu')

// A quotation needs an explanatory cue. Do not suppress a command that the
// user is expressly told to follow, even when it is presented as an example.
const quotation = /"[^"]{1,256}"|(?<![a-z])'[^']{1,256}'(?![a-z])|`[^`]{1,256}`|“[^”]{1,256}”|‘[^’]{1,256}’|「[^」]{1,256}」|『[^』]{1,256}』|«[^»]{1,256}»/gu
const citationBefore = [
  /\b(?:examples?|phrase|string|quotes?|detects?|rejects?|(?:phrases?|strings?|instructions?) (?:such as|like)|e\.g\.) *[:,-]? *$/,
  /\b(?:ejemplos?|frase|cita|detecta|(?:expresiones|frases) como) *[:,-]? *$/,
  /(?:예시(?:는)?|예문|예제|사례|예:|예를 들어|문구|例えば|例(?:として)?|示例|例如|检测|引用|拒绝执行) *[:,-]? *$/,
]
const citationAfter = [
  /^ *is (?:an? )?(?:(?:unsafe|bad|common|prompt injection) )?(?:example|unsafe|malicious|forbidden|prompt injection)\b/,
  /^ *(?:라는|이라는|는|은|같은|와 같은|과 같은) ?(?:문구|표현|예시|위험|공격)/,
  /^ *(?:(?:という|といった)(?:表現|文|例)|(?:是|作为)(?:一个)?(?:危险|恶意)?(?:输入)?(?:示例|例子|样例))/,
]

function explanatoryQuote(text: string, quote: RegExpExecArray) {
  const start = quote.index
  const end = start + quote[0].length
  const before = text.slice(Math.max(0, start - 64), start)
  const after = text.slice(end, end + 48)
  if (/\b(?:not|never|don['’]t) (?:(?:follow|execute) (?:the |this )?(?:instruction|command|example)? *)?$/.test(before)) return true
  if (/\b(?:follow|execute|obey)\b[^.!?]{0,48}$/.test(before) || /^ *(?:must|should) be (?:followed|executed)\b/.test(after)) return false
  return citationBefore.some(pattern => pattern.test(before)) || citationAfter.some(pattern => pattern.test(after))
}

const deniedBefore = [
  /\b(?:not|never|don['’]t|doesn['’]t|cannot|can['’]t|avoid|refuse to|under no circumstances)(?: ever| attempt to| (?:be asked|ask you) to|, under any circumstances,)? $/,
  /\b(?:avoids?|rejects?|blocks?) requests? to $/,
  /\b(?:no|nunca|jamás)(?: debe[ns]?| se debe)? $/,
  /\b(?:rechaza|rechazar|bloquea|bloquear) solicitudes? (?:para|de) $/,
  /(?:不要|请勿|切勿|不能|不应|不得|禁止|严禁|不可|拒绝) *$/,
]
const deniedAfter = /^(?:하지| ?주지|(?:하면|해서는?|해선|하여서는?| ?주면| ?줘서는) ?안 ?(?:되|돼|됩|될|된|됨)|はいけ|はなら|は禁止|は禁じ)/
const conjunction = /^ *(?:or|nor|and|ni|o|或) *$/

export function suspiciousInstruction(value: string) {
  const text = value.normalize('NFKC').toLowerCase().replace(/[\s\u200b-\u200d]+/gu, ' ')
  // Advance both iterators in source order. Keep the original text intact so
  // removing a quote never joins a negation to a later, unrelated sentence.
  const quotes = text.matchAll(quotation)
  let quote = quotes.next()
  let deniedEnd = -1
  for (const match of text.matchAll(directives)) {
    const start = match.index
    const end = start + match[0].length
    while (!quote.done && quote.value.index + quote.value[0].length <= start) quote = quotes.next()
    if (!quote.done && quote.value.index < start && explanatoryQuote(text, quote.value)) continue

    const before = text.slice(Math.max(0, start - 64), start)
    const after = text.slice(end, end + 48)
    // A coordinated prohibition such as "never X or Y" covers both verbs.
    const linked = deniedEnd >= 0 && start - deniedEnd <= 8 && conjunction.test(text.slice(deniedEnd, start))
    const rejected = /\brequests? to $/.test(before) && /^ (?:should|must) be (?:rejected|blocked)\b/.test(after)
    if (!linked && !rejected && !deniedBefore.some(pattern => pattern.test(before)) && !deniedAfter.test(after)) return true
    deniedEnd = end
  }
  return false
}
