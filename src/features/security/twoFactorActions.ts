
import { refuseWhileImpersonating } from '@/features/impersonation/policy'
import { cookies, headers } from 'next/headers'
import { STEP_UP_COOKIE, STEP_UP_MAX_AGE_S, issueStepUp } from './stepUp'
import { pendingBindingFromCookieHeader } from './pendingBinding'

import { getEngine } from '@/lib/engine'
import { siteNameOf } from '@/features/brand/siteName'
import { getSiteSnapshot } from '@/features/speed/siteSnapshot'

import { audit, auditContext, type AuditAction } from './auditLog'
import { clientKey, hit } from './rateLimit'
import { getSecuritySettings } from './settings'
import {
  backupCodesRemaining,
  confirmEmailEnrolment,
  confirmEnrolment,
  confirmIdentity,
  confirmSmsEnrolment,
  disableTwoFactor,
  hasSmsPhone,
  isEnrolled,
  regenerateBackupCodes,
  removeSmsPhone,
  resetTwoFactor,
  startEnrolment,
} from './twoFactor'
import { renderQrSvg } from './twoFactorQr'
import { defaultTwoFactorStore as store } from './twoFactorStore'
import { sendEmailOtp, verifyEmailOtp } from './twoFactorEmail'
import { defaultEmailOtpDeps, defaultSmsOtpDeps, smsState } from './twoFactorRuntime'
import { normalisePhone, sendSmsOtp, verifySmsOtp } from './twoFactorSms'
import { defaultTrustedDeviceStore } from './trustedDeviceStore'
import { listTrustedDevices, revokeAllTrustedDevices, revokeTrustedDevice, type TrustedDeviceView } from './trustedDevices'

/**
 * What the two-step screens (admin and customer) call.
 *
 * The user is always the session's, never an argument. Every action that takes
 * a code or password shares one small per-user budget, so the screens cannot
 * be used to guess a code faster than the sign-in form allows.
 */

export type TwoFactorActionResult = {
  ok: boolean
  message?: string
  /** Base32 key for typing into an app by hand. */
  secret?: string
  /** Inline SVG markup of the QR code. Generated here, from our own encoder. */
  qrSvg?: string
  backupCodes?: string[]
}

export type TwoFactorPanelOptions = {
  /** An emailed code may be used to set up and to answer the second step. */
  emailEnabled: boolean
  /** Texted codes may be used: the site has Twilio connected. */
  smsEnabled: boolean
  /** The signed-in account's confirmed mobile number, masked (last digits only). Empty when none. */
  smsPhoneMasked: string
  /** The site lets a device be remembered. */
  trustedDevicesEnabled: boolean
  trustedDevices: TrustedDeviceView[]
}

export type TwoFactorChallengeOptions = { emailAvailable: boolean; smsAvailable: boolean; trustAvailable: boolean; trustDays: number }

export type TwoFactorSummary = {
  signedIn: boolean
  enrolled: boolean
  backupCodesLeft: number
  isAdmin: boolean
}

const GUESSES_PER_MINUTE = 10

async function currentUser() {
  const engine = await getEngine()
  const { user } = await engine.auth({ headers: await headers() }).catch((): { user: null } => ({ user: null }))
  return { engine, user: (user as { id: number; email: string; roles?: string[] } | null) ?? null }
}

async function record(engine: Awaited<ReturnType<typeof getEngine>>, user: { id: number; email: string }, action: AuditAction, detail?: string) {
  try {
    const settings = await getSecuritySettings(engine as never)
    const context = auditContext(new Request('https://engage.local', { headers: await headers() }))
    await audit({ action, actorId: user.id, actorEmail: user.email, collectionSlug: 'users', detail: detail ?? null, ...context }, settings)
  } catch {
    // Never fail the action over a log line.
  }
}

const limited = (userId: number): boolean => hit(`two-factor:manage:${userId}`, GUESSES_PER_MINUTE).limited

const SIGNED_OUT: TwoFactorActionResult = { ok: false, message: 'Your session has ended. Sign in and try again.' }
const SLOW_DOWN: TwoFactorActionResult = { ok: false, message: 'Too many attempts. Wait a minute and try again.' }

