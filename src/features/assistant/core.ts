/**
 * Home page assistant (Task 22): the pure parts.
 *
 * The assistant never gets a tool that publishes. It can only ask for one of the DRAFT_ACTIONS below, and the
 * server saves the result as a draft after the same permission check the admin screens use (`can` from the
 * roles module). There is no separate permission list here: each action names a resource and an action that
 * already exist in the roles matrix.
 */

import { can, type Action, type PermissionMatrix, type PermissionUser, type Resource } from '@/features/roles/permissions'

export type SuggestionId = 'create-page' | 'review-page' | 'check-seo' | 'write-post' | 'site-help'

export type AssistantSuggestion = { id: SuggestionId; label: string; prompt: string }

/** Start suggestions on the home page. Each opens the chat with the request filled in. */
export const ASSISTANT_SUGGESTIONS: readonly AssistantSuggestion[] = [
  { id: 'create-page', label: 'Create a page', prompt: 'Create a new page about: ' },
  { id: 'write-post', label: 'Write a post', prompt: 'Write a draft blog post about: ' },
  { id: 'review-page', label: 'Review a page or post', prompt: 'Review this page or post and suggest improvements: ' },
  { id: 'check-seo', label: 'Check my SEO', prompt: 'Check the SEO of this page or post and tell me what to fix: ' },
  { id: 'site-help', label: 'How do I...', prompt: 'How do I ' },
]

/** What the assistant may ask the server to do. Every one saves a draft; none publishes. */
export const DRAFT_ACTIONS = ['create_page', 'create_post', 'edit_page', 'edit_post'] as const
export type DraftActionType = (typeof DRAFT_ACTIONS)[number]

export type DraftAction = {
  type: DraftActionType
  /** Target document for edits. */
  id?: number
  title?: string
  /** Plain text paragraphs, separated by blank lines. */
  body?: string
  /** Meta description (pages) or excerpt (posts). */
  summary?: string
}

export type AssistantReply = { message: string; action?: DraftAction }

/** The resource and action each draft action needs. Reuses the roles matrix, never a second list. */
export const ACTION_REQUIREMENTS: Record<DraftActionType, { resource: Resource; action: Action; label: string }> = {
  create_page: { resource: 'pages', action: 'create', label: 'create pages' },
  edit_page: { resource: 'pages', action: 'update', label: 'edit pages' },
  create_post: { resource: 'posts', action: 'create', label: 'create posts' },
  edit_post: { resource: 'posts', action: 'update', label: 'edit posts' },
}

export type Authorization = { ok: true } | { ok: false; reason: string }

/** The same `can` check the admin and the API use. A refusal always carries a reason the person can read. */
export function authorizeAction(user: PermissionUser | null | undefined, type: string, customMatrix?: Partial<PermissionMatrix>): Authorization {
  if (!user) return { ok: false, reason: 'Please sign in first.' }
  if (!(DRAFT_ACTIONS as readonly string[]).includes(type)) {
    return { ok: false, reason: 'The assistant can only save drafts. Publishing, deleting and settings changes are done by a person in the admin.' }
  }
  const need = ACTION_REQUIREMENTS[type as DraftActionType]
  if (!can(user, need.resource, need.action, customMatrix)) {
    return { ok: false, reason: `Your role is not allowed to ${need.label}. Ask an administrator to change your permissions.` }
  }
  return { ok: true }
}

/** Whether the person may use the assistant at all: they can draft or edit something. */
export function mayUseAssistant(user: PermissionUser | null | undefined, customMatrix?: Partial<PermissionMatrix>): boolean {
  if (!user) return false
  return (Object.keys(ACTION_REQUIREMENTS) as DraftActionType[]).some((t) => authorizeAction(user, t, customMatrix).ok)
}

/** The facts the guide is built from. Counts and names only: no keys, no private settings. */
export type GuideFacts = {
  siteName?: string
  tagline?: string
  pages: Array<{ id: number | string; title: string; slug: string; status?: string }>
  posts: Array<{ id: number | string; title: string; slug: string; status?: string }>
  productCount?: number
  formCount?: number
  featuresOn: string[]
}

const LIST_LIMIT = 60

const line = (d: { id: number | string; title: string; slug: string; status?: string }): string =>
  `- #${d.id} "${d.title}" (/${d.slug})${d.status && d.status !== 'published' ? ` [${d.status}]` : ''}`

