/**
 * Saved custom elements (table eg_custom_elements, raw SQL like eg_design_taste). Server only. Reads never throw:
 * a missing table or a bad row reads as nothing, so a page with a custom element still renders.
 */
import { cleanProps, type CustomElementRecord } from '@/lib/customElement'

export type ElementsD1 = {
  prepare: (sql: string) => { bind: (...args: unknown[]) => { all: <T>() => Promise<{ results: T[] }>; run: () => Promise<unknown> } }
}

type Row = { id: string; name: string; html: string | null; css: string | null; js: string | null; props_json: string | null; icon: string | null; updated_at?: string | null }

async function defaultD1(): Promise<ElementsD1> {
  const { rawD1 } = await import('@/features/ecommerce/server/db')
  return (await rawD1()) as unknown as ElementsD1
}

const fromRow = (r: Row): CustomElementRecord => ({ id: r.id, name: r.name, html: r.html ?? '', css: r.css ?? '', js: r.js ?? '', props: cleanProps(r.props_json), icon: r.icon ?? '' })

export async function listCustomElements(d1?: ElementsD1): Promise<CustomElementRecord[]> {
  try {
    const db = d1 ?? (await defaultD1())
    return (await db.prepare('SELECT id, name, html, css, js, props_json, icon FROM eg_custom_elements ORDER BY name').bind().all<Row>()).results.map(fromRow)
  } catch {
    return []
  }
}

export async function getCustomElement(id: string, d1?: ElementsD1): Promise<CustomElementRecord | null> {
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) return null
  try {
    const db = d1 ?? (await defaultD1())
    const rows = (await db.prepare('SELECT id, name, html, css, js, props_json, icon FROM eg_custom_elements WHERE id = ?1').bind(id).all<Row>()).results
    return rows[0] ? fromRow(rows[0]) : null
  } catch {
    return null
  }
}

export const newElementId = (): string => `ce${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`

export async function saveCustomElement(el: CustomElementRecord, userId: number | string | null, d1?: ElementsD1): Promise<void> {
  const db = d1 ?? (await defaultD1())
  await db
    .prepare('INSERT INTO eg_custom_elements (id, name, html, css, js, props_json, icon, created_by, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) ON CONFLICT(id) DO UPDATE SET name = ?2, html = ?3, css = ?4, js = ?5, props_json = ?6, icon = ?7, updated_at = ?9')
    .bind(el.id, el.name, el.html, el.css, el.js, JSON.stringify(el.props), el.icon, userId == null ? null : String(userId), new Date().toISOString())
    .run()
}

export async function deleteCustomElement(id: string, d1?: ElementsD1): Promise<void> {
  const db = d1 ?? (await defaultD1())
  await db.prepare('DELETE FROM eg_custom_elements WHERE id = ?1').bind(id).run()
}
