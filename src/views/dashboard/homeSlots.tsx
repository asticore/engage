import type { ReactNode } from 'react'

import { getAdminUi } from '@/admin/i18n/serverUi'
import type { AdminUiServer } from '@/admin/i18n/serverUi'
import { StreakChip } from '@/admin/ui/StreakChip'
import type { Engine, TypedUser } from '@/engine'
import type { FeatureFlags } from '@/features/registry'
import { loadTeamBoard } from '@/features/rewards/teamBoard'
import { loadBadges } from '@/features/rewards/badgeStore'
import { loadStreak } from '@/features/rewards/streakStore'
import { BadgeSection } from '@/features/rewards/ui/BadgeSection'
import type { LockUser } from '@/features/roles/locks'

import { TeamBoard } from './TeamBoard'

/**
 * Places on Home for parts that are built on their own. A part that is off, or not built yet, leaves its key out and
 * Home draws nothing in its place: never a placeholder number.
 *
 * `streak`, `score` and `timeSaved` sit in the top band, which is always dark, so they need light text.
 * `goals` is a full-width section between the next step and the numbers.
 * `team` and `badges` are sections after the tasks: this week's team board and the badge grid.
 *
 * Streak, goals, badges and the team board belong to the game layer: ask `src/features/rewards/gate.ts` before filling them.
 */
export type HomeSlots = { streak?: ReactNode; score?: ReactNode; timeSaved?: ReactNode; goals?: ReactNode; team?: ReactNode; badges?: ReactNode }

export type HomeSlotArgs = { engine: Engine; user: TypedUser | null; flags: Partial<FeatureFlags>; t: AdminUiServer['t'] }

export async function loadHomeSlots({ user, flags, t }: HomeSlotArgs): Promise<HomeSlots> {
  // The gate is asked inside, and the read is shared with the sidebar's chip. A failure must not take Home down.
  const person = user as unknown as LockUser
  const [streak, board, badges, ui] = await Promise.all([
    loadStreak(person).catch((): null => null),
    user ? loadTeamBoard(person) : null,
    loadBadges(person, Boolean(flags.ecommerce)),
    getAdminUi(),
  ])
  return {
    ...(streak ? { streak: <StreakChip initial={streak} /> } : {}),
    ...(board ? { team: <TeamBoard rows={board} me={Number((user as { id?: unknown } | null)?.id)} t={t} /> } : {}),
    ...(badges ? { badges: <BadgeSection badges={badges} ui={ui} /> } : {}),
  }
}
