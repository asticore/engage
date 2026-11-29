import { NextRequest, NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { callAi } from '@/features/ai/client'
import { callGemini, readGeminiKey } from '@/features/ai/gemini'
import { readAiKey } from '@/features/ai/keys'
import { AI_BUILDER_MODELS, type AiProvider } from '@/features/ai/models'
import { adminRequestRefusal } from '@/features/forms/origin'
import { fallbackPlan, parsePlanReply, type WizardState } from '@/features/setup/wizard'
import { readSetup, saveSetup } from '@/features/setup/wizardStore'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' }
const json = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status, headers: NO_STORE })

const briefOf = (state: WizardState): string =>
  JSON.stringify({
    company: state.company ?? {},
    references: state.references ?? {},
    contentNotes: state.content?.notes ?? '',
    style: state.style ?? {},
  }).slice(0, 6000)

/**
 * POST { scope? }: proposes a ROUGH page list (count and titles only) from the saved answers. Nothing is built
 * here: the person adds or deletes pages in the review step first. Without an AI key a starter list is used.
 */
export async function POST(request: NextRequest): Promise<Response> {
  try {
    const originRefusal = adminRequestRefusal(request)
    if (originRefusal) return json({ ok: false, error: originRefusal }, 403)
    const context = await getAdminContext()
    if (!context.user || !context.isAdmin) return json({ ok: false, error: 'Forbidden' }, 403)
    const body = (await request.json().catch((): null => null)) as { scope?: string } | null
    const scope = /^[a-z0-9.-]{1,120}$/.test(body?.scope ?? 'install') ? (body?.scope ?? 'install') : null
    if (!scope) return json({ ok: false, error: 'Bad scope.' }, 400)
    const row = await readSetup(scope)
    if (row?.status === 'complete') return json({ ok: false, locked: true, error: 'Setup is finished and locked.' }, 409)
    const state = row?.state ?? {}

    let pages = fallbackPlan()
    let source: 'ai' | 'starter' = 'starter'
    const system =
      'You plan website page hierarchies. Reply with ONLY a JSON array of {"title","slug","parent"} objects (parent is another slug or omitted). 4 to 15 pages, a home page first. Titles only, no content.'
    const prompt = `Plan the pages for this site:\n${briefOf(state)}`
    const geminiKey = await readGeminiKey().catch((): null => null)
    if (geminiKey) {
      const parsed = parsePlanReply(await callGemini({ prompt, system }, { apiKey: geminiKey }).catch((): string => ''))
      if (parsed.length > 0) {
        pages = parsed
        source = 'ai'
      }
    }
    for (const provider of source === 'ai' ? [] : (['claude', 'openai'] as AiProvider[])) {
      const key = await readAiKey(provider).catch((): null => null)
      if (!key) continue
      const reply = await callAi(
        {
          provider,
          model: AI_BUILDER_MODELS[provider],
          maxTokens: 1200,
          system,
          prompt,
        },
        { apiKey: key, timeoutMs: 25000 },
      ).catch((): string => '')
      const parsed = parsePlanReply(reply)
      if (parsed.length > 0) {
        pages = parsed
        source = 'ai'
        break
      }
    }
    const next: WizardState = { ...state, generate: { pages, generatedAt: new Date().toISOString() } }
    await saveSetup(scope, next)
    return json({ ok: true, pages, source })
  } catch (error) {
    console.error('admin-setup-plan error:', error instanceof Error ? error.name : 'unknown')
    return json({ ok: false, error: 'The page plan could not be made.' }, 500)
  }
}
