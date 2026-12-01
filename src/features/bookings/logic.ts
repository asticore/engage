/** Input rules for bookings: pure, shared by the admin and public routes. */
import { minutesOf, type Override, type Rule, type TypeRules } from './engine'
import { parseIsoDate } from '@/features/editScreens/timeZone'

const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const int = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = Math.floor(Number(v))
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback
}

export const slugOf = (input: string): string => input.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80)

export type TypeInput = { title: string; slug: string; description: string; resourceId: number | null; locationText: string; active: boolean; priceCents: number; refundHours: number; holdMinutes: number; depositPercent: number; questions: string; privateDetails: boolean } & TypeRules

export type Question = { label: string; required: boolean }

/** The questions asked when booking: one per line, a leading * makes it required. At most 8, 200 characters each. Returns the cleaned text. */
export function cleanQuestions(raw: unknown): string {
  return parseQuestions(raw).map((q) => `${q.required ? '*' : ''}${q.label}`).join('\n')
}

export function parseQuestions(raw: unknown): Question[] {
  if (typeof raw !== 'string') return []
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 8)
    .map((line) => ({ required: line.startsWith('*'), label: line.replace(/^\*+\s*/, '').slice(0, 200) }))
    .filter((q) => q.label)
}

/** Checks the customer's answers (in question order) and returns the notes text to store with the booking: each answer on its own line after any notes. */
export function answersToNotes(questions: Question[], answers: unknown, notes: string): { ok: true; notes: string } | { ok: false; error: string } {
  const given = Array.isArray(answers) ? answers : []
  const lines: string[] = []
  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i]
    const answer = typeof given[i] === 'string' ? given[i].trim().slice(0, 500) : ''
    if (!answer && q.required) return { ok: false, error: `Please answer: ${q.label}` }
    if (answer) lines.push(`${q.label}: ${answer}`)
  }
  return { ok: true, notes: [notes, ...lines].filter(Boolean).join('\n').slice(0, 4000) }
}

/** The title shown in emails, calendar feeds and webhooks: the type's own, or a plain fallback when the type hides its details. */
export const shownTitle = (type: { title: string; privateDetails: boolean } | null | undefined, fallback: string): string => (type ? (type.privateDetails ? fallback : type.title) : fallback)

export function parseTypeInput(raw: unknown): { ok: true; value: TypeInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Send the booking type details.' }
  const r = raw as Record<string, unknown>
  const title = text(r.title, 120)
  if (!title) return { ok: false, error: 'Give the booking type a name.' }
  const slug = slugOf(text(r.slug, 80) || title)
  if (!slug) return { ok: false, error: 'The name needs letters or digits to make an address from.' }
  const resource = Number(r.resourceId)
  return {
    ok: true,
    value: {
      title,
      slug,
      description: text(r.description, 2000),
      resourceId: Number.isInteger(resource) && resource > 0 ? resource : null,
      locationText: text(r.locationText, 300),
      active: r.active !== false,
      priceCents: int(r.priceCents, 0, 10_000_000, 0),
      refundHours: int(r.refundHours, 0, 24 * 365, 24),
      depositPercent: int(r.depositPercent, 0, 99, 0),
      holdMinutes: int(r.holdMinutes, HOLD_MINUTES, 1440, HOLD_MINUTES),
      questions: cleanQuestions(r.questions),
      privateDetails: r.privateDetails === true,
      durationMinutes: int(r.durationMinutes, 5, 1440, 30),
      stepMinutes: int(r.stepMinutes, 5, 1440, 30),
      bufferBeforeMinutes: int(r.bufferBeforeMinutes, 0, 600, 0),
      bufferAfterMinutes: int(r.bufferAfterMinutes, 0, 600, 0),
      minNoticeMinutes: int(r.minNoticeMinutes, 0, 60 * 24 * 90, 60),
      maxAdvanceDays: int(r.maxAdvanceDays, 1, 365, 60),
      capacity: int(r.capacity, 1, 100, 1),
    },
  }
}

export function parseRules(raw: unknown): { ok: true; rules: Rule[] } | { ok: false; error: string } {
  const rows = Array.isArray(raw) ? raw : []
  const rules: Rule[] = []
  for (const row of rows.slice(0, 50)) {
    const r = (row ?? {}) as Record<string, unknown>
    const weekday = Number(r.weekday)
    const a = minutesOf(r.start)
    const b = minutesOf(r.end)
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return { ok: false, error: 'Each opening time needs a day of the week.' }
    if (a === null || b === null || b <= a) return { ok: false, error: 'Each opening time needs a start before its end, like 09:00 to 17:00.' }
    rules.push({ weekday, start: String(r.start).trim(), end: String(r.end).trim() })
  }
  return { ok: true, rules }
}

