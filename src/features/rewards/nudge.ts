/**
 * The weekly note "Your site this week": what it says. Pure: no database, no sending.
 * Rules: docs/agent-reference.md section 7. Sending: nudgeSend.ts. Saved data: nudgeStore.ts.
 */

import type { EmailBlock } from '@/features/email/design/types'
import type { UiStringKey, UiStringVars } from '@/features/uiStrings'

import { formatMinutes } from '@/features/timeSaved/model'

import type { Recap } from './recap'
import type { Streak } from './streak'
import { streakWords } from './streakWords'

export const NUDGE_CHOICES = ['email', 'push', 'off'] as const
export type NudgeChoice = (typeof NUDGE_CHOICES)[number]

export type NudgeFacts = {
  streak: Streak | null
  /** `before` is the reading from a week ago, null when there is none. */
  score: { now: number; before: number | null } | null
  step: { title: string; description: string; href: string } | null
  /** Last week's points and badges, left out when nothing was earned. */
  recap?: Recap | null
  /** Minutes Engage saved this month, left out when none. */
  savedMinutes?: number
}

type Translate = (key: UiStringKey, vars?: UiStringVars) => string

export type Nudge = { subject: string; lines: string[]; step: NudgeFacts['step'] }

/** The words of one note. Null when there is nothing worth a message. */
export function buildNudge({ streak, score, step, recap, savedMinutes }: NudgeFacts, t: Translate): Nudge | null {
  if (!step && !streak?.weeks) return null
  const lines: string[] = []
  if (streak) {
    const { count, hint } = streakWords(streak, t)
    lines.push(streak.weeks > 0 ? `${count}. ${hint}` : count)
  }
  if (recap) lines.push(t('home.recapLine', { points: recap.points, badges: recap.badges }))
  if (savedMinutes) lines.push(t('home.timeSaved', { time: formatMinutes(savedMinutes) }))
  if (score) {
    const change = score.before === null ? 0 : score.now - score.before
    lines.push(t(change > 0 ? 'nudge.scoreUp' : change < 0 ? 'nudge.scoreDown' : 'nudge.score', { score: score.now, count: Math.abs(change) }))
  }
  return { subject: t('nudge.title'), lines, step }
}

/** Email blocks and the values for their placeholders. Task text goes in as a value, so it can never add a link or markup. */
export function nudgeEmail(nudge: Nudge, links: { step: string; stop: string }, t: Translate): { blocks: EmailBlock[]; vars: Record<string, string> } {
  const { step } = nudge
  const blocks: EmailBlock[] = [
    { type: 'heading', text: nudge.subject, level: 1, align: 'left' },
    ...nudge.lines.map((text): EmailBlock => ({ type: 'text', text, align: 'left' })),
  ]
  if (step) {
    blocks.push(
      { type: 'heading', text: t('home.nextStep'), level: 2, align: 'left' },
      { type: 'text', text: step.description ? '**{{title}}**\n{{description}}' : '**{{title}}**', align: 'left' },
      { type: 'button', label: t('nudge.commit'), url: links.step, align: 'left' },
    )
  }
  blocks.push({ type: 'divider' }, { type: 'text', text: `${t('nudge.why')} [${t('nudge.stop')}](${links.stop})`, align: 'left' })
  return { blocks, vars: { title: step?.title ?? '', description: step?.description ?? '' } }
}
