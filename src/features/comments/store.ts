import { cleanSettings, DEFAULT_COMMENT_SETTINGS, gravatarHash, type CommentSettings, type CommentStatus, type PublicComment } from './core'

type Stmt = { bind: (...args: unknown[]) => { all: <T>() => Promise<{ results: T[] }>; run: () => Promise<{ meta?: { last_row_id?: number; changes?: number } }> } }
export type D1 = { prepare: (sql: string) => Stmt }
type Row = Record<string, unknown>

const all = async (d1: D1, sql: string, ...args: unknown[]): Promise<Row[]> => (await d1.prepare(sql).bind(...args).all<Row>()).results
const toStatus = (v: unknown): CommentStatus => (v === 'approved' || v === 'spam' || v === 'trash' ? v : 'pending')

export async function getSettings(d1: D1): Promise<CommentSettings> {
  try {
    const r = (await all(d1, 'SELECT * FROM eg_comment_settings WHERE id = 1'))[0]
    if (!r) return DEFAULT_COMMENT_SETTINGS
    const on = (v: unknown, fallback: boolean): boolean => (v === undefined || v === null ? fallback : Number(v) === 1)
    return cleanSettings({
      mode: r.mode,
      signedInAuto: on(r.signed_in_auto, false),
      maxDepth: r.max_depth,
      closeAfterDays: r.close_after_days,
      blockedWords: r.blocked_words,
      moderatorEmail: on(r.moderator_email, true),
      gravatar: on(r.gravatar, false),
      newestFirst: on(r.newest_first, false),
      perPage: r.per_page,
      notifyAuthors: on(r.notify_authors, true),
      allowOwnEdit: on(r.allow_own_edit, false),
      banned: r.banned,
      closedItems: r.closed_items,
    })
  } catch {
    return DEFAULT_COMMENT_SETTINGS
  }
}

export async function saveSettings(d1: D1, s: CommentSettings): Promise<void> {
  await d1
    .prepare(
      'INSERT INTO eg_comment_settings (id, mode, signed_in_auto, max_depth, close_after_days, blocked_words, moderator_email, gravatar, newest_first, per_page, notify_authors, allow_own_edit, banned, closed_items) VALUES (1,?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13) ON CONFLICT(id) DO UPDATE SET mode=?1, signed_in_auto=?2, max_depth=?3, close_after_days=?4, blocked_words=?5, moderator_email=?6, gravatar=?7, newest_first=?8, per_page=?9, notify_authors=?10, allow_own_edit=?11, banned=?12, closed_items=?13',
    )
    .bind(s.mode, s.signedInAuto ? 1 : 0, s.maxDepth, s.closeAfterDays, s.blockedWords, s.moderatorEmail ? 1 : 0, s.gravatar ? 1 : 0, s.newestFirst ? 1 : 0, s.perPage, s.notifyAuthors ? 1 : 0, s.allowOwnEdit ? 1 : 0, s.banned, s.closedItems)
    .run()
}

/** Approved comments for one item, oldest first. No email or address ever leaves here; with Gravatar on, only a hash of the email does. */
export async function approvedFor(d1: D1, refType: string, refId: number, opts: { gravatar?: boolean; viewerUserId?: number | null } = {}): Promise<PublicComment[]> {
  const rows = await all(d1, "SELECT id, parent_id, author_name, author_email, user_id, content, created_at, from_team, edited_at FROM eg_comments WHERE ref_type = ?1 AND ref_id = ?2 AND status = 'approved' ORDER BY id ASC LIMIT 500", refType, refId)
  return Promise.all(
    rows.map(async (r) => ({
      id: Number(r.id),
      parentId: r.parent_id == null ? null : Number(r.parent_id),
      name: String(r.author_name ?? ''),
      content: String(r.content ?? ''),
      createdAt: String(r.created_at ?? ''),
      fromTeam: Number(r.from_team ?? 0) === 1,
      ...(opts.gravatar && r.author_email ? { avatar: await gravatarHash(String(r.author_email)) } : {}),
      ...(opts.viewerUserId && r.user_id != null && Number(r.user_id) === opts.viewerUserId ? { mine: true } : {}),
      ...(r.edited_at ? { edited: true } : {}),
    })),
  )
}

export async function hasApprovedBefore(d1: D1, email: string): Promise<boolean> {
  if (!email) return false
  return (await all(d1, "SELECT id FROM eg_comments WHERE author_email = ?1 AND status = 'approved' LIMIT 1", email)).length > 0
}

