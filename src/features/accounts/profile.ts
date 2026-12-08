import type { Engine } from '@/engine'

import { passwordProblemFor } from '@/features/security/passwordCheck'
import { defaultUserSessionStore } from '@/features/security/userSessionStore'
import { revokeQuietly, sessionIdFromToken, type SessionClient } from '@/features/security/userSessions'

import { emailProblem, signIn, verifyPassword } from './auth'
import { normalizeUsername, usernameProblem } from './username'
import { writePreferences } from './preferences'
import type { AccountUser } from './session'
import { USERS_SLUG } from './types'

/**
 * Changing the name, the email address and the password.
 *
 * Two rules run through all of it.
 *
 * The current password is required before the email or the password changes,
 * and is checked against the engine rather than against anything held in the
 * session. A signed-in browser left open on a shared machine should not be
 * enough to lock the real owner out of their own account, and both of those
 * changes do exactly that if they are allowed to go through unchallenged.
 *
 * The write goes through the collection's own access rule with the session
 * user attached - `isAdminOrSelf` on Users - rather than overriding it. The id
 * is the session's, so the rule and the id agree by construction; if a future
 * change to that rule locked customers out of their own row, this would start
 * failing rather than start ignoring it.
 */

export type ProfileOutcome = { ok: boolean; token?: string; message: string }

const CURRENT_PASSWORD_WRONG = 'That is not your current password.'

export const changeName = async (
  engine: Engine,
  user: AccountUser,
  name: string,
): Promise<ProfileOutcome> => {
  const trimmed = name.trim().slice(0, 120)
  await writePreferences(engine, user, { name: trimmed })
  return { ok: true, message: 'Your name has been saved.' }
}

/**
 * Sets or clears the sign-in username. Empty clears it. A taken name gets the same wording as an
 * unusable one, so this form cannot be used to find out which usernames exist.
 */
export const changeUsername = async (
  engine: Engine,
  user: AccountUser,
  username: string,
): Promise<ProfileOutcome> => {
  const clean = normalizeUsername(username)
  if (clean) {
    const problem = usernameProblem(clean)
    if (problem) return { ok: false, message: problem }
  }
  try {
    await engine.update({
      collection: USERS_SLUG,
      id: user.id,
      data: { username: clean || null },
      overrideAccess: false,
      user,
    })
  } catch {
    return { ok: false, message: 'That username cannot be used.' }
  }
  return { ok: true, message: clean ? 'Your username has been saved.' : 'Your username has been removed.' }
}

/**
 * A new email address, after re-proving the current password.
 *
 * The session token carries the old address, so a fresh one is minted with the
 * new credentials and handed back for the caller to set - otherwise the
 * customer is signed out by their own successful change.
 */
export const changeEmail = async (
  engine: Engine,
  user: AccountUser,
  nextEmail: string,
  currentPassword: string,
  client?: SessionClient,
): Promise<ProfileOutcome> => {
  const email = nextEmail.trim().toLowerCase()
  const problem = emailProblem(email)
  if (problem) return { ok: false, message: problem }

  const currentEmail = typeof user.email === 'string' ? user.email : ''
  if (!(await verifyPassword(engine, currentEmail, currentPassword))) {
    return { ok: false, message: CURRENT_PASSWORD_WRONG }
  }

  if (email === currentEmail.toLowerCase()) {
    return { ok: true, message: 'That is already your email address.' }
  }

  try {
    await engine.update({
      collection: USERS_SLUG,
      id: user.id,
      data: { email },
      overrideAccess: false,
      user,
    })
  } catch {
    // A taken address lands here. Naming the reason would turn this form into
    // a way to test which addresses have accounts.
    return { ok: false, message: 'That email address cannot be used.' }
  }

  // The new address has not been proved. Keeping the old confirmation would let a verified account claim anyone's
  // address (and the bookings matched to it), so the flag and any pending token are cleared.
  await engine.update({
    collection: USERS_SLUG,
    id: user.id,
    data: { emailVerifiedAt: null, emailVerifyTokenHash: null, emailVerifyExpiresAt: null },
    overrideAccess: true,
  })

  const session = await signIn(engine, email, currentPassword, client)
  return {
    ok: true,
    token: session.ok ? session.token : undefined,
    message: 'Your email address has been changed.',
  }
}

/**
 * A new password, after re-proving the old one.
 *
 * The session is re-minted on success so the token in the browser is not one
 * that was issued under the previous password.
 */
export const changePassword = async (
  engine: Engine,
  user: AccountUser,
  currentPassword: string,
  nextPassword: string,
  confirmation: string,
  client?: SessionClient,
  currentSessionId?: string | null,
): Promise<ProfileOutcome> => {
  const problem = await passwordProblemFor(engine, nextPassword, { id: user.id, email: user.email })
  if (problem) return { ok: false, message: problem }
  if (nextPassword !== confirmation) return { ok: false, message: 'The two passwords do not match.' }

  const email = typeof user.email === 'string' ? user.email : ''
  if (!(await verifyPassword(engine, email, currentPassword))) {
    return { ok: false, message: CURRENT_PASSWORD_WRONG }
  }

  try {
    await engine.update({
      collection: USERS_SLUG,
      id: user.id,
      data: { password: nextPassword },
      overrideAccess: false,
      user,
    })
  } catch {
    return { ok: false, message: 'That password could not be saved.' }
  }

  const session = await signIn(engine, email, nextPassword, client)

  // Every other signed-in device goes: whoever knew the old password may be
  // one of them. The device making the change is kept - the fresh session when
  // there is one, otherwise (a two-step account signs in in two steps) the
  // session it already has, so this never signs the person out of their own
  // browser.
  await revokeQuietly(defaultUserSessionStore, Number(user.id), sessionIdFromToken(session.token) ?? currentSessionId ?? null)

  return {
    ok: true,
    token: session.ok ? session.token : undefined,
    message: 'Your password has been changed.',
  }
}