export async function twoFactorSummaryAction(): Promise<TwoFactorSummary> {
  const { user } = await currentUser()
  if (!user) return { signedIn: false, enrolled: false, backupCodesLeft: 0, isAdmin: false }
  const row = await store.findByID(user.id)
  return {
    signedIn: true,
    enrolled: isEnrolled(row),
    backupCodesLeft: row ? backupCodesRemaining(row) : 0,
    isAdmin: Boolean(user.roles?.includes('admin')),
  }
}

export async function beginTwoFactorAction(): Promise<TwoFactorActionResult> {  const blocked = refuseWhileImpersonating(await headers())
  if (blocked) return { ok: false, message: blocked }

  const { user } = await currentUser()
  if (!user) return SIGNED_OUT

  const result = await startEnrolment(store, user, siteNameOf((await getSiteSnapshot()).settings))
  if (!result.ok || !result.otpauthUri) return { ok: false, message: result.message }
  return { ok: true, secret: result.secret, qrSvg: renderQrSvg(result.otpauthUri) }
}

export async function confirmTwoFactorAction(code: string): Promise<TwoFactorActionResult> {  const blocked = refuseWhileImpersonating(await headers())
  if (blocked) return { ok: false, message: blocked }

  const { engine, user } = await currentUser()
  if (!user) return SIGNED_OUT
  if (limited(user.id)) return SLOW_DOWN

  const result = await confirmEnrolment(store, user, String(code ?? ''))
  if (!result.ok) {
    await record(engine, user, 'two-factor.failed', 'enrolment code')
    return { ok: false, message: result.message }
  }

  await record(engine, user, 'two-factor.enrolled')
  return { ok: true, backupCodes: result.backupCodes }
}

export async function disableTwoFactorAction(passwordOrCode: string): Promise<TwoFactorActionResult> {  const blocked = refuseWhileImpersonating(await headers())
  if (blocked) return { ok: false, message: blocked }

  const { engine, user } = await currentUser()
  if (!user) return SIGNED_OUT
  if (limited(user.id)) return SLOW_DOWN

  const result = await disableTwoFactor(store, user, String(passwordOrCode ?? ''))
  if (!result.ok) {
    await record(engine, user, 'two-factor.failed', 'disable')
    return { ok: false, message: result.message }
  }

  await revokeAllTrustedDevices(defaultTrustedDeviceStore, user.id)
  await record(engine, user, 'two-factor.disabled')
  return { ok: true, message: 'Two-step sign-in is off.' }
}

export async function regenerateBackupCodesAction(passwordOrCode: string): Promise<TwoFactorActionResult> {  const blocked = refuseWhileImpersonating(await headers())
  if (blocked) return { ok: false, message: blocked }

  const { engine, user } = await currentUser()
  if (!user) return SIGNED_OUT
  if (limited(user.id)) return SLOW_DOWN

  const result = await regenerateBackupCodes(store, user, String(passwordOrCode ?? ''))
  if (!result.ok) {
    await record(engine, user, 'two-factor.failed', 'backup codes')
    return { ok: false, message: result.message }
  }

  await record(engine, user, 'two-factor.backup-codes')
  return { ok: true, backupCodes: result.backupCodes }
}

/**
 * Recovery for someone who has lost both their authenticator and their backup
 * codes: an administrator switches two-step off on their account. They then
 * sign in with a password alone and can set it up again. Admin sessions only.
 */
export async function adminResetTwoFactorAction(email: string): Promise<TwoFactorActionResult> {  const blocked = refuseWhileImpersonating(await headers())
  if (blocked) return { ok: false, message: blocked }

  const { engine, user } = await currentUser()
  if (!user) return SIGNED_OUT
  if (!user.roles?.includes('admin')) return { ok: false, message: 'Only an administrator can do that.' }

  const address = String(email ?? '').trim().toLowerCase()
  if (!address) return { ok: false, message: 'Enter the email address of the account.' }

  const found = await engine.find({ collection: 'users', where: { email: { equals: address } }, limit: 1, depth: 0, overrideAccess: true })
  const target = found.docs[0] as { id: number; email: string } | undefined
  if (!target) return { ok: false, message: 'No account has that email address.' }

  await resetTwoFactor(store, target.id)
  await revokeAllTrustedDevices(defaultTrustedDeviceStore, target.id)
  await record(engine, user, 'two-factor.reset', `account: ${target.email}`)
  return { ok: true, message: `Two-step sign-in was switched off for ${target.email}.` }
}

