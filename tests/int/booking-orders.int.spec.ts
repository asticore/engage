import { describe, expect, it } from 'vitest'

import { bookingOrderLine, createOrderForBooking, orderAmountFor, syncOrderPaid, syncOrderRefund } from '@/features/bookings/orderLink'
import { bookingOfOrder } from '@/features/bookings/orderBadge'
import type { Booking } from '@/features/bookings/store'

const booking = (over: Partial<Booking> = {}): Booking => ({
  id: 7, number: 'BK-7', typeId: 2, resourceId: 3, status: 'confirmed', startAt: '2027-01-02T10:00', endAt: '2027-01-02T11:00', startMs: 1, endMs: 2, units: 2, timeZone: 'Australia/Sydney',
  customerName: 'Sam Smith', customerEmail: ' Sam@Example.com ', customerPhone: '', notes: '', cancelledAt: null, amountCents: 10000, paymentIntentId: 'pi_1', paidAt: null,
  refundedCents: 0, paidCents: 10000, balanceIntentId: null, orderId: null, createdAtMs: 0, ...over,
})

function fakes(changes = 1) {
  const created: Record<string, unknown>[] = []
  const updated: Record<string, unknown>[] = []
  const engine = {
    create: async (a: unknown) => { created.push(a as Record<string, unknown>); return { id: 41 } },
    update: async (a: unknown) => { updated.push(a as Record<string, unknown>); return {} },
  }
  const sqls: string[] = []
  const d1 = { prepare: (q: string) => ({ bind: () => ({ run: async () => { sqls.push(q); return { meta: { changes } } }, first: async (): Promise<null> => null, all: async (): Promise<{ results: unknown[] }> => ({ results: [] as unknown[] }) }) }) }
  return { created, updated, engine, d1: d1 as never, sqls }
}

describe('a booking is an order', () => {
  it('builds one order line with the booking details and no product', () => {
    const line = bookingOrderLine(booking(), 'Haircut', 909)
    expect(line).toMatchObject({ productId: 0, name: 'Haircut (BK-7)', quantity: 2, unitCents: 5000, lineCents: 10000, taxCents: 909 })
    expect((line.booking as { id: number }).id).toBe(7)
  })

  it('shows the deposit as paid until the balance arrives, never more than the price', () => {
    expect(orderAmountFor({ amountCents: 10000, paidCents: 2500 })).toBe(2500)
    expect(orderAmountFor({ amountCents: 10000, paidCents: 12000 })).toBe(10000)
  })

  it('creates a processing order and links it', async () => {
    const f = fakes()
    const id = await createOrderForBooking(f.d1, f.engine as never, booking(), 'Haircut', { taxCents: 0, currency: 'aud' })
    expect(id).toBe(41)
    const data = (f.created[0] as { data: Record<string, unknown> }).data
    expect(data).toMatchObject({ status: 'processing', amount: 10000, currency: 'AUD', customerEmail: 'sam@example.com', items: [] })
    expect(f.sqls[0]).toContain('SET order_id')
  })

  it('makes no second order for a booking that has one, or for a free booking', async () => {
    const f = fakes()
    expect(await createOrderForBooking(f.d1, f.engine as never, booking({ orderId: 9 }), 'x', { taxCents: 0, currency: 'AUD' })).toBe(9)
    expect(await createOrderForBooking(f.d1, f.engine as never, booking({ amountCents: 0 }), 'x', { taxCents: 0, currency: 'AUD' })).toBeNull()
    expect(f.created).toHaveLength(0)
  })

  it('notes the balance due on a deposit order', async () => {
    const f = fakes()
    await createOrderForBooking(f.d1, f.engine as never, booking({ paidCents: 2500 }), 'x', { taxCents: 0, currency: 'AUD' })
    const data = (f.created[0] as { data: { amount: number; customerNote: string } }).data
    expect(data.amount).toBe(2500)
    expect(data.customerNote).toContain('balance due 75')
  })

  it('never throws when the order cannot be made', async () => {
    const f = fakes()
    const engine = { create: async () => { throw new Error('boom') }, update: async () => { throw new Error('boom') } }
    expect(await createOrderForBooking(f.d1, engine as never, booking(), 'x', { taxCents: 0, currency: 'AUD' })).toBeNull()
    await expect(syncOrderPaid(engine as never, booking({ orderId: 1 }))).resolves.toBeUndefined()
    await expect(syncOrderRefund(engine as never, booking({ orderId: 1 }), 100)).resolves.toBeUndefined()
  })

  it('updates the order for the balance and for refunds', async () => {
    const f = fakes()
    await syncOrderPaid(f.engine as never, booking({ orderId: 41 }))
    await syncOrderRefund(f.engine as never, booking({ orderId: 41 }), 4000)
    await syncOrderRefund(f.engine as never, booking({ orderId: 41 }), 10000)
    await syncOrderRefund(f.engine as never, booking({ orderId: null }), 10000)
    expect(f.updated).toHaveLength(3)
    expect((f.updated[0] as { data: { amount: number } }).data.amount).toBe(10000)
    expect((f.updated[1] as { data: Record<string, unknown> }).data).toEqual({ refundedTotal: 4000 })
    expect((f.updated[2] as { data: Record<string, unknown> }).data).toEqual({ refundedTotal: 10000, status: 'refunded' })
  })

  it('reads the booking back from the order lines for the badge', () => {
    const line = bookingOrderLine(booking(), 'Haircut', 0)
    expect(bookingOfOrder([{ productId: 5 }, line])).toEqual({ id: 7, number: 'BK-7', startAt: '2027-01-02T10:00' })
    expect(bookingOfOrder([{ productId: 5 }])).toBeNull()
    expect(bookingOfOrder(undefined)).toBeNull()
  })
})
