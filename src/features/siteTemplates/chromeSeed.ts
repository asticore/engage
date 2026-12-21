/**
 * The site has no built-in header or footer: they are templates. This one-time job (a flag in eg_site_lists) turns the
 * old Header and Footer settings into templates and menus, so no site loses its header or footer:
 * - the old main menu becomes the named menu "Main menu" (and each footer link column a menu of its own);
 * - a header template (announcement bar, logo, menu, socials, cart link, header behaviour) and a footer template
 *   (logo and note, link columns, contact, socials, copyright, credit) are made, unless the site already has an
 *   enabled template of that kind.
 * Pure builders are exported for tests; `ensureChromeTemplates` does the reads and writes.
 */
import { getElementDef } from '@/lib/elements/registry'
import { paragraph } from '@/lib/elements/wave26Defs'
import type { SectionColumn, SectionNode } from '@/lib/sectionTree'
import type { Menu, MenuRow } from '@/features/siteLists/sanitize'

type Rec = Record<string, unknown>
const rec = (v: unknown): Rec => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Rec) : {})
const list = (v: unknown): Rec[] => (Array.isArray(v) ? v.map(rec) : [])
const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

const el = (elementType: string, props: Rec = {}): SectionNode => ({
  blockType: 'element',
  elementType,
  props: { ...(getElementDef(elementType)?.defaultProps() || {}), ...props },
})
type Col = { width: number; blocks: SectionNode[] }
const section = (columns: Col[]): SectionNode => ({ blockType: 'section', columns: columns as unknown as SectionColumn[] })
const idOf = (page: unknown): number | undefined => {
  const raw = page && typeof page === 'object' ? (page as Rec).id : page
  const n = Number(raw)
  return Number.isInteger(n) && n > 0 ? n : undefined
}

/** Old menu or column link rows as named-menu rows (the shapes match; page can be an id or a loaded page). */
export function legacyRows(rows: unknown): MenuRow[] {
  return list(rows).flatMap((row): MenuRow[] => {
    const label = text(row.label)
    if (!label) return []
    const page = idOf(row.page)
    const children = legacyRows(row.children)
    const base: MenuRow = row.linkType === 'page' && page ? { label, linkType: 'page', page } : { label, linkType: 'custom', customUrl: text(row.customUrl) }
    return [{ ...base, ...(row.openInNewTab === true ? { openInNewTab: true } : {}), ...(children.length > 0 ? { children } : {}) }]
  })
}

export type ChromeSource = { header: Rec; footer: Rec; features: Rec }

/** The menus to add: the main menu, and one per footer link column. */
export function menusFromLegacy(source: ChromeSource): Menu[] {
  const main = legacyRows(source.header.menu)
  // A fresh site (no menu set) starts with the links the old built-in header showed.
  if (main.length === 0) {
    if (source.features.ecommerce === true) main.push({ label: 'Shop', linkType: 'custom', customUrl: '/shop' })
    if (source.features.events === true) main.push({ label: 'Events', linkType: 'custom', customUrl: '/events' })
    main.push({ label: 'About', linkType: 'custom', customUrl: '/about' })
  }
  if (source.features.accounts) main.push({ label: 'Account', linkType: 'custom', customUrl: '/account' })
  const out: Menu[] = [{ id: 'main-menu', name: 'Main menu', items: main }]
  list(source.footer.columns).forEach((column, i) => {
    const items = legacyRows(column.links)
    if (items.length > 0) out.push({ id: `footer-${i + 1}`, name: `Footer: ${text(column.title) || `Column ${i + 1}`}`, items })
  })
  return out
}

const socialItems = (socials: unknown): Array<{ network: string; address: string }> => {
  const s = rec(socials)
  if (s.show !== true) return []
  return list(s.links).flatMap((l) => (text(l.url) ? [{ network: text(l.platform).toLowerCase() || 'website', address: text(l.url) }] : []))
}

