import { cache } from 'react'

/**
 * The Members settings "Allow registration" and "Allow password reset". Both default to on (a missing value, an
 * old row or a read problem all count as on), so a site that never touches them behaves as before.
 */
export type AccountAccess = { register: boolean; passwordReset: boolean }

const ON: AccountAccess = { register: true, passwordReset: true }

export const accountAccessOptions = cache(async (): Promise<AccountAccess> => {
  try {
    const { getEngine } = await import('@/lib/engine')
    const doc = (await (await getEngine()).findGlobal({ slug: 'member-settings', depth: 0, overrideAccess: true })) as {
      allowRegistration?: boolean | null
      allowPasswordReset?: boolean | null
    } | null
    return { register: doc?.allowRegistration !== false, passwordReset: doc?.allowPasswordReset !== false }
  } catch {
    return ON
  }
})
