import { NextResponse } from 'next/server'
import { drizzle } from 'drizzle-orm/d1'
import { getCloudflareContext } from '@opennextjs/cloudflare'
import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { assertDocAccess, docAccessDenied } from '@/features/roles/docAccess'
import { getSchedule, listSchedulesInRange, setSchedule } from '@/cms/db/scheduledPublishes'
import { listReleases, relDb } from '@/features/releases/store'
import { normalizeSiteDetails } from '@/features/site/detailsModel'
import {
  CALENDAR_COLLECTIONS,
  isCalendarCollection,
  isHeld,
  monthRange,
  moveToDay,
  parseMonth,
  type CalendarCollection,
  type CalendarItem,
} from '@/features/schedule/calendarCore'

export const dynamic = 'force-dynamic'

/**
 * Content calendar data (Task 52).
 *
 * GET ?month=YYYY-MM&collections=posts,pages -> { timeZone, month, items: CalendarItem[] }
 *   Published documents (by their publish date), scheduled publishes, scheduled unpublishes, and open releases
 *   with a time. Documents the viewer may not read are left out.
 *
 * PATCH { collection, id, kind: 'scheduled' | 'unpublish', day: 'YYYY-MM-DD' } -> moves the schedule to that day,
 *   keeping the time of day in the site time zone. Documents held for approval cannot be moved.
 */

const noStore = { 'Cache-Control': 'no-store' }
const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: noStore })

/** The date a published document sits on, per collection. */
const DATE_FIELD: Record<CalendarCollection, string> = { posts: 'publishedDate', events: 'startDate', pages: 'updatedAt', courses: 'updatedAt', products: 'updatedAt' }

type Doc = { id: number; categories?: unknown; title?: unknown; name?: unknown; _status?: unknown; reviewStatus?: unknown } & Record<string, unknown>
const titleOf = (d: Doc): string => String(d.title ?? d.name ?? `#${d.id}`)
const categoriesOf = (d: Doc): string[] | undefined =>
  Array.isArray(d.categories) ? d.categories.map((c) => String((c as { name?: unknown })?.name ?? '').trim()).filter(Boolean) : undefined

async function siteZone(engine: { findGlobal: (a: never) => Promise<unknown> }): Promise<string> {
  try {
    return normalizeSiteDetails(await engine.findGlobal({ slug: 'site-details', depth: 0, overrideAccess: true } as never)).timezone
  } catch {
    return normalizeSiteDetails(null).timezone
  }
}