export function parseOverride(raw: unknown): { ok: true; value: Override & { note: string } } | { ok: false; error: string } {
  const r = (raw ?? {}) as Record<string, unknown>
  if (!parseIsoDate(r.date)) return { ok: false, error: 'Pick a real date.' }
  const kind = r.kind === 'open' ? 'open' : 'closed'
  const start = text(r.start, 5)
  const end = text(r.end, 5)
  const timed = Boolean(start || end)
  if (timed && (minutesOf(start) === null || minutesOf(end) === null || (minutesOf(end) as number) <= (minutesOf(start) as number))) return { ok: false, error: 'Give a start before the end, like 12:00 to 13:00, or leave both blank.' }
  if (kind === 'open' && !timed) return { ok: false, error: 'An extra open day needs a start and an end time.' }
  return { ok: true, value: { date: String(r.date).trim(), kind, start: timed ? start : null, end: timed ? end : null, note: text(r.note, 200) } }
}

export type CustomerInput = { name: string; email: string; phone: string; notes: string }

export function parseCustomer(raw: unknown): { ok: true; value: CustomerInput } | { ok: false; error: string } {
  const r = (raw ?? {}) as Record<string, unknown>
  const name = text(r.name, 120)
  const email = text(r.email, 200).toLowerCase()
  if (!name) return { ok: false, error: 'Enter your name.' }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Enter a valid email address.' }
  return { ok: true, value: { name, email, phone: text(r.phone, 40), notes: text(r.notes, 1000) } }
}

export const BOOKING_STATUSES = ['pending_payment', 'confirmed', 'completed', 'no_show', 'cancelled'] as const
export type BookingStatus = (typeof BOOKING_STATUSES)[number]
export const isBookingStatus = (v: unknown): v is BookingStatus => typeof v === 'string' && (BOOKING_STATUSES as readonly string[]).includes(v)

/** BK-XXXXXX from the platform's random source. */
export function newBookingNumber(): string {
  const bytes = new Uint8Array(4)
  crypto.getRandomValues(bytes)
  return `BK-${Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').toUpperCase().slice(0, 6)}`
}

/** 32 hex characters: the private manage link secret. Only its hash is stored. */
export function newManageToken(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** The secret in a resource's calendar feed address: an HMAC of the resource id under the site secret, so nothing is stored and the key cannot be guessed. */
export async function feedKeyFor(secret: string, resourceId: number): Promise<string> {
  if (!secret) return ''
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`booking-feed:${resourceId}`))
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32)
}

/** True when `given` is the feed key for this resource. Constant time. */
export async function feedKeyOk(secret: string, resourceId: number, given: unknown): Promise<boolean> {
  const want = await feedKeyFor(secret, resourceId)
  if (!want || typeof given !== 'string' || given.length !== want.length) return false
  let diff = 0
  for (let i = 0; i < want.length; i += 1) diff |= want.charCodeAt(i) ^ given.charCodeAt(i)
  return diff === 0
}

/** The ids of the resources linked to a staff login email (case-insensitive). Pure. */
export function resourceIdsForStaff(resources: { id: number; staffEmail: string }[], email: unknown): number[] {
  const mine = typeof email === 'string' ? email.trim().toLowerCase() : ''
  return mine ? resources.filter((r) => r.staffEmail && r.staffEmail.toLowerCase() === mine).map((r) => r.id) : []
}

export const isManageToken = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{32}$/.test(v)

const DAY_NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const

