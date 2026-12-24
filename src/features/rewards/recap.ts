/** Last week in numbers, for Monday's Home and the weekly email. Read from the reward events: no tables of its own. */

import { resolveD1Binding } from '@/cms/db/connect'
import { addDays } from '@/features/calendar/model'
import type { LockUser } from '@/features/roles/locks'

import { siteToday } from './breaks'
import { rewardsOn } from './gate'
import { REWARD_EVENTS } from './store'
import { weekOf } from './streak'

export type Recap = { points: number; badges: number }

/** What the person earned in the last full week (Monday to Sunday). Null when the game layer is off for them or they earned nothing. */
export async function loadRecap(user: LockUser): Promise<Recap | null> {
  if (!user?.id || !(await rewardsOn(user))) return null
  const monday = weekOf(await siteToday())
  const db = await resolveD1Binding()
  const row = await db
    .prepare(
      `SELECT COALESCE(SUM(points), 0) AS points, COALESCE(SUM(action LIKE 'badge.%'), 0) AS badges
       FROM ${REWARD_EVENTS} WHERE user_id = ?1 AND day BETWEEN ?2 AND ?3`,
    )
    .bind(Number(user.id), addDays(monday, -7), addDays(monday, -1))
    .first<Recap>()
  const points = Number(row?.points ?? 0)
  const badges = Number(row?.badges ?? 0)
  return points > 0 || badges > 0 ? { points, badges } : null
}

/** `loadRecap` on a Monday in the site's time zone, null on other days. */
export async function loadMondayRecap(user: LockUser): Promise<Recap | null> {
  const today = await siteToday()
  return weekOf(today) === today ? loadRecap(user) : null
}