export async function GET(request: Request): Promise<Response> {
  try {
    const context = await getAdminContext()
    if (!context.user || !hasAdminPanelAccess(context.user)) return json({ error: 'unauthorised' }, 401)
    const url = new URL(request.url)
    const timeZone = await siteZone(context.engine as never)
    const { year, month } = parseMonth(url.searchParams.get('month'), new Date().toISOString(), timeZone)
    const { from, to } = monthRange(year, month)
    const asked = (url.searchParams.get('collections') ?? '').split(',').filter(isCalendarCollection)
    const collections = (asked.length ? asked : [...CALENDAR_COLLECTIONS]).filter((c) => context.isAdmin || context.permissions.collections?.[c]?.read)

    const { env } = await getCloudflareContext({ async: true })
    const schedules = await listSchedulesInRange(drizzle(env.D1), from, to).catch((): Awaited<ReturnType<typeof listSchedulesInRange>> => [])
    const items: CalendarItem[] = []

    for (const collection of collections) {
      const field = DATE_FIELD[collection]
      const published = (await context.engine
        .find({ collection, where: { and: [{ _status: { equals: 'published' } }, { [field]: { greater_than_equal: from } }, { [field]: { less_than: to } }] }, depth: 0, limit: 300, user: context.user } as never)
        .catch((): { docs: unknown[] } => ({ docs: [] }))) as { docs: Doc[] }
      for (const d of published.docs) {
        const at = d[field]
        if (typeof at !== 'string') continue
        items.push({ key: `${collection}:${d.id}:published`, kind: 'published', collection, docId: d.id, title: titleOf(d), at: new Date(at).toISOString(), status: 'published', held: false, categories: categoriesOf(d) })
      }
      for (const s of schedules.filter((r) => r.collection === collection)) {
        const doc = (await context.engine.findByID({ collection, id: s.docId, depth: 0, user: context.user } as never).catch((): null => null)) as Doc | null
        if (!doc) continue
        const held = isHeld(doc.reviewStatus)
        const status = String(doc._status ?? 'draft')
        if (s.publishAt && !s.publishDone && s.publishAt >= from && s.publishAt < to) items.push({ key: `${collection}:${s.docId}:scheduled`, kind: 'scheduled', collection, docId: s.docId, title: titleOf(doc), at: s.publishAt, status, held, categories: categoriesOf(doc) })
        if (s.unpublishAt && !s.unpublishDone && s.unpublishAt >= from && s.unpublishAt < to) items.push({ key: `${collection}:${s.docId}:unpublish`, kind: 'unpublish', collection, docId: s.docId, title: titleOf(doc), at: s.unpublishAt, status, held, categories: categoriesOf(doc) })
      }
    }

    if (context.isAdmin) {
      const releases = await listReleases(await relDb()).catch((): Awaited<ReturnType<typeof listReleases>> => [])
      for (const r of releases) {
        if (r.status !== 'open' || !r.publishAt || r.publishAt < from || r.publishAt >= to) continue
        items.push({ key: `releases:${r.id}`, kind: 'release', collection: 'releases', docId: r.id, title: r.name, at: r.publishAt, status: r.status, held: false, count: r.items.length })
      }
    }

    return json({ timeZone, month: `${year}-${String(month).padStart(2, '0')}`, items })
  } catch (error) {
    console.error('admin-calendar GET error:', error)
    return json({ error: 'Internal server error' }, 500)
  }
}

export async function PATCH(request: Request): Promise<Response> {
  try {
    const context = await getAdminContext()
    if (!(context.isAdmin || context.can('admin-schedule', 'update'))) return json({ error: 'unauthorised' }, 401)
    const body = (await request.json().catch((): null => null)) as { collection?: unknown; id?: unknown; kind?: unknown; day?: unknown } | null
    if (!body || !isCalendarCollection(body.collection)) return json({ error: 'Invalid collection' }, 400)
    const id = Number(body.id)
    if (!Number.isInteger(id) || id <= 0) return json({ error: 'Invalid id' }, 400)
    if (body.kind !== 'scheduled' && body.kind !== 'unpublish') return json({ error: 'Only scheduled items can be moved' }, 400)
    const collection = body.collection

    const access = await assertDocAccess(context, collection, id, 'update')
    if (!access.ok) return docAccessDenied(access)
    const doc = (await context.engine.findByID({ collection, id, depth: 0, user: context.user } as never).catch((): null => null)) as Doc | null
    if (!doc) return json({ error: 'Not found' }, 404)
    if (isHeld(doc.reviewStatus)) return json({ error: 'This item is held for approval and cannot be moved.' }, 409)

    const { env } = await getCloudflareContext({ async: true })
    const db = drizzle(env.D1)
    const current = await getSchedule(db, collection, id)
    if (!current) return json({ error: 'No schedule to move' }, 404)
    const timeZone = await siteZone(context.engine as never)
    const field = body.kind === 'scheduled' ? 'publishAt' : 'unpublishAt'
    const old = current[field]
    if (!old) return json({ error: 'No schedule to move' }, 404)
    const moved = typeof body.day === 'string' ? moveToDay(old, body.day, timeZone) : null
    if (!moved) return json({ error: 'Invalid day' }, 400)
    if (new Date(moved).getTime() <= Date.now()) return json({ error: 'That time has already passed. Pick a later day.' }, 400)
    const next = { ...current, [field]: moved }
    if (next.publishAt && next.unpublishAt && next.unpublishAt <= next.publishAt) return json({ error: 'Unpublish must stay after publish.' }, 400)
    await setSchedule(db, collection, id, next)
    return json({ ok: true, at: moved })
  } catch (error) {
    console.error('admin-calendar PATCH error:', error)
    return json({ error: 'Internal server error' }, 500)
  }
}
