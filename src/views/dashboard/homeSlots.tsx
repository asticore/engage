import type { ReactNode } from 'react'

import { getAdminContext } from '@/admin/auth'
import { getAdminUi } from '@/admin/i18n/serverUi'
import { StreakChip } from '@/admin/ui/StreakChip'
import type { Engine, TypedUser } from '@/engine'
import type { FeatureFlags } from '@/features/registry'
import { goalRights } from '@/features/rewards/goalAutomations'
import type { Can } from '@/features/rewards/goals'
import { loadGoals } from '@/features/rewards/goalStore'
import { loadStreak } from '@/features/rewards/streakStore'
import type { LockUser } from '@/features/roles/locks'

import { WeeklyGoals } from './WeeklyGoals'

/**
 * Places on Home for parts that are built on their own. A part that is off, or not built yet, leaves its key out and
 * Home draws nothing in its place: never a placeholder number.
 *
 * `streak`, `score` and `timeSaved` sit in the top band, which is always dark, so they need light text.
 * `goals` is a full-width section between the next step and the numbers.
 *
 * Streak and goals belong to the game layer: ask `src/features/rewards/gate.ts` before filling them.
 */
export type HomeSlots = { streak?: ReactNode; score?: ReactNode; timeSaved?: ReactNode; goals?: ReactNode }

export type HomeSlotArgs = { engine: Engine; user: TypedUser | null; flags: Partial<FeatureFlags> }

export async function loadHomeSlots({ user, flags }: HomeSlotArgs): Promise<HomeSlots> {
  const person = user as unknown as LockUser
  // The gate is asked inside each read, and the streak is shared with the sidebar's chip. A failure must not take Home down.
  const [streak, goals] = await Promise.all([loadStreak(person).catch((): null => null), loadGoalsSlot(person, flags).catch((): null => null)])
  return { ...(streak ? { streak: <StreakChip initial={streak} /> } : {}), ...(goals ? { goals } : {}) }
}

async function loadGoalsSlot(user: LockUser, flags: HomeSlotArgs['flags']): Promise<ReactNode> {
  const context = await getAdminContext()
  const goals = await loadGoals(user, context.isAdmin, goalRights(context.can as unknown as Can, Boolean(flags.blog)))
  return goals ? <WeeklyGoals goals={goals} t={(await getAdminUi()).t} /> : null
}
