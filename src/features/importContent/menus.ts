/** Reads the first WordPress navigation menu from a WXR file and turns it into Engage header menu entries. */

import { childNamed, childrenNamed, textOf, type MarkupNode } from './markup'
import { itemSlug } from './items'
import type { ImportItem, MenuEntry } from './types'
import { safeUrl } from './htmlSafety'

function metaOf(entry: MarkupNode, key: string): string {
  for (const meta of childrenNamed(entry, 'wp:postmeta')) {
    if (textOf(childNamed(meta, 'wp:meta_key')) === key) return textOf(childNamed(meta, 'wp:meta_value')).trim()
  }
  return ''
}

/** Keeps same-site addresses as paths, so the menu follows the new site. */
export function localiseUrl(url: string, siteHost: string): string {
  try {
    const parsed = new URL(url)
    if (siteHost && parsed.host === siteHost) return `${parsed.pathname}${parsed.search}${parsed.hash}` || '/'
  } catch {
    /* relative or odd address: kept as written */
  }
  return url
}

export function readMenu(entries: MarkupNode[], items: ImportItem[], siteHost: string): MenuEntry[] {
  const slugById = new Map<string, string>()
  for (const item of items) if (item.sourceId) slugById.set(item.sourceId, item.type === 'post' ? `/blog/${itemSlug(item)}` : `/${itemSlug(item)}`)
  type Raw = { id: string; parent: string; entry: MenuEntry }
  const raws: Raw[] = []
  let menuName = ''
  for (const node of entries) {
    if (textOf(childNamed(node, 'wp:post_type')).toLowerCase() !== 'nav_menu_item') continue
    const name = childrenNamed(node, 'category').find((c) => (c.attrs.domain ?? '') === 'nav_menu')
    const thisMenu = name ? textOf(name).trim() : ''
    if (!menuName) menuName = thisMenu
    if (thisMenu !== menuName) continue
    const type = metaOf(node, '_menu_item_type')
    const objectId = metaOf(node, '_menu_item_object_id')
    let url = type === 'custom' ? metaOf(node, '_menu_item_url') : (slugById.get(objectId) ?? metaOf(node, '_menu_item_url'))
    url = localiseUrl(url, siteHost)
    // A javascript: or data: menu link from the imported file never becomes a header link.
    url = safeUrl(url) ?? ''
    const label = textOf(childNamed(node, 'title')).trim() || url
    if (!url) continue
    raws.push({ id: textOf(childNamed(node, 'wp:post_id')), parent: metaOf(node, '_menu_item_menu_item_parent'), entry: { label, url, newTab: metaOf(node, '_menu_item_target') === '_blank', children: [] } })
  }
  const byId = new Map(raws.map((r) => [r.id, r]))
  const top: MenuEntry[] = []
  for (const raw of raws) {
    const parent = raw.parent && raw.parent !== '0' ? byId.get(raw.parent) : undefined
    if (parent) parent.entry.children.push(raw.entry)
    else top.push(raw.entry)
  }
  return top
}

/** Header global `menu` rows for entries not already present (matched by label). Children below one level are flattened away. */
export function toHeaderRows(entries: MenuEntry[], existingLabels: Set<string>): Array<Record<string, unknown>> {
  const row = (e: MenuEntry): Record<string, unknown> => ({ label: e.label, linkType: 'custom', customUrl: e.url, openInNewTab: e.newTab })
  return entries
    .filter((e) => !existingLabels.has(e.label.toLowerCase()))
    .map((e) => ({ ...row(e), children: e.children.map(row) }))
}
