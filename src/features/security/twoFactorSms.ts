import { MAX_CODE_ATTEMPTS, checkCode, codeHash, newCode, sha256Hex } from '@/features/passwordless/tokens'

import { EMAIL_OTP_MAX_ATTEMPTS, EMAIL_OTP_TTL_MS, type EmailOtpStore } from './twoFactorEmail'

/**
 * A six-digit code texted to a mobile number, as a second step (Task 36, 18f).
 *
 * Same rules as the emailed code: stored as `salt:sha256(salt:code)`, lives 10 minutes, dies after
 * five wrong tries, works once, and a new request ends the previous one. On top of that, a text costs
 * money, so every send passes three gates first: the country allow list, a per-number hourly limit
 * and a daily cap. During enrolment the code is bound to the number it was sent to, so a code texted
 * to one number cannot confirm another.
 *
 * Pure: the store, the sender, the limiter and the clock are passed in.
 */

export const SMS_OTP_MINUTES = 10
export const SMS_SENDS_PER_USER_PER_WINDOW = 3
export const SMS_DEFAULT_DAILY_CAP = 200
export const SMS_DEFAULT_PER_NUMBER_LIMIT = 5
const HOUR_MS = 3_600_000
const DAY_MS = 86_400_000

export type SmsPolicy = { dailyCap: number; perNumberLimit: number; allowedCountries: string[] }

export type SmsOtpDeps = {
  store: EmailOtpStore
  /** Sends one text. Must not throw. */
  send: (to: string, body: string) => Promise<{ ok: boolean; error?: string }>
  limiter: (key: string, limit: number, windowMs?: number) => Promise<{ limited: boolean }>
  policy: SmsPolicy
  now?: () => number
}

export type SmsOtpPurpose = 'sms-login' | 'sms-enrol'
export type SmsSendResult = { ok: boolean; message: string }

export const SMS_SENT = 'We texted you a six-digit code. It works once and lasts 10 minutes.'
export const SMS_SLOW_DOWN = 'A code was sent a moment ago. Check your phone, or wait a little and ask again.'
export const SMS_FAILED = 'The text could not be sent. Try again, or use another way.'
export const SMS_BAD_NUMBER = 'Enter your mobile number in international format, such as +61400000000.'
export const SMS_COUNTRY_BLOCKED = 'Text codes are not available for that country on this site.'
export const SMS_CAP_REACHED = 'Text codes are paused for today on this site. Use another way.'

/** `0400 000 000` style input is not enough: a country code is required. Returns E.164 or null. */
export function normalisePhone(input: unknown): string | null {
  if (typeof input !== 'string') return null
  let value = input.trim().replace(/[\s().-]/g, '')
  if (value.startsWith('00')) value = `+${value.slice(2)}`
  return /^\+[1-9]\d{6,14}$/.test(value) ? value : null
}

/** Reads the allow list setting ("+61, +64" or "61 64") into calling codes with a plus sign. */
export function parseCountryCodes(value: unknown): string[] {
  if (typeof value !== 'string') return []
  return value
    .split(/[\s,;]+/)
    .map((v) => v.replace(/^\+/, '').trim())
    .filter((v) => /^\d{1,4}$/.test(v))
    .map((v) => `+${v}`)
}

/** True when the list is empty (every country) or the number starts with a listed calling code. */
export const countryAllowed = (allowed: string[], phone: string): boolean => allowed.length === 0 || allowed.some((code) => phone.startsWith(code))

/** The policy from the saved text settings. A blank or unreadable value falls back to the safe default. */
export function policyFrom(sms: { dailyCap?: number | null; perNumberLimit?: number | null; allowedCountries?: string | null } | null | undefined): SmsPolicy {
  const whole = (v: unknown, fallback: number, min: number): number => (typeof v === 'number' && Number.isFinite(v) && v >= min ? Math.floor(v) : fallback)
  return {
    dailyCap: whole(sms?.dailyCap, SMS_DEFAULT_DAILY_CAP, 0),
    perNumberLimit: whole(sms?.perNumberLimit, SMS_DEFAULT_PER_NUMBER_LIMIT, 1),
    allowedCountries: parseCountryCodes(sms?.allowedCountries),
  }
}

