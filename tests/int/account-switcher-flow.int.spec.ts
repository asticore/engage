// Server flow of switchTo (18h2): parks the account being left, drops a revoked target, refuses an admin target.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const jar = new Map<string, string>()
vi.mock('next/headers', (): unknown => ({
  cookies: async (): Promise<unknown> => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) as string } : undefined),
    set: (name: string, value: string): void => void jar.set(name, value),
    delete: (name: string): void => void jar.delete(name),
  }),
}))
vi.mock('@/features/security', () => ({ SESSION_COOKIE: 'eg_session', loginProtectionAuth: (): { tokenExpiration: number } => ({ tokenExpiration: 3600 }) }))

import { OTHER_SESSIONS_COOKIE, packOtherSessions, unpackOtherSessions } from '@/features/accounts/otherSessions'
import { switchTo } from '@/features/accounts/switcher'

const SECRET = 'switcher-flow-secret'
const token = (usid: string): string => `h.${Buffer.from(JSON.stringify({ usid })).toString('base64url')}.s`

type Owner = { id: number; email: string; roles: string[] }
const engineFor = (owners: Record<string, Owner>) =>
  ({
    auth: async ({ headers }: { headers: Headers }) => {
      const t = /eg_session=([^;]+)/.exec(headers.get('cookie') ?? '')?.[1] ?? ''
      return { user: owners[t] ?? null }
    },
  }) as never

const A = token('a')
const B = token('b')
const ADMIN = token('adm')
const stored = (): string[] => unpackOtherSessions(jar.get(OTHER_SESSIONS_COOKIE), SECRET)

beforeEach(() => {
  jar.clear()
  process.env.ENGAGE_SECRET = SECRET
})

describe('switchTo', () => {
  it('makes the target active and parks the account being left', async () => {
    jar.set(OTHER_SESSIONS_COOKIE, packOtherSessions([B], SECRET))
    const engine = engineFor({ [A]: { id: 1, email: 'a@x.test', roles: ['customer'] }, [B]: { id: 2, email: 'b@x.test', roles: ['customer'] } })
    const r = await switchTo(engine, A, 'b')
    expect(r).toEqual({ ok: true, token: B })
    expect(stored()).toEqual([A])
  })

  it('drops a revoked target and does not switch', async () => {
    jar.set(OTHER_SESSIONS_COOKIE, packOtherSessions([B], SECRET))
    const r = await switchTo(engineFor({ [A]: { id: 1, email: 'a@x.test', roles: [] } }), A, 'b')
    expect(r.ok).toBe(false)
    expect(stored()).toEqual([])
  })

  it('refuses an admin target', async () => {
    jar.set(OTHER_SESSIONS_COOKIE, packOtherSessions([ADMIN], SECRET))
    const r = await switchTo(engineFor({ [ADMIN]: { id: 9, email: 'adm@x.test', roles: ['admin'] } }), A, 'adm')
    expect(r.ok).toBe(false)
    expect(stored()).toEqual([])
  })

  it('does not park an admin session that is being left', async () => {
    jar.set(OTHER_SESSIONS_COOKIE, packOtherSessions([B], SECRET))
    const engine = engineFor({ [ADMIN]: { id: 9, email: 'adm@x.test', roles: ['admin'] }, [B]: { id: 2, email: 'b@x.test', roles: [] } })
    expect(await switchTo(engine, ADMIN, 'b')).toEqual({ ok: true, token: B })
    expect(stored()).toEqual([])
  })

  it('says so when the target is not parked here', async () => {
    const r = await switchTo(engineFor({}), A, 'nope')
    expect(r.ok).toBe(false)
  })
})
