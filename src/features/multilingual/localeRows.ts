import { cache } from 'react'

import { getEngine } from '@/lib/engine'

import { findTranslations, type TranslationRow } from './store'
import { getDb } from '@/cms/db/connect'
import { sql } from 'drizzle-orm'

/**
 * One bulk read of a locale's collection rows, memoised for the request. Shared by
 * the overlay (applyTranslations.ts) and the translated-slug index (slugIndex.ts),
 * so a page that needs both still reads the table once.
 */
/**
 * Rows kept in Worker memory between requests. A row set is reused only while one small stamp query on the whole
 * table (row count, newest change, newest id, total text length) still gives the value it had when the rows were read,
 * so any save, delete or import is seen at once with no need for every writer to announce itself. This replaces two
 * reads per language on every page build with one stamp read per request.
 */
const kept = new Map<string, { stamp: string; rows: TranslationRow[] }>()

const readStamp = cache(async (): Promise<string | null> => {
  try {
    const db = await getDb()
    const result = (await db.all(
      sql`SELECT COUNT(*) AS n, MAX(updated_at) AS u, MAX(id) AS i, COALESCE(SUM(LENGTH(COALESCE(value, ''))), 0) AS l FROM eg_translations`,
    )) as Array<Record<string, unknown>>
    const row = result[0]
    return row ? `${row.n}|${row.u}|${row.i}|${row.l}` : null
  } catch {
    return null
  }
})

export const resetLocaleRowsMemo = (): void => kept.clear()

export const loadLocaleRows = cache(async (locale: string): Promise<TranslationRow[]> => {
  const stamp = await readStamp()
  if (stamp !== null) {
    const hit = kept.get(locale)
    if (hit && hit.stamp === stamp) return structuredClone(hit.rows)
  }
  const rows = await readLocaleRows(locale)
  if (stamp !== null) kept.set(locale, { stamp, rows: structuredClone(rows) })
  return rows
})

async function readLocaleRows(locale: string): Promise<TranslationRow[]> {
  const engine = await getEngine()
  const reader = engine as unknown as Parameters<typeof findTranslations>[0]
  // Documents and site-wide text (header, footer, site name: globalText.ts) both overlay from this read.
  const [documents, globals] = await Promise.all([
    findTranslations(reader, { locale, sourceKind: 'collection' }),
    findTranslations(reader, { locale, sourceKind: 'global' }),
  ])
  return [...documents, ...globals]
}
