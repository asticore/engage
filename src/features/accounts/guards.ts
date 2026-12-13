import { notFound, redirect } from 'next/navigation'
import type { Engine } from '@/engine'

import { accountEventsOnly } from './memberEvents'
import { accountContext, type AccountUser } from './session'
import type { FeatureFlags } from '@/features/registry'
import { MEMBER_ENROL_PATH, assertTwoFactorSatisfied } from '@/features/security/twoFactor'
import { getSecuritySettings } from '@/features/security/settings'
import { passwordChangeIsDue } from '@/features/security/passwordCheck'

/**
 * The two guards every account screen starts with.
 *
 * The flag check comes first and answers with a 404 rather than a message,
 * because a site that has not switched customer accounts on should look like a
 * site that does not have them - a "this is disabled" page still tells anyone
 * probing that the software is there and what it does.
 *
 * The sign-in redirect carries where the visitor was going, so following a
 * bookmarked order link lands on that order after signing in rather than on a
 * dashboard. Only paths inside `/account` survive that round trip; see
 * `safeNext` in actions.ts.
 */

/** The member event portal screen. */
export const EVENTS_PATH = '/account/events'
export const DOCUMENTS_PATH = '/account/documents'
export const NEWSLETTERS_PATH = '/account/newsletters'
export const BUSINESSES_PATH = '/account/businesses'

export type SignedIn = { engine: Engine; flags: FeatureFlags; user: AccountUser }

export const requireFeature = async () => {
  const context = await accountContext()
  if (!context.flags.accounts) notFound()
  return context
}

export const requireCustomer = async (returnTo: string): Promise<SignedIn> => {
  const context = await requireFeature()
  if (!context.user) redirect(`/account/sign-in?next=${encodeURIComponent(returnTo)}`)

  // Member event portal: with "Account area shows events only" on, every account page except Events (and the profile
  // page when two-step or a password change is required) sends the member to Events.
  if (!returnTo.startsWith(EVENTS_PATH) && returnTo !== DOCUMENTS_PATH && returnTo !== NEWSLETTERS_PATH && returnTo !== BUSINESSES_PATH && returnTo !== MEMBER_ENROL_PATH) {
    if (await accountEventsOnly()) redirect(EVENTS_PATH)
  }

  // Only when the "require two-step for customers" setting is on and this
  // customer has not set it up: take them to the Security section of their
  // profile. Not a lockout - that page, and signing out, stay open - and a
  // no-op while the setting is off (the default).
  if (returnTo !== MEMBER_ENROL_PATH && !(context.user as { twoFactorEnabled?: boolean }).twoFactorEnabled) {
    const settings = await getSecuritySettings(context.engine as never).catch((): null => null)
    const status = settings ? assertTwoFactorSatisfied(context.user as never, settings) : null
    if (status?.mustEnrol && status.enrolPath) redirect(`${status.enrolPath}#security`)
  }

  // Only when the owner set a maximum password age and this account's password is
  // older than it: the profile screen, where the change form lives, is the one page
  // that stays open. Nobody is locked out, and the change clears the redirect.
  if (returnTo !== MEMBER_ENROL_PATH) {
    const due = await passwordChangeIsDue(context.engine as never, context.user.id).catch((): false => false)
    if (due) redirect(`${MEMBER_ENROL_PATH}?password=due`)
  }
  return context as SignedIn
}

/** Signed-in visitors have no business on the sign-in or register screens. */
export const redirectIfSignedIn = async () => {
  const context = await requireFeature()
  if (context.user) redirect('/account')
  return context
}
