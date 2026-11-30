/**
 * Bulk create history: the last batches made on this site, kept in one row of `eg_kv` (no table of its own) so an
 * undo works after a reload and for days, not only from the result report. Pure shaping here; the D1 read and write
 * are at the bottom.
 */
import type { BulkCreateCollection } from './plan'

export const BULK_HISTORY_KEY = 'bulk-create-history'
export const BULK_HISTORY_MAX = 30

export type BulkBatch = {
  id: string
  at: string
  collection: BulkCreateCollection
  by: string
  items: { id: number; title: string; slug: string }[]
  /** Set when an undo was run on this batch. */
  undoneAt?: string
}

/** The new batch first, the list cut to the newest `BULK_HISTORY_MAX`. A batch with nothing created is not kept. */
export function addBatch(history: BulkBatch[], batch: BulkBatch): BulkBatch[] {
  if (batch.items.length === 0) return history.slice(0, BULK_HISTORY_MAX)
  return [batch, ...history.filter((b) => b.id !== batch.id)].slice(0, BULK_HISTORY_MAX)
}

export function markBatchUndone(history: BulkBatch[], id: string, at: string): BulkBatch[] {
  return history.map((b) => (b.id === id ? { ...b, undoneAt: at } : b))
}

/** Reads a stored value back safely: anything that is not a well-formed batch is dropped. */
export function parseHistory(raw: unknown): BulkBatch[] {
  let value = raw
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw)
    } catch {
      return []
    }
  }
  if (!Array.isArray(value)) return []
  return value.flatMap((b): BulkBatch[] => {
    if (!b || typeof b !== 'object') return []
    const o = b as Record<string, unknown>
    const collection = o.collection
    if (typeof o.id !== 'string' || typeof o.at !== 'string' || (collection !== 'pages' && collection !== 'posts' && collection !== 'products') || !Array.isArray(o.items)) return []
    const items = o.items.flatMap((i) => {
      const r = i as Record<string, unknown>
      return r && Number.isInteger(r.id) ? [{ id: Number(r.id), title: String(r.title ?? ''), slug: String(r.slug ?? '') }] : []
    })
    return [{ id: o.id, at: o.at, collection, by: typeof o.by === 'string' ? o.by : '', items, ...(typeof o.undoneAt === 'string' ? { undoneAt: o.undoneAt } : {}) }]
  })
}

export async function readBulkHistory(): Promise<BulkBatch[]> {
  try {
    const { rawD1 } = await import('@/features/ecommerce/server/db')
    const d1 = await rawD1()
    const row = await d1.prepare('SELECT `data` FROM `eg_kv` WHERE `key` = ?').bind(BULK_HISTORY_KEY).first<{ data: string }>()
    return parseHistory(row?.data)
  } catch {
    return []
  }
}

export async function writeBulkHistory(history: BulkBatch[]): Promise<void> {
  try {
    const { rawD1 } = await import('@/features/ecommerce/server/db')
    const d1 = await rawD1()
    const data = JSON.stringify(history.slice(0, BULK_HISTORY_MAX))
    const updated = await d1.prepare('UPDATE `eg_kv` SET `data` = ? WHERE `key` = ?').bind(data, BULK_HISTORY_KEY).run()
    if (!updated.meta?.changes) await d1.prepare('INSERT INTO `eg_kv` (`key`, `data`) VALUES (?, ?)').bind(BULK_HISTORY_KEY, data).run()
  } catch {
    // The batch already ran; a history write never fails it.
  }
}
