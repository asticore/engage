/**
 * Comments (Task 27), pure parts: validation, the moderation decision, thread building and small display helpers.
 * Nothing here touches a database, so every rule can be tested on its own.
 */

export type CommentStatus = 'pending' | 'approved' | 'spam' | 'trash'
export const COMMENT_STATUSES: readonly CommentStatus[] = ['pending', 'approved', 'spam', 'trash']
export type ModerationMode = 'all' | 'first' | 'rules' | 'open'
export const MODERATION_MODES: readonly ModerationMode[] = ['all', 'first', 'rules', 'open']

export type RefType = 'post' | 'page' | 'product'
export const REF_TYPES: readonly RefType[] = ['post', 'page', 'product']
export const MAX_CONTENT = 2000
/** How long a signed-in commenter can edit or delete their own comment, when the setting is on. */
export const OWN_EDIT_MINUTES = 30
/** Reports from different visitors before a comment goes back to Pending on its own. */
export const AUTO_HOLD_REPORTS = 3
export const MAX_NAME = 60

export type CommentSettings = {
  /** all: hold every comment. first: hold only a person's first comment. rules: hold comments with links. open: publish at once. */
  mode: ModerationMode
  /** Signed-in people are published at once whatever the mode says. */
  signedInAuto: boolean
  /** How many levels of replies are shown (1 means no replies). */
  maxDepth: number
  /** Close comments this many days after a post was published. 0 never closes. */
  closeAfterDays: number
  /** One word or phrase per line. A comment containing one is marked spam. */
  blockedWords: string
  /** Email the admins when a comment waits for approval. */
  moderatorEmail: boolean
  /** Show a Gravatar picture (a hash of the email, never the email) instead of initials. Off by default for privacy. */
  gravatar: boolean
  /** Newest comments first at the top level. */
  newestFirst: boolean
  /** Top-level comments per page. 0 shows all. */
  perPage: number
  /** Email the post author and the person replied to when a comment is published. */
  notifyAuthors: boolean
  /** Let a signed-in person edit or delete their own comment for a short time. */
  allowOwnEdit: boolean
  /** Emails, domains (example.com or @example.com) and phrases, one per line. A match is refused. */
  banned: string
  /** Items with comments closed, as `type:id` separated by commas (for example `post:12,page:3`). */
  closedItems: string
}

export const DEFAULT_COMMENT_SETTINGS: CommentSettings = {
  mode: 'all',
  signedInAuto: false,
  maxDepth: 3,
  closeAfterDays: 0,
  blockedWords: '',
  moderatorEmail: true,
  gravatar: false,
  newestFirst: false,
  perPage: 0,
  notifyAuthors: true,
  allowOwnEdit: false,
  banned: '',
  closedItems: '',
}

export const clampInt = (value: unknown, min: number, max: number, fallback: number): number => {
  const n = Math.floor(Number(value))
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback
}

export function cleanSettings(raw: Partial<Record<keyof CommentSettings, unknown>> | null | undefined): CommentSettings {
  const mode = MODERATION_MODES.includes(raw?.mode as ModerationMode) ? (raw?.mode as ModerationMode) : DEFAULT_COMMENT_SETTINGS.mode
  return {
    mode,
    signedInAuto: raw?.signedInAuto === true,
    maxDepth: clampInt(raw?.maxDepth, 1, 5, DEFAULT_COMMENT_SETTINGS.maxDepth),
    closeAfterDays: clampInt(raw?.closeAfterDays, 0, 3650, 0),
    blockedWords: typeof raw?.blockedWords === 'string' ? raw.blockedWords.slice(0, 2000) : '',
    moderatorEmail: raw?.moderatorEmail === undefined ? true : raw.moderatorEmail === true,
    gravatar: raw?.gravatar === true,
    newestFirst: raw?.newestFirst === true,
    perPage: clampInt(raw?.perPage, 0, 100, 0),
    notifyAuthors: raw?.notifyAuthors === undefined ? true : raw.notifyAuthors === true,
    allowOwnEdit: raw?.allowOwnEdit === true,
    banned: typeof raw?.banned === 'string' ? raw.banned.slice(0, 4000) : '',
    closedItems: cleanClosedItems(raw?.closedItems),
  }
}

export const refKey = (type: string, id: number): string => `${type}:${id}`

/** Keeps only valid `type:id` pairs, no repeats, at most 500. */
export function cleanClosedItems(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  const seen = new Set<string>()
  for (const part of raw.split(',')) {
    const [type, idText] = part.trim().split(':')
    const id = Math.floor(Number(idText))
    if (REF_TYPES.includes(type as RefType) && Number.isFinite(id) && id > 0) seen.add(refKey(type, id))
    if (seen.size >= 500) break
  }
  return [...seen].join(',')
}

export const isItemClosed = (closedItems: string, type: string, id: number): boolean => closedItems.split(',').includes(refKey(type, id))

export function setItemClosed(closedItems: string, type: string, id: number, closed: boolean): string {
  const set = new Set(closedItems.split(',').filter(Boolean))
  if (closed) set.add(refKey(type, id))
  else set.delete(refKey(type, id))
  return cleanClosedItems([...set].join(','))
}

