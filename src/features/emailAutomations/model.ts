import { validateEmailBlocks } from '@/features/email/design/validate'
import type { EmailBlock } from '@/features/email/design/types'

/**
 * Email and text automations: one item says WHAT is sent (an email designed in the email builder, or a text),
 * WHEN it starts (an event such as checkout or a booking) and HOW LONG before or after that event.
 * Pure parsing and checking, no I/O. Storage is one `eg_kv` row (see store.ts).
 */

export const AUTOMATIONS_KEY = 'email-automations'
export const MAX_AUTOMATIONS = 100
export const MAX_NAME = 120
export const MAX_SUBJECT = 300
export const MAX_SMS = 1600

export type Channel = 'email' | 'sms'
export type OffsetDirection = 'at' | 'before' | 'after'
export type OffsetUnit = 'minutes' | 'hours' | 'days' | 'weeks'

export type AutomationEvent = {
  key: string
  label: string
  group: string
  /** The event has a date in the future (a booking start, an event, a renewal), so "before" makes sense. */
  hasDate: boolean
  /** Merge tags this event can fill in. */
  tags: string[]
}

const COMMON = ['name', 'email', 'siteName']

/** The things that can start an automation. Order is the order shown in the picker. */
export const AUTOMATION_EVENTS: AutomationEvent[] = [
  { key: 'checkout.completed', label: 'Checkout is completed', group: 'Shop', hasDate: false, tags: [...COMMON, 'orderNumber', 'orderTotal', 'orderLink', 'items'] },
  { key: 'order.paid', label: 'An order is paid', group: 'Shop', hasDate: false, tags: [...COMMON, 'orderNumber', 'orderTotal', 'orderLink'] },
  { key: 'order.shipped', label: 'An order is shipped', group: 'Shop', hasDate: false, tags: [...COMMON, 'orderNumber', 'trackingLink', 'carrier'] },
  { key: 'order.delivered', label: 'An order is delivered', group: 'Shop', hasDate: false, tags: [...COMMON, 'orderNumber', 'orderLink'] },
  { key: 'cart.abandoned', label: 'A cart is left behind', group: 'Shop', hasDate: false, tags: [...COMMON, 'cartLink', 'items'] },
  { key: 'booking.created', label: 'A booking is made', group: 'Bookings', hasDate: false, tags: [...COMMON, 'bookingTitle', 'bookingDate', 'bookingLink'] },
  { key: 'booking.start', label: 'The day or time of a booking', group: 'Bookings', hasDate: true, tags: [...COMMON, 'bookingTitle', 'bookingDate', 'bookingLink'] },
  { key: 'event.start', label: 'The start of an event', group: 'Events', hasDate: true, tags: [...COMMON, 'eventTitle', 'eventDate', 'eventLink'] },
  { key: 'event.rsvp', label: 'Someone replies to an event', group: 'Events', hasDate: false, tags: [...COMMON, 'eventTitle', 'eventDate', 'guestCount'] },
  { key: 'form.submitted', label: 'A form is submitted', group: 'Forms', hasDate: false, tags: [...COMMON, 'formName'] },
  { key: 'account.created', label: 'An account is created', group: 'Accounts', hasDate: false, tags: [...COMMON, 'signInLink'] },
  { key: 'membership.joined', label: 'Someone joins a membership', group: 'Members', hasDate: false, tags: [...COMMON, 'tier'] },
  { key: 'membership.renewal', label: 'A membership renewal date', group: 'Members', hasDate: true, tags: [...COMMON, 'tier', 'renewsAt'] },
  { key: 'course.enrolled', label: 'Someone enrols on a course', group: 'Courses', hasDate: false, tags: [...COMMON, 'courseTitle', 'courseLink'] },
]

export const eventByKey = (key: string): AutomationEvent | undefined => AUTOMATION_EVENTS.find((event) => event.key === key)

export const OFFSET_UNITS: OffsetUnit[] = ['minutes', 'hours', 'days', 'weeks']
export const MAX_OFFSET = 365

export type Offset = { direction: OffsetDirection; amount: number; unit: OffsetUnit }

export type Automation = {
  id: string
  name: string
  channel: Channel
  event: string
  offset: Offset
  enabled: boolean
  /** Email only. */
  subject: string
  blocks: EmailBlock[]
  /** Text message only. */
  sms: string
  updatedAt: string
}

