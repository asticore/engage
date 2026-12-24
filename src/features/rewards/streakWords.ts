import type { UiStringKey, UiStringVars } from '@/features/uiStrings'

import type { Streak } from './streak'

/** The streak in words, for the sidebar chip and the weekly note. `count` is the headline, `hint` what to do. */
export function streakWords(streak: Streak, t: (key: UiStringKey, vars?: UiStringVars) => string): { count: string; hint: string } {
  const { weeks, longest, status, pauseFree } = streak
  return {
    count: weeks > 0 ? t('rewards.streakCount', { count: weeks }) : t(longest > 0 ? 'rewards.streakStartNew' : 'rewards.streakStart'),
    hint:
      status === 'done' ? t('rewards.streakDone')
      : status === 'paused' ? t('rewards.streakPaused')
      : pauseFree && weeks > 0 ? `${t('rewards.streakOpen')} ${t('rewards.streakPauseFree')}`
      : t('rewards.streakOpen'),
  }
}