/** True when the email, its domain or the text matches a line of the ban list. */
export function isBanned(banned: string, email: string, text = ''): boolean {
  const mail = email.trim().toLowerCase()
  const domain = mail.split('@')[1] ?? ''
  const body = text.toLowerCase()
  return banned
    .split('\n')
    .map((l) => l.trim().toLowerCase())
    .filter(Boolean)
    .some((l) => {
      if (l.includes('@') && !l.startsWith('@')) return mail === l
      const d = l.replace(/^@/, '')
      return domain === d || domain.endsWith(`.${d}`) || (l.includes(' ') && body.includes(l))
    })
}

/** True while a comment is still inside the window where its writer may change it. */
export function canEditOwn(createdAt: string, now: Date): boolean {
  const t = Date.parse(createdAt)
  return Number.isFinite(t) && now.getTime() - t <= OWN_EDIT_MINUTES * 60_000
}

/** One page of top-level comments. perPage 0 returns all. Replies travel with their parent. */
export function paginate<T>(roots: readonly T[], page: number, perPage: number): { items: T[]; page: number; pages: number } {
  if (!perPage) return { items: [...roots], page: 1, pages: 1 }
  const pages = Math.max(1, Math.ceil(roots.length / perPage))
  const p = clampInt(page, 1, pages, 1)
  return { items: roots.slice((p - 1) * perPage, p * perPage), page: p, pages }
}

/** A SHA-256 of the trimmed, lowercase email, which Gravatar accepts instead of the email itself. */
export async function gravatarHash(email: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email.trim().toLowerCase()))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

export type NewComment = { name: string; email: string; content: string }

export function validateComment(input: { name?: unknown; email?: unknown; content?: unknown }): { ok: true; value: NewComment } | { ok: false; error: string } {
  const name = typeof input.name === 'string' ? input.name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME) : ''
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase().slice(0, 200) : ''
  const content = typeof input.content === 'string' ? input.content.trim() : ''
  if (!name) return { ok: false, error: 'Please enter your name.' }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Please enter a valid email address. It is not shown.' }
  if (content.length < 2) return { ok: false, error: 'Please write a comment.' }
  if (content.length > MAX_CONTENT) return { ok: false, error: `Comments can be up to ${MAX_CONTENT} characters.` }
  return { ok: true, value: { name, email, content } }
}

export const countLinks = (text: string): number => (text.match(/https?:\/\/|www\./gi) ?? []).length

export function hitsBlockedWord(text: string, blockedWords: string): boolean {
  const lower = text.toLowerCase()
  return blockedWords
    .split('\n')
    .map((w) => w.trim().toLowerCase())
    .filter(Boolean)
    .some((w) => lower.includes(w))
}

/** What happens to a new comment. A blocked word is spam; then signed-in people and the chosen mode decide. */
export function decideStatus(settings: CommentSettings, ctx: { content: string; signedIn: boolean; hasApprovedBefore: boolean }): CommentStatus {
  if (hitsBlockedWord(ctx.content, settings.blockedWords)) return 'spam'
  if (ctx.signedIn && settings.signedInAuto) return 'approved'
  switch (settings.mode) {
    case 'open':
      return 'approved'
    case 'first':
      return ctx.hasApprovedBefore ? 'approved' : 'pending'
    case 'rules':
      return countLinks(ctx.content) > 0 ? 'pending' : 'approved'
    default:
      return 'pending'
  }
}

/** True when the post is old enough that comments are closed. */
export function isClosed(closeAfterDays: number, publishedAt: string | null | undefined, now: Date): boolean {
  if (!closeAfterDays || !publishedAt) return false
  const t = Date.parse(publishedAt)
  return Number.isFinite(t) && now.getTime() - t > closeAfterDays * 86_400_000
}

export type PublicComment = { id: number; parentId: number | null; name: string; content: string; createdAt: string; fromTeam: boolean; avatar?: string; mine?: boolean; edited?: boolean }
export type CommentNode = PublicComment & { replies: CommentNode[] }

/** Builds the thread. Replies deeper than maxDepth are shown under the deepest allowed comment. Oldest first. */
export function buildTree(rows: readonly PublicComment[], maxDepth: number): CommentNode[] {
  const byId = new Map<number, CommentNode>()
  for (const r of [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id)) byId.set(r.id, { ...r, replies: [] })
  const depth = new Map<number, number>()
  const roots: CommentNode[] = []
  for (const node of byId.values()) {
    const parent = node.parentId !== null ? byId.get(node.parentId) : undefined
    if (!parent) {
      depth.set(node.id, 1)
      roots.push(node)
      continue
    }
    const d = depth.get(parent.id) ?? 1
    if (d >= maxDepth) {
      // Too deep: sit beside the parent, under the nearest ancestor that still has room (or at the top).
      let home: CommentNode | undefined = parent.parentId !== null ? byId.get(parent.parentId) : undefined
      while (home && (depth.get(home.id) ?? 1) >= maxDepth) home = home.parentId !== null ? byId.get(home.parentId) : undefined
      depth.set(node.id, d)
      if (home) home.replies.push(node)
      else roots.push(node)
    } else {
      depth.set(node.id, d + 1)
      parent.replies.push(node)
    }
  }
  return roots
}

export const initials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('') || '?'

/** A one way hash of an address, so repeat posters can be rate limited without keeping the address itself. */
export async function hashAddress(ip: string, secret: string): Promise<string> {
  const data = new TextEncoder().encode(`${secret}:${ip}`)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest).slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('')
}
