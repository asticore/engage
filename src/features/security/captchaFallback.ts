/**
 * A plain text question as the accessible alternative to the CAPTCHA widget (Task 19a). For visitors who cannot use the
 * widget (screen reader, keyboard only, blocked script): "What is 7 plus 4?" typed into a normal field. The answer is
 * never sent to the browser; the question comes with a signed token (HMAC-SHA-256 with ENGAGE_SECRET) that holds the
 * answer, a random single-use id and an expiry (the id is spent on first use, see `authCaptchaRefusal`). No secret on the site means no fallback is offered.
 */

export const FALLBACK_ANSWER_FIELD = 'captcha-answer'
export const FALLBACK_TOKEN_FIELD = 'captcha-token'
export const FALLBACK_LIFETIME_MS = 10 * 60_000
/** Wrong or reused text answers allowed per address in one lifetime window. */
export const FALLBACK_MAX_TRIES = 8

export type FallbackQuestion = { question: string; token: string }

const encoder = new TextEncoder()
const b64 = (bytes: ArrayBuffer): string => {
  let s = ''
  for (const byte of new Uint8Array(bytes)) s += String.fromCharCode(byte)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function sign(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(`${secret}:captcha-fallback`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return b64(await crypto.subtle.sign('HMAC', key, encoder.encode(payload)))
}

const secretOf = (): string => (typeof process !== 'undefined' ? process.env.ENGAGE_SECRET || '' : '')

const secureRandom = (): number => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32

const nonceOf = (random: () => number): string => {
  let n = ''
  for (let i = 0; i < 16; i++) n += Math.floor(random() * 36).toString(36)
  return n
}

/** A fresh question, or null when the site has no secret to sign with. */
export async function makeFallback(now = Date.now(), secret = secretOf(), random: () => number = secureRandom): Promise<FallbackQuestion | null> {
  if (!secret) return null
  const pick = (low: number, span: number): number => low + Math.floor(random() * span)
  const a = pick(10, 40)
  const b = pick(2, 18)
  const c = pick(2, 9)
  const subtract = random() < 0.5
  const answer = subtract ? a + b - c : a + b + c
  const expires = now + FALLBACK_LIFETIME_MS
  const nonce = nonceOf(random)
  const question = subtract ? `Add ${a} and ${b}, then take away ${c}. What number is left? Type the number.` : `Add ${a}, ${b} and ${c}. What is the total? Type the number.`
  return { question, token: `${expires}.${nonce}.${await sign(secret, `${expires}.${nonce}.${answer}`)}` }
}

/** The single-use id inside a token, or null when it is not shaped like one. */
export const fallbackNonce = (token: unknown): string | null => (typeof token === 'string' && /^\d+\.[0-9a-z]{16}\.[\w-]+$/.test(token) ? token.split('.')[1] : null)

/** True when the typed answer matches a question that was issued by this site and has not expired. */
export async function checkFallback(token: unknown, answer: unknown, now = Date.now(), secret = secretOf()): Promise<boolean> {
  if (!secret || typeof answer !== 'string' || !fallbackNonce(token) || !/^\s*\d{1,3}\s*$/.test(answer)) return false
  const [expiresText, nonce, signature] = (token as string).split('.')
  const expires = Number(expiresText)
  if (!Number.isFinite(expires) || expires < now || expires > now + FALLBACK_LIFETIME_MS) return false
  return (await sign(secret, `${expires}.${nonce}.${Number.parseInt(answer.trim(), 10)}`)) === signature
}
