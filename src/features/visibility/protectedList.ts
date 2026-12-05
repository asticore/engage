import { cache } from 'react'
import { sql } from 'drizzle-orm'

/** More protected documents than this: callers skip the shared list and read per collection or per page. */
export const MAX_PROTECTED_ROWS = 5000

export type ProtectedRow = {
  collection: string
  doc_id: number | string
  /** Only rows from the access-rule table carry these; passwords and company restrictions leave them empty. */
  mode?: string | null
  roles?: string | null
  tiers?: string | null
  /** 'p' per-document password, 'a' access rule (group or accounts), 'o' company restriction. */
  kind: 'p' | 'a' | 'o'
}

/**
 * Every protected document of every collection, from ONE query per request (React cache): per-document
 * passwords, shared group and accounts rules, and company restrictions. The page gate and the listing filters
 * (excludeProtected) both answer from this one list, so a page that checks the gate twice and shows several
 * product, event or post grids reads the protection tables once, not about a dozen times.
 *
 * Nothing is kept between requests, so a rule added a moment ago applies at once. Returns null when the read
 * fails or the list is longer than MAX_PROTECTED_ROWS: callers then use their own per-document or per-collection
 * reads (which fail closed).
 */
export const readProtectedRows = cache(async (): Promise<ProtectedRow[] | null> => {
  try {
    const { getDb } = await import('@/cms/db/connect')
    const db = await getDb()
    const rows = (await db.all(
      sql`SELECT collection, doc_id, NULL AS mode, NULL AS roles, NULL AS tiers, 'p' AS kind FROM \`eg_content_passwords\`
          UNION ALL SELECT collection, doc_id, mode, roles, tiers, 'a' AS kind FROM \`eg_content_access\`
          UNION ALL SELECT collection, doc_id, NULL AS mode, NULL AS roles, NULL AS tiers, 'o' AS kind FROM \`eg_content_org_visibility\`
          LIMIT ${MAX_PROTECTED_ROWS + 1}`,
    )) as ProtectedRow[]
    if (!Array.isArray(rows) || rows.length > MAX_PROTECTED_ROWS) return null
    return rows
  } catch {
    return null
  }
})
