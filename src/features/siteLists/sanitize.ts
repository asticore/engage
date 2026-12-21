/**
 * Named menus and extra logos (pure, no I/O). Stored by store.ts as small JSON documents.
 * Menu rows use the same shape as the Header menu, so one renderer reads both.
 */

export type MenuRow = {
  label: string
  linkType: 'page' | 'custom' | 'anchor'
  /** Page id when linkType is "page" (and optionally "anchor": a jump point on that page). */
  page?: number
  customUrl?: string
  /** Anchor id (no #) when linkType is "anchor". */
  anchor?: string
  /** Name of a built-in icon shown before the link text. */
  icon?: string
  openInNewTab?: boolean
  children?: MenuRow[]
}
export type Menu = { id: string; name: string; items: MenuRow[] }
export type Logo = { id: string; name: string; url: string; width?: number; height?: number }

const MAX_MENUS = 30
const MAX_ITEMS = 40
const MAX_LOGOS = 20
const ID_RE = /^[a-z0-9][a-z0-9-]{0,39}$/

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '')

/** A site path, a #anchor, mailto:/tel: or an https address. Anything else (javascript:, data:) becomes empty. */
export function safeUrl(value: unknown): string {
  const url = text(value, 500)
  if (!url) return ''
  if (url.startsWith('/') && !url.startsWith('//')) return url
  if (url.startsWith('#')) return url
  return /^(https?:\/\/|mailto:|tel:)/i.test(url) ? url : ''
}

function cleanRows(raw: unknown, depth: number): MenuRow[] {
  if (!Array.isArray(raw)) return []
  const out: MenuRow[] = []
  for (const item of raw.slice(0, MAX_ITEMS)) {
    if (!isRec(item)) continue
    const label = text(item.label, 80)
    if (!label) continue
    const page = Number(item.page)
    const hasPage = Number.isInteger(page) && page > 0
    const anchor = text(item.anchor, 60).replace(/^#/, '')
    const anchorOk = /^[A-Za-z][A-Za-z0-9_-]{0,59}$/.test(anchor)
    const linkType: MenuRow['linkType'] = item.linkType === 'anchor' && anchorOk ? 'anchor' : item.linkType === 'page' && hasPage ? 'page' : 'custom'
    const icon = typeof item.icon === 'string' && /^[a-z0-9-]{1,30}$/.test(item.icon) ? item.icon : ''
    const row: MenuRow = {
      label,
      linkType,
      ...(linkType === 'page' ? { page } : linkType === 'anchor' ? { anchor, ...(hasPage ? { page } : {}) } : { customUrl: safeUrl(item.customUrl) }),
      ...(icon ? { icon } : {}),
      ...(item.openInNewTab === true ? { openInNewTab: true } : {}),
    }
    if (depth > 0) {
      const children = cleanRows(item.children, depth - 1)
      if (children.length > 0) row.children = children
    }
    out.push(row)
  }
  return out
}

/** The menus document: at most 30 named menus, items two levels deep. A bad or repeated id is renamed. */
export function sanitizeMenus(input: unknown): Menu[] {
  const raw = isRec(input) && Array.isArray(input.menus) ? input.menus : Array.isArray(input) ? input : []
  const seen = new Set<string>()
  const out: Menu[] = []
  for (const m of raw.slice(0, MAX_MENUS)) {
    if (!isRec(m)) continue
    const name = text(m.name, 60) || 'Menu'
    let id = typeof m.id === 'string' && ID_RE.test(m.id) ? m.id : name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'menu'
    for (let n = 2; seen.has(id); n++) id = `${id.replace(/-\d+$/, '')}-${n}`
    seen.add(id)
    out.push({ id, name, items: cleanRows(m.items, 1) })
  }
  return out
}

/** The logos document: at most 20, each with a site path or https address. */
export function sanitizeLogos(input: unknown): Logo[] {
  const raw = isRec(input) && Array.isArray(input.logos) ? input.logos : Array.isArray(input) ? input : []
  const seen = new Set<string>()
  const out: Logo[] = []
  for (const l of raw.slice(0, MAX_LOGOS)) {
    if (!isRec(l)) continue
    const url = safeUrl(l.url)
    if (!url || url.startsWith('#') || /^(mailto|tel):/i.test(url)) continue
    const name = text(l.name, 60) || 'Logo'
    let id = typeof l.id === 'string' && ID_RE.test(l.id) ? l.id : name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'logo'
    for (let n = 2; seen.has(id); n++) id = `${id.replace(/-\d+$/, '')}-${n}`
    seen.add(id)
    const w = Number(l.width)
    const h = Number(l.height)
    out.push({ id, name, url, ...(w > 0 && h > 0 ? { width: Math.round(w), height: Math.round(h) } : {}) })
  }
  return out
}
