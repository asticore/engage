/**
 * What the owner likes (Templates > Find a design). One small JSON document the assistant reads before it suggests
 * anything, so each round fits the site's style better. Pure and capped: bad input is dropped, never repaired.
 */

export const TASTE_LIMITS = { notes: 10, noteChars: 200, liked: 20, sites: 5 } as const

export type TasteLiked = { key: string; title: string; kind: string }
export type TasteSite = { host: string; note: string }
export type Taste = { notes: string[]; liked: TasteLiked[]; sites: TasteSite[] }

export const EMPTY_TASTE: Taste = { notes: [], liked: [], sites: [] }

const clean = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '')

export function sanitizeTaste(raw: unknown): Taste {
  const doc = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const notes = (Array.isArray(doc.notes) ? doc.notes : []).map((n) => clean(n, TASTE_LIMITS.noteChars)).filter(Boolean)
  const liked: TasteLiked[] = []
  for (const item of Array.isArray(doc.liked) ? doc.liked : []) {
    const o = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>
    const key = clean(o.key, 120)
    if (!key || liked.some((l) => l.key === key)) continue
    liked.push({ key, title: clean(o.title, 120), kind: clean(o.kind, 40) })
  }
  const sites: TasteSite[] = []
  for (const item of Array.isArray(doc.sites) ? doc.sites : []) {
    const o = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>
    const host = clean(o.host, 120).toLowerCase()
    if (!host || sites.some((s) => s.host === host)) continue
    sites.push({ host, note: clean(o.note, TASTE_LIMITS.noteChars) })
  }
  return { notes: unique(notes).slice(-TASTE_LIMITS.notes), liked: liked.slice(-TASTE_LIMITS.liked), sites: sites.slice(-TASTE_LIMITS.sites) }
}

const unique = (list: string[]): string[] => list.filter((v, i) => list.indexOf(v) === i)

/** Adds a note (newest kept, oldest dropped past the cap). */
export function addNote(taste: Taste, note: string): Taste {
  return sanitizeTaste({ ...taste, notes: [...taste.notes, note] })
}

/** Remembers a liked example, moving it to the newest place when it is already there. */
export function addLiked(taste: Taste, item: TasteLiked): Taste {
  return sanitizeTaste({ ...taste, liked: [...taste.liked.filter((l) => l.key !== item.key), item] })
}

/** Remembers a site the owner pointed at, with what they liked about it. */
export function addSite(taste: Taste, host: string, note: string): Taste {
  return sanitizeTaste({ ...taste, sites: [...taste.sites.filter((s) => s.host !== host.toLowerCase()), { host, note }] })
}

export const isEmptyTaste = (t: Taste): boolean => t.notes.length === 0 && t.liked.length === 0 && t.sites.length === 0

/** The taste as plain lines for the model prompt. */
export function tasteLines(t: Taste): string[] {
  const lines: string[] = []
  if (t.notes.length) lines.push(`Things the owner has said they like: ${t.notes.join('; ')}.`)
  if (t.liked.length) lines.push(`Examples they liked before: ${t.liked.map((l) => l.title || l.key).join(', ')}.`)
  if (t.sites.length) lines.push(`Sites they pointed at: ${t.sites.map((s) => (s.note ? `${s.host} (${s.note})` : s.host)).join(', ')}.`)
  return lines
}
