/**
 * The points total and the newest event id for the person on the page, for the points toast and the progress bar.
 * Server only. The page never fails because of points.
 */

import { resolveD1Binding } from '@/cms/db/connect'
import type { LockUser } from '@/features/roles/locks'

import { rewardsOn } from './gate'
import { lastEventId, totalPoints, type RewardsD1 } from './store'

export async function loadRewardsState(user: LockUser): Promise<{ total: number; lastId: number } | null> {
  try {
    if (!user?.id || !(await rewardsOn(user))) return null
    const d1 = (await resolveD1Binding()) as unknown as RewardsD1
    const userId = Number(user.id)
    const [total, lastId] = await Promise.all([totalPoints(d1, userId), lastEventId(d1, userId)])
    return { total, lastId }
  } catch {
    return null
  }
}
