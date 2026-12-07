import { authorMailText, replyMailText } from './moderatorMail'
import * as store from './store'
import { allowAnonymousMail } from '@/features/security/recipientMailCap'

/** The site address the link in the email starts with. The path comes from the comment itself. */
export type CommentLink = { origin: string }

/**
 * Tells the person replied to, and the author of a post, that a comment is now published. Best effort: never throws and
 * never blocks the request. The mail goes out as bulk mail, so each message carries an unsubscribe link and an address that
 * unsubscribed is skipped. The commenter is never emailed about their own comment.
 */
export async function notifyPublished(
  d1: store.D1,
  c: { id: number; refType: string; refId: number; parentId: number | null; name: string; email: string; content: string; path?: string },
  link: CommentLink,
): Promise<void> {
  try {
    const [{ sendEmail }, info] = await Promise.all([import('@/features/email'), store.refInfo(d1, c.refType, c.refId)])
    const href = `${link.origin}${c.path || '/'}#comment-${c.id}`
    const self = c.email.trim().toLowerCase()
    const sent = new Set<string>([self])
    if (c.parentId) {
      const parent = await store.parentRow(d1, c.parentId, c.refType, c.refId)
      const to = parent?.email.trim().toLowerCase() ?? ''
      if (to && !sent.has(to) && (await allowAnonymousMail(to, 'comment-reply'))) {
        sent.add(to)
        const mail = replyMailText({ name: c.name, content: c.content, title: info.title }, href)
        await sendEmail({ to, subject: mail.subject, template: 'comments.reply', text: mail.text, bulk: true })
      }
    }
    if (c.refType === 'post') {
      const to = (await store.postAuthorEmail(d1, c.refId)).trim().toLowerCase()
      if (to && !sent.has(to) && (await allowAnonymousMail(to, 'comment-author'))) {
        const mail = authorMailText({ name: c.name, content: c.content, title: info.title }, href)
        await sendEmail({ to, subject: mail.subject, template: 'comments.author', text: mail.text, bulk: true })
      }
    }
  } catch {
    // A notice that cannot be sent must never undo a published comment.
  }
}

/** Raises `comment.posted` once a comment is live, so notification rules and webhooks both see it. Best effort. */
export async function emitCommentPosted(
  d1: store.D1,
  c: { id: number; refType: string; refId: number; parentId: number | null; name: string; content: string },
): Promise<void> {
  try {
    const [{ emitWebhookEvent }, info] = await Promise.all([import('@/features/webhooks/emit'), store.refInfo(d1, c.refType, c.refId)])
    await emitWebhookEvent('comment.posted', { id: c.id, refType: c.refType, refId: c.refId, title: info.title, parentId: c.parentId, name: c.name, content: c.content.slice(0, 500), createdAt: new Date().toISOString() })
  } catch {
    // An event that cannot be raised must never undo a published comment.
  }
}
