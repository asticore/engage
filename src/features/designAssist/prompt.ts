/**
 * The design assistant's ask and reading of the answer. The model only ranks examples that already exist in the
 * owner's template libraries; it never writes markup, so what it picks is a vetted layout the visual builder understands.
 * Pure: the library list, the taste and the page summary come in, a prompt or a short ranked list comes out.
 */
import type { LibraryItemRow } from '@/features/templateLibraries/types'

import type { PageDigest } from './digest'
import { tasteLines, type Taste } from './taste'

/** What can be built from an example here: the site template kinds, loops and popups. */
export const ASSIST_KINDS = ['header', 'footer', 'archive-shop', 'archive-blog', 'single-product', 'single-post', 'single-event', 'not-found', 'search-results', 'loop', 'popup'] as const
export type AssistKind = (typeof ASSIST_KINDS)[number]

export const MAX_CANDIDATES = 40
export const MAX_SUGGESTIONS = 3

export type Suggestion = { key: string; reason: string }

/** Library items that can become the wanted kind. */
export function candidatesFor(items: LibraryItemRow[], kind: AssistKind): LibraryItemRow[] {
  const match = (item: LibraryItemRow): boolean => (kind === 'loop' ? item.type === 'loop' : kind === 'popup' ? item.type === 'popup' : item.type === 'site-template' && item.siteKind === kind)
  return items.filter(match).slice(0, MAX_CANDIDATES)
}

export type SuggestInput = {
  kind: AssistKind
  notes: string
  taste: Taste
  digest: PageDigest | null
  themeNote: string
  candidates: LibraryItemRow[]
}

const line = (item: LibraryItemRow): string =>
  `- ${item.key} | ${item.title} | ${[item.theme, item.style, item.industry, ...item.tags.slice(0, 5)].filter(Boolean).join(', ')}`

export function suggestPrompt(input: SuggestInput): string {
  const parts = [
    `You help a site owner choose a ready-made "${input.kind}" design from a fixed list. Pick the ${MAX_SUGGESTIONS} that fit best, best first.`,
    'Use only keys from the list, copied exactly. Never invent a key.',
    `Reply with a JSON array and nothing else, like [{"key":"lib:slug","reason":"one short sentence"}]. Each reason is at most 140 characters, plain words, no markup.`,
  ]
  if (input.notes) parts.push(`What the owner wants now: ${input.notes}`)
  const taste = tasteLines(input.taste)
  if (taste.length) parts.push(...taste)
  if (input.themeNote) parts.push(`Their site theme: ${input.themeNote}`)
  if (input.digest) {
    parts.push(
      `They like the look of ${input.digest.host}: title "${input.digest.title}"${input.digest.description ? `, about "${input.digest.description}"` : ''}${input.digest.headings.length ? `, headings: ${input.digest.headings.join(' / ')}` : ''}${input.digest.menu.length ? `, menu: ${input.digest.menu.join(', ')}` : ''}.`,
    )
  }
  parts.push('List (key | title | theme, style, industry, tags):', ...input.candidates.map(line))
  return parts.join('\n')
}

/** Known keys only, no repeats, at most MAX_SUGGESTIONS, reasons cut to 140 characters. */
export function parseSuggestions(raw: string, candidates: LibraryItemRow[]): Suggestion[] {
  const start = raw.indexOf('[')
  const end = raw.lastIndexOf(']')
  if (start < 0 || end <= start) return []
  let list: unknown
  try {
    list = JSON.parse(raw.slice(start, end + 1))
  } catch {
    return []
  }
  if (!Array.isArray(list)) return []
  const known = new Set(candidates.map((c) => c.key))
  const out: Suggestion[] = []
  for (const item of list) {
    const o = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>
    const key = typeof o.key === 'string' ? o.key.trim() : ''
    if (!known.has(key) || out.some((s) => s.key === key)) continue
    const reason = typeof o.reason === 'string' ? o.reason.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 140) : ''
    out.push({ key, reason })
    if (out.length >= MAX_SUGGESTIONS) break
  }
  return out
}
