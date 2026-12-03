import { beforeEach, describe, expect, it, vi } from 'vitest'

let stamps: Record<string, Record<string, unknown>> = {}
const all = vi.fn(async (q: { queryChunks?: unknown[] } | string) => {
  const text = JSON.stringify(q)
  const table = text.includes('eg_ad_placements') ? 'eg_ad_placements' : 'eg_ad_units'
  return [stamps[table]]
})
vi.mock('@/cms/db/connect', () => ({ getDb: async () => ({ all }) }))
vi.mock('react', async (orig) => ({ ...(await orig<typeof import('react')>()), cache: <T,>(fn: T) => fn }))

import { memoByTableStamp, resetTableStampMemo } from '@/features/speed/tableStamp'

describe('memoByTableStamp', () => {
  beforeEach(() => {
    resetTableStampMemo()
    stamps = { eg_ad_units: { n: 1, u: 'a', i: 1 }, eg_ad_placements: { n: 0, u: '', i: 0 } }
  })
  it('loads once while the stamp is unchanged and hands out copies', async () => {
    const load = vi.fn(async () => ({ docs: [1] }))
    const first = await memoByTableStamp('k', load)
    first.docs.push(2)
    const second = await memoByTableStamp('k', load)
    expect(load).toHaveBeenCalledTimes(1)
    expect(second.docs).toEqual([1])
  })
  it('loads again after a change in either table', async () => {
    const load = vi.fn(async () => 1)
    await memoByTableStamp('k', load)
    stamps.eg_ad_placements = { n: 1, u: 'b', i: 1 }
    await memoByTableStamp('k', load)
    expect(load).toHaveBeenCalledTimes(2)
  })
  it('keeps nothing when the stamp cannot be read', async () => {
    all.mockRejectedValueOnce(new Error('d1 down'))
    const load = vi.fn(async () => 1)
    await memoByTableStamp('k', load)
    await memoByTableStamp('k', load)
    expect(load).toHaveBeenCalledTimes(2)
  })
})
