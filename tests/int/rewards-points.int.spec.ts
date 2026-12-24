// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { award, giveAwards } from '@/features/rewards/award'
import { contentAward, contentKey, rewardAfterChange } from '@/features/rewards/contentHook'
import { rewardsOn } from '@/features/rewards/gate'
import { recordReward } from '@/features/rewards/store'

const jobs = vi.hoisted(() => ({ pending: [] as Promise<unknown>[] }))

vi.mock('@/features/webhooks/after', () => ({
  after: (job: Promise<unknown>) => {
    jobs.pending.push(job)
  },
}))
vi.mock('@/cms/db/connect', () => ({ resolveD1Binding: async () => ({}) }))
vi.mock('@/features/rewards/breaks', () => ({ siteToday: async () => '2026-12-24' }))
vi.mock('@/features/rewards/gate', () => ({
  rewardsOn: vi.fn(async () => true),
  readRewardsSettings: vi.fn(async () => ({ on: true, roles: [] })),
}))
vi.mock('@/features/rewards/streakStore', () => ({ streakNow: vi.fn(async () => ({ streak: { weeks: 1, longest: 1, status: 'done', pauseFree: true }, week: '2026-12-21' })) }))
vi.mock('@/features/rewards/store', () => ({ recordReward: vi.fn(async () => ({ recorded: true, points: 0 })), totalPoints: vi.fn(async () => 0) }))

const settle = async (): Promise<void> => {
  await Promise.all(jobs.pending.splice(0))
}

const BLOCK = { type: 'text', text: 'Hello' }
const admin = { id: 1, roles: ['admin'] }

describe('contentAward', () => {
  it('gives a publish award for the first publish of a page or post', () => {
    expect(contentAward('pages', { _status: 'published', blocks: [BLOCK] }, { _status: 'draft', blocks: [BLOCK] })).toBe('page.publish')
    expect(contentAward('posts', { _status: 'published', content: 'Hi' }, { _status: 'draft' })).toBe('post.publish')
  })

  it('gives an update award for a real change to a published page', () => {
    expect(contentAward('pages', { _status: 'published', blocks: [{ ...BLOCK, text: 'New' }] }, { _status: 'published', blocks: [BLOCK] })).toBe('page.update')
  })

  it('gives nothing for a save with no change', () => {
    expect(contentAward('pages', { _status: 'published', blocks: [BLOCK] }, { _status: 'published', blocks: [{ ...BLOCK }] })).toBeNull()
  })

  it('gives nothing when only bookkeeping changed', () => {
    const doc = { _status: 'published', blocks: [BLOCK], updatedAt: '2026-12-24T10:00:00.000Z', lastEditedBy: 2 }
    const previous = { _status: 'published', blocks: [BLOCK], updatedAt: '2026-12-23T10:00:00.000Z', lastEditedBy: 1 }
    expect(contentAward('pages', doc, previous)).toBeNull()
  })

  it('gives nothing for a draft', () => {
    expect(contentAward('pages', { _status: 'draft', blocks: [BLOCK] }, null)).toBeNull()
  })

  it('gives nothing for an empty page', () => {
    expect(contentAward('pages', { _status: 'published', blocks: [] }, { _status: 'draft' })).toBeNull()
  })

  it('gives nothing for editing a product that is already published, and product.add for a new one', () => {
    expect(contentAward('products', { _status: 'published', name: 'Tee', price: 6 }, { _status: 'published', name: 'Tee', price: 5 })).toBeNull()
    expect(contentAward('products', { _status: 'published', name: 'Tee' }, null)).toBe('product.add')
  })

  it('gives the answer award when a review goes from pending to approved', () => {
    expect(contentAward('product-reviews', { status: 'approved' }, { status: 'pending' })).toBe('review.answer')
    expect(contentAward('product-reviews', { status: 'approved' }, { status: 'approved' })).toBeNull()
  })

  it('gives alt.fix when a picture with no alt text gets some, and nothing for a new or changed one', () => {
    expect(contentAward('media', { alt: 'A red bike' }, { id: 3, alt: '' })).toBe('alt.fix')
    expect(contentAward('media', { alt: '   ' }, { id: 3, alt: '' })).toBeNull()
    expect(contentAward('media', { alt: 'New' }, { id: 3, alt: 'Old' })).toBeNull()
    expect(contentAward('media', { alt: 'A red bike' }, null)).toBeNull()
  })
})

