import type { Engine } from '@/engine'
import { DEFAULT_SECURITY_SETTINGS, audit, getSecuritySettings } from '@/features/security'
import { methodAllowed, readMatrix } from '@/features/security/authMatrix'
import { defaultSmsOtpDeps, smsState } from '@/features/security/twoFactorRuntime'

import type { PhoneSignInDeps } from './phoneSignIn'
import type { PasswordlessClient } from './passwordlessWiring'

/**
 * Wires phone number sign-in to this site: the Twilio connection (the only switch: with none, the
 * method is off everywhere), the per-place block list, the texting limits and the audit log.
 * Server only; kept out of actions.ts because that file may export only server actions.
 */

/** True when texted sign-in may be offered at this place: Twilio is connected and the owner has not blocked it there. */
export const phoneSignInAvailable = async (place: 'account' | 'members'): Promise<boolean> => {
  try {
    if (!(await smsState()).available) return false
    return methodAllowed(await readMatrix(), place, 'sms-code')
  } catch {
    return false
  }
}

export const phoneSignInDepsFor = async (engine: Engine, client: PasswordlessClient): Promise<PhoneSignInDeps> => {
  const settings = await getSecuritySettings(engine as never).catch(() => DEFAULT_SECURITY_SETTINGS)
  return {
    engine,
    otp: await defaultSmsOtpDeps(),
    allowAdmins: settings.passwordless.allowForAdmins,
    client: { userAgent: client.userAgent, ip: client.ip, country: client.country ?? null, trustedDeviceToken: client.trustedDeviceToken ?? null },
    audit: async (action, detail, userId) => {
      try {
        await audit({ action, actorId: userId ?? null, actorEmail: null, collectionSlug: 'users', detail, ip: client.ip, userAgent: client.userAgent }, settings)
      } catch {
        // A log line must never fail a sign-in.
      }
    },
  }
}
