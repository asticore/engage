/**
 * Content calendar (Task 52): pure rules, no storage, unit tested. Items are published or scheduled documents
 * (and unpublish dates and releases) placed on a day in the site time zone.
 */

export const CALENDAR_COLLECTIONS = ['posts', 'pages', 'events', 'courses', 'products'] as const
export type CalendarCollection = (typeof CALENDAR_COLLECTIONS)[number]
export type CalendarKind = 'published' | 'scheduled' | 'unpublish' | 'release'

export type CalendarItem = {
  /** Unique key for the marker, e.g. `posts:12:scheduled`. */
  key: string
  kind: CalendarKind
  collection: CalendarCollection | 'releases'
  docId: number
  title: string
  /** ISO time the marker sits at. */
  at: string
  status: string
  /** Held for approval: shown with a lock, not draggable. */
  held: boolean
  /** Releases only: how many documents it holds. */
  count?: number
  /** Posts only: category names, for the category filter. */
  categories?: string[]
}

export const isCalendarCollection = (v: unknown): v is CalendarCollection => (CALENDAR_COLLECTIONS as readonly string[]).includes(String(v))

const pad = (n: number): string => String(n).padStart(2, '0')

const safeZone = (timeZone: string): string => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone })
    return timeZone
  } catch {
    return 'UTC'
  }
}

/** The parts of an instant as the clock reads in the given zone. */
export function zonedParts(iso: string, timeZone: string): { year: number; month: number; day: number; hour: number; minute: number } {
  const zone = safeZone(timeZone)
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso))
  const get = (type: string): number => Number(parts.find((p) => p.type === type)?.value ?? 0)
  return { year: get('year'), month: get('month'), day: get('day'), hour: get('hour') % 24, minute: get('minute') }
}

/** `YYYY-MM-DD` of an instant in the zone. */
export function dayKey(iso: string, timeZone: string): string {
  const p = zonedParts(iso, timeZone)
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`
}

/** The UTC instant for a wall clock time in the zone (handles daylight saving by iterating once). */
export function zonedTimeToIso(year: number, month: number, day: number, hour: number, minute: number, timeZone: string): string {
  const wanted = Date.UTC(year, month - 1, day, hour, minute)
  let guess = wanted
  for (let i = 0; i < 2; i += 1) {
    const p = zonedParts(new Date(guess).toISOString(), timeZone)
    const seen = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute)
    guess += wanted - seen
  }
  return new Date(guess).toISOString()
}

/** Items grouped by day key in the zone, each day sorted by time. */
export function groupByDay(items: CalendarItem[], timeZone: string): Map<string, CalendarItem[]> {
  const map = new Map<string, CalendarItem[]>()
  for (const item of items) {
    const key = dayKey(item.at, timeZone)
    const list = map.get(key)
    if (list) list.push(item)
    else map.set(key, [item])
  }
  for (const list of map.values()) list.sort((a, b) => a.at.localeCompare(b.at))
  return map
}

export type MonthCell = { key: string; day: number; inMonth: boolean }

/** A month as weeks of seven days (Monday first), padded with the neighbouring months' days. */
export function monthGrid(year: number, month: number): MonthCell[][] {
  const first = new Date(Date.UTC(year, month - 1, 1))
  const lead = (first.getUTCDay() + 6) % 7
  const start = Date.UTC(year, month - 1, 1 - lead)
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const weeks = Math.ceil((lead + daysInMonth) / 7)
  const rows: MonthCell[][] = []
  for (let w = 0; w < weeks; w += 1) {
    const row: MonthCell[] = []
    for (let d = 0; d < 7; d += 1) {
      const at = new Date(start + (w * 7 + d) * 86400000)
      row.push({ key: `${at.getUTCFullYear()}-${pad(at.getUTCMonth() + 1)}-${pad(at.getUTCDate())}`, day: at.getUTCDate(), inMonth: at.getUTCMonth() === month - 1 })
    }
    rows.push(row)
  }
  return rows
}

/** The ISO range (inclusive start, exclusive end) a month grid covers, padded a day each side for zones. */
export function monthRange(year: number, month: number): { from: string; to: string } {
  const grid = monthGrid(year, month)
  const first = grid[0][0].key
  const last = grid[grid.length - 1][6].key
  const from = new Date(`${first}T00:00:00Z`).getTime() - 86400000
  const to = new Date(`${last}T00:00:00Z`).getTime() + 2 * 86400000
  return { from: new Date(from).toISOString(), to: new Date(to).toISOString() }
}

/** Move an instant to another day, keeping its time of day in the zone. */
export function moveToDay(iso: string, targetDay: string, timeZone: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(targetDay)
  if (!m) return null
  const p = zonedParts(iso, timeZone)
  return zonedTimeToIso(Number(m[1]), Number(m[2]), Number(m[3]), p.hour, p.minute, timeZone)
}

/** Whether an item can be dragged to reschedule: only scheduled publishes and unpublishes, never held ones. */
export const isDraggable = (item: Pick<CalendarItem, 'kind' | 'held'>): boolean => !item.held && (item.kind === 'scheduled' || item.kind === 'unpublish')

/** Held for review: an approval is still needed before it can go live. */
export const isHeld = (reviewStatus: unknown): boolean => reviewStatus === 'in_review' || reviewStatus === 'changes_requested'

export type CalendarFilters = { statuses?: string[]; types?: string[]; category?: string | null }

export function filterItems(items: CalendarItem[], f: CalendarFilters): CalendarItem[] {
  return items.filter((i) => (!f.statuses?.length || f.statuses.includes(i.kind)) && (!f.types?.length || f.types.includes(i.collection)) && (!f.category || (i.categories ?? []).includes(f.category)))
}

/** Parse `YYYY-MM`; the current month in the zone when missing or bad. */
export function parseMonth(v: unknown, nowIso: string, timeZone: string): { year: number; month: number } {
  const m = /^(\d{4})-(\d{2})$/.exec(typeof v === 'string' ? v : '')
  if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) return { year: Number(m[1]), month: Number(m[2]) }
  const p = zonedParts(nowIso, timeZone)
  return { year: p.year, month: p.month }
}

export const shiftMonth = (year: number, month: number, delta: number): { year: number; month: number } => {
  const total = year * 12 + (month - 1) + delta
  return { year: Math.floor(total / 12), month: (total % 12) + 1 }
}
