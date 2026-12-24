/**
 * The points total, the newest event id and the celebration level and milestones still to show for the person on the page.
 * Server only. The page never fails because of points.
 */

import { resolveD1Binding } from '@/cms/db/connect'
import type { LockUser } from '@/features/roles/locks'

import { waitingCheers } from './cheers'
import { rewardsOn } from './gate'
import { readInventory } from './inventory'
import type { CelebrateLevel, Cheer } from './milestones'
import { lastEventId, totalPoints, type RewardsD1 } from './store'

export async function loadRewardsState(user: LockUser): Promise<{ total: number; lastId: number; celebrate: CelebrateLevel; cheers: Cheer[]; theme: string; frame: string } | null> {
  try {
    if (!user?.id || !(await rewardsOn(user))) return null
    const db = await resolveD1Binding()
    const d1 = db as unknown as RewardsD1
    const userId = Number(user.id)
    const [total, lastId, waiting, { theme, frame }] = await Promise.all([totalPoints(d1, userId), lastEventId(d1, userId), waitingCheers(db, userId), readInventory(db, userId)])
    return { total, lastId, celebrate: waiting.level, cheers: waiting.cheers, theme, frame }
  } catch {
    return null
  }
}
