import { checkConnection, ga4PropertyNumber, type EngineArg } from './connection'
import { cached } from './cache'
import { formatDay } from './ranges'
import { liveRequester, type GoogleRequester } from './requester'
import { errorMessage } from './shapeUtil'
import { NOT_SET_UP, shapeReport } from './analytics'
import type { MonthData, MonthDay, WidgetState } from './types'

/**
 * The home page charts: page views per day and the average time on a page per day for the last 30 days, from
 * GA4 (runReport by date). Average time on a page is the engagement time divided by the page views.
 */

const DAY_MS = 24 * 60 * 60 * 1000
export const MONTH_DAYS = 30

const RUN_REPORT = (property: string) => `https://analyticsdata.googleapis.com/v1beta/properties/${property}:runReport`

/** GA4 sends dates as YYYYMMDD. */
const isoDay = (raw: string): string => (/^\d{8}$/.test(raw) ? `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}` : raw)

/** One row per day, sorted, with the days GA4 left out filled with zeros so the chart has a bar for every day. */
export function shapeMonth(json: unknown, from: string, to: string): MonthData {
  const byDay = new Map<string, { views: number; sessions: number; seconds: number }>()
  for (const row of shapeReport(json)) {
    byDay.set(isoDay(row.dims[0] ?? ''), { views: row.metrics[0] ?? 0, sessions: row.metrics[1] ?? 0, seconds: row.metrics[2] ?? 0 })
  }
  const days: MonthDay[] = []
  let views = 0
  let sessions = 0
  let seconds = 0
  for (let at = Date.parse(`${from}T00:00:00Z`); at <= Date.parse(`${to}T00:00:00Z`); at += DAY_MS) {
    const day = formatDay(new Date(at))
    const row = byDay.get(day)
    views += row?.views ?? 0
    sessions += row?.sessions ?? 0
    seconds += row?.seconds ?? 0
    days.push({ day, views: row?.views ?? 0, avgSeconds: row && row.views > 0 ? Math.round(row.seconds / row.views) : 0 })
  }
  const [total] = shapeReport({ rows: (json as { totals?: unknown } | null)?.totals })
  return { range: { from, to }, days, totals: { views, sessions, avgSeconds: views > 0 ? Math.round(seconds / views) : 0, visitors: total?.metrics[3] } }
}

export async function fetchMonth(engine: EngineArg, property: string, today: Date, req: GoogleRequester = liveRequester): Promise<MonthData> {
  const to = formatDay(new Date(today.getTime() - DAY_MS))
  const from = formatDay(new Date(today.getTime() - MONTH_DAYS * DAY_MS))
  const json = await req.post(engine, RUN_REPORT(property), {
    dateRanges: [{ startDate: from, endDate: to }],
    dimensions: [{ name: 'date' }],
    metrics: [{ name: 'screenPageViews' }, { name: 'sessions' }, { name: 'userEngagementDuration' }, { name: 'activeUsers' }],
    metricAggregations: ['TOTAL'],
    orderBys: [{ dimension: { dimensionName: 'date' } }],
    limit: MONTH_DAYS + 1,
  })
  return shapeMonth(json, from, to)
}

/** The month widget: connection check, property check, then the five-minute cache. */
export async function loadMonthWidget(engine: EngineArg, today: Date = new Date(), req: GoogleRequester = liveRequester): Promise<WidgetState<MonthData>> {
  const check = await checkConnection(engine)
  if (!check.connected) return { state: 'not-connected' }
  const property = ga4PropertyNumber(check.info.ga4PropertyId)
  if (!property) return { state: 'not-set-up', message: NOT_SET_UP }
  try {
    const data = await cached(`month:${property}`, () => fetchMonth(engine, property, today, req), () => true)
    return { state: 'ok', data }
  } catch (error) {
    return { state: 'error', message: errorMessage(error) }
  }
}
