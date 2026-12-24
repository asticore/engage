import React, { Suspense } from 'react'

import { loadStreak } from '@/features/rewards/streakStore'
import type { LockUser } from '@/features/roles/locks'

import { StreakChip } from './StreakChip'

async function Streak({ user }: { user: unknown }) {
  const streak = await loadStreak(user as LockUser)
  return streak ? <StreakChip initial={streak} /> : null
}

/** The signed-in person's weekly streak, or nothing when the game layer is off for them. Never holds up the page. */
export function StreakSlot({ user }: { user: unknown }) {
  return (
    <Suspense fallback={null}>
      <Streak user={user} />
    </Suspense>
  )
}
