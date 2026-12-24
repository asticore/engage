import type { ReactNode } from 'react'

import { getAdminContext } from '@/admin/auth'
import type { AdminUiServer } from '@/admin/i18n/serverUi'
import { SiteScoreChip } from '@/admin/ui/SiteScoreChip'
import { StreakChip } from '@/admin/ui/StreakChip'
import type { Engine, TypedUser } from '@/engine'
import type { FeatureFlags } from '@/features/registry'
import { loadTeamBoard } from '@/features/rewards/teamBoard'
import { loadStreak } from '@/features/rewards/streakStore'
import type { LockUser } from '@/features/roles/locks'
import { canSeeScore } from '@/features/siteScore/model'
import { loadSiteScore } from '@/features/siteScore/store'

import { TeamBoard } from './TeamBoard'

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

export async function loadHomeSlots({ user, t }: HomeSlotArgs): Promise<HomeSlots> {
  // The gate is asked inside, and the read is shared with the sidebar's chip. A failure must not take Home down.
  const [streak, board, score] = await Promise.all([
    loadStreak(user as unknown as LockUser).catch((): null => null),
    user ? loadTeamBoard(user as unknown as LockUser) : null,
    loadHomeScore().catch((): null => null),
  ])
  return {
    ...(streak ? { streak: <StreakChip initial={streak} /> } : {}),
    ...(score ? { score: <SiteScoreChip score={score.score} /> } : {}),
    ...(board ? { team: <TeamBoard rows={board} me={Number((user as { id?: unknown } | null)?.id)} t={t} /> } : {}),
  }
}

/** The saved score, for people who can fix part of it. */
async function loadHomeScore() {
  if (!canSeeScore(await getAdminContext())) return null
  return loadSiteScore()
}
