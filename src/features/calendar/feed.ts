import { excludeProtected } from '@/features/visibility/excludeProtected'
import { getEngine } from '@/lib/engine'

import { rawD1 } from '@/features/ecommerce/server/db'
import { shownTitle } from '@/features/bookings/logic'
import * as bookingStore from '@/features/bookings/store'
import { getFeatureFlags } from '@/utilities/features'

import { resolveCategory, resolveTags, type CalEvent, type CategoryRule } from './model'

type Doc = {
  id: number | string
  slug?: string | null
  title?: string | null
  summary?: string | null
  startDate?: string | null
  endDate?: string | null
  eventType?: string | null
  coverImage?: { url?: string | null } | number | null
  location?: { venueName?: string | null; address?: string | null; isOnline?: boolean | null } | null
  trashedAt?: string | null
  category?: string | null
  tags?: Array<{ name?: string | null }> | null
  timeZone?: string | null
  publicDetail?: string | null
  memberDetail?: string | null
}

export const CALENDAR_MAX_EVENTS = 300

/** Published, unprotected events between `from` and `to` as plain calendar events. Never throws. */
export async function loadCalendarEvents(opts: { from: string; to: string; rules: CategoryRule[]; fallback: { category: string; color: string }; bookings?: boolean; viewer?: Parameters<typeof excludeProtected>[2] }): Promise<CalEvent[]> {
  try {
    const engine = await getEngine()
    const { docs } = (await engine.find({
      collection: 'events',
      where: { and: [{ _status: { equals: 'published' } }, { startDate: { greater_than_equal: opts.from } }, { startDate: { less_than: opts.to } }] },
      sort: 'startDate',
      limit: CALENDAR_MAX_EVENTS,
      depth: 1,
    })) as unknown as { docs: Doc[] }
    const visible = await excludeProtected('events', docs.filter((d) => !d.trashedAt) as never, opts.viewer) as unknown as Doc[]
    const out: CalEvent[] = []
    for (const d of visible) {
      if (!d.slug || !d.title || !d.startDate) continue
      const summary = (d.summary ?? '').trim()
      const cat = resolveCategory(d.category, d.title, summary, opts.rules, opts.fallback)
      const img = d.coverImage && typeof d.coverImage === 'object' ? d.coverImage.url ?? '' : ''
      out.push({
        id: String(d.id),
        slug: d.slug,
        title: d.title,
        start: d.startDate,
        end: d.endDate && d.endDate >= d.startDate ? d.endDate : d.startDate,
        summary,
        venue: [d.location?.venueName, (opts.viewer?.user ? d.memberDetail : d.publicDetail) === 'limited' ? '' : d.location?.address].filter(Boolean).join(', '),
        online: !!d.location?.isOnline,
        image: img,
        paid: d.eventType === 'paid',
        category: cat.category,
        color: cat.color,
        tags: resolveTags(d.tags, `${d.title} ${summary}`),
        timeZone: d.timeZone || '',
        source: 'events',
      })
    }
    if (opts.bookings) out.push(...(await loadBookingEvents(opts)))
    return out
  } catch {
    return []
  }
}

type BookingRow = { id: number; typeId: number; resourceId: number; startAt: string; endAt: string }
type ResourceRow = { id: number; title: string; timeZone: string; isPublic: boolean }
type TypeRow = { id: number; title: string; privateDetails: boolean }

/**
 * Confirmed bookings of resources marked public as calendar events. Pure. Only the booking type's title (or "Booked"
 * when the type hides its details), the time and the resource name leave here: never a customer name, email, phone or note.
 */
export function bookingsToCalEvents(bookings: BookingRow[], resources: ResourceRow[], types: TypeRow[], fallback: { color: string }): CalEvent[] {
  const byResource = new Map(resources.filter((r) => r.isPublic).map((r) => [r.id, r]))
  const byType = new Map(types.map((t) => [t.id, t]))
  const out: CalEvent[] = []
  for (const b of bookings) {
    const resource = byResource.get(b.resourceId)
    if (!resource || !b.startAt) continue
    out.push({
      id: `booking-${b.id}`,
      slug: '',
      title: shownTitle(byType.get(b.typeId), 'Booked'),
      start: b.startAt,
      end: b.endAt && b.endAt >= b.startAt ? b.endAt : b.startAt,
      summary: resource.title,
      venue: '',
      online: false,
      image: '',
      paid: false,
      category: 'Bookings',
      color: fallback.color,
      tags: [],
      timeZone: resource.timeZone,
      source: 'booking',
    })
  }
  return out
}

/** Booked slots between `from` and `to` for the calendar's "Show bookings" source. Empty when Bookings is off. Never throws. */
export async function loadBookingEvents(opts: { from: string; to: string; fallback: { color: string } }): Promise<CalEvent[]> {
  try {
    if (!(await getFeatureFlags()).bookings) return []
    const d1 = (await rawD1()) as never as bookingStore.D1
    const resources = (await bookingStore.listResources(d1)).filter((r) => r.isPublic && r.active)
    if (!resources.length) return []
    const types = await bookingStore.listTypes(d1)
    const fromMs = Date.parse(opts.from)
    const toMs = Date.parse(opts.to)
    const all: BookingRow[] = []
    for (const r of resources) {
      for (const b of await bookingStore.listForResource(d1, r.id, fromMs)) if (b.startMs < toMs) all.push(b)
    }
    return bookingsToCalEvents(all, resources, types, opts.fallback)
  } catch {
    return []
  }
}