export async function isDuplicate(d1: D1, refType: string, refId: number, email: string, content: string): Promise<boolean> {
  return (await all(d1, 'SELECT id FROM eg_comments WHERE ref_type = ?1 AND ref_id = ?2 AND author_email = ?3 AND content = ?4 LIMIT 1', refType, refId, email, content)).length > 0
}

export async function parentRow(d1: D1, parentId: number, refType: string, refId: number): Promise<{ name: string; email: string } | null> {
  const r = (await all(d1, "SELECT author_name, author_email FROM eg_comments WHERE id = ?1 AND ref_type = ?2 AND ref_id = ?3 AND status = 'approved'", parentId, refType, refId))[0]
  return r ? { name: String(r.author_name ?? ''), email: String(r.author_email ?? '') } : null
}

export async function parentBelongs(d1: D1, parentId: number, refType: string, refId: number): Promise<boolean> {
  return (await all(d1, "SELECT id FROM eg_comments WHERE id = ?1 AND ref_type = ?2 AND ref_id = ?3 AND status = 'approved'", parentId, refType, refId)).length > 0
}

export type NewRow = { refType: string; refId: number; parentId: number | null; name: string; email: string; userId: number | null; content: string; status: CommentStatus; fromTeam: boolean; ipHash: string; path?: string }

export async function insertComment(d1: D1, v: NewRow, nowIso: string): Promise<number> {
  const res = await d1
    .prepare('INSERT INTO eg_comments (ref_type, ref_id, parent_id, author_name, author_email, user_id, content, status, from_team, ip_hash, page_path, created_at, updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?12,?11,?11)')
    .bind(v.refType, v.refId, v.parentId, v.name, v.email, v.userId, v.content, v.status, v.fromTeam ? 1 : 0, v.ipHash, nowIso, v.path ?? '')
    .run()
  return Number(res.meta?.last_row_id ?? 0)
}

export type AdminComment = { reported: number; id: number; refType: string; refId: number; parentId: number | null; name: string; email: string; content: string; status: CommentStatus; fromTeam: boolean; createdAt: string; postTitle: string }

export async function listForAdmin(d1: D1, status: CommentStatus | 'all', limit = 100): Promise<{ comments: AdminComment[]; counts: Record<CommentStatus, number> }> {
  const rows = status === 'all'
    ? await all(d1, "SELECT c.*, COALESCE((SELECT title FROM eg_posts p WHERE c.ref_type = 'post' AND p.id = c.ref_id), (SELECT title FROM eg_pages g WHERE c.ref_type = 'page' AND g.id = c.ref_id), (SELECT title FROM eg_products q WHERE c.ref_type = 'product' AND q.id = c.ref_id)) AS post_title FROM eg_comments c WHERE c.status != 'trash' ORDER BY c.id DESC LIMIT ?1", limit)
    : await all(d1, `SELECT c.*, COALESCE((SELECT title FROM eg_posts p WHERE c.ref_type = 'post' AND p.id = c.ref_id), (SELECT title FROM eg_pages g WHERE c.ref_type = 'page' AND g.id = c.ref_id), (SELECT title FROM eg_products q WHERE c.ref_type = 'product' AND q.id = c.ref_id)) AS post_title FROM eg_comments c WHERE c.status = ?1 ORDER BY c.id DESC LIMIT ?2`, status, limit)
  const counts: Record<CommentStatus, number> = { pending: 0, approved: 0, spam: 0, trash: 0 }
  for (const r of await all(d1, 'SELECT status, COUNT(*) AS n FROM eg_comments GROUP BY status')) counts[toStatus(r.status)] += Number(r.n ?? 0)
  return {
    counts,
    comments: rows.map((r) => ({ reported: Number(r.reported ?? 0), id: Number(r.id), refType: String(r.ref_type), refId: Number(r.ref_id), parentId: r.parent_id == null ? null : Number(r.parent_id), name: String(r.author_name ?? ''), email: String(r.author_email ?? ''), content: String(r.content ?? ''), status: toStatus(r.status), fromTeam: Number(r.from_team ?? 0) === 1, createdAt: String(r.created_at ?? ''), postTitle: String(r.post_title ?? '') })),
  }
}

export async function setStatus(d1: D1, ids: number[], status: CommentStatus, nowIso: string): Promise<void> {
  for (const id of ids.slice(0, 200)) await d1.prepare('UPDATE eg_comments SET status = ?1, updated_at = ?2 WHERE id = ?3').bind(status, nowIso, id).run()
}