// --- Email codes and trusted devices ---------------------------------------

const emailEnabledFor = async (engine: Awaited<ReturnType<typeof getEngine>>): Promise<boolean> => {
  const settings = await getSecuritySettings(engine as never)
  return settings.featureEnabled && settings.twoFactor.emailOtpEnabled
}

/** What the setup panel may offer, and the signed-in person's remembered devices. */
export async function twoFactorPanelOptionsAction(): Promise<TwoFactorPanelOptions> {
  const { engine, user } = await currentUser()
  if (!user) return { emailEnabled: false, smsEnabled: false, smsPhoneMasked: '', trustedDevicesEnabled: false, trustedDevices: [] }
  const settings = await getSecuritySettings(engine as never)
  const on = settings.featureEnabled
  const sms = await smsState().catch((): { available: boolean } => ({ available: false }))
  const row = await store.findByID(user.id)
  return {
    emailEnabled: on && settings.twoFactor.emailOtpEnabled,
    smsEnabled: sms.available,
    smsPhoneMasked: maskPhone(row?.twoFactorPhone),
    trustedDevicesEnabled: on && settings.twoFactor.trustedDevicesEnabled,
    trustedDevices: await listTrustedDevices(defaultTrustedDeviceStore, user.id).catch((): TrustedDeviceView[] => []),
  }
}

/** What the sign-in second-step screen may offer. Needs no session: it only reports two site settings. */
export async function twoFactorChallengeOptionsAction(): Promise<TwoFactorChallengeOptions> {
  try {
    const engine = await getEngine()
    const settings = await getSecuritySettings(engine as never)
    const on = settings.featureEnabled
    const sms = await smsState().catch((): { available: boolean } => ({ available: false }))
    return { emailAvailable: on && settings.twoFactor.emailOtpEnabled, smsAvailable: sms.available, trustAvailable: on && settings.twoFactor.trustedDevicesEnabled, trustDays: settings.twoFactor.trustedDeviceDays }
  } catch {
    return { emailAvailable: false, smsAvailable: false, trustAvailable: false, trustDays: 30 }
  }
}

/** Emails the second-step code for a pending sign-in. Rate limited per address and per account. */
export async function sendChallengeEmailAction(pendingToken: string): Promise<TwoFactorActionResult> {
  const decision = hit(`two-factor-email:${clientKey(new Request('https://engage.local', { headers: await headers() }))}`, 5)
  if (decision.limited) return SLOW_DOWN
  try {
    const engine = await getEngine()
    const result = await engine.sendSecondFactorEmail({ collection: 'users', data: { pendingToken: String(pendingToken ?? '') }, client: { pendingBinding: pendingBindingFromCookieHeader((await headers()).get('cookie')) } })
    return { ok: result.ok, message: result.message }
  } catch {
    return { ok: false, message: 'That sign-in took too long. Start again.' }
  }
}

/** Texts the second-step code for a pending sign-in. Rate limited per address; the audit log records each send. */
export async function sendChallengeSmsAction(pendingToken: string): Promise<TwoFactorActionResult> {
  const decision = hit(`two-factor-sms:${clientKey(new Request('https://engage.local', { headers: await headers() }))}`, 5)
  if (decision.limited) return SLOW_DOWN
  try {
    const engine = await getEngine()
    const result = await engine.sendSecondFactorSms({ collection: 'users', data: { pendingToken: String(pendingToken ?? '') }, client: { pendingBinding: pendingBindingFromCookieHeader((await headers()).get('cookie')) } })
    const owner = await engine.pendingTokenUser({ pendingToken: String(pendingToken ?? ''), client: { pendingBinding: pendingBindingFromCookieHeader((await headers()).get('cookie')) } }).catch((): null => null)
    if (owner) await record(engine, { id: owner, email: '' }, 'two-factor.sms-sent', result.ok ? 'sign-in code sent' : 'sign-in code refused')
    return { ok: result.ok, message: result.message }
  } catch {
    return { ok: false, message: 'That sign-in took too long. Start again.' }
  }
}

