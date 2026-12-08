import { describe, expect, it } from 'vitest'

import { bookingEventData } from '@/features/bookings/webhook'
import { pickEventFields } from '@/features/webhooks/events'
import { rescheduleError, resourceCalendar } from '@/features/bookings/service'
import { parseResourceInput as parseResourceInputForTest, resourceIdsForStaff } from '@/features/bookings/logic'
import { resolveAccess } from '@/features/roles/permissions'
import { answersToNotes, cleanQuestions, parseQuestions, shownTitle } from '@/features/bookings/logic'
import { HOLD_MINUTES, feedKeyFor, feedKeyOk, balanceCentsOf, depositCentsFor, holdActive, paidCentsOf, parseTypeInput, refundCentsFor, staffRefundCents } from '@/features/bookings/logic'
import { bookingPricing, onBookingPaid, refundAcross, releaseExpiredHolds, taxInside } from '@/features/bookings/payment'
import type { Booking } from '@/features/bookings/store'

const now = new Date('2026-11-17T00:00:00Z')

describe('paid booking rules', () => {
  it('refunds in full only when the cancel is early enough', () => {
    const start = now.getTime() + 48 * 3_600_000
    expect(refundCentsFor({ amountCents: 5000, refundedCents: 0, refundHours: 24, startMs: start, now })).toBe(5000)
    expect(refundCentsFor({ amountCents: 5000, refundedCents: 0, refundHours: 72, startMs: start, now })).toBe(0)
    expect(refundCentsFor({ amountCents: 5000, refundedCents: 5000, refundHours: 24, startMs: start, now })).toBe(0)
    expect(refundCentsFor({ amountCents: 0, refundedCents: 0, refundHours: 24, startMs: start, now })).toBe(0)
  })

  it('holds a time for the hold window', () => {
    expect(holdActive(now.getTime() - (HOLD_MINUTES - 1) * 60_000, now)).toBe(true)
    expect(holdActive(now.getTime() - (HOLD_MINUTES + 1) * 60_000, now)).toBe(false)
    expect(holdActive(now.getTime() - 120 * 60_000, now, 180)).toBe(true)
    expect(holdActive(now.getTime() - 120 * 60_000, now, 10)).toBe(false)
  })

  it('reads price and refund window from the type form', () => {
    const parsed = parseTypeInput({ title: 'Consult', priceCents: 8000, refundHours: 48 })
    expect(parsed.ok && parsed.value.priceCents).toBe(8000)
    expect(parsed.ok && parsed.value.refundHours).toBe(48)
    const free = parseTypeInput({ title: 'Chat' })
    expect(free.ok && free.value.priceCents).toBe(0)
    expect(free.ok && free.value.refundHours).toBe(24)
  })
})

const row = (id: number, status: string, createdAt: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  id, number: `B${id}`, type_id: 1, resource_id: 1, status, start_at: 'x', end_at: 'y', start_ms: now.getTime() + 86_400_000, end_ms: now.getTime() + 90_000_000, units: 1, time_zone: 'UTC', customer_name: 'Sam', customer_email: 's@example.com', customer_phone: '', notes: '', amount_cents: 5000, created_at: createdAt, ...extra,
})

const fakeD1 = (rows: Record<string, unknown>[], log: unknown[][]) => ({
  prepare: (sql: string) => ({
    bind: (...args: unknown[]) => ({
      all: async <T>(): Promise<{ results: T[] }> => ({ results: (sql.includes("status = 'pending_payment'") ? rows.filter((r) => r.status === 'pending_payment') : sql.includes('WHERE id = ?1') ? rows.filter((r) => r.id === args[0]) : []) as T[] }),
      run: async (): Promise<{ meta: { changes: number } }> => {
        log.push([sql, ...args])
        return { meta: { changes: sql.includes("status = 'confirmed'") || sql.includes("AND status = 'pending_payment'") ? 1 : 0 } }
      },
    }),
  }),
})

