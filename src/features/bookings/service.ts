import { buildEventIcs } from '@/features/editScreens/ics'
import { textToHtml } from '@/features/email/renderTemplate'
import { t } from '@/features/uiStrings/t'
import { localDateIn } from '@/features/editScreens/timeZone'
import { datesFrom, slotsForDate, type Slot } from './engine'
import { hashToken, newBookingNumber, newManageToken, type CustomerInput } from './logic'
import * as store from './store'

export type DaySlots = { date: string; slots: { start: string; local: string }[] }

const DAY_MS = 86_400_000

/** Bookable times for the next `days` days from `from`, for one type. Null when the type, or its resource, cannot take bookings. */
export async function availability(d1: store.D1, type: store.BookingType, from: string, days: number, now: Date): Promise<{ timeZone: string; days: DaySlots[] } | null> {
  if (!type.active || !type.resourceId) return null
  const resource = await store.getResource(d1, type.resourceId)
  if (!resource || !resource.active) return null
  const [rules, overrides] = await Promise.all([store.rulesFor(d1, resource.id), store.overridesFor(d1, resource.id)])
  const dates = datesFrom(from, days)
  if (dates.length === 0) return { timeZone: resource.timeZone, days: [] }
  const busy = await store.busyFor(d1, resource.id, now.getTime() - DAY_MS, now.getTime() + (type.maxAdvanceDays + 2) * DAY_MS)
  return { timeZone: resource.timeZone, days: dates.map((date) => ({ date, slots: slotsForDate(date, resource.timeZone, rules, overrides, type, busy, now).map((s: Slot) => ({ start: s.start, local: s.local })) })) }
}

export type CreateResult = { ok: true; booking: store.Booking; token: string } | { ok: false; status: number; error: string }

export const TAKEN_MESSAGE = 'That time was just taken, please pick another.'

/** Books a start time. The time must be one the engine offers right now; the browser's word is never taken. */
export async function createForType(d1: store.D1, type: store.BookingType, startIso: string, customer: CustomerInput, now: Date, amountCents?: number): Promise<CreateResult> {
  if (!type.active || !type.resourceId) return { ok: false, status: 404, error: 'This booking type is not available.' }
  const resource = await store.getResource(d1, type.resourceId)
  if (!resource || !resource.active) return { ok: false, status: 404, error: 'This booking type is not available.' }
  const startMs = Date.parse(startIso)
  if (!Number.isFinite(startMs)) return { ok: false, status: 400, error: 'Pick a time from the list.' }
  const date = localDateIn(new Date(startMs), resource.timeZone)
  const avail = await availability(d1, type, date, 1, now)
  const offered = avail?.days[0]?.slots.some((s) => Date.parse(s.start) === startMs)
  if (!offered) return { ok: false, status: 409, error: TAKEN_MESSAGE }
  const token = newManageToken()
  const booking = await store.createBooking(
    d1,
    { number: newBookingNumber(), typeId: type.id, resourceId: resource.id, startMs, endMs: startMs + type.durationMinutes * 60_000, timeZone: resource.timeZone, capacity: type.capacity, manageTokenHash: await hashToken(token), customer, amountCents: amountCents ?? type.priceCents },
    now.toISOString(),
  )
  if (!booking) return { ok: false, status: 409, error: TAKEN_MESSAGE }
  return { ok: true, booking, token }
}

/** What the customer may cancel: their own confirmed booking, before it starts. */
export function cancelError(booking: store.Booking, now: Date): string | null {
  if (booking.status === 'cancelled') return 'This booking is already cancelled.'
  if (booking.status !== 'confirmed') return 'This booking can no longer be cancelled here.'
  if (booking.startMs <= now.getTime()) return 'This booking has already started.'
  return null
}

/** Why a customer cannot move this booking, or null: confirmed, not started, and outside the type's cancel window. */
export function rescheduleError(booking: store.Booking, type: store.BookingType | null, now: Date): string | null {
  const base = cancelError(booking, now)
  if (base) return base
  if (!type || type.resourceId !== booking.resourceId) return 'This booking can no longer be moved here.'
  if (booking.startMs - now.getTime() < type.refundHours * 3_600_000) return `This booking can only be moved ${type.refundHours} hours or more before it starts.`
  return null
}

