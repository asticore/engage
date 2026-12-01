/** Saved product templates (table eg_product_templates, raw SQL). Server only. Reads never throw; a missing table reads as none. */
import { cleanCondition, type ProductCondition } from './conditions'
import { templateFromRow, type ProductTemplate } from './resolve'

export type TemplatesD1 = {
  prepare: (sql: string) => { bind: (...args: unknown[]) => { all: <T>() => Promise<{ results: T[] }>; run: () => Promise<unknown> } }
}

const COLS = 'id, name, condition_json, page_id, css, sort, enabled'
const MAX_CSS = 20_000

async function defaultD1(): Promise<TemplatesD1> {
  const { rawD1 } = await import('@/features/ecommerce/server/db')
  return (await rawD1()) as unknown as TemplatesD1
}

export async function listProductTemplates(d1?: TemplatesD1): Promise<ProductTemplate[]> {
  try {
    const db = d1 ?? (await defaultD1())
    return (await db.prepare(`SELECT ${COLS} FROM eg_product_templates ORDER BY sort, id`).bind().all<Parameters<typeof templateFromRow>[0]>()).results.map(templateFromRow)
  } catch {
    return []
  }
}

/** Cleans a posted template. Returns an error text when it cannot be saved. */
export function cleanTemplateInput(input: unknown): { ok: true; value: { name: string; condition: ProductCondition; pageId: number; css: string; sort: number; enabled: boolean } } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Send the template as an object.' }
  const r = input as Record<string, unknown>
  const name = typeof r.name === 'string' ? r.name.trim().slice(0, 80) : ''
  if (!name) return { ok: false, error: 'Give the template a name.' }
  const condition = cleanCondition(r.condition)
  if (!condition) return { ok: false, error: 'Choose a product, category or tag, and type its name.' }
  const pageId = Number(r.pageId)
  if (!Number.isSafeInteger(pageId) || pageId <= 0) return { ok: false, error: 'Choose the page that holds the template.' }
  const sort = Number.isFinite(Number(r.sort)) ? Math.max(0, Math.min(9999, Math.round(Number(r.sort)))) : 0
  return { ok: true, value: { name, condition, pageId, css: typeof r.css === 'string' ? r.css.slice(0, MAX_CSS) : '', sort, enabled: r.enabled !== false } }
}

export async function saveProductTemplate(id: string, value: NonNullable<ReturnType<typeof cleanTemplateInput> & { ok: true }>['value'], d1?: TemplatesD1): Promise<void> {
  const db = d1 ?? (await defaultD1())
  await db
    .prepare('INSERT INTO eg_product_templates (id, name, condition_json, page_id, css, sort, enabled, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) ON CONFLICT(id) DO UPDATE SET name = ?2, condition_json = ?3, page_id = ?4, css = ?5, sort = ?6, enabled = ?7, updated_at = ?8')
    .bind(id, value.name, JSON.stringify(value.condition), value.pageId, value.css, value.sort, value.enabled ? 1 : 0, new Date().toISOString())
    .run()
}

export async function deleteProductTemplate(id: string, d1?: TemplatesD1): Promise<void> {
  const db = d1 ?? (await defaultD1())
  await db.prepare('DELETE FROM eg_product_templates WHERE id = ?1').bind(id).run()
}
