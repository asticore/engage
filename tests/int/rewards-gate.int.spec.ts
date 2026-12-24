// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { readRewardsSettings, rewardsOn, saveRewardsSettings, setOwnRewards } from '@/features/rewards/gate'
import { cleanRewardsSettings, DEFAULT_REWARDS_SETTINGS } from '@/features/rewards/settings'

const meta = vi.hoisted(() => ({ rows: new Map<string, string>(), broken: false }))
vi.mock('@/cms/db/connect', () => ({ resolveD1Binding: async () => ({}) }))
vi.mock('@/features/site/details', () => ({ loadSiteDetails: async () => ({ timezone: 'UTC' }) }))
vi.mock('@/features/updates/state', () => ({
  getMeta: async (_db: unknown, key: string): Promise<string | null> => {
    if (meta.broken) throw new Error('down')
    return meta.rows.get(key) ?? null
  },
  setMeta: async (_db: unknown, key: string, value: string): Promise<void> => {
    meta.rows.set(key, value)
  },
}))

const user = (over: Record<string, unknown> = {}) => ({ id: 7, roles: ['editor'], ...over })

describe('rewards gate', () => {
  beforeEach(() => {
    meta.rows.clear()
    meta.broken = false
  })

  it('is on for admins and editors by default, off for viewers, customers and nobody', async () => {
    expect(await rewardsOn(user())).toBe(true)
    expect(await rewardsOn(user({ roles: ['admin'] }))).toBe(true)
    expect(await rewardsOn(user({ roles: ['viewer'] }))).toBe(false)
    expect(await rewardsOn(user({ roles: ['customer'] }))).toBe(false)
    expect(await rewardsOn(null)).toBe(false)
  })

  it('lets a custom role decide, off until it is turned on', async () => {
    const custom = user({ customRole: 3, customRoleSlug: 'writer' })
    expect(await rewardsOn(custom)).toBe(false)
    expect(await rewardsOn(user({ customRole: 3 }))).toBe(false)
    await saveRewardsSettings({ on: true, roles: ['editor', 'writer'], board: false })
    expect(await rewardsOn(custom)).toBe(true)
  })

  it('goes off for everyone with the switch and for one person with their own choice', async () => {
    await setOwnRewards(7, false)
    expect(await rewardsOn(user())).toBe(false)
    expect(await rewardsOn(user({ id: 8 }))).toBe(true)
    await setOwnRewards(7, true)
    expect(await rewardsOn(user())).toBe(true)
    await saveRewardsSettings({ ...DEFAULT_REWARDS_SETTINGS, on: false })
    expect(await rewardsOn(user())).toBe(false)
  })

  it('is off when the setting is damaged or cannot be read', async () => {
    meta.rows.set('rewards_settings', '{oops')
    expect(await rewardsOn(user())).toBe(false)
    meta.rows.clear()
    meta.broken = true
    expect(await rewardsOn(user())).toBe(false)
  })

  it('reads a saved setting from before the team board as board off', async () => {
    meta.rows.set('rewards_settings', JSON.stringify({ on: true, roles: ['editor'] }))
    expect(await readRewardsSettings()).toEqual({ on: true, roles: ['editor'], board: false })
    expect(cleanRewardsSettings({ on: true, roles: [], board: true })).toEqual({ on: true, roles: [], board: true })
  })

  it('never keeps the customer role and refuses anything that is not a setting', () => {
    expect(cleanRewardsSettings({ on: true, roles: ['editor', 'customer', 'editor', 5, 'a b'] })).toEqual({ on: true, roles: ['editor'], board: false })
    expect(cleanRewardsSettings({ roles: ['editor'] })).toBeNull()
    expect(cleanRewardsSettings(null)).toBeNull()
  })
})