/** Moves a booking to a time the engine offers right now. The old time is released only when the new one is won. */
export async function rescheduleBooking(d1: store.D1, booking: store.Booking, type: store.BookingType, startIso: string, now: Date): Promise<{ ok: true; booking: store.Booking } | { ok: false; status: number; error: string }> {
  const error = rescheduleError(booking, type, now)
  if (error) return { ok: false, status: 409, error }
  const resource = await store.getResource(d1, booking.resourceId)
  const startMs = Date.parse(startIso)
  if (!resource || !Number.isFinite(startMs)) return { ok: false, status: 400, error: 'Pick a time from the list.' }
  const avail = await availability(d1, type, localDateIn(new Date(startMs), resource.timeZone), 1, now)
  if (!avail?.days[0]?.slots.some((s) => Date.parse(s.start) === startMs)) return { ok: false, status: 409, error: TAKEN_MESSAGE }
  if (!(await store.moveBooking(d1, booking, startMs, startMs + type.durationMinutes * 60_000, type.capacity, now.toISOString()))) return { ok: false, status: 409, error: TAKEN_MESSAGE }
  const moved = await store.getBooking(d1, booking.id)
  return moved ? { ok: true, booking: moved } : { ok: false, status: 404, error: 'Not found' }
}

const localText = (ms: number, timeZone: string, locale?: string | null): string => new Intl.DateTimeFormat(!locale || locale.toLowerCase().startsWith('en') ? 'en-AU' : locale, { dateStyle: 'full', timeStyle: 'short', timeZone }).format(new Date(ms))

/** The booking confirmation. `locale` is the customer's language; load its strings first (`loadStrings`). English without one. */
export function confirmationEmail(booking: store.Booking, typeTitle: string, origin: string, token: string, siteName: string, locale?: string | null, taxNote = ''): { subject: string; text: string; html: string } {
  const when = localText(booking.startMs, booking.timeZone, locale)
  const values = { name: booking.customerName, title: typeTitle, when, timeZone: booking.timeZone, number: booking.number, calendar: `${origin}/api/booking-ics?token=${token}`, manage: `${origin}/book/manage/${token}`, siteName }
  const text = t('email.bookingConfirmed.body', locale, values) + (taxNote ? `\n\n${taxNote}` : '')
  return { subject: t('email.bookingConfirmed.subject', locale, values), text, html: textToHtml(text) }
}

/** The reminder sent a day before. The cancel link is only in the confirmation email (only its hash is stored), so this one points back to it. */
export function reminderEmail(booking: store.Booking, typeTitle: string, siteName: string, locale?: string | null): { subject: string; text: string; html: string } {
  const when = localText(booking.startMs, booking.timeZone, locale)
  const values = { name: booking.customerName, title: typeTitle, when, timeZone: booking.timeZone, number: booking.number, siteName }
  const text = t('email.bookingReminder.body', locale, values)
  return { subject: t('email.bookingReminder.subject', locale, values), text, html: textToHtml(text) }
}

/** One calendar a staff member subscribes to: every upcoming booking of one resource. */
export function resourceCalendar(bookings: store.Booking[], typeTitles: Map<number, string>, resourceTitle: string, origin: string): string {
  const CRLF = '\r\n'
  const body: string[] = []
  for (const b of bookings) {
    const one = buildEventIcs({ uid: `booking-${b.number}@${new URL(origin).host}`, stamp: new Date(), start: new Date(b.startMs), end: new Date(b.endMs), summary: `${typeTitles.get(b.typeId) ?? 'Booking'}: ${b.customerName}`, description: [b.customerEmail, b.customerPhone, b.notes].filter(Boolean).join(' | ') || undefined, url: origin })
    const lines = one.split(CRLF)
    const a = lines.indexOf('BEGIN:VEVENT')
    const z = lines.lastIndexOf('END:VEVENT')
    if (a >= 0 && z > a) body.push(...lines.slice(a, z + 1))
  }
  const name = resourceTitle.replace(/[\r\n;,\\]/g, ' ')
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Website//Bookings//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${name}`, ...body, 'END:VCALENDAR'].join(CRLF) + CRLF
}

export function bookingIcs(booking: store.Booking, typeTitle: string, location: string, origin: string): string {
  return buildEventIcs({ uid: `booking-${booking.number}@${new URL(origin).host}`, stamp: new Date(), start: new Date(booking.startMs), end: new Date(booking.endMs), summary: typeTitle, location: location || undefined, url: origin })
}
