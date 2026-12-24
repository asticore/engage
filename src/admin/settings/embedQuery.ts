/**
 * Search, filters and paging for a screen that is shown inside a settings tab. The screen's own query
 * (`q=ann&page=2`) is kept in one parameter of the settings page address, named after its card, so several
 * embedded screens on one page never read each other's values. Pure: shared by server and client.
 */

export type ScreenQuery = Record<string, string | string[] | undefined>

/** The embedded screen's own query, read from the settings page's search params. `key` is its `embedSectionKey`. */
export function readEmbedQuery(searchParams: ScreenQuery | undefined, key: string): Record<string, string | string[]> {
  const raw = searchParams?.[key]
  const packed = Array.isArray(raw) ? raw[raw.length - 1] : raw
  const out: Record<string, string | string[]> = {}
  if (!packed) return out
  const params = new URLSearchParams(packed)
  for (const name of new Set(params.keys())) {
    const values = params.getAll(name)
    out[name] = values.length > 1 ? values : values[0]
  }
  return out
}

/** The settings page's search string with one embedded screen's query replaced. The tab is kept loaded; other screens are left alone. */
export function withEmbedQuery(currentSearch: string, input: { key: string; tab: string; query: string }): string {
  const params = new URLSearchParams(currentSearch)
  const inner = new URLSearchParams(input.query).toString()
  if (inner) params.set(input.key, inner)
  else params.delete(input.key)
  const loaded = new Set((params.get('tabs') ?? '').split(',').filter(Boolean))
  loaded.add(input.tab)
  params.set('tabs', [...loaded].join(','))
  return `?${params.toString()}`
}

/**
 * The query a link asks for when it points back at the embedded screen itself: `?page=2`, or the screen's own
 * address with or without a query. Null for every other link (a row's edit page, a hash, another site).
 */
export function embedLinkQuery(href: string, screenPath: string): string | null {
  if (href.startsWith('?')) return href.slice(1).split('#')[0]
  if (!href.startsWith('/') || href.startsWith('//')) return null
  const [path, query = ''] = href.split('#')[0].split('?', 2)
  return path.replace(/\/$/, '') === screenPath.replace(/\/$/, '') ? query : null
}
