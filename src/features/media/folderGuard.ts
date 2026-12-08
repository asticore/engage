import { isLimited, mayUseFolder } from './folderRecords'
import { listRecords, viewerFor, type D1 } from './folderRecordsStore'

/**
 * Folder restrictions for the id based media routes. The folder routes already refuse a restricted folder; search, rendition,
 * zip, version, replace and move work from a file id or a query, so they ask here. A restricted folder (and everything under it)
 * is closed to a viewer who has none of its roles or companies. Admins, and sites with no restricted folder, are never held back.
 * A failed read of the folder records closes the restricted folders it could not read (it never opens them).
 */

const under = (folder: string, path: string): boolean => folder === path || folder.startsWith(`${path}/`)

/** Paths of the limited folders this viewer may not use. Empty for admins and when no folder is limited. */
export async function deniedFolders(d1: D1, user: unknown, isAdmin: boolean): Promise<string[]> {
  if (isAdmin) return []
  const records = await listRecords(d1)
  const limited = records.filter((r) => isLimited(r))
  if (limited.length === 0) return []
  const viewer = await viewerFor(d1, user as never, isAdmin)
  return limited.filter((r) => !mayUseFolder(records, r.path, viewer)).map((r) => r.path)
}

/** The ids (of those given) whose file sits in a folder the viewer may not use. */
export async function deniedMediaIds(d1: D1, user: unknown, isAdmin: boolean, ids: number[]): Promise<number[]> {
  if (isAdmin || ids.length === 0) return []
  const denied = await deniedFolders(d1, user, isAdmin)
  if (denied.length === 0) return []
  const out: number[] = []
  for (let i = 0; i < ids.length; i += 50) {
    const part = ids.slice(i, i + 50)
    const rows = await d1.prepare(`SELECT id, folder FROM eg_media WHERE id IN (${part.map((_, n) => `?${n + 1}`).join(',')})`).bind(...part).all<{ id: unknown; folder: unknown }>()
    for (const row of rows.results ?? []) {
      const folder = typeof row.folder === 'string' ? row.folder : ''
      if (folder && denied.some((path) => under(folder, path))) out.push(Number(row.id))
    }
  }
  return out
}
