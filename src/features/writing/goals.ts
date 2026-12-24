/** What the person is writing for. Kept in their browser; shapes a few checks and the AI actions. */

import type { Issue } from './checks'

export const GOALS = {
  audience: ['General', 'Customers', 'Experts'],
  formality: ['Neutral', 'Casual', 'Formal'],
  intent: ['Inform', 'Sell', 'Explain', 'Support'],
} as const

export type Goals = { audience: string; formality: string; intent: string }

export const DEFAULT_GOALS: Goals = { audience: 'General', formality: 'Neutral', intent: 'Inform' }

/** Anything not on the lists falls back to the default, so stored or posted values can reach a prompt safely. */
export function cleanGoals(value: unknown): Goals {
  const raw = (value ?? {}) as Partial<Record<keyof Goals, unknown>>
  const pick = (key: keyof Goals) => ((GOALS[key] as readonly unknown[]).includes(raw[key]) ? (raw[key] as string) : DEFAULT_GOALS[key])
  return { audience: pick('audience'), formality: pick('formality'), intent: pick('intent') }
}

export const goalsLine = (goals: Goals): string => `Write for this audience: ${goals.audience}. Formality: ${goals.formality}. Purpose: ${goals.intent}.`

export function goalIssues(text: string, goals: Goals): Issue[] {
  if (goals.formality !== 'Formal') return []
  return [...text.matchAll(/(?<![\p{L}])\p{L}+['’](?:t|re|ve|ll|m|d)(?![\p{L}])/giu)].map((m): Issue => ({
    start: m.index,
    end: m.index + m[0].length,
    kind: 'style',
    message: 'Contraction. Write it in full for formal copy.',
    fixes: [],
  }))
}