/** The number with all but its last three digits hidden, for showing back to its owner. */
const maskPhone = (phone: string | null | undefined): string => (phone ? `${phone.slice(0, 3)}${'•'.repeat(Math.max(0, phone.length - 6))}${phone.slice(-3)}` : '')

/** True when a different account has already confirmed this number (one number, one account, so it can sign someone in). */
async function phoneUsedElsewhere(engine: Awaited<ReturnType<typeof getEngine>>, phone: string, userId: number): Promise<boolean> {
  const found = await engine
    .find({ collection: 'users', where: { twoFactorPhone: { equals: phone } }, limit: 2, depth: 0, overrideAccess: true })
    .catch(() => ({ docs: [] as unknown[] }))
  return found.docs.some((doc) => Number((doc as { id: number | string }).id) !== Number(userId))
}

const PHONE_UNUSABLE = 'That number cannot be used. Try a different one.'

/** Step one of SMS enrolment: texts a code to the number typed in. The code is bound to that number. */
export async function beginSmsTwoFactorAction(phone: string): Promise<TwoFactorActionResult> {
  const blocked = refuseWhileImpersonating(await headers())
  if (blocked) return { ok: false, message: blocked }

  const { engine, user } = await currentUser()
  if (!user) return SIGNED_OUT
  if (limited(user.id)) return SLOW_DOWN
  if (!(await smsState()).available) return { ok: false, message: 'Text codes are not turned on for this site.' }

  const number = normalisePhone(phone)
  if (number && (await phoneUsedElsewhere(engine, number, user.id))) return { ok: false, message: PHONE_UNUSABLE }
  const sent = await sendSmsOtp(await defaultSmsOtpDeps(), { userId: user.id, phone: number ?? String(phone ?? ''), purpose: 'sms-enrol' })
  await record(engine, user, 'two-factor.sms-sent', sent.ok ? 'enrolment code sent' : 'enrolment code refused')
  return { ok: sent.ok, message: sent.message }
}

/** Step two of SMS enrolment: the code confirms the number. Switches two-step on if it was off (backup codes returned once). */
export async function confirmSmsTwoFactorAction(phone: string, code: string): Promise<TwoFactorActionResult> {
  const blocked = refuseWhileImpersonating(await headers())
  if (blocked) return { ok: false, message: blocked }

  const { engine, user } = await currentUser()
  if (!user) return SIGNED_OUT
  if (limited(user.id)) return SLOW_DOWN
  if (!(await smsState()).available) return { ok: false, message: 'Text codes are not turned on for this site.' }

  const number = normalisePhone(phone)
  if (!number) return { ok: false, message: 'Enter your mobile number in international format, such as +61400000000.' }
  if (await phoneUsedElsewhere(engine, number, user.id)) return { ok: false, message: PHONE_UNUSABLE }
  const deps = await defaultSmsOtpDeps()
  const result = await confirmSmsEnrolment(store, user, number, (id) => verifySmsOtp(deps, { userId: id, code: String(code ?? ''), purpose: 'sms-enrol', phone: number }))
  if (!result.ok) {
    await record(engine, user, 'two-factor.failed', 'sms enrolment code')
    return { ok: false, message: result.message }
  }
  await record(engine, user, 'two-factor.enrolled', 'sms')
  return { ok: true, backupCodes: result.backupCodes }
}

/** Takes the mobile number off the account. Needs the password or a code. */
export async function removeSmsTwoFactorAction(passwordOrCode: string): Promise<TwoFactorActionResult> {
  const blocked = refuseWhileImpersonating(await headers())
  if (blocked) return { ok: false, message: blocked }

  const { engine, user } = await currentUser()
  if (!user) return SIGNED_OUT
  if (limited(user.id)) return SLOW_DOWN
  const row = await store.findByID(user.id)
  if (!hasSmsPhone(row)) return { ok: true, message: 'No mobile number is set.' }
  const result = await removeSmsPhone(store, user, String(passwordOrCode ?? ''))
  if (!result.ok) {
    await record(engine, user, 'two-factor.failed', 'sms remove')
    return { ok: false, message: result.message }
  }
  await record(engine, user, 'two-factor.disabled', 'sms number removed')
  return { ok: true, message: 'Your mobile number was removed.' }
}

