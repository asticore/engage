// @vitest-environment node
// The Users beforeChange guards must run, and each must block what it is there to block. They once sat outside
// `hooks`, so the engine never called them. Runs against a real migrated and seeded D1; wipe .wrangler/state first
// when the local D1 already holds data.
import { beforeAll, describe, expect, it, vi } from 'vitest'

// Its own in-memory D1, so no other spec sharing the local database can lock it or leave rows behind.
vi.mock('@/cms/db/d1Binding', async () => {
  const { getPlatformProxy } = await import('wrangler')
  const proxy = await getPlatformProxy<{ D1: D1Database }>({ persist: false })
  return { resolveD1Binding: async (): Promise<D1Database> => proxy.env.D1 }
})

import { Users } from '@/collections/Users'
import { allowedDomainsGuard } from '@/features/domains/access'
import { DEFAULT_ADMIN_EMAIL, DEFAULT_ADMIN_PASSWORD } from '@/features/security/defaultAdmin'
import { STEP_UP_COOKIE, issueStepUp } from '@/features/security/stepUp'

type U = { id: number; email: string; roles?: string[] }
type Eng = Awaited<ReturnType<(typeof import('@/lib/engine'))['getEngine']>>

const SECRET = 'users-guards-test-secret'
const GOOD_PASSWORD = 'a-Long-new-Pass-9'
const as = (user: U & { collection?: string }, headers?: Record<string, string>) => ({ user: { ...user, collection: 'users' }, req: { user: { ...user, collection: 'users' }, headers: new Headers(headers) } })

describe('Users guards', () => {
  let engine: Eng
  let start: U
  let editor: U

  beforeAll(async () => {
    process.env.ENGAGE_SECRET = SECRET
    const { getEngine } = await import('@/lib/engine')
    const { initialise } = await import('@/migrations/ensureInitialised')
    engine = await getEngine()
    await initialise(engine)
    const lookup = () => engine.find({ collection: 'users', overrideAccess: true, limit: 1, depth: 0, where: { email: { equals: DEFAULT_ADMIN_EMAIL } } })
    let found = await lookup()
    if (found.totalDocs === 0) {
      await engine.create({ collection: 'users', overrideAccess: true, data: { email: DEFAULT_ADMIN_EMAIL, password: DEFAULT_ADMIN_PASSWORD, roles: ['admin'] } as never })
      found = await lookup()
    }
    start = found.docs[0] as U
    editor = (await engine.create({ collection: 'users', overrideAccess: true, data: { email: 'editor@site.test', password: GOOD_PASSWORD, roles: ['editor'] } as never })) as U
  }, 600000)

  const update = (id: number, data: Record<string, unknown>, actor: U & { collection?: string }, headers?: Record<string, string>) =>
    engine.update({ collection: 'users', id, data: data as never, overrideAccess: true, ...as(actor, headers) } as never)

  it('lists every guard under hooks.beforeChange and none outside it', () => {
    expect((Users as { beforeChange?: unknown }).beforeChange).toBeUndefined()
    expect(Users.hooks?.beforeChange?.length).toBe(7)
    expect(Users.hooks?.beforeChange).toContain(allowedDomainsGuard)
  })

  it('refuses an Allowed domains change from someone without the domain permission', async () => {
    await expect(update(editor.id, { allowedDomains: ',example.com,' }, editor)).rejects.toThrow(/Allowed domains/)
  })

  it('refuses adding an administrator without a recent confirmation, allows it with one', async () => {
    const admin = { ...start, roles: ['admin'] }
    await expect(update(editor.id, { roles: ['editor', 'admin'] }, admin)).rejects.toThrow(/Confirm it is you/)
    const cookie = `${STEP_UP_COOKIE}=${await issueStepUp(start.id, SECRET)}`
    await update(editor.id, { roles: ['editor', 'admin'] }, admin, { cookie })
    const grown = (await engine.findByID({ collection: 'users', id: editor.id, overrideAccess: true, depth: 0 })) as U
    expect(grown.roles).toContain('admin')
    await update(editor.id, { roles: ['editor'] }, admin) // two admins now: removing one is fine
  })

  it('refuses removing the last administrator, and removing your own admin role', async () => {
    const other = { ...editor, roles: ['admin'] }
    await expect(update(start.id, { roles: ['editor'] }, other)).rejects.toThrow(/last admin/i)
    const cookie = `${STEP_UP_COOKIE}=${await issueStepUp(start.id, SECRET)}`
    await update(editor.id, { roles: ['editor', 'admin'] }, { ...start, roles: ['admin'] }, { cookie })
    await expect(update(editor.id, { roles: ['editor'] }, { ...editor, roles: ['admin'] })).rejects.toThrow(/own admin role/i)
    await update(editor.id, { roles: ['editor'] }, { ...start, roles: ['admin'] })
  })

  it('sanitizes permission overrides before they are stored', async () => {
    await update(editor.id, { permissionOverrides: { grant: { notAResource: { read: true } } } }, { ...start, roles: ['admin'] })
    const stored = (await engine.findByID({ collection: 'users', id: editor.id, overrideAccess: true, depth: 0 })) as { permissionOverrides?: unknown }
    expect(JSON.stringify(stored.permissionOverrides ?? {})).not.toContain('notAResource')
  })

  it('stamps the signed-in user as the author of a change', async () => {
    await update(editor.id, { displayName: 'Edie' }, { ...start, roles: ['admin'] })
    const stored = (await engine.findByID({ collection: 'users', id: editor.id, overrideAccess: true, depth: 0 })) as { updatedBy?: number }
    expect(stored.updatedBy).toBe(start.id)
  })

  it('refuses a password that breaks the password policy when a signed-in user sets it', async () => {
    await engine.updateGlobal({ slug: 'security-settings', data: { passwordMinLength: 12 } as never, overrideAccess: true })
    await expect(update(editor.id, { password: 'short-pw-1' }, { ...start, roles: ['admin'] })).rejects.toThrow(/at least 12/)
  })

  it('still lets the start login change its email and password on first login', async () => {
    expect(start.email).toBe(DEFAULT_ADMIN_EMAIL)
    expect(GOOD_PASSWORD).not.toBe(DEFAULT_ADMIN_PASSWORD)
    await update(start.id, { email: 'owner@site.test', password: GOOD_PASSWORD }, { ...start, roles: ['admin'] })
    const changed = (await engine.findByID({ collection: 'users', id: start.id, overrideAccess: true, depth: 0 })) as U
    expect(changed.email).toBe('owner@site.test')
  })
})
