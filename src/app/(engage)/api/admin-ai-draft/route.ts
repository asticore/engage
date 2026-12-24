import { NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { draftField } from '@/features/ai/writing/fieldDraft'
import { isDraftKind, MAX_DRAFT_CONTEXT } from '@/features/ai/writing/fieldPrompt'
import { adminRequestRefusal } from '@/features/forms/origin'
import { hitShared } from '@/features/security/rateLimit'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/** POST { kind, context } from the "Draft with AI" button. Replies { ok, text }. Nothing is saved. */
export async function POST(request: Request): Promise<Response> {
  const context = await getAdminContext()
  if (!context.user) return json({ ok: false, error: 'Please sign in again.' }, 401)
  const writes = (['pages', 'posts', 'products', 'events'] as const).some((slug) => context.can(slug, 'create') || context.can(slug, 'update'))
  if (!context.isAdmin && !writes) return json({ ok: false, error: 'You do not have permission to use this.' }, 403)
  const refusal = adminRequestRefusal(request)
  if (refusal) return json({ ok: false, error: refusal }, 403)
  const who = String((context.user as { id?: number | string }).id ?? 'anon')
  // Shares the hourly AI budget with the builders.
  if ((await hitShared(`ai-builder:${who}`, 60, { windowMs: 3_600_000 })).limited) return json({ ok: false, error: 'Too many AI requests this hour. Try again later.' }, 429)

  const body = (await request.json().catch((): null => null)) as { kind?: unknown; context?: unknown } | null
  const notes = typeof body?.context === 'string' ? body.context.trim().slice(0, MAX_DRAFT_CONTEXT) : ''
  if (!isDraftKind(body?.kind)) return json({ ok: false, error: 'That field cannot be drafted.' }, 400)
  if (!notes) return json({ ok: false, error: 'Add a title or some text first, so there is something to write from.' }, 400)
  const result = await draftField(body.kind, notes, who)
  return json(result, result.ok ? 200 : 502)
}
