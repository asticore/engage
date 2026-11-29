/** Pure outbound link helpers (Task 31d). No server imports, so the storefront view builder can use them anywhere. */

export const GO_PATH = '/go'

/** The address the Buy button points at: the cloaked short link when cloaking is on, else the real address. */
export function outboundHref(productId: number | null | undefined, url: string, cloak = true, source = 'product'): string {
  if (!cloak || typeof productId !== 'number' || !Number.isInteger(productId) || productId < 1) return url
  return `${GO_PATH}/${productId}?s=${encodeURIComponent(source)}`
}

/** A click source label: lower case letters, digits and - _ / . only, at most 60 characters. Falls back to "direct". */
export function cleanSource(raw: string | null | undefined): string {
  const value = (raw ?? '').toLowerCase().replace(/[^a-z0-9/_.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
  return value || 'direct'
}

/** The source of a click: the `s` parameter, else the path of the page it came from on this site, else "direct". */
export function sourceOf(param: string | null, referer: string | null, host: string | null): string {
  if (param) return cleanSource(param)
  try {
    const ref = new URL(referer ?? '')
    if (host && ref.host === host) return cleanSource(ref.pathname)
  } catch {
    /* no usable referer */
  }
  return 'direct'
}

/** Link settings for external and affiliate products (Task 43, 26d leftovers). Cloaking is on unless switched off; a product can override both it and the disclosure line. */
export type OutboundLinks = { cloak: boolean; products: Record<string, { cloak?: boolean; disclosure?: string }> }

export const DEFAULT_OUTBOUND_LINKS: OutboundLinks = { cloak: true, products: {} }
export const MAX_DISCLOSURE = 300
const MAX_OVERRIDES = 2000

/** Clean a saved or posted value. Anything unusable falls back to the defaults. */
export function normaliseOutboundLinks(raw: unknown): OutboundLinks {
  const input = raw && typeof raw === 'object' ? (raw as { cloak?: unknown; products?: unknown }) : {}
  const products: OutboundLinks['products'] = {}
  if (input.products && typeof input.products === 'object') {
    for (const [id, value] of Object.entries(input.products as Record<string, unknown>).slice(0, MAX_OVERRIDES)) {
      if (!/^\d{1,9}$/.test(id) || !value || typeof value !== 'object') continue
      const v = value as { cloak?: unknown; disclosure?: unknown }
      const entry: { cloak?: boolean; disclosure?: string } = {}
      if (typeof v.cloak === 'boolean') entry.cloak = v.cloak
      const disclosure = typeof v.disclosure === 'string' ? v.disclosure.trim().slice(0, MAX_DISCLOSURE) : ''
      if (disclosure) entry.disclosure = disclosure
      if (entry.cloak !== undefined || entry.disclosure) products[id] = entry
    }
  }
  return { cloak: input.cloak !== false, products }
}

/** What one product uses: its own cloak choice, else the shop's; its own disclosure line, else null (use the site text). */
export function resolveOutbound(links: OutboundLinks, productId: number): { cloak: boolean; disclosure: string | null } {
  const own = links.products[String(productId)]
  return { cloak: own?.cloak ?? links.cloak, disclosure: own?.disclosure ?? null }
}
