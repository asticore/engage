/**
 * A stable house style per brand. Two sites on one install get different rhythm and habits, and the same
 * site always gets the same ones, so its copy stays consistent. Written brand voice always wins; these
 * only fill the gaps it leaves. Pure.
 */

import type { AiSkill } from './skills'

export type BrandProfile = {
  siteName: string
  tagline?: string
  brandVoice?: string
  seed?: string
  /** Edited in Settings: extra phrases to avoid, shipped phrases to allow, extra rules, real samples. */
  avoid?: string[]
  allow?: string[]
  houseRules?: string
  samples?: string
  /** Named instructions added in Settings. */
  skills?: AiSkill[]
}

const fnv1a = (s: string): number => {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h >>> 0
}

const RHYTHM = [
  'Short, plain sentences, with a longer one now and then.',
  'Medium sentences that read like speech, with the odd fragment for emphasis.',
  'Measured and calm, one idea per sentence, little decoration.',
  'Warm and direct, as if talking across a counter.',
]
const OPENING = [
  'Open with a concrete detail from the brief, not a general claim.',
  'Open with a plain statement of what this is and who it helps.',
  'Open from the reader\'s situation, in one sentence.',
  'Open with the most useful fact first.',
]
const DETAIL = [
  'Prefer named things, places, numbers and materials the brief gives over adjectives.',
  'Prefer verbs over adjectives. Say what happens, not how impressive it is.',
  'Prefer small specific examples over broad statements.',
]
const pick = <T,>(list: readonly T[], h: number, shift: number): T => list[((h >>> shift) % list.length + list.length) % list.length]!

/** The house style lines for a brand. Deterministic. */
export function brandHouseStyle(brand: BrandProfile): string[] {
  const h = fnv1a(`${brand.siteName.toLowerCase()}|${brand.seed ?? ''}`)
  return [pick(RHYTHM, h, 0), pick(OPENING, h, 5), pick(DETAIL, h, 10)]
}
