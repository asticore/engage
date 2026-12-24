import { NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { cleanSettings, COMMENT_STATUSES, MAX_CONTENT, REF_TYPES, setItemClosed, type CommentStatus, type RefType } from '@/features/comments/core'
import { emitCommentPosted, notifyPublished } from '@/features/comments/notify'
import * as store from '@/features/comments/store'
import { rawD1 } from '@/features/ecommerce/server/db'
import { adminRequestRefusal } from '@/features/forms/origin'
import { award } from '@/features/rewards/award'
import { getFeatureFlags } from '@/utilities/features'
import { configuredSiteOrigin } from '@/utilities/siteOrigin'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

async function guard(request: Request, write: boolean) {
  if (write) {
    const refusal = adminRequestRefusal(request)
    if (refusal) return { response: json({ error: refusal }, 403) }
  }
  const context = await getAdminContext()
  if (!context.user) return { response: json({ error: 'Please sign in again.' }, 401) }
  if (!context.isAdmin) return { response: json({ error: 'Only an admin can manage comments.' }, 403) }
  if (!(await getFeatureFlags()).comments) return { response: json({ error: 'Switch Comments on in Site Settings first.' }, 409) }
  return { context }
}

/** One line in the activity log for a moderation step. Best effort; a missing line never undoes the step. */
async function logStep(who: { id?: number | string; email?: string }, detail: string): Promise<void> {
  try {
    const [{ audit }, { readSecuritySettingsFromD1 }] = await Promise.all([import('@/features/security/auditLog'), import('@/features/security/settings')])
    await audit({ action: 'update', actorId: who.id ?? null, actorEmail: who.email ?? null, collectionSlug: 'comments', detail }, await readSecuritySettingsFromD1())
  } catch {
    // See auditLog.ts.
  }
}

const ids = (v: unknown): number[] => (Array.isArray(v) ? v.map((n) => Math.floor(Number(n))).filter((n) => Number.isFinite(n) && n > 0) : [])

/** GET ?status=pending|approved|spam|trash|all: comments for moderation, with a count per status and the settings. */
export async function GET(request: Request): Promise<Response> {
  const g = await guard(request, false)
  if (!g.context) return g.response
  const raw = new URL(request.url).searchParams.get('status') ?? 'pending'
  const status = COMMENT_STATUSES.includes(raw as CommentStatus) ? (raw as CommentStatus) : 'all'
  const d1 = (await rawD1()) as never as store.D1
  const [list, settings] = await Promise.all([store.listForAdmin(d1, status), store.getSettings(d1)])
  return json({ ...list, settings })
}

/**
 * POST { action: 'status', ids, status } | { action: 'delete', ids } | { action: 'reply', parent, post, content } | { action: 'settings', settings }
 */
export async function POST(request: Request): Promise<Response> {
  const g = await guard(request, true)
  if (!g.context) return g.response
  const body = (await request.json().catch((): null => null)) as Record<string, unknown> | null
  if (!body) return json({ error: 'Invalid request.' }, 400)
  const d1 = (await rawD1()) as never as store.D1
  const now = new Date().toISOString()

  if (body.action === 'status') {
    if (!COMMENT_STATUSES.includes(body.status as CommentStatus)) return json({ error: 'Unknown status.' }, 400)
    const picked = ids(body.ids)
    const before = body.status === 'approved' ? await store.getMany(d1, picked) : []
    await store.setStatus(d1, picked, body.status as CommentStatus, now)
    await logStep(g.context.user as { id?: number | string; email?: string }, `Comments set to ${String(body.status)}: ${picked.slice(0, 20).join(', ')}${picked.length > 20 ? ` and ${picked.length - 20} more` : ''}`)
    for (const c of before.filter((r) => r.status !== 'approved').slice(0, 20)) await emitCommentPosted(d1, c)
    // Comments approved here, that were not up before, tell the person replied to and the post author.
    const origin = configuredSiteOrigin()
    if (origin && before.length > 0 && (await store.getSettings(d1)).notifyAuthors) {
      for (const c of before.filter((r) => r.status !== 'approved').slice(0, 20)) await notifyPublished(d1, c, { origin })
    }
    return json({ ok: true })
  }
  if (body.action === 'delete') {
    const picked = ids(body.ids)
    await store.deleteComments(d1, picked)
    await logStep(g.context.user as { id?: number | string; email?: string }, `Comments deleted: ${picked.slice(0, 20).join(', ')}${picked.length > 20 ? ` and ${picked.length - 20} more` : ''}`)
    return json({ ok: true })
  }
  if (body.action === 'dismiss') {
    await store.clearReports(d1, ids(body.ids))
    return json({ ok: true })
  }
  if (body.action === 'reply') {
    const content = typeof body.content === 'string' ? body.content.trim().slice(0, MAX_CONTENT) : ''
    const parent = ids([body.parent])[0]
    const post = ids([body.post])[0]
    const type: RefType = REF_TYPES.includes(body.type as RefType) ? (body.type as RefType) : 'post'
    if (!content || !parent || !post) return json({ error: 'Write a reply first.' }, 400)
    const user = g.context.user as { id?: number | string; name?: string; email?: string }
    await store.insertComment(d1, { refType: type, refId: post, parentId: parent, name: user.name || 'Site team', email: user.email ?? '', userId: Number(user.id) || null, content, status: 'approved', fromTeam: true, ipHash: '' }, now)
    await store.setStatus(d1, [parent], 'approved', now)
    award(user, { action: 'comment.reply', itemId: `comments:${parent}` })
    return json({ ok: true })
  }
  if (body.action === 'settings') {
    await store.saveSettings(d1, cleanSettings(body.settings as Record<string, unknown>))
    await logStep(g.context.user as { id?: number | string; email?: string }, 'Comment settings saved')
    return json({ ok: true })
  }
  if (body.action === 'close') {
    // Close or open the comments of one post, page or product.
    const id = ids([body.id])[0]
    const type: RefType = REF_TYPES.includes(body.type as RefType) ? (body.type as RefType) : 'post'
    if (!id) return json({ error: 'Missing item.' }, 400)
    const current = await store.getSettings(d1)
    await store.saveSettings(d1, { ...current, closedItems: setItemClosed(current.closedItems, type, id, body.closed === true) })
    await logStep(g.context.user as { id?: number | string; email?: string }, `Comments ${body.closed === true ? 'closed' : 'opened'} on ${type} ${id}`)
    return json({ ok: true })
  }
  return json({ error: 'Unknown action.' }, 400)
}