describe('contentKey', () => {
  it('ignores ids, key order and empty values', () => {
    expect(contentKey({ title: 'Hi', body: '', id: 4, sub: { b: 2, a: 1 } })).toBe(contentKey({ sub: { a: 1, b: 2 }, title: 'Hi', id: 9 }))
  })

  it('ignores the ids of blocks', () => {
    expect(contentKey({ blocks: [{ id: 'a1', type: 'text', text: 'Hi' }] })).toBe(contentKey({ blocks: [{ id: 'zz', type: 'text', text: 'Hi' }] }))
  })

  it('tells a real change apart', () => {
    expect(contentKey({ blocks: [{ type: 'text', text: 'Hi' }] })).not.toBe(contentKey({ blocks: [{ type: 'text', text: 'Hello' }] }))
  })
})

describe('rewardAfterChange hook', () => {
  const hook = rewardAfterChange('pages')

  beforeEach(() => {
    jobs.pending.length = 0
    vi.mocked(recordReward).mockClear()
  })

  it('records a publish by a signed-in person once for the page', async () => {
    const doc = { id: 5, _status: 'published', blocks: [BLOCK] }
    const req = { rewardable: true, user: admin, engine: { findByID: vi.fn() } }
    expect(await hook({ doc, previousDoc: { _status: 'draft' }, req } as never)).toBe(doc)
    await settle()
    expect(recordReward).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ userId: 1, action: 'page.publish', itemId: 'pages:5', points: 20, day: '2026-12-24', once: 'item' }))
  })

  it('gives nothing for a page that still holds exactly its template', async () => {
    const engine = { findByID: vi.fn(async () => ({ blocks: [BLOCK] })) }
    const doc = { id: 5, _status: 'published', template: 3, blocks: [BLOCK] }
    await hook({ doc, previousDoc: { _status: 'draft' }, req: { rewardable: true, user: admin, engine } } as never)
    await settle()
    expect(engine.findByID).toHaveBeenCalledWith(expect.objectContaining({ collection: 'page-templates', id: 3 }))
    expect(recordReward).not.toHaveBeenCalled()
  })

  it('gives the award for a page changed from its template', async () => {
    const engine = { findByID: vi.fn(async () => ({ blocks: [BLOCK] })) }
    const doc = { id: 5, _status: 'published', template: 3, blocks: [{ ...BLOCK, text: 'Mine' }] }
    await hook({ doc, previousDoc: { _status: 'draft' }, req: { rewardable: true, user: admin, engine } } as never)
    await settle()
    expect(recordReward).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'page.publish', itemId: 'pages:5' }))
  })

  it('does nothing without the rewardable mark', async () => {
    const doc = { id: 5, _status: 'published', blocks: [BLOCK] }
    await hook({ doc, previousDoc: { _status: 'draft' }, req: { user: admin, engine: { findByID: vi.fn() } } } as never)
    expect(jobs.pending).toHaveLength(0)
    expect(recordReward).not.toHaveBeenCalled()
  })
})

describe('giveAwards and award', () => {
  beforeEach(() => {
    jobs.pending.length = 0
    vi.mocked(recordReward).mockClear()
    vi.mocked(rewardsOn).mockClear()
  })

  it('does nothing when the game layer is off for the person', async () => {
    vi.mocked(rewardsOn).mockResolvedValueOnce(false)
    await giveAwards(admin, [{ action: 'page.publish', itemId: 'pages:5' }])
    expect(recordReward).not.toHaveBeenCalled()
  })

  it('records each award with the points and limits of its rule', async () => {
    await giveAwards(admin, [
      { action: 'automation.run', itemId: 'automation-runs:4' },
      { action: 'sale.first', itemId: 'orders:1' },
    ])
    expect(recordReward).toHaveBeenNthCalledWith(1, expect.anything(), expect.objectContaining({ userId: 1, action: 'automation.run', points: 1, dailyCap: 10 }))
    expect(recordReward).toHaveBeenNthCalledWith(2, expect.anything(), expect.objectContaining({ userId: 1, action: 'sale.first', points: 100, once: true }))
  })

  it('a failing award never throws out of award()', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.mocked(recordReward).mockRejectedValueOnce(new Error('database is down'))
    expect(() => award(admin, { action: 'page.publish', itemId: 'pages:5' })).not.toThrow()
    await expect(settle()).resolves.toBeUndefined()
    expect(log).toHaveBeenCalledWith('points could not be recorded', expect.any(Error))
    log.mockRestore()
  })
})
