import { describe, expect, it, vi } from 'vitest'

vi.mock('@/features/email', () => ({ sendEmail: vi.fn(async () => ({ ok: true })) }))
vi.mock('@/features/members/settings', () => ({ getMemberSettings: async () => ({ billing: { dunningRetryDays: [3, 5], dunningGraceDays: 7, dunningEndAction: 'expire' } }) }))

import { sweepSubscriptionDunning, startSubscriptionDunning, clearSubscriptionDunning } from '@/features/ecommerce/subscriptions/dunning'
import type { SubEngine, SubscriptionRecord } from '@/features/ecommerce/subscriptions/records'

const DAY = 86_400_000
const mk = (rec: Partial<SubscriptionRecord>): { engine: SubEngine; rec: SubscriptionRecord } => {
  const r = { id: 1, status: 'active', customerEmail: 'a@b.c', productName: 'Box', stripeSubscriptionId: 'sub_1', ...rec } as SubscriptionRecord
  const engine = {
    find: async () => ({ docs: r.status === 'past-due' ? [r] : [] }),
    update: async ({ data }: { data: Record<string, unknown> }) => Object.assign(r, data),
  } as unknown as SubEngine
  return { engine, rec: r }
}
const settings = { dunningRetryDays: [3, 5], dunningGraceDays: 7, dunningEndAction: 'expire' } as never
const stripe = (paid: boolean) => ({
  invoices: { list: async () => ({ data: [{ id: 'in_1' }] }), pay: async () => ({ status: paid ? 'paid' : 'open' }) },
  subscriptions: { cancel: vi.fn(async () => ({})) },
})

describe('shop subscription dunning', () => {
  it('first failure starts a run and sets past-due; second only counts', async () => {
    const { engine, rec } = mk({})
    const t0 = new Date('2026-12-01T00:00:00Z')
    await startSubscriptionDunning(engine, { ...rec }, 1, settings, t0)
    expect(rec.status).toBe('past-due')
    expect(rec.dunningStartedAt).toBe(t0.toISOString())
    expect(rec.graceEndsAt).toBe(new Date(t0.getTime() + 7 * DAY).toISOString())
    const started = rec.dunningStartedAt
    await startSubscriptionDunning(engine, { ...rec }, 2, settings, new Date(t0.getTime() + DAY))
    expect(rec.dunningStartedAt).toBe(started)
  })

  it('sweep retries when due, then cancels after grace', async () => {
    const { engine, rec } = mk({})
    const t0 = new Date('2026-12-01T00:00:00Z')
    await startSubscriptionDunning(engine, { ...rec }, 1, settings, t0)
    const s = stripe(false)
    const r1 = await sweepSubscriptionDunning(engine, s as never, new Date(t0.getTime() + 3 * DAY))
    expect(r1.retried).toBe(1)
    expect(rec.dunningAttempts).toBe(2)
    const r2 = await sweepSubscriptionDunning(engine, s as never, new Date(t0.getTime() + 8 * DAY))
    expect(r2.ended).toBe(1)
    expect(rec.status).toBe('cancelled')
    expect(s.subscriptions.cancel).toHaveBeenCalledWith('sub_1')
  })

  it('payment clears the run', async () => {
    const { engine, rec } = mk({ status: 'past-due', dunningStartedAt: '2026-12-01T00:00:00Z', graceEndsAt: '2026-12-08T00:00:00Z' })
    expect(await clearSubscriptionDunning(engine, rec)).toBe(true)
    expect(rec.dunningStartedAt).toBeNull()
    expect(await clearSubscriptionDunning(engine, rec)).toBe(false)
  })
})