describe('paid booking flow', () => {
  it('releases only holds that ran out', async (): Promise<void> => {
    const log: unknown[][] = []
    const rows = [row(1, 'pending_payment', new Date(now.getTime() - 60 * 60_000).toISOString()), row(2, 'pending_payment', new Date(now.getTime() - 5 * 60_000).toISOString())]
    expect(await releaseExpiredHolds(fakeD1(rows, log), now)).toBe(1)
    expect(log.some((l) => l[3] === 1 || l.includes(1))).toBe(true)
  })

  it('ignores a payment with no booking id and a replay on a confirmed booking', async (): Promise<void> => {
    const engine = { findGlobal: async (): Promise<null> => null, find: async (): Promise<{ docs: never[] }> => ({ docs: [] }) }
    const d1 = fakeD1([row(5, 'confirmed', now.toISOString(), { payment_intent_id: 'pi_1' })], [])
    expect(await onBookingPaid(d1, engine, { id: 'pi_1', amount_received: 5000, metadata: {} }, 'https://x.example', now)).toBe('unknown')
    expect(await onBookingPaid(d1, engine, { id: 'pi_1', amount_received: 5000, metadata: { bookingId: '5' } }, 'https://x.example', now)).toBe('already')
  })
})

describe('staff refunds from the bookings list', () => {
  it('refunds what is left when no amount is typed', () => {
    expect(staffRefundCents({ amountCents: 5000, refundedCents: 0, requested: '' })).toEqual({ ok: true, cents: 5000 })
    expect(staffRefundCents({ amountCents: 5000, refundedCents: 1250, requested: undefined })).toEqual({ ok: true, cents: 3750 })
  })

  it('takes a typed part amount in dollars', () => {
    expect(staffRefundCents({ amountCents: 5000, refundedCents: 0, requested: '12.50' })).toEqual({ ok: true, cents: 1250 })
    expect(staffRefundCents({ amountCents: 5000, refundedCents: 0, requested: 20 })).toEqual({ ok: true, cents: 2000 })
  })

  it('refuses bad amounts, too much, and a booking with nothing left', () => {
    expect(staffRefundCents({ amountCents: 5000, refundedCents: 0, requested: 'abc' }).ok).toBe(false)
    expect(staffRefundCents({ amountCents: 5000, refundedCents: 0, requested: '0' }).ok).toBe(false)
    expect(staffRefundCents({ amountCents: 5000, refundedCents: 4000, requested: '20' }).ok).toBe(false)
    expect(staffRefundCents({ amountCents: 5000, refundedCents: 5000, requested: '' }).ok).toBe(false)
  })
})

