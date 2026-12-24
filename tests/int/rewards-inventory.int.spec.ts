// @vitest-environment node
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/features/rewards/store', () => ({ totalPoints: async () => 500 }))

import { addPause, grantUnlock, readInventory, spendPauses } from '@/features/rewards/inventory'
import { buyItem, wearItem } from '@/features/rewards/shop'

describe('rewards inventory', () => {
  let db: D1Database

  beforeEach(() => {
    const raw = new DatabaseSync(':memory:')
    const statement = (query: string, args: unknown[]) => ({
      first: async () => raw.prepare(query).get(...(args as never[])) ?? null,
      run: async () => ({ meta: { changes: Number(raw.prepare(query).run(...(args as never[])).changes) } }),
    })
    db = {
      exec: async (q: string) => raw.exec(q),
      prepare: (query: string) => ({ bind: (...args: unknown[]) => statement(query, args) }),
    } as unknown as D1Database
  })

  it('sells only what the person can pay for, once', async () => {
    expect((await buyItem(db, 1, 'theme:ocean'))?.spent).toBe(300)
    expect(await buyItem(db, 1, 'theme:ocean')).toBeNull()
    expect(await buyItem(db, 1, 'frame:gold')).toBeNull()
    expect(await buyItem(db, 1, 'nope')).toBeNull()
    expect((await buyItem(db, 1, 'pause'))?.pauses).toBe(1)
  })

  it('wears only owned items', async () => {
    expect(await wearItem(db, 1, 'theme', 'neon')).toBeNull()
    expect(await grantUnlock(db, 1, 'theme:neon')).toBe(true)
    expect(await grantUnlock(db, 1, 'theme:neon')).toBe(false)
    expect((await wearItem(db, 1, 'theme', 'neon'))?.theme).toBe('neon')
  })

  it('takes one pause for a week, only once', async () => {
    await addPause(db, 1, 2)
    await spendPauses(db, 1, ['2026-03-09'])
    await spendPauses(db, 1, ['2026-03-09'])
    expect(await readInventory(db, 1)).toMatchObject({ pauses: 1, covered: ['2026-03-09'] })
  })
})
