import { moderatorMailText } from '@/features/comments/moderatorMail'
import { checkSpamRules } from '@/features/forms/spamRules'
import { DEFAULT_FORM_SETTINGS, getFormSettings } from '@/features/forms/settings'
import { NextResponse } from 'next/server'

import { AUTO_HOLD_REPORTS, buildTree, canEditOwn, decideStatus, hashAddress, hitsBlockedWord, isBanned, isClosed, isItemClosed, paginate, REF_TYPES, validateComment, MAX_CONTENT, type RefType } from '@/features/comments/core'
import { emitCommentPosted, notifyPublished } from '@/features/comments/notify'
import * as store from '@/features/comments/store'
import { rawD1 } from '@/features/ecommerce/server/db'
import { authCaptchaRefusal } from '@/features/security/authCaptcha'
import { disposableRefusal } from '@/features/security/emailPolicy'
import { clientKey, hit } from '@/features/security/rateLimit'
import { getEngine } from '@/lib/engine'
import { getFeatureFlags } from '@/utilities/features'
import { configuredSiteOrigin } from '@/utilities/siteOrigin'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const postId = (v: unknown): number => {
  const n = Math.floor(Number(v))
  return Number.isFinite(n) && n > 0 ? n : 0
}

const refType = (v: unknown): RefType => (REF_TYPES.includes(v as RefType) ? (v as RefType) : 'post')
/** A path on this site, for the link in notice emails. Anything else becomes the home page. */
const safePath = (v: unknown): string => (typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') && v.length <= 300 && !/[\s<>"]/.test(v) ? v.split('#')[0] : '/')

/** The person signed in, or null. Read only when a screen needs it. */
async function viewer(request: Request): Promise<{ id: number | null; user: { id?: number | string; email?: string; name?: string } | null }> {
  const engine = await getEngine()
  const auth = (await engine.auth({ headers: request.headers }).catch(() => ({ user: null as unknown }))) as { user: { id?: number | string; email?: string; name?: string } | null }
  const id = auth.user?.id != null && Number.isFinite(Number(auth.user.id)) ? Number(auth.user.id) : null
  return { id, user: auth.user }
}

/** GET ?post=ID&type=post|page|product&page=N: the approved comments of an item as a tree, with no emails or addresses. */
export async function GET(request: Request): Promise<Response> {
  if (!(await getFeatureFlags()).comments) return json({ error: 'Comments are not switched on.' }, 404)
  const url = new URL(request.url)
  const id = postId(url.searchParams.get('post'))
  const type = refType(url.searchParams.get('type'))
  if (!id) return json({ error: 'Missing post.' }, 400)
  const d1 = (await rawD1()) as never as store.D1
  const settings = await store.getSettings(d1)
  const info = await store.refInfo(d1, type, id)
  if (!info.exists) return json({ error: 'Not found.' }, 404)
  const viewerId = settings.allowOwnEdit ? (await viewer(request)).id : null
  const rows = await store.approvedFor(d1, type, id, { gravatar: settings.gravatar, viewerUserId: viewerId })
  const roots = buildTree(rows, settings.maxDepth)
  const sortParam = url.searchParams.get('sort')
  if (sortParam === 'newest' || (sortParam !== 'oldest' && settings.newestFirst)) roots.reverse()
  const paged = paginate(roots, Number(url.searchParams.get('page')), settings.perPage)
  return json({
    comments: paged.items,
    count: rows.length,
    page: paged.page,
    pages: paged.pages,
    maxDepth: settings.maxDepth,
    gravatar: settings.gravatar,
    allowOwnEdit: settings.allowOwnEdit,
    closed: isClosed(settings.closeAfterDays, info.publishedAt, new Date()) || isItemClosed(settings.closedItems, type, id),
  })
}

/** POST { action: 'edit' | 'delete' | 'report', id, content? }: change or remove your own comment, or report one. */
async function act(request: Request, body: Record<string, unknown>): Promise<Response> {
  const d1 = (await rawD1()) as never as store.D1
  const id = postId(body.id)
  const row = id ? await store.getOne(d1, id) : null
  if (!row || row.status !== 'approved') return json({ error: 'Not found.' }, 404)
  const settings = await store.getSettings(d1)
  const now = new Date()
  if (body.action === 'report') {
    if (hit(`comment-report:${clientKey(request)}`, 5).limited) return json({ error: 'Too many reports. Try again in a little while.' }, 429)
    await store.addReport(d1, id, AUTO_HOLD_REPORTS, now.toISOString())
    return json({ ok: true })
  }
  const me = await viewer(request)
  if (!settings.allowOwnEdit || !me.id || row.userId !== me.id) return json({ error: 'You cannot change this comment.' }, 403)
  if (!canEditOwn(row.createdAt, now)) return json({ error: 'The time to change this comment has passed.' }, 403)
  if (body.action === 'delete') {
    await store.setStatus(d1, [id], 'trash', now.toISOString())
    return json({ ok: true })
  }
  const content = typeof body.content === 'string' ? body.content.trim() : ''
  if (content.length < 2 || content.length > MAX_CONTENT) return json({ error: 'Please write a comment.' }, 400)
  if (hitsBlockedWord(content, settings.blockedWords) || isBanned(settings.banned, '', content)) return json({ error: 'That comment cannot be saved.' }, 400)
  await store.editOwn(d1, id, content, now.toISOString())
  return json({ ok: true })
}

/** POST { post, parent?, name, email, content, website? }: add a comment. `website` is a honeypot. */
export async function POST(request: Request): Promise<Response> {
  if (!(await getFeatureFlags()).comments) return json({ error: 'Comments are not switched on.' }, 404)
  if (hit(`comment:${clientKey(request)}`, 5).limited) return json({ error: 'Too many comments. Try again in a little while.' }, 429)
  const body = (await request.json().catch((): null => null)) as Record<string, unknown> | null
  if (!body) return json({ error: 'Invalid request.' }, 400)
  if (typeof body.website === 'string' && body.website.trim()) return json({ ok: true, status: 'pending' })
  if (body.action === 'edit' || body.action === 'delete' || body.action === 'report') return act(request, body)
  const id = postId(body.post)
  const type = refType(body.type)
  if (!id) return json({ error: 'Missing post.' }, 400)
  const d1 = (await rawD1()) as never as store.D1
  const settings = await store.getSettings(d1)
  const post = await store.refInfo(d1, type, id)
  if (!post.exists) return json({ error: 'Not found.' }, 404)
  if (isClosed(settings.closeAfterDays, post.publishedAt, new Date()) || isItemClosed(settings.closedItems, type, id)) return json({ error: 'Comments are closed here.' }, 403)

  const engine = await getEngine()
  const form = new FormData()
  for (const key of ['cf-turnstile-response', 'g-recaptcha-response']) if (typeof body[key] === 'string') form.set(key, body[key] as string)
  const challenge = await authCaptchaRefusal(engine as never, form, request.headers.get('cf-connecting-ip') ?? undefined, 'comments')
  if (challenge) return json({ error: challenge }, 400)
  const auth = (await engine.auth({ headers: request.headers }).catch(() => ({ user: null as unknown }))) as { user: { id?: number | string; email?: string; name?: string; emailVerifiedAt?: string | null } | null }
  const user = auth.user
  const checked = validateComment({ name: user?.name ?? body.name, email: user?.email ?? body.email, content: body.content })
  if (checked.ok === false) return json({ error: checked.error }, 400)
  const { name, email, content } = checked.value
  // The ban list refuses quietly, like spam, so a banned person learns nothing.
  if (isBanned(settings.banned, email, `${name} ${content}`)) return json({ ok: true, status: 'pending' })
  const refusal = await disposableRefusal(engine as never, 'forms', email).catch((): null => null)
  if (refusal) return json({ error: refusal }, 400)

  let parentId: number | null = null
  if (body.parent != null) {
    parentId = postId(body.parent)
    if (!parentId || !(await store.parentBelongs(d1, parentId, type, id))) return json({ error: 'That comment cannot be replied to.' }, 400)
  }
  if (await store.isDuplicate(d1, type, id, email, content)) return json({ error: 'You already said that.' }, 409)
  const status = hitsBlockedWord(`${name} ${content}`, settings.blockedWords)
    ? 'spam'
    : decideStatus(settings, { content, signedIn: Boolean(user) && Boolean(user.emailVerifiedAt), hasApprovedBefore: await store.hasApprovedBefore(d1, email) })
  // The site-wide spam rules (Settings > Forms: blocked words, link limit, blocked senders) also apply to comments.
  const siteRules = status === 'spam' ? { spam: false } : checkSpamRules({ name, email, content }, await getFormSettings(engine as never).catch(() => DEFAULT_FORM_SETTINGS))
  const finalStatus = siteRules.spam ? 'spam' : status
  const ip = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for') ?? ''
  const userId = user?.id != null && Number.isFinite(Number(user.id)) ? Number(user.id) : null
  const newId = await store.insertComment(d1, { refType: type, refId: id, parentId, name, email, userId, content, status: finalStatus, fromTeam: false, ipHash: await hashAddress(ip, 'eg-comments'), path: safePath(body.path) }, new Date().toISOString())
  // Tell the admins when a comment is waiting for approval. Best effort; COMMENT_EMAILS_OFF=1 switches it off.
  if (finalStatus === 'pending' && settings.moderatorEmail && process.env.COMMENT_EMAILS_OFF !== '1') {
    void (async () => {
      const [{ adminEmails }, { sendEmail }, { adminHref }, { getAdminRoot }] = await Promise.all([
        import('@/features/security/sensitiveChanges'),
        import('@/features/email'),
        import('@/features/security/adminPath'),
        import('@/features/security/settings'),
      ])
      const to = await adminEmails(engine)
      if (to.length === 0) return
      const mail = moderatorMailText({ name, content, postId: id, label: post.title, kind: type }, `${new URL(request.url).origin}${adminHref('/comments', await getAdminRoot())}`)
      await sendEmail({ to, subject: mail.subject, template: 'comments.moderation', text: mail.text })
    })().catch((): void => undefined)
  }
  if (finalStatus === 'approved') void emitCommentPosted(d1, { id: newId, refType: type, refId: id, parentId, name, content })
  // Tell the person replied to and the post author when a comment goes up at once. Best effort.
  if (finalStatus === 'approved' && settings.notifyAuthors) {
    const origin = configuredSiteOrigin()
    if (origin) void notifyPublished(d1, { id: newId, refType: type, refId: id, parentId, name, email, content, path: safePath(body.path) }, { origin })
  }
  // A comment marked spam looks accepted, so a spammer learns nothing.
  return json({ ok: true, status: finalStatus === 'approved' ? 'approved' : 'pending' })
}
