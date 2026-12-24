import type { ReactNode } from 'react'

import { StreakChip } from '@/admin/ui/StreakChip'
import type { Engine, TypedUser } from '@/engine'
import type { FeatureFlags } from '@/features/registry'
import { loadStreak } from '@/features/rewards/streakStore'
import type { LockUser } from '@/features/roles/locks'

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

export async function loadHomeSlots({ user }: HomeSlotArgs): Promise<HomeSlots> {
  // The gate is asked inside, and the read is shared with the sidebar's chip. A failure must not take Home down.
  const streak = await loadStreak(user as unknown as LockUser).catch((): null => null)
  return streak ? { streak: <StreakChip initial={streak} /> } : {}
}
