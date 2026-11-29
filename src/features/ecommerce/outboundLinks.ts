import { rawD1 } from '@/features/ecommerce/server/db'

import { DEFAULT_OUTBOUND_LINKS, normaliseOutboundLinks, type OutboundLinks } from './outboundShared'

/** One JSON row in `eg_kv` (no table or column of its own: the shop settings and product tables are at D1's column limit). */
export const OUTBOUND_LINKS_KEY = 'outbound-links'

let cached: { at: number; links: OutboundLinks } | null = null
export const resetOutboundLinksCache = (): void => {
  cached = null
}

/** Never throws: a read problem means the defaults (cloaking on, site text disclosure). Cached 30 seconds. */
export async function readOutboundLinks(): Promise<OutboundLinks> {
  const now = Date.now()
  if (cached && now - cached.at < 30_000) return cached.links
  let links = DEFAULT_OUTBOUND_LINKS
  try {
    const d1 = await rawD1()
    const row = await d1.prepare('SELECT `data` FROM `eg_kv` WHERE `key` = ?').bind(OUTBOUND_LINKS_KEY).first<{ data: string }>()
    if (row?.data) links = normaliseOutboundLinks(JSON.parse(row.data))
  } catch {
    links = DEFAULT_OUTBOUND_LINKS
  }
  cached = { at: now, links }
  return links
}

export async function saveOutboundLinks(links: OutboundLinks): Promise<OutboundLinks> {
  const clean = normaliseOutboundLinks(links)
  const d1 = await rawD1()
  const data = JSON.stringify(clean)
  const updated = await d1.prepare('UPDATE `eg_kv` SET `data` = ? WHERE `key` = ?').bind(data, OUTBOUND_LINKS_KEY).run()
  if (!updated.meta?.changes) await d1.prepare('INSERT INTO `eg_kv` (`key`, `data`) VALUES (?, ?)').bind(OUTBOUND_LINKS_KEY, data).run()
  resetOutboundLinksCache()
  return clean
}
