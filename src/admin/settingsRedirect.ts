import { SETTINGS_PAGES, embedSectionKey, locateSettingsGlobal, type LinkSection } from '@/admin/settingsPages'
import { withEmbedQuery, type ScreenQuery } from '@/admin/settings/embedQuery'
import { NAV_STRUCTURE } from '@/components/admin/nav/navStructure'

/**
 * Old standalone admin addresses that a settings tab now covers: global forms (`/globals/<slug>`) and the screens
 * embedded in tabs. Paths are below the admin root. Pure.
 */

/** Screens that are also in the admin menu keep their own address. */
const IN_MENU = new Set(
  NAV_STRUCTURE.flatMap((group) => group.entities.map((e) => (e.type === 'collections' ? `collection:${e.slug}` : (e.href ?? `/${e.slug}`)))),
)

/** Every embedded screen with the tab card that shows it. The first tab wins when two show the same screen. */
function embeds() {
  return SETTINGS_PAGES.flatMap((page) =>
    page.tabs.flatMap((tab) =>
      tab.sections
        .filter((s): s is LinkSection => s.kind === 'link' && Boolean(s.embed))
        .map((link) => ({ page, tab: tab.key, link, key: embedSectionKey(link.label) })),
    ),
  )
}

/** Where a global's form is now. A form that an embedded screen replaces (admins only) goes to that screen. */
export function globalSettingsPath(slug: string, isAdmin = false): string | null {
  if (isAdmin) {
    const replaced = embeds().find((e) => e.link.replaces?.includes(slug))
    if (replaced) return `${replaced.page.path}#${replaced.tab}/${replaced.key}`
  }
  const found = locateSettingsGlobal(slug)
  if (!found) return null
  // Integrations is split into one dropdown per service, so the whole tab is the target.
  return slug === 'integrations' ? `${found.path}#${found.tab}` : `${found.path}#${found.tab}/${found.section}`
}

/**
 * Where a screen's own address now leads, keeping its query for the embedded copy. Null when it stays: not embedded,
 * or also in the menu. Callers redirect admins only, since other people see a link card to the screen, not the screen.
 */
export function screenSettingsPath(pathname: string, search: ScreenQuery = {}): string | null {
  const hit = embeds().find((e) => {
    if (e.link.type === 'collection') {
      const slug = e.link.href.split('/').pop() ?? ''
      return e.link.href === pathname && !IN_MENU.has(`collection:${slug}`)
    }
    return e.link.href === pathname && !IN_MENU.has(pathname)
  })
  if (!hit) return null
  const params = new URLSearchParams()
  for (const [name, value] of Object.entries(search)) for (const v of [value ?? []].flat()) params.append(name, v)
  const query = params.toString()
  return `${hit.page.path}${query ? withEmbedQuery('', { key: hit.key, tab: hit.tab, query }) : ''}#${hit.tab}/${hit.key}`
}