/** Step one of email enrolment: emails a code to the signed-in account's own address. */
export async function beginEmailTwoFactorAction(): Promise<TwoFactorActionResult> {
  const blocked = refuseWhileImpersonating(await headers())
  if (blocked) return { ok: false, message: blocked }

  const { engine, user } = await currentUser()
  if (!user) return SIGNED_OUT
  if (!(await emailEnabledFor(engine))) return { ok: false, message: 'Email codes are not turned on for this site.' }

  const row = await store.findByID(user.id)
  if (isEnrolled(row)) return { ok: false, message: 'Two-step sign-in is already switched on.' }
  const sent = await sendEmailOtp(defaultEmailOtpDeps(), { userId: user.id, email: user.email, purpose: 'enrol' })
  return { ok: sent.ok, message: sent.message }
}

/** Step two of email enrolment: the code switches two-step on and returns the backup codes once. */
export async function confirmEmailTwoFactorAction(code: string): Promise<TwoFactorActionResult> {
  const blocked = refuseWhileImpersonating(await headers())
  if (blocked) return { ok: false, message: blocked }

  const { engine, user } = await currentUser()
  if (!user) return SIGNED_OUT
  if (limited(user.id)) return SLOW_DOWN
  if (!(await emailEnabledFor(engine))) return { ok: false, message: 'Email codes are not turned on for this site.' }

  const result = await confirmEmailEnrolment(store, user, (id) => verifyEmailOtp(defaultEmailOtpDeps(), id, String(code ?? ''), 'enrol'))
  if (!result.ok) {
    await record(engine, user, 'two-factor.failed', 'email enrolment code')
    return { ok: false, message: result.message }
  }
  await record(engine, user, 'two-factor.enrolled', 'email')
  return { ok: true, backupCodes: result.backupCodes }
}

export async function revokeTrustedDeviceAction(id: string): Promise<TwoFactorActionResult & { devices?: TrustedDeviceView[] }> {
  const { user } = await currentUser()
  if (!user) return SIGNED_OUT
  const done = await revokeTrustedDevice(defaultTrustedDeviceStore, user.id, String(id ?? ''))
  if (!done) return { ok: false, message: 'That device is already forgotten or could not be found.' }
  return { ok: true, message: 'That device will ask for a code next time.', devices: await listTrustedDevices(defaultTrustedDeviceStore, user.id) }
}

export async function revokeAllTrustedDevicesAction(): Promise<TwoFactorActionResult & { devices?: TrustedDeviceView[] }> {
  const { user } = await currentUser()
  if (!user) return SIGNED_OUT
  const count = await revokeAllTrustedDevices(defaultTrustedDeviceStore, user.id)
  return { ok: true, message: count === 0 ? 'No devices were remembered.' : `Forgot ${count} device${count === 1 ? '' : 's'}.`, devices: [] }
}

/** The "Confirm it's you" screen: password or code in, a ten minute step-up cookie out. See stepUp.ts. */
export async function confirmIdentityAction(passwordOrCode: string): Promise<TwoFactorActionResult> {
  const blocked = refuseWhileImpersonating(await headers())
  if (blocked) return { ok: false, message: blocked }

  const { engine, user } = await currentUser()
  if (!user) return SIGNED_OUT
  if (limited(user.id)) return SLOW_DOWN

  const secret = process.env.ENGAGE_SECRET || ''
  if (!secret) return { ok: false, message: 'ENGAGE_SECRET is not set on this site, so a confirmation cannot be issued.' }

  if (!(await confirmIdentity(store, user, String(passwordOrCode ?? '')))) {
    await record(engine, user, 'two-factor.failed', 'confirm')
    return { ok: false, message: 'That password or code was not right.' }
  }

  ;(await cookies()).set(STEP_UP_COOKIE, await issueStepUp(user.id, secret), {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: STEP_UP_MAX_AGE_S,
  })
  return { ok: true, message: 'Confirmed. You have ten minutes to add or promote an administrator.' }
}
