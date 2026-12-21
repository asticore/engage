import { NextResponse } from 'next/server'

import { getAdminContext, isAdminUser } from '@/admin/auth'
import { STOCK_PHRASES } from '@/features/ai/writing/slop'
import { readWritingRules, saveWritingRules, WRITING_RULES_MAX } from '@/features/ai/writing/store'
import { clientKey, hit } from '@/features/security/rateLimit'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/**
 * GET: the saved writing rules and the built-in phrase list (updated with each release).
 * POST { text }: saves the rules. Admin only. The text is description for the AI, never code.
 */
export async function GET(): Promise<Response> {
  const context = await getAdminContext()
  if (!isAdminUser(context.user)) return json({ error: 'Unauthorised' }, 401)
  return json({ text: (await readWritingRules()).trim(), builtIn: STOCK_PHRASES, max: WRITING_RULES_MAX })
}

export async function POST(request: Request): Promise<Response> {
  const context = await getAdminContext()
  if (!isAdminUser(context.user)) return json({ error: 'Unauthorised' }, 401)
  if (hit(`admin-ai-writing:${clientKey(request)}`, 20).limited) return json({ error: 'Too many saves. Wait a minute.' }, 429)
  const body = (await request.json().catch((): null => null)) as { text?: unknown } | null
  if (typeof body?.text !== 'string') return json({ error: 'Send the rules as text.' }, 400)
  if (body.text.length > WRITING_RULES_MAX) return json({ error: `Keep it under ${WRITING_RULES_MAX} characters.` }, 400)
  return json({ ok: true, text: await saveWritingRules(body.text) })
}
