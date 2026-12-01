/**
 * Reads and writes the taste document (table eg_design_taste, row id 1). Server only. Loading never throws: a missing
 * table, row or bad JSON gives an empty taste.
 */
import { sanitizeTaste, EMPTY_TASTE, type Taste } from './taste'

export type TasteD1 = {
  prepare: (sql: string) => { bind: (...args: unknown[]) => { all: <T>() => Promise<{ results: T[] }>; run: () => Promise<unknown> } }
}

async function defaultD1(): Promise<TasteD1> {
  const { rawD1 } = await import('@/features/ecommerce/server/db')
  return (await rawD1()) as unknown as TasteD1
}

export async function loadTaste(d1?: TasteD1): Promise<Taste> {
  try {
    const db = d1 ?? (await defaultD1())
    const rows = (await db.prepare('SELECT data FROM eg_design_taste WHERE id = 1').bind().all<{ data: string }>()).results
    const data = rows[0]?.data
    return typeof data === 'string' ? sanitizeTaste(JSON.parse(data)) : { ...EMPTY_TASTE }
  } catch {
    return { ...EMPTY_TASTE }
  }
}

export async function saveTaste(input: unknown, d1?: TasteD1): Promise<Taste> {
  const taste = sanitizeTaste(input)
  const db = d1 ?? (await defaultD1())
  await db.prepare('CREATE TABLE IF NOT EXISTS eg_design_taste (id INTEGER PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT)').bind().run()
  await db
    .prepare('INSERT INTO eg_design_taste (id, data, updated_at) VALUES (1, ?1, ?2) ON CONFLICT(id) DO UPDATE SET data = ?1, updated_at = ?2')
    .bind(JSON.stringify(taste), new Date().toISOString())
    .run()
  return taste
}
