// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

const created: Array<Record<string, unknown>> = []
let existing: unknown[] = []
let failing = false

vi.mock('@/lib/engine', () => ({
  getEngine: async () => ({
    find: async () => {
      if (failing) throw new Error('db down')
      return { docs: existing }
    },
    create: async ({ data }: { data: Record<string, unknown> }) => {
      created.push(data)
      return { id: 7, ...data }
    },
  }),
}))

import { ensureScreenTemplate, SCREEN_KINDS } from '@/features/siteTemplates/screenGate'

beforeEach(() => {
  created.length = 0
  existing = []
  failing = false
})

describe('screen gate', () => {
  it('lists the screens that exist only through a template', () => {
    expect([...SCREEN_KINDS].sort()).toEqual(['account', 'account-auth', 'cart', 'checkout', 'search-results', 'wishlist'])
  })

  it('creates an enabled starter when the site has no template of the kind', async () => {
    const result = await ensureScreenTemplate('account')
    expect(result.state).toBe('seeded')
    expect(created).toHaveLength(1)
    expect(created[0]).toMatchObject({ kind: 'account', enabled: true })
  })

  it('does nothing when a template of the kind exists, even switched off', async () => {
    existing = [{ id: 1, enabled: false }]
    expect((await ensureScreenTemplate('account-auth')).state).toBe('exists')
    expect(created).toHaveLength(0)
  })

  it('also seeds the 404 page, and refuses kinds that are not screens', async () => {
    expect((await ensureScreenTemplate('not-found')).state).toBe('seeded')
    created.length = 0
    expect((await ensureScreenTemplate('header')).state).toBe('unknown')
    expect(created).toHaveLength(0)
  })

  it('fails open on a database problem', async () => {
    failing = true
    expect((await ensureScreenTemplate('account')).state).toBe('unknown')
  })
})
