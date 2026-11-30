import type { Engine } from '@/engine'
import { codeHash, newCode, randomHex, sha256Hex } from '@/features/passwordless/tokens'
import { eligibleRoles } from '@/features/passwordless'
import { normalisePhone, sendSmsOtp, verifySmsOtp, type SmsOtpDeps } from '@/features/security/twoFactorSms'

/**
 * Sign in with a confirmed mobile number and a texted code (Task 36, 18f).
 *
 * The number must already be confirmed on exactly one account (it is checked at enrolment). A request
 * always gets the same neutral answer for a well-formed number, so it never shows which numbers have
 * accounts; a text is sent only when one does. The code is the same single-use, ten minute, five try
 * code as the second step. The sign-in then goes through the engine like a magic link: an account with
 * a two-step method is still asked for it. Customers always; admins only when the owner allowed
 * passwordless sign-in for admins.
 */

export const PHONE_NEUTRAL = 'If that number is on an account, we have texted it a code. It works once and lasts 10 minutes.'
export const PHONE_REFUSED = 'That sign-in link or code is not valid. It may have expired or been used already. Ask for a new one.'

export type PhoneSignInDeps = {
  engine: Engine
  otp: SmsOtpDeps
  allowAdmins: boolean
  client?: unknown
  audit?: (action: 'passwordless.requested' | 'passwordless.login' | 'passwordless.refused', detail: string, userId?: number) => Promise<void>
}

export type PhoneVerifyOutcome =
  | { status: 'ok'; token: string }
  | { status: 'two-factor'; pendingToken: string; pendingBinding?: string }
  | { status: 'refused'; message: string }

type UserDoc = { id: number | string; roles?: unknown; lockUntil?: string | null }

/** The one account that has confirmed this number, or null when there is none or more than one. */
async function findByPhone(engine: Engine, phone: string): Promise<UserDoc | null> {
  const found = await engine
    .find({ collection: 'users', where: { twoFactorPhone: { equals: phone } }, limit: 2, depth: 0, overrideAccess: true })
    .catch(() => ({ docs: [] as unknown[] }))
  return found.docs.length === 1 ? (found.docs[0] as UserDoc) : null
}

const locked = (user: UserDoc, now: number): boolean => Boolean(user.lockUntil) && new Date(user.lockUntil as string).getTime() > now

const dummyWork = async (): Promise<void> => {
  await sha256Hex(randomHex(32))
  await codeHash(newCode())
}

export async function requestPhoneCode(deps: PhoneSignInDeps, input: { phone: string }): Promise<{ ok: boolean; message: string }> {
  const phone = normalisePhone(input.phone)
  if (!phone) return { ok: false, message: 'Enter your mobile number in international format, such as +61400000000.' }
  const now = deps.otp.now ? deps.otp.now() : Date.now()
  const user = await findByPhone(deps.engine, phone)
  if (!user || !eligibleRoles(user.roles, deps.allowAdmins) || locked(user, now)) {
    await dummyWork()
    return { ok: true, message: PHONE_NEUTRAL }
  }
  // A refused send (cap, limit, country) is not reported: the answer stays the same for every number.
  const sent = await sendSmsOtp(deps.otp, { userId: Number(user.id), phone, purpose: 'sms-login' })
  await deps.audit?.('passwordless.requested', sent.ok ? 'sms code' : 'sms code not sent', Number(user.id))
  return { ok: true, message: PHONE_NEUTRAL }
}

export async function verifyPhoneCode(deps: PhoneSignInDeps, input: { phone: string; code: string }): Promise<PhoneVerifyOutcome> {
  const refuse = async (userId?: number): Promise<PhoneVerifyOutcome> => {
    await deps.audit?.('passwordless.refused', 'sms code', userId)
    return { status: 'refused', message: PHONE_REFUSED }
  }
  const phone = normalisePhone(input.phone)
  const now = deps.otp.now ? deps.otp.now() : Date.now()
  const user = phone ? await findByPhone(deps.engine, phone) : null
  if (!user || !eligibleRoles(user.roles, deps.allowAdmins) || locked(user, now)) {
    await dummyWork()
    return refuse(user ? Number(user.id) : undefined)
  }
  if (!(await verifySmsOtp(deps.otp, { userId: Number(user.id), code: input.code, purpose: 'sms-login' }))) return refuse(Number(user.id))

  let result: { token?: string; twoFactorRequired?: boolean; pendingToken?: string; pendingBinding?: string }
  try {
    result = await deps.engine.loginAsUser({ collection: 'users', id: Number(user.id), client: deps.client, method: 'sms-code' } as never)
  } catch {
    return refuse(Number(user.id))
  }
  if (result.twoFactorRequired && result.pendingToken) {
    await deps.audit?.('passwordless.login', 'sms code: two-step code next', Number(user.id))
    return { status: 'two-factor', pendingToken: result.pendingToken, pendingBinding: result.pendingBinding }
  }
  if (!result.token) return refuse(Number(user.id))
  await deps.audit?.('passwordless.login', 'sms code', Number(user.id))
  return { status: 'ok', token: result.token }
}