export async function deleteComments(d1: D1, ids: number[]): Promise<void> {
  for (const id of ids.slice(0, 200)) {
    await d1.prepare('UPDATE eg_comments SET parent_id = NULL WHERE parent_id = ?1').bind(id).run()
    await d1.prepare('DELETE FROM eg_comments WHERE id = ?1').bind(id).run()
  }
}

const REF_QUERIES: Record<string, string> = {
  post: "SELECT title, published_date, created_at FROM eg_posts WHERE id = ?1 AND _status = 'published'",
  page: "SELECT title, created_at FROM eg_pages WHERE id = ?1 AND _status = 'published'",
  product: "SELECT title, created_at FROM eg_products WHERE id = ?1 AND _status = 'published' AND deleted_at IS NULL",
}

/** Whether a published post, page or product exists, and when it was published. */
export async function refInfo(d1: D1, refType: string, id: number): Promise<{ exists: boolean; publishedAt: string | null; title: string }> {
  const sql = REF_QUERIES[refType]
  if (!sql) return { exists: false, publishedAt: null, title: '' }
  const r = (await all(d1, sql, id))[0]
  return r ? { exists: true, publishedAt: r.published_date ? String(r.published_date) : r.created_at ? String(r.created_at) : null, title: String(r.title ?? '') } : { exists: false, publishedAt: null, title: '' }
}

/** The email of a post's author, for the new-comment notice. Empty when there is none. */
export async function postAuthorEmail(d1: D1, postId: number): Promise<string> {
  try {
    const r = (await all(d1, 'SELECT u.email AS email FROM eg_posts p JOIN eg_users u ON u.id = p.author_id WHERE p.id = ?1', postId))[0]
    return r?.email ? String(r.email) : ''
  } catch {
    return ''
  }
}

export async function getOne(d1: D1, id: number): Promise<{ id: number; refType: string; refId: number; userId: number | null; status: CommentStatus; createdAt: string; reported: number } | null> {
  const r = (await all(d1, 'SELECT id, ref_type, ref_id, user_id, status, created_at, reported FROM eg_comments WHERE id = ?1', id))[0]
  return r ? { id: Number(r.id), refType: String(r.ref_type), refId: Number(r.ref_id), userId: r.user_id == null ? null : Number(r.user_id), status: toStatus(r.status), createdAt: String(r.created_at ?? ''), reported: Number(r.reported ?? 0) } : null
}

export async function editOwn(d1: D1, id: number, content: string, nowIso: string): Promise<void> {
  await d1.prepare('UPDATE eg_comments SET content = ?1, edited_at = ?2, updated_at = ?2 WHERE id = ?3').bind(content, nowIso, id).run()
}

/** A report adds one to the count. At the limit the comment goes back to Pending so a person can look at it. Returns the new count. */
export async function addReport(d1: D1, id: number, holdAt: number, nowIso: string): Promise<number> {
  await d1.prepare('UPDATE eg_comments SET reported = COALESCE(reported, 0) + 1, updated_at = ?2 WHERE id = ?1').bind(id, nowIso).run()
  const c = await getOne(d1, id)
  const n = c?.reported ?? 0
  if (c && n >= holdAt && c.status === 'approved') await setStatus(d1, [id], 'pending', nowIso)
  return n
}

export async function clearReports(d1: D1, ids: number[]): Promise<void> {
  for (const id of ids.slice(0, 200)) await d1.prepare('UPDATE eg_comments SET reported = 0 WHERE id = ?1').bind(id).run()
}

/** Rows by id, with what a notice needs. */
export async function getMany(d1: D1, ids: number[]): Promise<{ id: number; refType: string; refId: number; parentId: number | null; name: string; email: string; content: string; status: CommentStatus; path: string }[]> {
  const out = []
  for (const id of ids.slice(0, 200)) {
    const r = (await all(d1, 'SELECT id, ref_type, ref_id, parent_id, author_name, author_email, content, status, page_path FROM eg_comments WHERE id = ?1', id))[0]
    if (r) out.push({ id: Number(r.id), refType: String(r.ref_type), refId: Number(r.ref_id), parentId: r.parent_id == null ? null : Number(r.parent_id), name: String(r.author_name ?? ''), email: String(r.author_email ?? ''), content: String(r.content ?? ''), status: toStatus(r.status), path: String(r.page_path ?? '') })
  }
  return out
}
