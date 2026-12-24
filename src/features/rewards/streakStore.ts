/** Loads and changes one person's weekly streak. Rules: streak.ts. Saved data: breaks.ts. */

import { cache } from 'react'

import { resolveD1Binding } from '@/cms/db/connect'
import { addDays } from '@/features/calendar/model'
import type { LockUser } from '@/features/roles/locks'

import { BADGE_ACTIONS } from './badges'
import { readInventory, spendPauses } from './inventory'
import { PASSIVE_ACTIONS } from './rewardActions'
import { readStreakData, saveBreaks, saveState, siteToday, type StreakData } from './breaks'
import { rewardsOn } from './gate'
import { activeDays, type RewardsD1 } from './store'
import { breakSpans, cleanHoliday, currentStreak, HOLIDAYS_MAX, settleWeeks, siteOffSpans, weekOf, type Holiday, type Streak } from './streak'

/** A signed-in person: the session user with a known id. */
export type Person = NonNullable<LockUser> & { id: number }

type Loaded = StreakData & { streak: Streak }

/** Reads the streak and settles the weeks that have finished since the last look. */
async function loadAndSettle(db: D1Database, user: Person, today: string): Promise<Loaded> {
  const data = await readStreakData(db, user.id)
  const days = await activeDays(db as unknown as RewardsD1, user.id, data.state ? addDays(data.state.through, 7) : '', [...PASSIVE_ACTIONS, ...BADGE_ACTIONS])
  const spans = [...siteOffSpans(data.log, user), ...breakSpans(data.breaks)]
  const week = weekOf(today)
  // A bought pause week is only needed when a finished week is left to settle, so the record is read only then.
  const owned = data.state && addDays(data.state.through, 7) < week ? await readInventory(db, user.id) : null
  const used: string[] = []
  const state = settleWeeks(data.state, days, spans, week, (missed) => {
    if (owned?.covered.includes(missed)) return true
    if (!owned || used.length >= owned.pauses) return false
    used.push(missed)
    return true
  })
  if (used.length) await spendPauses(db, user.id, used)
  if (state && state !== data.state) await saveState(db, user.id, state)
  return { ...data, state, streak: currentStreak(state, days, spans, today) }
}

/** The signed-in person's streak, or null when the game layer is off for them. Pass the session user. */
export const loadStreak = cache(async (user: LockUser): Promise<Streak | null> => {
  try {
    if (!user?.id || !(await rewardsOn(user))) return null
    return (await loadAndSettle(await resolveD1Binding(), user as Person, await siteToday())).streak
  } catch (error) {
    console.error('Could not read the streak:', error)
    return null
  }
})

/** The streak as it stands now, and the week it is in. The caller has asked the gate. */
export async function streakNow(user: Person): Promise<{ streak: Streak; week: string }> {
  const today = await siteToday()
  return { streak: (await loadAndSettle(await resolveD1Binding(), user, today)).streak, week: weekOf(today) }
}

/** Holidays that are not over yet, soonest first. */
export async function readHolidays(userId: number): Promise<Holiday[]> {
  const [{ breaks }, today] = await Promise.all([readStreakData(await resolveD1Binding(), userId), siteToday()])
  return breaks.holidays.filter((h) => h.to >= today)
}

/** Adds a holiday. Null when the dates cannot be used or the list is full. */
export async function addHoliday(user: Person, value: unknown): Promise<Holiday[] | null> {
  const today = await siteToday()
  const holiday = cleanHoliday(value, today)
  if (!holiday) return null
  return changeHolidays(user, today, (list) =>
    list.length >= HOLIDAYS_MAX ? null : [...list.filter((h) => h.from !== holiday.from), holiday].sort((a, b) => a.from.localeCompare(b.from)),
  )
}

export async function removeHoliday(user: Person, from: string): Promise<Holiday[] | null> {
  return changeHolidays(user, await siteToday(), (list) => list.filter((h) => h.from !== from))
}

async function changeHolidays(user: Person, today: string, change: (list: Holiday[]) => Holiday[] | null): Promise<Holiday[] | null> {
  const db = await resolveD1Binding()
  // Settled first: after that, breaks that ended before this week are no longer needed and can go.
  const { breaks } = await loadAndSettle(db, user, today)
  const week = weekOf(today)
  const holidays = change(breaks.holidays.filter((h) => h.to >= week))
  if (!holidays) return null
  await saveBreaks(db, user.id, { holidays, off: breaks.off.filter((o) => o.until === null || o.until > week) })
  return holidays.filter((h) => h.to >= today)
}
