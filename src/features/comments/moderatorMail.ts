/** Email to the admins when a new comment is waiting for moderation (Task 22 leftover). Pure text; sending is best effort. */

export function moderatorMailText(c: { name: string; content: string; postId: number; label?: string; kind?: string }, adminUrl: string): { subject: string; text: string } {
  const excerpt = c.content.length > 300 ? `${c.content.slice(0, 300)}...` : c.content
  return {
    subject: 'A new comment is waiting for approval',
    text: [`${c.name || 'Someone'} commented on ${c.label ? `"${c.label}"` : `${c.kind === 'page' ? 'page' : c.kind === 'product' ? 'product' : 'blog post'} #${c.postId}`}:`, '', excerpt, '', `Review it here: ${adminUrl}`].join('\n'),
  }
}

const excerptOf = (content: string): string => (content.length > 300 ? `${content.slice(0, 300)}...` : content)

/** Email to the person whose comment was replied to. The unsubscribe link is added when the mail is sent. */
export function replyMailText(c: { name: string; content: string; title: string }, link: string): { subject: string; text: string } {
  return {
    subject: 'Someone replied to your comment',
    text: [`${c.name || 'Someone'} replied to your comment${c.title ? ` on "${c.title}"` : ''}:`, '', excerptOf(c.content), '', `Read it here: ${link}`].join('\n'),
  }
}

/** Email to the author of a post when a new comment is published on it. */
export function authorMailText(c: { name: string; content: string; title: string }, link: string): { subject: string; text: string } {
  return {
    subject: `New comment${c.title ? ` on "${c.title}"` : ''}`,
    text: [`${c.name || 'Someone'} commented${c.title ? ` on "${c.title}"` : ''}:`, '', excerptOf(c.content), '', `Read it here: ${link}`].join('\n'),
  }
}