describe('deposits and the balance', () => {
  it('charges the whole price unless the type asks for a deposit percent', () => {
    expect(depositCentsFor(10_000, 0)).toBe(10_000)
    expect(depositCentsFor(10_000, 30)).toBe(3000)
    expect(depositCentsFor(999, 50)).toBe(500)
    expect(depositCentsFor(10_000, 100)).toBe(10_000)
    expect(depositCentsFor(0, 30)).toBe(0)
  })

  it('reads the deposit percent from the type form and falls back to 0 outside 0 to 99', () => {
    const parsed = parseTypeInput({ title: 'Wedding', priceCents: 50_000, depositPercent: 25 })
    expect(parsed.ok && parsed.value.depositPercent).toBe(25)
    const chat = parseTypeInput({ title: 'Chat' })
    expect(chat.ok && chat.value.depositPercent).toBe(0)
    const big = parseTypeInput({ title: 'X', depositPercent: 500 })
    expect(big.ok && big.value.depositPercent).toBe(0)
    const top = parseTypeInput({ title: 'X', depositPercent: 99 })
    expect(top.ok && top.value.depositPercent).toBe(99)
  })

  it('works out what is paid and what is still owed', () => {
    expect(paidCentsOf({ amountCents: 5000, paidCents: 0, paymentIntentId: null })).toBe(0)
    expect(paidCentsOf({ amountCents: 5000, paidCents: 0, paymentIntentId: 'pi_old' })).toBe(5000)
    expect(paidCentsOf({ amountCents: 5000, paidCents: 1500, paymentIntentId: 'pi_1' })).toBe(1500)
    expect(balanceCentsOf({ amountCents: 5000, paidCents: 1500, paymentIntentId: 'pi_1' })).toBe(3500)
    expect(balanceCentsOf({ amountCents: 5000, paidCents: 0, paymentIntentId: 'pi_old' })).toBe(0)
    expect(balanceCentsOf({ amountCents: 5000, paidCents: 0, paymentIntentId: null })).toBe(0)
  })

  it('refunds the balance payment first and then the deposit, never more than each holds', async (): Promise<void> => {
    const refunds: { payment_intent: string; amount: number }[] = []
    const stripe = {
      paymentIntents: { retrieve: async (id: string): Promise<{ amount_received: number }> => ({ amount_received: id === 'pi_bal' ? 3500 : 1500 }) },
      refunds: {
        list: async (): Promise<{ data: { amount: number; status: string }[] }> => ({ data: [] }),
        create: async (args: { payment_intent: string; amount: number }): Promise<unknown> => {
          refunds.push(args)
          return {}
        },
      },
    }
    const sent = await refundAcross(stripe as never, { balanceIntentId: 'pi_bal', paymentIntentId: 'pi_dep' }, 4000)
    expect(sent).toBe(4000)
    expect(refunds).toEqual([{ payment_intent: 'pi_bal', amount: 3500 }, { payment_intent: 'pi_dep', amount: 500 }])
    refunds.length = 0
    expect(await refundAcross(stripe as never, { balanceIntentId: null, paymentIntentId: 'pi_dep' }, 9000)).toBe(1500)
    expect(refunds).toEqual([{ payment_intent: 'pi_dep', amount: 1500 }])
  })

  it('records the balance payment once and ignores a replay', async (): Promise<void> => {
    const engine = { findGlobal: async (): Promise<null> => null, find: async (): Promise<{ docs: never[] }> => ({ docs: [] }) }
    const rows = [row(7, 'confirmed', now.toISOString(), { payment_intent_id: 'pi_dep', paid_cents: 1500, amount_cents: 5000, balance_intent_id: null })]
    const log: unknown[][] = []
    const d1 = {
      prepare: (sql: string) => ({
        bind: (...args: unknown[]) => ({
          all: async <T>(): Promise<{ results: T[] }> => ({ results: (sql.includes('WHERE id = ?1') ? rows.filter((r) => r.id === args[0]) : []) as T[] }),
          run: async (): Promise<{ meta: { changes: number } }> => {
            log.push([sql, ...args])
            return { meta: { changes: sql.includes('balance_intent_id IS NULL') ? 1 : 0 } }
          },
        }),
      }),
    }
    const intent = { id: 'pi_bal', amount_received: 3500, metadata: { bookingId: '7', kind: 'balance' } }
    expect(await onBookingPaid(d1, engine, intent, 'https://x.example', now)).toBe('balance-paid')
    expect(log[0]?.slice(1, 4)).toEqual(['pi_bal', 5000, now.toISOString()])
    rows[0] = { ...rows[0], balance_intent_id: 'pi_bal' }
    expect(await onBookingPaid(d1, engine, intent, 'https://x.example', now)).toBe('already')
  })
})

