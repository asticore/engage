/**
 * Per-product template conditions (34d2). Pure, no I/O. A condition names one product, a category or a tag.
 * An unknown or empty condition matches nothing (fails closed), so a half-saved template never takes over every product.
 */

export const CONDITION_KINDS = ['product', 'category', 'tag'] as const
export type ConditionKind = (typeof CONDITION_KINDS)[number]
export type ProductCondition = { kind: ConditionKind; value: string }
export type ProductFacts = { id: number | string; slug?: string | null; categories?: string[]; tags?: string[] }

const MAX_VALUE = 120

export function cleanCondition(input: unknown): ProductCondition | null {
  let raw: unknown = input
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input)
    } catch {
      return null
    }
  }
  if (!raw || typeof raw !== 'object') return null
  const kind = (raw as { kind?: unknown }).kind
  const value = (raw as { value?: unknown }).value
  if (!(CONDITION_KINDS as readonly string[]).includes(String(kind)) || typeof value !== 'string') return null
  const trimmed = value.trim().slice(0, MAX_VALUE)
  return trimmed ? { kind: kind as ConditionKind, value: trimmed } : null
}

const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase()

/** True when the product meets the condition. A product is matched by id or slug, a category or tag by name. */
export function matchesProduct(condition: ProductCondition | null, product: ProductFacts): boolean {
  if (!condition) return false
  if (condition.kind === 'product') return same(String(product.id), condition.value) || (product.slug ? same(product.slug, condition.value) : false)
  const list = condition.kind === 'category' ? product.categories : product.tags
  return (list ?? []).some((name) => same(name, condition.value))
}
