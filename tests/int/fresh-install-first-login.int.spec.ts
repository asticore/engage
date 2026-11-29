// @vitest-environment node
// First login on a fresh install, against a real migrated and seeded D1: the start login must change its email and
// password first, then set up two-step (when required), then reach the dashboard, with no step sending the user back.
// Wipe .wrangler/state first when the local D1 already holds data.
import { expect, it } from 'vitest'

import { firstLoginRedirect, type FirstLoginInput } from '@/features/security/firstLoginGate'
import { isDefaultAdminEmail, DEFAULT_ADMIN_EMAIL, DEFAULT_ADMIN_PASSWORD } from '@/features/security/defaultAdmin'
import { getSecuritySettings } from '@/features/security/settings'
import { assertTwoFactorSatisfied } from '@/features/security/twoFactor'

const PROFILE = '/other/users/'
const TWO_FACTOR = '/security/two-factor'

it('walks the start login through profile change, two-step setup and the dashboard without a loop', async () => {
  const { getEngine } = await import('@/lib/engine')
  const { initialise } = await import('@/migrations/ensureInitialised')
  const engine = await getEngine()
  await initialise(engine)

  const found = await engine.find({ collection: 'users', overrideAccess: true, limit: 5, depth: 0 })
  expect(found.totalDocs).toBe(1)
  const start = found.docs[0] as { id: number; email: string; roles?: string[]; twoFactorEnabled?: boolean }
  expect(start.email).toBe(DEFAULT_ADMIN_EMAIL)
  expect(DEFAULT_ADMIN_PASSWORD).toBeTruthy()

  // Same inputs RootPage builds for each admin request.
  const settings = { ...(await getSecuritySettings(engine as never)) }
  settings.twoFactor = { ...settings.twoFactor, requiredRoles: ['admin'], graceEndsAt: null }
  const stateFor = (user: typeof start, pathname: string): FirstLoginInput => {
    const status = assertTwoFactorSatisfied(user as never, settings)
    return {
      pathname,
      profilePath: `${PROFILE}${user.id}`,
      profileChangeDue: isDefaultAdminEmail(user.email),
      twoFactorMustEnrol: Boolean(status.mustEnrol && status.enrolPath),
      twoFactorPath: TWO_FACTOR,
    }
  }
  /** Follows redirects the way the browser would; fails on a loop. */
  const settle = (user: typeof start, from: string): string => {
    let path = from
    for (let hop = 0; hop < 5; hop++) {
      const target = firstLoginRedirect(stateFor(user, path))
      if (!target) return path
      path = target === 'profile' ? `${PROFILE}${user.id}` : TWO_FACTOR
    }
    throw new Error(`Redirect loop starting at ${from}`)
  }

  // 1. Start login lands on its own profile from anywhere, including the two-step screen.
  expect(settle(start, '/')).toBe(`${PROFILE}${start.id}`)
  expect(settle(start, TWO_FACTOR)).toBe(`${PROFILE}${start.id}`)

  // The email alone, or the start password again, is refused: both must change.
  const asOwner = { collection: 'users' as const, id: start.id, user: { ...start, collection: 'users' }, overrideAccess: true }
  await expect(engine.update({ ...asOwner, data: { email: 'owner@site.test' } as never })).rejects.toThrow(/new password/i)
  await expect(engine.update({ ...asOwner, data: { email: 'owner@site.test', password: DEFAULT_ADMIN_PASSWORD } as never })).rejects.toThrow(/start password/i)

  // 2. Owner saves a new email and password on the profile.
  await engine.update({ ...asOwner, data: { email: 'owner@site.test', password: 'a-Long-new-Pass-9' } as never })
  const changed = (await engine.findByID({ collection: 'users', id: start.id, overrideAccess: true, depth: 0 })) as typeof start
  expect(changed.email).toBe('owner@site.test')

  // 3. Now two-step setup, and it stays there.
  expect(settle(changed, '/')).toBe(TWO_FACTOR)
  expect(settle(changed, TWO_FACTOR)).toBe(TWO_FACTOR)

  // 4. Two-step enrolled: the dashboard is free.
  expect(settle({ ...changed, twoFactorEnabled: true }, '/')).toBe('/')
}, 600000)