describe('tax on paid bookings', () => {
  const engineWith = (tax: Record<string, unknown>) => ({
    findGlobal: async () => ({ tax }),
    find: async () => ({ docs: [] as unknown[] }),
    findByID: async (): Promise<null> => null,
  })
  it('keeps the price when prices include tax and finds the tax inside', async () => {
    const engine = engineWith({ pricesIncludeTax: true, storeRatePct: 10 }) as never
    expect(await bookingPricing(engine, 11_000)).toEqual({ amountCents: 11_000, taxCents: 1000 })
    expect(await taxInside(engine, 11_000)).toBe(1000)
  })
  it('adds the tax when prices exclude it', async () => {
    const engine = engineWith({ pricesIncludeTax: false, storeRatePct: 10 }) as never
    expect(await bookingPricing(engine, 10_000)).toEqual({ amountCents: 11_000, taxCents: 1000 })
  })
  it('charges no tax when tax is off or the booking is free', async () => {
    expect(await bookingPricing(engineWith({ enabled: false }) as never, 10_000)).toEqual({ amountCents: 10_000, taxCents: 0 })
    expect(await bookingPricing(engineWith({}) as never, 0)).toEqual({ amountCents: 0, taxCents: 0 })
  })
})

describe('resource calendar feed', () => {
  it('derives a stable key per resource and checks it', async () => {
    const a = await feedKeyFor('secret', 1)
    expect(a).toMatch(/^[a-f0-9]{32}$/)
    expect(await feedKeyFor('secret', 2)).not.toBe(a)
    expect(await feedKeyOk('secret', 1, a)).toBe(true)
    expect(await feedKeyOk('secret', 2, a)).toBe(false)
    expect(await feedKeyOk('other', 1, a)).toBe(false)
    expect(await feedKeyFor('', 1)).toBe('')
    expect(await feedKeyOk('', 1, '')).toBe(false)
  })
  it('lists each booking as one event', () => {
    const b = { number: 'B1', typeId: 7, startMs: Date.UTC(2026, 11, 1, 1), endMs: Date.UTC(2026, 11, 1, 2), customerName: 'Sam', customerEmail: 's@x.example', customerPhone: '', notes: '' } as never
    const ics = resourceCalendar([b], new Map([[7, 'Cut']]), 'Alex', 'https://x.example')
    expect(ics).toContain('X-WR-CALNAME:Alex')
    expect(ics).toContain('SUMMARY:Cut: Sam')
    expect(ics.match(/BEGIN:VEVENT/g)?.length).toBe(1)
  })
})

describe('customer reschedule rules', () => {
  const type = { resourceId: 3, refundHours: 24 } as never
  const booking = (hoursAway: number, status = 'confirmed', resourceId = 3) => ({ status, resourceId, startMs: now.getTime() + hoursAway * 3_600_000 }) as never
  it('allows a confirmed booking outside the cancel window', () => {
    expect(rescheduleError(booking(48), type, now)).toBeNull()
  })
  it('refuses inside the window, after it started, when not confirmed, or on another resource', () => {
    expect(rescheduleError(booking(2), type, now)).toMatch(/24 hours/)
    expect(rescheduleError(booking(-1), type, now)).not.toBeNull()
    expect(rescheduleError(booking(48, 'pending_payment'), type, now)).not.toBeNull()
    expect(rescheduleError(booking(48, 'confirmed', 9), type, now)).not.toBeNull()
    expect(rescheduleError(booking(48), null, now)).not.toBeNull()
  })
})

describe('booking webhooks', () => {
  it('sends only the allowed booking fields', () => {
    const b = { id: 4, number: 'B4', typeId: 2, status: 'cancelled', startAt: 'a', endAt: 'b', customerName: 'Sam', customerEmail: 's@x.example', customerPhone: '0400', notes: 'private', amountCents: 5000, manageTokenHash: 'h' } as never
    const sent = pickEventFields('booking.cancelled', bookingEventData(b, 'Cut'))
    expect(sent).toMatchObject({ id: 4, number: 'B4', typeTitle: 'Cut', status: 'cancelled', customerEmail: 's@x.example', amount: 5000 })
    expect(sent).not.toHaveProperty('notes')
    expect(sent).not.toHaveProperty('customerPhone')
    expect(sent).not.toHaveProperty('manageTokenHash')
  })
})