/** "mon 09:00-12:00" lines (also "mon-fri 09:00-17:00") to opening times. */
export function parseHoursText(textValue: string): { ok: true; rules: Rule[] } | { ok: false; error: string } {
  const rules: Rule[] = []
  for (const line of textValue.split(/\r?\n/)) {
    const clean = line.trim().toLowerCase()
    if (!clean) continue
    const m = /^([a-z]{3})(?:\s*-\s*([a-z]{3}))?\s+(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/.exec(clean)
    const from = m ? (DAY_NAMES as readonly string[]).indexOf(m[1]) : -1
    const to = m ? (m[2] ? (DAY_NAMES as readonly string[]).indexOf(m[2]) : from) : -1
    if (!m || from < 0 || to < 0) return { ok: false, error: `Could not read "${line.trim()}". Write each line like "mon 09:00-12:00" or "mon-fri 09:00-17:00".` }
    // A range may wrap past Saturday, such as "fri-mon".
    for (let d = from, n = 0; n < 7; n++, d = (d + 1) % 7) {
      rules.push({ weekday: d, start: m[3], end: m[4] })
      if (d === to) break
    }
  }
  return parseRules(rules)
}

/** Opening times back to editable text, one line per window. */
export const hoursToText = (rules: Rule[]): string => rules.map((r) => `${DAY_NAMES[r.weekday]} ${r.start}-${r.end}`).join('\n')

export function parseResourceInput(raw: unknown): { ok: true; value: { title: string; timeZone: string; active: boolean; staffEmail?: string; isPublic?: boolean } } | { ok: false; error: string } {
  const r = (raw ?? {}) as Record<string, unknown>
  const title = text(r.title, 120)
  if (!title) return { ok: false, error: 'Give the person or place a name.' }
  const timeZone = text(r.timeZone, 60) || 'Australia/Sydney'
  try {
    new Intl.DateTimeFormat('en', { timeZone })
  } catch {
    return { ok: false, error: `"${timeZone}" is not a time zone, for example Australia/Brisbane.` }
  }
  let staffEmail: string | undefined
  if (typeof r.staffEmail === 'string') {
    staffEmail = r.staffEmail.trim().toLowerCase().slice(0, 200)
    if (staffEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(staffEmail)) return { ok: false, error: 'Enter a full email address for the staff login, or leave it blank.' }
  }
  return { ok: true, value: { title, timeZone, active: r.active !== false, ...(staffEmail !== undefined ? { staffEmail } : {}), ...(typeof r.isPublic === 'boolean' ? { isPublic: r.isPublic } : {}) } }
}

/** A paid booking is held for at least this long while the customer pays (each type can ask for longer, up to a day). Stripe's own minimum for a Checkout Session is 30 minutes. */
export const HOLD_MINUTES = 30

/** True while an unpaid booking still holds its time. Pure. */
export const holdActive = (createdAtMs: number, now: Date, holdMinutes: number = HOLD_MINUTES): boolean => now.getTime() - createdAtMs < Math.max(HOLD_MINUTES, holdMinutes || 0) * 60_000

/**
 * What a customer cancelling a paid booking gets back. The whole payment when the cancel is at least `refundHours`
 * before the start, nothing after that. A free or unpaid booking refunds nothing. Pure.
 */
export function refundCentsFor(args: { amountCents: number; refundedCents: number; refundHours: number; startMs: number; now: Date }): number {
  const left = Math.max(0, args.amountCents - args.refundedCents)
  if (left === 0) return 0
  return args.startMs - args.now.getTime() >= args.refundHours * 3_600_000 ? left : 0
}

/** What is charged when the booking is made: the whole price, or the deposit when the type asks for a percentage (1 to 99) up front. Pure. */
export const depositCentsFor = (amountCents: number, percent: number): number =>
  percent >= 1 && percent <= 99 && amountCents > 0 ? Math.min(amountCents, Math.max(1, Math.ceil((amountCents * percent) / 100))) : amountCents

/** What the customer has paid so far. Bookings paid before deposits existed have no paid amount stored, so a paid one counts as paid in full. Pure. */
export const paidCentsOf = (b: { amountCents: number; paidCents: number; paymentIntentId: string | null }): number => (b.paidCents > 0 ? b.paidCents : b.paymentIntentId ? b.amountCents : 0)

/** What is still to pay on a confirmed booking (the balance after a deposit). Pure. */
export const balanceCentsOf = (b: { amountCents: number; paidCents: number; paymentIntentId: string | null }): number => (b.paymentIntentId ? Math.max(0, b.amountCents - paidCentsOf(b)) : 0)

/**
 * What staff refund by hand from the bookings list: the whole remaining payment, or an amount typed in (in the shop's
 * currency, such as 12.50). Never more than what is left. Pure.
 */
export function staffRefundCents(args: { amountCents: number; refundedCents: number; requested: unknown }): { ok: true; cents: number } | { ok: false; error: string } {
  const left = Math.max(0, args.amountCents - args.refundedCents)
  if (left === 0) return { ok: false, error: 'Nothing is left to refund on this booking.' }
  const raw = typeof args.requested === 'string' ? args.requested.trim() : typeof args.requested === 'number' ? String(args.requested) : ''
  if (raw === '') return { ok: true, cents: left }
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) return { ok: false, error: 'Type the amount like 12.50, or leave it blank to refund everything left.' }
  const cents = Math.round(Number(raw) * 100)
  if (cents <= 0) return { ok: false, error: 'The amount must be more than zero.' }
  if (cents > left) return { ok: false, error: 'That is more than is left to refund.' }
  return { ok: true, cents }
}
