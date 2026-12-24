/** Loads one person's goals for this week, picking them on the first look of the week. Rules: goals.ts. */

import { cache } from 'react'

import { resolveD1Binding } from '@/cms/db/connect'
import type { D1 } from '@/features/automations/store'
import type { LockUser } from '@/features/roles/locks'
import { loadSiteScore } from '@/features/siteScore/store'
import { getMeta, setMeta } from '@/features/updates/state'

import { award } from './award'
import { siteToday } from './breaks'
import { rewardsOn } from './gate'
import { ensureGoalAutomations, offeredGoals, syncGoalTasks } from './goalAutomations'
import { isFinished, parseGoalWeek, pickGoals, updateGoals, type Can, type SavedGoal } from './goals'
import { actionCounts, lastEventId, type RewardsD1 } from './store'
import { weekOf } from './streak'

/** Deleted by a privacy erasure (features/privacy/erase.ts). */
const goalsKey = (userId: number): string => `rewards_goals:${userId}`

/** This week's goals of the signed-in person, or null when the game layer is off for them or there is nothing they can do. */
export const loadGoals = cache(async (user: LockUser, isAdmin: boolean, can: Can): Promise<SavedGoal[] | null> => {
  try {
    if (!user?.id || !(await rewardsOn(user))) return null
    const userId = Number(user.id)
    const db = await resolveD1Binding()
    const events = db as unknown as RewardsD1
    await ensureGoalAutomations(db as unknown as D1)
    const [text, score, today, offered] = await Promise.all([getMeta(db, goalsKey(userId)), loadSiteScore(), siteToday(), offeredGoals(db as unknown as D1)])
    const saved = parseGoalWeek(text)
    const week = weekOf(today)
    const current = saved?.week === week
      ? updateGoals(saved, await actionCounts(events, userId, saved.after), score)
      : { week, after: await lastEventId(events, userId), goals: pickGoals(score, { isAdmin, can, offered }, saved) }
    if (current !== saved) {
      // Tasks first: if adding them fails, the next look tries again.
      await syncGoalTasks(db as unknown as D1, userId, current)
      await setMeta(db, goalsKey(userId), JSON.stringify(current))
      // All of this week's goals finished: recorded once a week, and that opens the reward chest.
      if (current.goals.length > 0 && current.goals.every(isFinished)) award(user, { action: 'goals.finish', itemId: `goals:${current.week}` })
    }
    const shown = current.goals.filter((goal) => offered.has(goal.key))
    return shown.length > 0 ? shown : null
  } catch (error) {
    console.error('Could not read the weekly goals:', error)
    return null
  }
})