/** The value that is hashed: bound to the number when enrolling, the bare code when signing in. */
const bound = (purpose: SmsOtpPurpose, phone: string, code: string): string => (purpose === 'sms-enrol' ? `${phone}|${code}` : code)

export async function sendSmsOtp(deps: SmsOtpDeps, input: { userId: number; phone: string; purpose: SmsOtpPurpose }): Promise<SmsSendResult> {
  const phone = normalisePhone(input.phone)
  if (!Number.isInteger(input.userId) || input.userId <= 0) return { ok: false, message: SMS_FAILED }
  if (!phone) return { ok: false, message: SMS_BAD_NUMBER }
  if (!countryAllowed(deps.policy.allowedCountries, phone)) return { ok: false, message: SMS_COUNTRY_BLOCKED }

  const now = deps.now ? deps.now() : Date.now()
  if (deps.store.countSince) {
    const sent = await deps.store.countSince(['sms-login', 'sms-enrol'], new Date(now - DAY_MS).toISOString()).catch((): number => 0)
    if (sent >= deps.policy.dailyCap) return { ok: false, message: SMS_CAP_REACHED }
  }
  if ((await deps.limiter(`two-factor-sms:user:${input.userId}`, SMS_SENDS_PER_USER_PER_WINDOW)).limited) return { ok: false, message: SMS_SLOW_DOWN }
  const numberKey = `two-factor-sms:number:${(await sha256Hex(phone)).slice(0, 32)}`
  if ((await deps.limiter(numberKey, deps.policy.perNumberLimit, HOUR_MS)).limited) return { ok: false, message: SMS_SLOW_DOWN }

  const at = new Date(now).toISOString()
  const code = newCode()
  await deps.store.invalidateOpen(input.userId, input.purpose, at)
  await deps.store.insert({
    userId: input.userId,
    purpose: input.purpose,
    codeHash: await codeHash(bound(input.purpose, phone, code)),
    createdAt: at,
    expiresAt: new Date(now + EMAIL_OTP_TTL_MS).toISOString(),
  })
  const sent = await deps.send(phone, `Your sign-in code is ${code}. It lasts ${SMS_OTP_MINUTES} minutes. Do not share it.`).catch((): { ok: boolean } => ({ ok: false }))
  if (!sent.ok) {
    // A code nobody got is useless: end it so a retry starts clean.
    await deps.store.invalidateOpen(input.userId, input.purpose, at).catch((): undefined => undefined)
    return { ok: false, message: SMS_FAILED }
  }
  return { ok: true, message: SMS_SENT }
}

/** True when `code` is the live code for this user, purpose and (when enrolling) number. Consumes it; wrong tries are counted. */
export async function verifySmsOtp(deps: SmsOtpDeps, input: { userId: number; code: string; purpose: SmsOtpPurpose; phone?: string }): Promise<boolean> {
  if (!Number.isInteger(input.userId) || input.userId <= 0 || typeof input.code !== 'string') return false
  const digits = input.code.replace(/\s+/g, '')
  const phone = input.purpose === 'sms-enrol' ? normalisePhone(input.phone) : ''
  if (input.purpose === 'sms-enrol' && !phone) return false
  const now = deps.now ? deps.now() : Date.now()

  const row = await deps.store.findLatestOpen(input.userId, input.purpose)
  if (!row || row.usedAt || Date.parse(row.expiresAt) <= now || row.attempts >= Math.min(EMAIL_OTP_MAX_ATTEMPTS, MAX_CODE_ATTEMPTS)) {
    await checkCode('00:00', digits).catch((): boolean => false)
    return false
  }
  // Take the try first, in one statement: parallel guesses each need their own try, so the cap holds.
  if (deps.store.reserveAttempt && !(await deps.store.reserveAttempt(row.id, Math.min(EMAIL_OTP_MAX_ATTEMPTS, MAX_CODE_ATTEMPTS)))) return false
  if (!/^\d{6}$/.test(digits) || !(await checkCode(row.codeHash, bound(input.purpose, phone ?? '', digits)))) {
    const attempts = row.attempts + 1
    if (!deps.store.reserveAttempt) await deps.store.setAttempts(row.id, attempts)
    if (attempts >= EMAIL_OTP_MAX_ATTEMPTS) await deps.store.consume(row.id, new Date(now).toISOString())
    return false
  }
  return deps.store.consume(row.id, new Date(now).toISOString())
}
