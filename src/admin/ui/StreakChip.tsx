'use client'

import React, { useEffect, useState } from 'react'

import { AdminLink } from '@/admin/adminRoute/AdminLink'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { MY_PREFERENCES_PATH } from '@/admin/ui/MyPreferencesLink'
import type { Streak } from '@/features/rewards/streak'

/** Sent on `window` after the server has recorded an award. */
const AWARD_EVENT = 'engage:celebrate'

/** Flame and number of weeks. Links to My preferences, where holidays and the on/off switch are. */
export function StreakChip({ initial }: { initial: Streak }) {
  const t = useAdminT()
  // A reload belongs to the server value it replaced: a newer server render wins over it.
  const [reloaded, setReloaded] = useState<{ after: Streak; streak: Streak | null } | null>(null)
  const streak = reloaded?.after === initial ? reloaded.streak : initial

  const done = streak?.status === 'done'
  useEffect(() => {
    if (done) return
    const reload = async () => {
      const res = await fetch('/api/admin-rewards-streak').catch((): null => null)
      if (res?.ok) setReloaded({ after: initial, streak: ((await res.json()) as { streak: Streak | null }).streak })
    }
    window.addEventListener(AWARD_EVENT, reload)
    return () => window.removeEventListener(AWARD_EVENT, reload)
  }, [done, initial])

  if (!streak) return null
  const { weeks, longest, status, pauseFree } = streak
  const start = t(longest > 0 ? 'rewards.streakStartNew' : 'rewards.streakStart')
  const hint =
    status === 'done' ? t('rewards.streakDone')
    : status === 'paused' ? t('rewards.streakPaused')
    : pauseFree && weeks > 0 ? `${t('rewards.streakOpen')} ${t('rewards.streakPauseFree')}`
    : t('rewards.streakOpen')
  const label = `${weeks > 0 ? t('rewards.streakCount', { count: weeks }) : start}. ${hint}`

  return (
    <AdminLink aria-label={label} className={`streak-chip streak-chip--${status}`} path={MY_PREFERENCES_PATH} prefetch={false} title={label}>
      <svg aria-hidden="true" height="16" strokeLinejoin="round" strokeWidth="1.6" viewBox="0 0 16 16" width="16">
        <path d="M8.4 1.2c.5 2.4 4.6 4.3 4.6 8.3a5 5 0 0 1-10 0c0-1.9.9-3.2 2-4.3.2 1.2.7 1.9 1.4 2.3C6.2 5.2 6.8 2.8 8.4 1.2Z" />
      </svg>
      {weeks > 0 ? <span>{weeks}</span> : <span className="streak-chip__start">{start}</span>}
    </AdminLink>
  )
}
