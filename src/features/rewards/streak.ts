/**
 * Weekly streak rules. Pure: no database. A week runs Monday to Sunday and counts when it has at least one real action.
 * Finished weeks are settled once into a small saved state, so a long streak never re-reads its whole history.
 */

import { addDays, dateOf, weekStart } from '@/features/calendar/model'
import type { LockUser } from '@/features/roles/locks'

import { rewardsAllowed, type RewardsSettings } from './settings'

/** Recorded awards that happen without the person doing anything. They must not keep a streak alive. */
export const PASSIVE_ACTIONS: readonly string[] = ['automation.run', 'sale.first']

/** Days from `from` up to, not including, `until`. */
export type Span = { from: string; until: string }
export type Holiday = { from: string; to: string }
export type StreakBreaks = { holidays: Holiday[]; off: { from: string; until: string | null }[] }
export type SettingsLog = { from: string; settings: RewardsSettings }[]

/** Everything up to and including the week that starts on `through`. `pausedMonth` is the month of the last pause used. */
export type StreakState = { through: string; count: number; longest: number; pausedMonth: string }

export type Streak = {
  weeks: number
  longest: number
  /** `risk`: Friday or later, nothing done yet and no free pause left. `none`: no streak at the moment. */
  status: 'done' | 'open' | 'risk' | 'paused' | 'none'
  /** The free pause of this month is unused. */
  pauseFree: boolean
}

export const HOLIDAY_MAX_DAYS = 60
export const HOLIDAYS_MAX = 20
const FOREVER = '9999-12-31'
const FRIDAY = 4

export const weekOf = (day: string): string => weekStart(day, 1)
const monthOf = (week: string): string => week.slice(0, 7)

/** The times the owner's switch or role list kept this person out. */
export function siteOffSpans(log: SettingsLog, user: LockUser): Span[] {
  return log.flatMap((entry, i) => (rewardsAllowed(entry.settings, user) ? [] : [{ from: entry.from, until: log[i + 1]?.from ?? FOREVER }]))
}

export function breakSpans(breaks: StreakBreaks): Span[] {
  return [
    ...breaks.holidays.map((h) => ({ from: h.from, until: addDays(h.to, 1) })),
    ...breaks.off.map((o) => ({ from: o.from, until: o.until ?? FOREVER })),
  ]
}

/** A week with even one protected day never breaks a streak. */
const isProtected = (week: string, spans: Span[]): boolean => spans.some((s) => s.from < s.until && s.from < addDays(week, 7) && s.until > week)

/** Settles every finished week before `thisWeek`. `days` are the active days after the saved state. Null: nothing done yet. */
export function settleWeeks(state: StreakState | null, days: string[], spans: Span[], thisWeek: string): StreakState | null {
  const active = new Set(days.map(weekOf))
  const first = state ? addDays(state.through, 7) : days[0] ? weekOf(days[0]) : thisWeek
  if (first >= thisWeek) return state
  const next = state ? { ...state } : { through: '', count: 0, longest: 0, pausedMonth: '' }
  for (let week = first; week < thisWeek; week = addDays(week, 7)) {
    next.through = week
    if (active.has(week)) {
      next.count += 1
      next.longest = Math.max(next.longest, next.count)
    } else if (next.count > 0 && !isProtected(week, spans)) {
      if (next.pausedMonth === monthOf(week)) next.count = 0
      else next.pausedMonth = monthOf(week)
    }
  }
  return next
}

export function currentStreak(state: StreakState | null, days: string[], spans: Span[], today: string): Streak {
  const week = weekOf(today)
  const done = days.some((day) => weekOf(day) === week)
  const weeks = (state?.count ?? 0) + (done ? 1 : 0)
  const pauseFree = state?.pausedMonth !== monthOf(week)
  const late = (dateOf(today).getUTCDay() + 6) % 7 >= FRIDAY
  const status = done ? 'done' : weeks === 0 ? 'none' : isProtected(week, spans) ? 'paused' : late && !pauseFree ? 'risk' : 'open'
  return { weeks, longest: Math.max(state?.longest ?? 0, weeks), status, pauseFree }
}

const isDay = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = dateOf(value)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

/** A holiday can only be set ahead: it starts today or later, within a year, and lasts at most 60 days. */
export function cleanHoliday(value: unknown, today: string): Holiday | null {
  const { from, to } = (value ?? {}) as { from?: unknown; to?: unknown }
  if (!isDay(from) || !isDay(to)) return null
  if (from < today || to < from || from > addDays(today, 366) || to >= addDays(from, HOLIDAY_MAX_DAYS)) return null
  return { from, to }
}
