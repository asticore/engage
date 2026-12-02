/**
 * Pure helpers for the admin command palette (Cmd+K / Ctrl+K): ranking and grouping.
 * No React, no database, so it is unit tested directly.
 */

export type PaletteGroup = 'actions' | 'recent' | 'screens' | 'documents'

export type PaletteItem = {
  id: string
  group: PaletteGroup
  label: string
  /** Second line: a screen description or the kind of document. */
  hint?: string
  /** Extra words that also match (group name, slug). */
  keywords?: string
  href?: string
}

/** Display order of the groups. */
export const GROUP_ORDER: readonly PaletteGroup[] = ['actions', 'recent', 'screens', 'documents']

const normalise = (value: string): string => value.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').trim()

/**
 * Score of one item for a query; 0 means no match. Exact label beats a label prefix, which beats a word prefix,
 * which beats a substring, which beats a hint/keyword match. Every query word must match somewhere.
 */
export function scoreItem(item: PaletteItem, query: string): number {
  const q = normalise(query)
  if (!q) return 1
  const label = normalise(item.label)
  const rest = normalise(`${item.hint ?? ''} ${item.keywords ?? ''}`)
  let total = 0
  for (const word of q.split(/\s+/)) {
    let score = 0
    if (label === word) score = 100
    else if (label.startsWith(word)) score = 80
    else if (label.split(/[\s\-_/]+/).some((part) => part.startsWith(word))) score = 60
    else if (label.includes(word)) score = 40
    else if (rest.includes(word)) score = 20
    if (score === 0) return 0
    total += score
  }
  return total
}

/** Items matching the query, best first (stable for ties), with groups ordered per GROUP_ORDER. */
export function rankItems(items: readonly PaletteItem[], query: string, limitPerGroup = 8): PaletteItem[] {
  const scored = items
    .map((item, index) => ({ item, index, score: scoreItem(item, query) }))
    .filter((entry) => entry.score > 0)
  const out: PaletteItem[] = []
  for (const group of GROUP_ORDER) {
    const inGroup = scored.filter((entry) => entry.item.group === group)
    if (normalise(query)) inGroup.sort((a, b) => b.score - a.score || a.index - b.index)
    out.push(...inGroup.slice(0, limitPerGroup).map((entry) => entry.item))
  }
  return out
}

/** Next highlighted index for ArrowUp / ArrowDown, wrapping at both ends. */
export function moveIndex(current: number, delta: 1 | -1, length: number): number {
  if (length <= 0) return 0
  return (current + delta + length) % length
}

/** True when the key press is the palette shortcut: Cmd+K or Ctrl+K, no Shift or Alt. */
export function isPaletteShortcut(event: { key: string; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }): boolean {
  return event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey
}

/** The visual editor keeps Ctrl+K for its link button, so the palette stays out of it. */
export function insideVisualEditor(pathname: string): boolean {
  return /\/visual-editor(\/|$)/.test(pathname) || /[?&]visual=1/.test(pathname)
}

/** Keeps the 5 most recent distinct screens, newest first. */
export function pushRecent(list: readonly { href: string; label: string }[], entry: { href: string; label: string }, max = 5): { href: string; label: string }[] {
  return [entry, ...list.filter((existing) => existing.href !== entry.href)].slice(0, max)
}
