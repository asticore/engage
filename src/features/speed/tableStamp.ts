import { cache } from 'react'
import { sql } from 'drizzle-orm'

import { getDb } from '@/cms/db/connect'

/**
 * Reads kept in Worker memory between requests, checked against a small stamp of the tables they came from.
 *
 * The stamp is one query per request (row count, newest change and newest row id of each table in the list
 * below). A kept value is used only while its tables still give the stamp they had when it was read, so any
 * save, delete or import is seen at once, with no cache version to bump and no writer to audit. A failed stamp
 * read means nothing is kept or used. Do not use this for access checks (passwords, company visibility): those
 * read live on purpose.
 */
const TABLES = ['eg_ad_units', 'eg_ad_placements'] as const
export type StampedTable = (typeof TABLES)[number]

const kept = new Map<string, { stamp: string; value: unknown }>()

const readStamp = cache(async (): Promise<string | null> => {
  try {
    const db = await getDb()
    const parts = await Promise.all(
      TABLES.map(async (table) => {
        const rows = (await db.all(sql.raw(`SELECT COUNT(*) AS n, COALESCE(MAX(updated_at), '') AS u, COALESCE(MAX(id), 0) AS i FROM ${table}`))) as Array<Record<string, unknown>>
        const row = rows[0]
        return row ? `${row.n}.${row.u}.${row.i}` : ''
      }),
    )
    return parts.join('|')
  } catch {
    return null
  }
})

export async function memoByTableStamp<T>(key: string, load: () => Promise<T>): Promise<T> {
  const stamp = await readStamp()
  if (stamp === null) return load()
  const hit = kept.get(key)
  if (hit && hit.stamp === stamp) return structuredClone(hit.value) as T
  const value = await load()
  try {
    kept.set(key, { stamp, value: structuredClone(value) })
  } catch {
    // not cloneable: do not keep it
  }
  return value
}

export const resetTableStampMemo = (): void => kept.clear()
