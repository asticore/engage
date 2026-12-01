/** Picks the product template for a product: the first enabled template, in saved order, whose condition matches. */
import { cleanCondition, matchesProduct, type ProductCondition, type ProductFacts } from './conditions'

export type ProductTemplate = { id: string; name: string; condition: ProductCondition | null; pageId: number | null; css: string; sort: number; enabled: boolean }

export function resolveProductTemplate(templates: ProductTemplate[], product: ProductFacts): ProductTemplate | null {
  const ordered = [...templates].sort((a, b) => a.sort - b.sort || a.id.localeCompare(b.id))
  return ordered.find((t) => t.enabled && t.pageId != null && matchesProduct(t.condition, product)) ?? null
}

type Row = { id: string; name: string; condition_json: string | null; page_id: number | null; css: string | null; sort: number | null; enabled: number | null }

export const templateFromRow = (r: Row): ProductTemplate => ({ id: r.id, name: r.name, condition: cleanCondition(r.condition_json), pageId: typeof r.page_id === 'number' ? r.page_id : null, css: r.css ?? '', sort: r.sort ?? 0, enabled: r.enabled !== 0 })