export const newId = (): string => `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

export const blankAutomation = (channel: Channel = 'email'): Automation => ({
  id: newId(),
  name: '',
  channel,
  event: AUTOMATION_EVENTS[0]!.key,
  offset: { direction: 'at', amount: 0, unit: 'days' },
  enabled: false,
  subject: '',
  blocks: [{ type: 'heading', text: 'Thanks, {{name}}', level: 1, align: 'left' }, { type: 'text', text: 'Write your message here.', align: 'left' }],
  sms: '',
  updatedAt: '',
})

/** "At the time", "2 days before", "1 week after". */
export const describeOffset = (offset: Offset): string => {
  if (offset.direction === 'at' || offset.amount <= 0) return 'straight away'
  const unit = offset.amount === 1 ? offset.unit.replace(/s$/, '') : offset.unit
  return `${offset.amount} ${unit} ${offset.direction}`
}

/** "Sent 2 days before the start of an event". */
export const describeTiming = (a: Pick<Automation, 'event' | 'offset'>): string => {
  const event = eventByKey(a.event)
  const when = event ? event.label.charAt(0).toLowerCase() + event.label.slice(1) : a.event
  const offset = describeOffset(a.offset)
  return offset === 'straight away' ? `Sent straight away when ${when}` : `Sent ${offset}: ${when}`
}

/** Minutes between the event and the send. Negative means before. Only dated events can go before. */
export const offsetMinutes = (offset: Offset): number => {
  if (offset.direction === 'at') return 0
  const perUnit: Record<OffsetUnit, number> = { minutes: 1, hours: 60, days: 1440, weeks: 10080 }
  const total = offset.amount * perUnit[offset.unit]
  return offset.direction === 'before' ? -total : total
}

const asText = (value: unknown, cap: number): string => (typeof value === 'string' ? value.replace(/\u0000/g, '').slice(0, cap) : '')

/** Number of tags written as {{tag}} in a piece of text, in order of first use. */
export const tagsIn = (text: string): string[] => {
  const found: string[] = []
  for (const match of text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)) if (!found.includes(match[1]!)) found.push(match[1]!)
  return found
}

export const tagsInBlocks = (blocks: EmailBlock[]): string[] => tagsIn(JSON.stringify(blocks))

export type ParsedAutomation = { ok: true; automation: Automation } | { ok: false; error: string }

/** Checks one automation from the browser. Nothing sent is trusted. */
export function parseAutomation(input: unknown): ParsedAutomation {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Send the item as a JSON object.' }
  const raw = input as Record<string, unknown>
  const id = typeof raw.id === 'string' && /^[a-z0-9_-]{1,40}$/i.test(raw.id) ? raw.id : ''
  if (!id) return { ok: false, error: 'The item has no valid id.' }
  const name = asText(raw.name, MAX_NAME).trim()
  if (!name) return { ok: false, error: 'Give it a name.' }
  const channel: Channel | null = raw.channel === 'email' || raw.channel === 'sms' ? raw.channel : null
  if (!channel) return { ok: false, error: 'Choose email or text.' }
  const event = typeof raw.event === 'string' ? eventByKey(raw.event) : undefined
  if (!event) return { ok: false, error: 'Choose what starts it.' }

  const offsetRaw = (raw.offset && typeof raw.offset === 'object' ? raw.offset : {}) as Record<string, unknown>
  const direction: OffsetDirection = offsetRaw.direction === 'before' || offsetRaw.direction === 'after' ? offsetRaw.direction : 'at'
  const unit: OffsetUnit = OFFSET_UNITS.includes(offsetRaw.unit as OffsetUnit) ? (offsetRaw.unit as OffsetUnit) : 'days'
  const amount = Math.min(MAX_OFFSET, Math.max(0, Math.floor(Number(offsetRaw.amount) || 0)))
  if (direction === 'before' && !event.hasDate) return { ok: false, error: `"${event.label}" has no future date, so it cannot be sent before. Choose after, or an event with a date.` }
  if (direction !== 'at' && amount === 0) return { ok: false, error: 'Enter how long before or after, or choose "At the time".' }

  const base = { id, name, channel, event: event.key, offset: { direction, amount: direction === 'at' ? 0 : amount, unit }, enabled: raw.enabled === true, updatedAt: asText(raw.updatedAt, 40) }

  if (channel === 'sms') {
    const sms = asText(raw.sms, MAX_SMS).trim()
    if (!sms) return { ok: false, error: 'Write the text message.' }
    return { ok: true, automation: { ...base, subject: '', blocks: [], sms } }
  }
  const subject = asText(raw.subject, MAX_SUBJECT).replace(/[\r\n]+/g, ' ').trim()
  if (!subject) return { ok: false, error: 'Write the subject line.' }
  const blocks = validateEmailBlocks(raw.blocks)
  if (blocks.ok === false) return { ok: false, error: blocks.error }
  return { ok: true, automation: { ...base, subject, blocks: blocks.blocks, sms: '' } }
}

/** A stored list, skipping anything that no longer checks out. */
export function parseAutomationList(value: unknown): Automation[] {
  let raw: unknown = value
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw)
    } catch {
      return []
    }
  }
  if (!Array.isArray(raw)) return []
  const out: Automation[] = []
  const seen = new Set<string>()
  for (const item of raw.slice(0, MAX_AUTOMATIONS)) {
    const parsed = parseAutomation(item)
    if (parsed.ok && !seen.has(parsed.automation.id)) {
      seen.add(parsed.automation.id)
      out.push(parsed.automation)
    }
  }
  return out
}

/** Text message length: GSM-7 holds 160 per message (153 when joined), anything else 70 (67 joined). */
export function smsLength(text: string): { chars: number; segments: number; unicode: boolean } {
  const gsm = /^[\n\r A-Za-z0-9@£$¥èéùìòÇØøÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ!"#¤%&'()*+,\-./:;<=>?¡ÄÖÑÜ§¿äöñüà{}\[\]~^|€\\]*$/
  const unicode = !gsm.test(text)
  const chars = [...text].length
  const single = unicode ? 70 : 160
  const joined = unicode ? 67 : 153
  const segments = chars === 0 ? 0 : chars <= single ? 1 : Math.ceil(chars / joined)
  return { chars, segments, unicode }
}