describe('booking questions and privacy', () => {
  it('parses questions, marks required ones and caps the list', () => {
    expect(parseQuestions('*Allergies?\n\n  Who referred you  \n')).toEqual([{ required: true, label: 'Allergies?' }, { required: false, label: 'Who referred you' }])
    expect(parseQuestions(Array.from({ length: 12 }, (_, i) => `Q${i}`).join('\n'))).toHaveLength(8)
    expect(parseQuestions(42)).toEqual([])
    expect(cleanQuestions('* Allergies?\nWho referred you')).toBe('*Allergies?\nWho referred you')
  })
  it('turns answers into notes and refuses a missing required answer', () => {
    const qs = parseQuestions('*Allergies?\nWho referred you')
    expect(answersToNotes(qs, ['Nuts', ''], 'Hello')).toEqual({ ok: true, notes: 'Hello\nAllergies?: Nuts' })
    expect(answersToNotes(qs, ['  ', 'Sam'], '')).toEqual({ ok: false, error: 'Please answer: Allergies?' })
    expect(answersToNotes([], undefined, 'Just notes')).toEqual({ ok: true, notes: 'Just notes' })
  })
  it('hides the type name only when privacy is on', () => {
    expect(shownTitle({ title: 'Therapy', privateDetails: true }, 'Your booking')).toBe('Your booking')
    expect(shownTitle({ title: 'Therapy', privateDetails: false }, 'Your booking')).toBe('Therapy')
    expect(shownTitle(null, 'Your booking')).toBe('Your booking')
  })
  it('keeps the new type settings when parsing', () => {
    const parsed = parseTypeInput({ title: 'X', questions: '*A\nB', privateDetails: true })
    expect(parsed.ok && parsed.value.questions).toBe('*A\nB')
    expect(parsed.ok && parsed.value.privateDetails).toBe(true)
    const plain = parseTypeInput({ title: 'X' })
    expect(plain.ok && plain.value.privateDetails).toBe(false)
  })
})

describe('staff linked to bookings people or places', () => {
  const resources = [{ id: 1, staffEmail: 'Alex@Shop.Example' }, { id: 2, staffEmail: '' }, { id: 3, staffEmail: 'alex@shop.example' }, { id: 4, staffEmail: 'sam@shop.example' }]
  it('finds the resources linked to a login email, ignoring case', () => {
    expect(resourceIdsForStaff(resources, ' ALEX@shop.example ')).toEqual([1, 3])
    expect(resourceIdsForStaff(resources, 'nobody@shop.example')).toEqual([])
    expect(resourceIdsForStaff(resources, '')).toEqual([])
    expect(resourceIdsForStaff(resources, undefined)).toEqual([])
  })
  it('keeps the saved link when the email is not sent and checks it when sent', () => {
    const none = parseTypeInput({ title: 'X' })
    expect(none.ok).toBe(true)
    const keep = (parseResourceInputForTest({ title: 'A' }) as { ok: true; value: { staffEmail?: string } })
    expect(keep.value.staffEmail).toBeUndefined()
    const set = parseResourceInputForTest({ title: 'A', staffEmail: ' Alex@Shop.Example ' }) as { ok: true; value: { staffEmail?: string } }
    expect(set.value.staffEmail).toBe('alex@shop.example')
    expect(parseResourceInputForTest({ title: 'A', staffEmail: '' })).toMatchObject({ ok: true, value: { staffEmail: '' } })
    expect(parseResourceInputForTest({ title: 'A', staffEmail: 'not an email' })).toMatchObject({ ok: false })
  })
  it('gives the bookings permission to admins and to nobody by default', () => {
    expect(resolveAccess({ roles: ['admin'] } as never, 'bookings', 'read')).toBe('all')
    expect(resolveAccess({ roles: ['editor'] } as never, 'bookings', 'read')).toBe(false)
    expect(resolveAccess({ roles: ['viewer'] } as never, 'bookings', 'update')).toBe(false)
  })
})
