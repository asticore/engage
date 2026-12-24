import type { CollectionSlug, Engine, EngineRequest } from '@/engine'

import type { ResolvedEntity, ResolvedGroup } from '@/components/admin/shared/resolveEntities'

/**
 * The numbers and rows behind the dashboard.
 *
 * Split out from the component so the querying is readable on its own, and so
 * a failure in any one query degrades to "no data for that tile" rather than a
 * blank admin. That matters more here than elsewhere: the dashboard is the
 * first page after login, so it is the page a half-migrated database hits
 * first.
 */

/** Collections worth a headline count, in the order they should appear. */
const STAT_SLUGS = ['pages', 'posts', 'products', 'orders', 'events', 'media'] as const

/** Collections whose recent edits are worth listing, and how to label the type. */
const ACTIVITY_SLUGS = ['pages', 'posts', 'products', 'events'] as const

/** Records created over the last 7 days (one number per 24 hours, oldest first) and the 7 days before that. */
export type WeekTrend = { days: number[]; thisWeek: number; lastWeek: number }

export type StatTile = {
  slug: string
  label: string
  href: string
  /** The headline number: everything there is, or the last 7 days when `weekly` is set. */
  count: number
  weekly: boolean
  /** Null when the dates could not be read, so the tile shows its number alone. */
  trend: WeekTrend | null
}

export type ActivityRow = {
  id: string
  title: string
  typeLabel: string
  href: string
  status: 'published' | 'draft' | null
  updatedAt: string | null
}

const findEntity = (groups: ResolvedGroup[], slug: string): ResolvedEntity | undefined => {
  for (const group of groups) {
    const match = group.entities.find((entity) => entity.type === 'collections' && entity.slug === slug)
    if (match) return match
  }
  return undefined
}

/**
 * Tiles for each headline collection the user can actually see. Runs the
 * queries together rather than in sequence - on Workers each one is a separate
 * D1 round trip, and six in series is a visible pause on first paint.
 *
 * Orders show the last 7 days, because an all-time total says nothing about
 * how the shop is doing. The dashboard already reads the orders of the last 30
 * days for its chart, so those dates are passed in instead of read again.
 */
export const statTileCount = (groups: ResolvedGroup[]): number => STAT_SLUGS.filter((slug) => findEntity(groups, slug)).length

export async function getStatTiles(
  engine: Engine,
  groups: ResolvedGroup[],
  now: Date,
  ordersCreated: Promise<string[] | null>,
  req: EngineRequest,
): Promise<StatTile[]> {
  const targets = STAT_SLUGS.map((slug) => findEntity(groups, slug)).filter(
    (entity): entity is ResolvedEntity => Boolean(entity),
  )
  const count = (slug: string): Promise<number | null> =>
    engine
      .count({ collection: slug as CollectionSlug, req: req as never, overrideAccess: false })
      .then((result) => result.totalDocs)
      .catch((): null => null)

  const tiles = await Promise.all(
    targets.map(async (entity): Promise<StatTile | null> => {
      const base = { slug: entity.slug, label: entity.label, href: entity.href }
      if (entity.slug === 'orders') {
        const trend = weekTrend(await ordersCreated, now, CREATED_LIMIT)
        if (trend) return { ...base, count: trend.thisWeek, weekly: true, trend }
        const total = await count(entity.slug)
        return total === null ? null : { ...base, count: total, weekly: false, trend: null }
      }
      const since = new Date(now.getTime() - 14 * DAY_MS)
      const [total, created] = await Promise.all([
        count(entity.slug),
        getCreatedTimes(engine, entity.slug, since, req, TILE_LIMIT),
      ])
      return total === null ? null : { ...base, count: total, weekly: false, trend: weekTrend(created, now, TILE_LIMIT) }
    }),
  )

  return tiles.filter((tile): tile is StatTile => tile !== null)
}

/**
 * The most recently edited documents across the main content collections,
 * merged into one list. This is the piece the old dashboard had no equivalent
 * of: a card grid tells you what exists, not what changed.
 */
export async function getRecentActivity(
  engine: Engine,
  groups: ResolvedGroup[],
  limit: number,
  req: EngineRequest,
): Promise<ActivityRow[]> {
  const targets = ACTIVITY_SLUGS.map((slug) => findEntity(groups, slug)).filter(
    (entity): entity is ResolvedEntity => Boolean(entity),
  )

  const results = await Promise.all(
    targets.map((entity) =>
      engine
        .find({
          collection: entity.slug as CollectionSlug,
          depth: 0,
          limit,
          sort: '-updatedAt',
          lite: true,
          req: req as never,
          overrideAccess: false,
        })
        .then((result) => ({ entity, docs: result.docs }))
        .catch(() => ({ entity, docs: [] as Record<string, unknown>[] })),
    ),
  )

  const rows: ActivityRow[] = []

  for (const { entity, docs } of results) {
    for (const doc of docs as Record<string, unknown>[]) {
      const status = doc._status
      rows.push({
        id: `${entity.slug}-${String(doc.id)}`,
        // Collections here use `title` or `name`; fall back to the id so a row
        // is never a blank link.
        title:
          (typeof doc.title === 'string' && doc.title) ||
          (typeof doc.name === 'string' && doc.name) ||
          `Untitled #${String(doc.id)}`,
        typeLabel: entity.singular,
        href: `${entity.href}/${String(doc.id)}`,
        status: status === 'published' || status === 'draft' ? status : null,
        updatedAt: typeof doc.updatedAt === 'string' ? doc.updatedAt : null,
      })
    }
  }

  return rows
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
    .slice(0, limit)
}

