/** Redirect plan for the WordPress import: one 301 from each old address to the new one. */

import type { ImportItem } from './types'
import type { PlanRow } from './plan'

export type RedirectPlanRow = { from: string; to: string; ref: string }

/** New public path for an imported item (posts live under /blog, pages at the top level). */
export function newPathFor(item: Pick<ImportItem, 'type'>, slug: string): string {
  return item.type === 'post' ? `/blog/${slug}` : `/${slug}`
}

/**
 * Redirects for created or replaced items whose old path differs from the new one.
 * Paths already taken by an existing redirect are skipped, as are repeats.
 */
export function planRedirects(items: ImportItem[], rows: PlanRow[], existingFromPaths: Set<string>): RedirectPlanRow[] {
  const out: RedirectPlanRow[] = []
  const used = new Set(existingFromPaths)
  items.forEach((item, index) => {
    const row = rows[index]
    if (!row || (row.action !== 'create' && row.action !== 'update') || !item.oldPath) return
    const from = item.oldPath.replace(/\/+$/, '') || '/'
    const to = newPathFor(item, row.slug)
    if (from === to || used.has(from)) return
    used.add(from)
    out.push({ from, to, ref: item.ref })
  })
  return out
}
