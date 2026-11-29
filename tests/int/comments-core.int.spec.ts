import { describe, expect, it } from 'vitest'

import { buildTree, cleanSettings, countLinks, decideStatus, DEFAULT_COMMENT_SETTINGS, hashAddress, hitsBlockedWord, initials, isClosed, validateComment, type PublicComment } from '@/features/comments/core'

const c = (id: number, parentId: number | null): PublicComment => ({ id, parentId, name: 'A', content: 'x', createdAt: '2026-01-01', fromTeam: false })

describe('comments core', () => {
  it('validates input', () => {
    expect(validateComment({ name: ' Sam ', email: 'SAM@x.com', content: ' hi ' })).toEqual({ ok: true, value: { name: 'Sam', email: 'sam@x.com', content: 'hi' } })
    expect(validateComment({ name: '', email: 'a@b.co', content: 'hi' }).ok).toBe(false)
    expect(validateComment({ name: 'a', email: 'nope', content: 'hi' }).ok).toBe(false)
    expect(validateComment({ name: 'a', email: 'a@b.co', content: '' }).ok).toBe(false)
    expect(validateComment({ name: 'a', email: 'a@b.co', content: 'x'.repeat(5000) }).ok).toBe(false)
  })
  it('cleans settings', () => {
    expect(cleanSettings(null)).toEqual(DEFAULT_COMMENT_SETTINGS)
    expect(cleanSettings({ mode: 'bad', maxDepth: 99, closeAfterDays: -1 })).toEqual(DEFAULT_COMMENT_SETTINGS)
    expect(cleanSettings({ mode: 'open', maxDepth: 2, closeAfterDays: 30, signedInAuto: true }).mode).toBe('open')
  })
  it('decides moderation', () => {
    const s = DEFAULT_COMMENT_SETTINGS
    expect(decideStatus(s, { content: 'hi', signedIn: false, hasApprovedBefore: true })).toBe('pending')
    expect(decideStatus({ ...s, mode: 'first' }, { content: 'hi', signedIn: false, hasApprovedBefore: true })).toBe('approved')
    expect(decideStatus({ ...s, mode: 'first' }, { content: 'hi', signedIn: false, hasApprovedBefore: false })).toBe('pending')
    expect(decideStatus({ ...s, mode: 'rules' }, { content: 'see http://x.co', signedIn: false, hasApprovedBefore: false })).toBe('pending')
    expect(decideStatus({ ...s, mode: 'rules' }, { content: 'plain', signedIn: false, hasApprovedBefore: false })).toBe('approved')
    expect(decideStatus({ ...s, mode: 'open' }, { content: 'hi', signedIn: false, hasApprovedBefore: false })).toBe('approved')
    expect(decideStatus({ ...s, signedInAuto: true }, { content: 'hi', signedIn: true, hasApprovedBefore: false })).toBe('approved')
  })
  it('finds blocked words and links', () => {
    expect(hitsBlockedWord('Buy CASINO now', 'casino\nviagra')).toBe(true)
    expect(hitsBlockedWord('hello', 'casino')).toBe(false)
    expect(hitsBlockedWord('hello', '')).toBe(false)
    expect(countLinks('http://a.co and www.b.co')).toBe(2)
  })
  it('closes after days', () => {
    const now = new Date('2026-03-01T00:00:00Z')
    expect(isClosed(0, '2020-01-01', now)).toBe(false)
    expect(isClosed(30, '2026-02-20', now)).toBe(false)
    expect(isClosed(30, '2026-01-01', now)).toBe(true)
    expect(isClosed(30, null, now)).toBe(false)
  })
  it('builds threads within depth', () => {
    const rows = [c(1, null), c(2, 1), c(3, 2), c(4, null)]
    const tree = buildTree(rows, 3)
    expect(tree.map((n) => n.id)).toEqual([1, 4])
    expect(tree[0].replies[0].replies[0].id).toBe(3)
    const flat = buildTree(rows, 1)
    expect(flat.map((n) => n.id).sort()).toEqual([1, 2, 3, 4])
    expect(flat.every((n) => n.replies.length === 0)).toBe(true)
  })
  it('makes initials and hashes addresses', async () => {
    expect(initials('sam smith jones')).toBe('SS')
    expect(initials('')).toBe('?')
    const h = await hashAddress('1.2.3.4', 's')
    expect(h).toMatch(/^[0-9a-f]{32}$/)
    expect(h).toBe(await hashAddress('1.2.3.4', 's'))
    expect(h).not.toContain('1.2.3.4')
  })
})