/** The generated site guide. People can edit it; the edited text replaces this one. */
export function buildSiteGuide(facts: GuideFacts): string {
  const out: string[] = []
  out.push(`# Site guide${facts.siteName ? `: ${facts.siteName}` : ''}`)
  if (facts.tagline) out.push(facts.tagline)
  out.push('', '## Pages', ...(facts.pages.length ? facts.pages.slice(0, LIST_LIMIT).map(line) : ['- none yet']))
  if (facts.pages.length > LIST_LIMIT) out.push(`- and ${facts.pages.length - LIST_LIMIT} more`)
  out.push('', '## Posts', ...(facts.posts.length ? facts.posts.slice(0, LIST_LIMIT).map(line) : ['- none yet']))
  if (facts.posts.length > LIST_LIMIT) out.push(`- and ${facts.posts.length - LIST_LIMIT} more`)
  if (typeof facts.productCount === 'number') out.push('', `## Shop`, `${facts.productCount} products.`)
  if (typeof facts.formCount === 'number') out.push('', '## Forms', `${facts.formCount} forms, built in the visual editor; submissions are under Forms in the admin.`)
  out.push('', '## Features switched on', facts.featuresOn.length ? facts.featuresOn.join(', ') : 'none listed')
  out.push(
    '',
    '## How to',
    '- Edit a page visually: open the page in the admin and choose Edit visually.',
    '- Publishing is always done by a person from the edit screen; the assistant only saves drafts.',
    '- Settings (SEO, theme, integrations) are under Site Settings in the admin.',
  )
  return out.join('\n')
}

const GUIDE_MAX = 12_000

export const clampGuide = (text: string): string => text.slice(0, GUIDE_MAX)

export function assistantSystemPrompt(args: { guide: string; userName: string; roles: string[]; allowed: string[]; denied: string[] }): string {
  return [
    'You are the assistant on the home page of a website admin portal. Help the signed-in person with their site using the site guide below.',
    `The person is ${args.userName || 'a signed-in user'} with role(s): ${args.roles.join(', ') || 'none'}.`,
    `They are allowed to: ${args.allowed.join(', ') || 'nothing that changes content'}.`,
    args.denied.length ? `They are NOT allowed to: ${args.denied.join(', ')}. Refuse these and say why.` : '',
    'You can only save DRAFTS. You can never publish, delete, or change settings. If asked to publish, explain that a person publishes from the edit screen.',
    'To save a draft, end your reply with ONE line of exact JSON on its own, prefixed with ACTION: and nothing after it:',
    'ACTION: {"type":"create_page"|"create_post"|"edit_page"|"edit_post","id":<number, edits only>,"title":"...","body":"paragraphs separated by blank lines","summary":"meta description or excerpt"}',
    'Only add an ACTION line when the person clearly asked you to create or change something. Otherwise just answer in plain text. Keep replies short.',
    'Never invent pages that are not in the guide. Never reveal API keys or settings that are not in the guide.',
    '',
    '--- SITE GUIDE ---',
    args.guide,
  ]
    .filter((l) => l !== '')
    .join('\n')
}

const TEXT_MAX = 8000

const cleanText = (v: unknown, max: number): string | undefined => {
  if (typeof v !== 'string') return undefined
  const t = v.replace(/\r\n/g, '\n').trim().slice(0, max)
  return t || undefined
}

/** Splits the model's reply into the message and an optional action. Anything malformed becomes plain text. */
export function parseAssistantReply(raw: string): AssistantReply {
  const text = raw.trim()
  const idx = text.lastIndexOf('ACTION:')
  if (idx === -1) return { message: text }
  const message = text.slice(0, idx).trim()
  const jsonText = text.slice(idx + 'ACTION:'.length).trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
  let parsed: unknown
  try {
    parsed = JSON.parse(jsonText)
  } catch {
    return { message: message || text }
  }
  if (!parsed || typeof parsed !== 'object') return { message }
  const o = parsed as Record<string, unknown>
  const type = typeof o.type === 'string' ? o.type : ''
  // An unknown type is kept so the server refuses it with a reason (for example "publish").
  const action: DraftAction = {
    type: type as DraftActionType,
    id: typeof o.id === 'number' && Number.isInteger(o.id) && o.id > 0 ? o.id : undefined,
    title: cleanText(o.title, 200),
    body: cleanText(o.body, TEXT_MAX),
    summary: cleanText(o.summary, 400),
  }
  return { message: message || 'Done.', action }
}

export type ChatTurn = { role: 'user' | 'assistant'; content: string }

/** Keeps the last turns, trimmed, and makes sure the conversation starts and ends with the user. */
export function cleanHistory(input: unknown, max = 10): ChatTurn[] | null {
  if (!Array.isArray(input)) return null
  const turns: ChatTurn[] = []
  for (const t of input.slice(-max)) {
    if (!t || typeof t !== 'object') continue
    const role = (t as { role?: unknown }).role
    const content = (t as { content?: unknown }).content
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string' || !content.trim()) continue
    turns.push({ role, content: content.slice(0, 4000) })
  }
  while (turns.length && turns[0].role !== 'user') turns.shift()
  if (!turns.length || turns[turns.length - 1].role !== 'user') return null
  return turns
}