/**
 * "3 hours ago" and friends. Deliberately hand-rolled: Intl.RelativeTimeFormat
 * is available on Workers, but this only needs six thresholds and this way the
 * output reads the same everywhere without a locale round trip.
 */
export function formatRelativeTime(value: string | null, now: number): string {
  if (!value) return '-'

  const then = Date.parse(value)
  if (Number.isNaN(then)) return '-'

  const seconds = Math.max(0, Math.round((now - then) / 1000))

  if (seconds < 60) return 'just now'

  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`

  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`

  const days = Math.round(hours / 24)
  if (days < 7) return `${days} ${days === 1 ? 'day' : 'days'} ago`

  const weeks = Math.round(days / 7)
  if (weeks < 5) return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`

  const months = Math.round(days / 30)
  if (months < 12) return `${months} ${months === 1 ? 'month' : 'months'} ago`

  const years = Math.round(days / 365)
  return `${years} ${years === 1 ? 'year' : 'years'} ago`
}

/** Time-of-day greeting in the site's time zone. The server runs on UTC, which is also the fallback for a missing or unknown zone. */
export function greetingFor(date: Date, timeZone?: string | null): string {
  let hour = date.getUTCHours()
  try {
    if (timeZone) hour = Number(new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' }).format(date))
  } catch {
    // Unknown zone name: keep UTC.
  }
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export type DailyCount = { day: string; count: number }

/** The last `days` UTC days ending today, oldest first, as YYYY-MM-DD. */
export function lastDays(days: number, now: Date): string[] {
  const out: string[] = []
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i))
    out.push(d.toISOString().slice(0, 10))
  }
  return out
}

const DAY_MS = 24 * 60 * 60 * 1000
/** Most rows read for the 30-day charts, and for one tile. A bulk import past the tile limit drops its trend, not its total. */
const CREATED_LIMIT = 5000
const TILE_LIMIT = 300

/**
 * When each document created since `since` was created, newest first, read with the viewer's own
 * access. Null when the read fails, so a chart is left out rather than drawn as a flat line of zeros.
 */
export async function getCreatedTimes(
  engine: Engine,
  collection: string,
  since: Date,
  req: EngineRequest,
  limit = CREATED_LIMIT,
): Promise<string[] | null> {
  try {
    const result = await engine.find({
      collection: collection as CollectionSlug,
      where: { createdAt: { greater_than_equal: since.toISOString() } },
      depth: 0,
      limit,
      sort: '-createdAt',
      lite: true,
      req: req as never,
      overrideAccess: false,
    })
    return (result.docs as Record<string, unknown>[]).flatMap((doc) => (typeof doc.createdAt === 'string' ? [doc.createdAt] : []))
  } catch {
    return null
  }
}

/** The first moment of the oldest day that `lastDays` returns. */
export const startOfDays = (days: number, now: Date): Date => new Date(`${lastDays(days, now)[0]}T00:00:00.000Z`)

/** Counts per UTC day over the last `days` days, oldest first. */
export function countByDay(times: string[] | null, days: number, now: Date): DailyCount[] | null {
  if (!times) return null
  const counts = new Map(lastDays(days, now).map((day) => [day, 0]))
  for (const time of times) {
    const day = time.slice(0, 10)
    if (counts.has(day)) counts.set(day, (counts.get(day) ?? 0) + 1)
  }
  return [...counts].map(([day, count]) => ({ day, count }))
}

/**
 * The last 7 days against the 7 before. Periods are 24 hours counted back from now, not calendar
 * days: a half-finished today would make every week look worse than the last one. Null when `limit`
 * cut the list short inside the 14 days, because the comparison would then be wrong.
 */
export function weekTrend(times: string[] | null, now: Date, limit: number): WeekTrend | null {
  if (!times) return null
  const ages = times.map((time) => Math.floor((now.getTime() - Date.parse(time)) / DAY_MS))
  if (times.length >= limit && ages[ages.length - 1]! < 14) return null
  const days = Array.from({ length: 7 }, () => 0)
  let lastWeek = 0
  for (const age of ages) {
    // A clock a little ahead of the server still counts as today.
    if (age < 7) days[6 - Math.max(0, age)]! += 1
    else if (age < 14) lastWeek += 1
  }
  return { days, thisWeek: days.reduce((sum, value) => sum + value, 0), lastWeek }
}
