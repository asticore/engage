import { NextResponse } from 'next/server'

import { getAdminContext, isAdminUser } from '@/admin/auth'
import { runAction } from '@/features/ai/writing/fieldAction'
import { adminRequestRefusal } from '@/features/forms/origin'
import { clientKey, hit, hitShared } from '@/features/security/rateLimit'
import { isAiAction, MAX_ACTION_TEXT } from '@/features/writing/aiActions'
import { cleanGoals, goalsLine } from '@/features/writing/goals'
import { readSnippets, saveSnippet } from '@/features/writing/snippets'
import { addWord, readWords } from '@/features/writing/words'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

async function signedIn() {
  const context = await getAdminContext()
  if (!context.user) return null
  const writes = (['pages', 'posts', 'products', 'events'] as const).some((slug) => context.can(slug, 'create') || context.can(slug, 'update'))
  if (!context.isAdmin && !writes) return null
  return { id: String((context.user as { id?: number | string }).id ?? 'anon'), admin: isAdminUser(context.user) }
}

/** GET: the dictionaries and snippets for the writing checker. */
export async function GET(): Promise<Response> {
  const who = await signedIn()
  if (!who) return json({ error: 'Unauthorised' }, 401)
  const [words, snippets] = await Promise.all([readWords(who.id), readSnippets(who.id)])
  return json({ ...words, snippets, canAddForSite: who.admin })
}

/** POST { word, scope } adds a dictionary word. POST { snippet, body } saves or removes (empty body) a snippet. POST { action, text } runs one AI action; nothing is saved. */
export async function POST(request: Request): Promise<Response> {
  const who = await signedIn()
  if (!who) return json({ error: 'Unauthorised' }, 401)
  const refusal = adminRequestRefusal(request)
  if (refusal) return json({ error: refusal }, 403)
  const body = (await request.json().catch((): null => null)) as { word?: unknown; scope?: unknown; action?: unknown; text?: unknown; goals?: unknown; snippet?: unknown; body?: unknown } | null

  if (typeof body?.word === 'string') {
    if (hit(`admin-writing-word:${clientKey(request)}`, 30).limited) return json({ error: 'Too many saves. Wait a minute.' }, 429)
    const scope = body.scope === 'site' ? 'site' : 'mine'
    if (scope === 'site' && !who.admin) return json({ error: 'Only an admin can add words for the whole site.' }, 403)
    return (await addWord(body.word, scope, who.id)) ? json({ ok: true }) : json({ error: 'That is not a word.' }, 400)
  }

  if (typeof body?.snippet === 'string') {
    if (hit(`admin-writing-word:${clientKey(request)}`, 30).limited) return json({ error: 'Too many saves. Wait a minute.' }, 429)
    if (!body.snippet.trim()) return json({ error: 'Name the snippet.' }, 400)
    return json({ snippets: await saveSnippet(who.id, body.snippet, typeof body.body === 'string' ? body.body : '') })
  }

  if (!isAiAction(body?.action)) return json({ error: 'Unknown action.' }, 400)
  const text = typeof body?.text === 'string' ? body.text.trim() : ''
  if (!text) return json({ error: 'Type some text first.' }, 400)
  if (text.length > MAX_ACTION_TEXT) return json({ error: `Select ${MAX_ACTION_TEXT} characters or fewer.` }, 400)
  // Shares the hourly AI budget with the builders.
  if ((await hitShared(`ai-builder:${who.id}`, 60, { windowMs: 3_600_000 })).limited) return json({ error: 'Too many AI requests this hour. Try again later.' }, 429)
  const result = await runAction(body.action, text, who.id, goalsLine(cleanGoals(body.goals)))
  return json(result, result.ok ? 200 : 502)
}
