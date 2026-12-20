import { SLUG_RE } from '@/features/templateRepos/manifest'

/**
 * Full-website examples: one library item that holds several pages (home, services, contact...) written for one
 * colour scheme. This file reads such an item, swaps its colours for another scheme from the library's
 * `taxonomy/styles.json`, and works out the site theme colours that go with a scheme. Pure functions, no network.
 */

export type KitPage = { slug: string; title: string; path: string; tree: unknown[] }
export type Kit = { pages: KitPage[]; assets: Array<Record<string, string>>; requires: Record<string, unknown>; style: string }

export type SchemeColours = {
  primary: string
  onPrimary?: string
  secondary: string
  accent: string
  bg: string
  surface: string
  surface2?: string
  text: string
  muted?: string
  border: string
}
export type Scheme = { id: string; label: string; theme: 'light' | 'dark'; colors: SchemeColours }

const HEX = /^#[0-9a-f]{6}$/i
const MAX_PAGES = 12

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Reads the text of a website item file. Refuses anything that is not a list of pages with plain names. */
export function parseKit(text: string): { ok: true; kit: Kit; error?: undefined } | { ok: false; error: string; kit?: undefined } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, error: 'The website file is not valid JSON.' }
  }
  if (!isRec(data) || !Array.isArray(data.pages) || data.pages.length === 0) return { ok: false, error: 'This item has no pages.' }
  if (data.pages.length > MAX_PAGES) return { ok: false, error: `This website has more than ${MAX_PAGES} pages.` }
  const pages: KitPage[] = []
  const seen = new Set<string>()
  for (const raw of data.pages) {
    if (!isRec(raw)) return { ok: false, error: 'A page of this website is not valid.' }
    const slug = typeof raw.slug === 'string' ? raw.slug : ''
    const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 120) : ''
    if (!SLUG_RE.test(slug) || !title || seen.has(slug) || !Array.isArray(raw.tree) || raw.tree.length === 0) return { ok: false, error: 'A page of this website is not valid.' }
    seen.add(slug)
    pages.push({ slug, title, path: typeof raw.path === 'string' ? raw.path.slice(0, 120) : `/${slug}`, tree: raw.tree })
  }
  const meta = isRec(data.meta) ? data.meta : {}
  return {
    ok: true,
    kit: {
      pages,
      assets: Array.isArray(data.assets) ? (data.assets.filter(isRec) as Array<Record<string, string>>) : [],
      requires: isRec(data.requires) ? data.requires : {},
      style: typeof meta.style === 'string' ? meta.style : 'shine-light',
    },
  }
}

/** The colour schemes of `taxonomy/styles.json`; entries with a missing or odd colour are left out. */
export function parseSchemes(text: unknown): Scheme[] {
  if (typeof text !== 'string') return []
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return []
  }
  const list = isRec(data) && Array.isArray(data.styles) ? data.styles : []
  const out: Scheme[] = []
  for (const raw of list.slice(0, 40)) {
    if (!isRec(raw) || typeof raw.id !== 'string' || !SLUG_RE.test(raw.id) || !isRec(raw.colors)) continue
    const c = raw.colors
    const need = ['primary', 'secondary', 'accent', 'bg', 'surface', 'text', 'border'] as const
    if (!need.every((k) => typeof c[k] === 'string' && HEX.test(c[k] as string))) continue
    const pick = (k: string) => (typeof c[k] === 'string' && HEX.test(c[k] as string) ? (c[k] as string) : undefined)
    out.push({
      id: raw.id,
      label: typeof raw.label === 'string' ? raw.label.slice(0, 60) : raw.id,
      theme: raw.theme === 'dark' ? 'dark' : 'light',
      colors: {
        primary: c.primary as string,
        onPrimary: pick('onPrimary'),
        secondary: c.secondary as string,
        accent: c.accent as string,
        bg: c.bg as string,
        surface: c.surface as string,
        surface2: pick('surface2'),
        text: c.text as string,
        muted: pick('muted'),
        border: c.border as string,
      },
    })
  }
  return out
}

/** Which theme colour each colour of a scheme stands for (hex, lower case, to the site's colour id). The first key wins when two share a value. */
export function schemeHexMap(colours: SchemeColours): Record<string, string> {
  const ids: Array<[keyof SchemeColours, string]> = [['primary', 'primary'], ['secondary', 'secondary'], ['accent', 'accent'], ['bg', 'background'], ['surface', 'surface'], ['text', 'text'], ['border', 'border']]
  const map: Record<string, string> = {}
  for (const [key, id] of ids) {
    const hex = colours[key]
    if (hex && map[hex.toLowerCase()] === undefined) map[hex.toLowerCase()] = id
  }
  return map
}

/** Pairs of old and new colour, lower case, for every colour both schemes define and that differs. */
export function colourSwaps(from: SchemeColours, to: SchemeColours): Map<string, string> {
  const map = new Map<string, string>()
  for (const key of Object.keys(from) as Array<keyof SchemeColours>) {
    const a = from[key]
    const b = to[key]
    if (a && b && a.toLowerCase() !== b.toLowerCase()) map.set(a.toLowerCase(), b)
  }
  return map
}

/** Swaps colours inside every string of a tree (whole values, and colours inside gradients or shadows). The input is not changed. */
export function recolourTree<T>(tree: T, swaps: Map<string, string>): T {
  if (swaps.size === 0) return tree
  const re = /#[0-9a-fA-F]{6}\b/g
  const walk = (node: unknown, depth: number): unknown => {
    if (depth > 40) return node
    if (typeof node === 'string') return node.includes('#') ? node.replace(re, (m) => swaps.get(m.toLowerCase()) ?? m) : node
    if (Array.isArray(node)) return node.map((child) => walk(child, depth + 1))
    if (isRec(node)) {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(node)) out[k] = walk(v, depth + 1)
      return out
    }
    return node
  }
  return walk(tree, 0) as T
}

type ColourRow = { id: string; name?: string; value: string; darkValue?: string; system?: boolean }

/** The site's theme colours with the chosen scheme's values written over the matching ones. Other colours are kept. */
export function themeColoursFor<T extends ColourRow>(existing: readonly T[], scheme: Scheme): T[] {
  const c = scheme.colors
  const set: Record<string, string> = { primary: c.primary, secondary: c.secondary, accent: c.accent, background: c.bg, surface: c.surface, text: c.text, border: c.border }
  return existing.map((row) => {
    const value = set[row.id]
    if (!value) return row
    // A dark scheme is the whole look, so the old dark value is cleared; a light scheme keeps the site's dark values.
    return { ...row, value, ...(scheme.theme === 'dark' ? { darkValue: '' } : {}) }
  })
}
