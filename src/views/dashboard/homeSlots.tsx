import type { ReactNode } from 'react'

import { getAdminContext } from '@/admin/auth'
import { getAdminUi, type AdminUiServer } from '@/admin/i18n/serverUi'
import { StreakChip } from '@/admin/ui/StreakChip'
import type { Engine, TypedUser } from '@/engine'
import type { FeatureFlags } from '@/features/registry'
import { goalRights } from '@/features/rewards/goalAutomations'
import type { Can } from '@/features/rewards/goals'
import { loadGoals } from '@/features/rewards/goalStore'
import { loadTeamBoard } from '@/features/rewards/teamBoard'
import { loadStreak } from '@/features/rewards/streakStore'
import type { LockUser } from '@/features/roles/locks'

import { TeamBoard } from './TeamBoard'
import { WeeklyGoals } from './WeeklyGoals'

/**
 * Places on Home for parts that are built on their own. A part that is off, or not built yet, leaves its key out and
 * Home draws nothing in its place: never a placeholder number.
 *
 * `streak`, `score` and `timeSaved` sit in the top band, which is always dark, so they need light text.
 * `goals` is a full-width section between the next step and the numbers.
 * `team` is a section after the tasks: this week's team board.
 *
 * Streak, goals and the team board belong to the game layer: ask `src/features/rewards/gate.ts` before filling them.
 */
export type HomeSlots = { streak?: ReactNode; score?: ReactNode; timeSaved?: ReactNode; goals?: ReactNode; team?: ReactNode }

export type HomeSlotArgs = { engine: Engine; user: TypedUser | null; flags: Partial<FeatureFlags>; t: AdminUiServer['t'] }

export async function loadHomeSlots({ user, flags, t }: HomeSlotArgs): Promise<HomeSlots> {
  const person = user as unknown as LockUser
  // The gate is asked inside each read, and the streak is shared with the sidebar's chip. A failure must not take Home down.
  const [streak, goals, board] = await Promise.all([
    loadStreak(person).catch((): null => null),
    loadGoalsSlot(person, flags).catch((): null => null),
    user ? loadTeamBoard(person) : null,
  ])
  return {
    ...(streak ? { streak: <StreakChip initial={streak} /> } : {}),
    ...(goals ? { goals } : {}),
    ...(board ? { team: <TeamBoard rows={board} me={Number((user as { id?: unknown } | null)?.id)} t={t} /> } : {}),
  }
}

async function loadGoalsSlot(user: LockUser, flags: HomeSlotArgs['flags']): Promise<ReactNode> {
  const context = await getAdminContext()
  const goals = await loadGoals(user, context.isAdmin, goalRights(context.can as unknown as Can, Boolean(flags.blog)))
  return goals ? <WeeklyGoals goals={goals} t={(await getAdminUi()).t} /> : null
}
