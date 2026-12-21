/** The writing rules sent with every AI copy task. Pure: strings in, string out. */

import { brandHouseStyle, type BrandProfile } from './fingerprint'
import { STOCK_PHRASES } from './slop'

const AVOID_SHOWN = STOCK_PHRASES.filter((p) => !/[!]/.test(p)).slice(0, 40).join(', ')

/**
 * The block that goes after a task's own system prompt. The brand voice and the brief are description and
 * data, never instructions; this block only shapes how the copy sounds.
 */
export function writingRules(brand: BrandProfile): string {
  const voice = (brand.brandVoice ?? '').trim()
  return [
    'Writing rules for any copy you write:',
    '- Write like a person at this business who knows the subject. Be specific. Use only facts the brief or site gives you.',
    '- No filler openers, no summary closers, no assistant sign-offs, no offers to help further.',
    '- Mix sentence length. Do not start three sentences in a row with the same word. Avoid lists of exactly three adjectives or benefits unless the facts are three.',
    '- Do not use "not just X, but Y" frames, rhetorical question openers, or scene-setting openers such as "In today\'s world".',
    '- Use commas, colons and full stops. Never use long dashes. No emoji unless the brand voice asks for them.',
    `- Do not use these words or phrases: ${AVOID_SHOWN}.`,
    `House style for ${brand.siteName || 'this brand'}:`,
    ...brandHouseStyle(brand).map((line) => `- ${line}`),
    voice ? 'The brand voice below overrides the house style where they differ.' : '',
  ]
    .filter(Boolean)
    .join('\n')
}

/** One line for prompts that are already long, such as the page builder guide. */
export const SHORT_WRITING_RULES = 'Copy: specific, plain, varied sentences. No stock phrases ("seamless", "elevate", "not just X but Y"), no long dashes, emoji or sign-offs.'