import { moderatorMailText } from '@/features/comments/moderatorMail'
describe('moderator email', () => {
  it('shortens long comments and links to the admin', () => {
    const m = moderatorMailText({ name: 'Ann', content: 'x'.repeat(400), postId: 7 }, 'https://s/admin/comments')
    expect(m.text).toContain('Ann commented on blog post #7')
    expect(m.text).toContain('...')
    expect(m.text).toContain('https://s/admin/comments')
  })
})

import { canEditOwn, cleanClosedItems, cleanSettings as cleanS, gravatarHash, isBanned, isItemClosed, paginate, setItemClosed } from '@/features/comments/core'
import { authorMailText, replyMailText } from '@/features/comments/moderatorMail'

describe('comments part 2 rules', () => {
  it('defaults the new settings to the safe side', () => {
    const s = cleanS({})
    expect(s).toMatchObject({ moderatorEmail: true, gravatar: false, newestFirst: false, perPage: 0, notifyAuthors: true, allowOwnEdit: false, banned: '', closedItems: '' })
  })
  it('keeps only valid closed items and toggles them', () => {
    expect(cleanClosedItems('post:1, page:2,bogus:3,post:x,post:1,product:9')).toBe('post:1,page:2,product:9')
    let closed = setItemClosed('', 'post', 5, true)
    expect(isItemClosed(closed, 'post', 5)).toBe(true)
    expect(isItemClosed(closed, 'page', 5)).toBe(false)
    closed = setItemClosed(closed, 'post', 5, false)
    expect(closed).toBe('')
  })
  it('bans an email, a domain with or without @, a subdomain and a phrase', () => {
    const list = 'bad@x.com\n@spam.io\nfree-money.net\nbuy cheap pills'
    expect(isBanned(list, 'BAD@x.com')).toBe(true)
    expect(isBanned(list, 'good@x.com')).toBe(false)
    expect(isBanned(list, 'a@spam.io')).toBe(true)
    expect(isBanned(list, 'a@mail.free-money.net')).toBe(true)
    expect(isBanned(list, 'a@ok.com', 'Please BUY CHEAP PILLS now')).toBe(true)
    expect(isBanned('', 'a@ok.com', 'anything')).toBe(false)
  })
  it('allows own edits for 30 minutes only', () => {
    const now = new Date('2026-11-30T10:00:00.000Z')
    expect(canEditOwn('2026-11-30T09:45:00.000Z', now)).toBe(true)
    expect(canEditOwn('2026-11-30T09:20:00.000Z', now)).toBe(false)
    expect(canEditOwn('nonsense', now)).toBe(false)
  })
  it('pages the top level', () => {
    const roots = [1, 2, 3, 4, 5]
    expect(paginate(roots, 1, 0)).toEqual({ items: roots, page: 1, pages: 1 })
    expect(paginate(roots, 2, 2)).toEqual({ items: [3, 4], page: 2, pages: 3 })
    expect(paginate(roots, 99, 2).page).toBe(1)
  })
  it('hashes the email for Gravatar without leaking it', async () => {
    const h = await gravatarHash('  Ann@Example.com ')
    expect(h).toMatch(/^[0-9a-f]{64}$/)
    expect(h).toBe(await gravatarHash('ann@example.com'))
    expect(h).not.toContain('ann')
  })
  it('writes the reply and author notices', () => {
    expect(replyMailText({ name: 'Bo', content: 'hi', title: 'Post' }, 'https://s/p#comment-1').text).toContain('https://s/p#comment-1')
    expect(authorMailText({ name: 'Bo', content: 'hi', title: 'Post' }, 'https://s/p').subject).toContain('Post')
  })
})
