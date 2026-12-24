/** Pure: turns the Integrations global's writing fields into a brand profile. */

import type { BrandProfile } from './fingerprint'
import { cleanSkills } from './skills'

const lines = (value: string, max = 60): string[] =>
  [...new Set(value.split('\n').map((l) => l.trim()).filter((l) => l.length >= 2 && l.length <= 80))].slice(0, max)

const text = (value: unknown, max: number): string => (typeof value === 'string' ? value.trim().slice(0, max) : '')

export type WritingSections = { avoid: string[]; allow: string[]; rules: string; samples: string }

/** Splits the one settings text into its sections. Text before the first heading counts as rules. */
export function parseWritingRules(raw: unknown): WritingSections {
  const out = { avoid: '', allow: '', rules: '', samples: '' }
  let current: keyof typeof out = 'rules'
  for (const line of (typeof raw === 'string' ? raw : '').split('\n')) {
    const head = /^\s*\[(avoid|allow|rules|samples)\]\s*(.*)$/i.exec(line)
    if (head) {
      current = head[1]!.toLowerCase() as keyof typeof out
      if (head[2]) out[current] += `${head[2]}\n`
      continue
    }
    out[current] += `${line}\n`
  }
  return { avoid: lines(out.avoid), allow: lines(out.allow), rules: out.rules.trim().slice(0, 1500), samples: out.samples.trim().slice(0, 3000) }
}

/** Builds the profile from the Integrations global's values. */
export function brandProfileFrom(site: { siteName?: string; tagline?: string }, g: Record<string, unknown> | null, rawRules: unknown = '', rawSkills: unknown = ''): BrandProfile {
  const w = parseWritingRules(rawRules)
  return {
    siteName: site.siteName ?? '',
    tagline: site.tagline,
    brandVoice: text(g?.blogBrandVoice, 600),
    avoid: w.avoid,
    allow: w.allow,
    houseRules: w.rules,
    samples: w.samples,
    skills: cleanSkills(rawSkills),
  }
}