export function headerBlocks(source: ChromeSource): SectionNode[] {
  const h = source.header
  const bar = rec(h.announcementBar)
  const out: SectionNode[] = []
  if (bar.enabled === true && text(bar.text)) {
    out.push(section([{ width: 12, blocks: [el('announcement-bar', { text: text(bar.text), linkUrl: text(bar.linkUrl), dismissible: bar.dismissible !== false })] }]))
  }
  const socials = socialItems(h.socials)
  const left = h.showLogo === false ? [el('site-title', { tag: 'p', showTagline: false })] : [el('site-logo')]
  left.push(el('header-behavior', { sticky: h.sticky !== false }))
  const right: SectionNode[] = []
  if (socials.length > 0) right.push(el('social-icons', { items: socials, align: 'right' }))
  if (source.features.ecommerce !== false && h.showCart !== false) right.push(el('cart-link'))
  const menu = el('nav-menu', { menuId: 'main-menu', mobileBreakpoint: '768', mobileStyle: h.mobileLayout === 'fullscreen' ? 'hamburger-dropdown' : 'offcanvas' })
  const columns =
    h.desktopLayout === 'logo-right'
      ? [{ width: 3, blocks: right }, { width: 6, blocks: [menu] }, { width: 3, blocks: left }]
      : [{ width: 3, blocks: left }, { width: 6, blocks: [menu] }, ...(right.length > 0 ? [{ width: 3, blocks: right }] : [])]
  out.push(section(columns.filter((c) => c.blocks.length > 0)))
  return out
}

export function footerBlocks(source: ChromeSource, menuIds: string[]): SectionNode[] {
  const f = source.footer
  const cols: Col[] = []
  const first: SectionNode[] = []
  if (f.showLogo !== false) first.push(el('site-logo', { width: 120 }))
  else first.push(el('site-title', { tag: 'p', showTagline: false }))
  if (text(f.bottomText)) first.push(el('text-editor', { content: paragraphOf(text(f.bottomText)) }))
  const socials = socialItems(f.socials)
  if (socials.length > 0) first.push(el('social-icons', { items: socials }))
  cols.push({ width: list(f.columns).length >= 2 ? 3 : 4, blocks: first })
  list(f.columns).forEach((column, i) => {
    const id = menuIds.find((m) => m === `footer-${i + 1}`)
    if (!id) return
    cols.push({ width: 3, blocks: [el('heading', { text: text(column.title) || `Column ${i + 1}`, tag: 'h4' }), el('nav-menu', { menuId: id, layout: 'vertical' })] })
  })
  const c = rec(f.contact)
  const lines = [text(c.email), text(c.phone), text(c.address)].filter(Boolean)
  if (lines.length > 0) cols.push({ width: 3, blocks: [el('heading', { text: 'Contact', tag: 'h4' }), el('text-editor', { content: paragraphOf(lines.join('\n')) })] })
  const bottom: SectionNode[] = [el('site-copyright', text(f.copyrightText) ? { text: text(f.copyrightText) } : {})]
  if (f.showBuiltWith !== false) bottom.push(el('built-with'))
  return [section(cols), section([{ width: 12, blocks: bottom }])]
}

const paragraphOf = (value: string): unknown => paragraph(value)

let done = false

/** Run the one-time conversion. Cheap after the first call (a module flag, then one small read per cold start). */
export async function ensureChromeTemplates(): Promise<void> {
  if (done) return
  try {
    const { claimFlag, loadMenus, saveMenus } = await import('@/features/siteLists/store')
    if (await claimFlag('chrome_converted')) {
      done = true
      return
    }
    const { getEngine } = await import('@/lib/engine')
    const engine = await getEngine()
    const read = async (slug: string): Promise<Rec> => rec(await engine.findGlobal({ slug, depth: 0 } as never).catch((): null => null))
    const [header, footer, settings] = await Promise.all([read('header'), read('footer'), read('site-settings')])
    const source: ChromeSource = { header, footer, features: rec(settings.features) }

    const have = await loadMenus()
    const add = menusFromLegacy(source).filter((m) => !have.some((h) => h.id === m.id))
    if (add.length > 0) await saveMenus([...have, ...add])
    const menuIds = [...have, ...add].map((m) => m.id)

    const existing = (await engine.find({ collection: 'site-templates', where: { enabled: { equals: true } }, depth: 0, limit: 200, overrideAccess: true } as never)) as unknown as { docs?: Rec[] }
    const hasKind = (kind: string) => (existing.docs ?? []).some((d) => d.kind === kind)
    if (!hasKind('header')) {
      await engine.create({ collection: 'site-templates', data: { name: 'Header', kind: 'header', enabled: true, priority: 10, conditions: [], blocks: headerBlocks(source) }, overrideAccess: true } as never)
    }
    if (!hasKind('footer')) {
      await engine.create({ collection: 'site-templates', data: { name: 'Footer', kind: 'footer', enabled: true, priority: 10, conditions: [], blocks: footerBlocks(source, menuIds) }, overrideAccess: true } as never)
    }
    done = true
  } catch (error) {
    console.error('chrome conversion failed:', error)
  }
}
