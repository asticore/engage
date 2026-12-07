import { NextResponse } from 'next/server'

import { AiError, callAi } from '@/features/ai/client'
import { aiKeyAvailability, readAiKey, readBuilderSettings } from '@/features/ai/keys'
import { AI_MODELS, AI_PROVIDERS, type AiProvider } from '@/features/ai/models'
import { estimateTokensFromChars, readUsageSummary, recordUsage } from '@/features/ai/builderUsage'
import { digestPage, type PageDigest } from '@/features/designAssist/digest'
import { ASSIST_KINDS, candidatesFor, parseSuggestions, suggestPrompt, type AssistKind } from '@/features/designAssist/prompt'
import { loadTaste, saveTaste } from '@/features/designAssist/store'
import { addLiked, addNote, addSite, EMPTY_TASTE } from '@/features/designAssist/taste'
import { adminRequestRefusal } from '@/features/forms/origin'
import { clientKey, hitShared } from '@/features/security/rateLimit'
import { listLibraries } from '@/features/templateLibraries/list'
import { libraryUseAccess, storeEngine } from '@/features/templateLibraries/server'
import { readSiteText } from '@/features/themeStyles/readSite'
import { loadThemeStyles } from '@/features/themeStyles/store'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' }
const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: NO_STORE })
const RATE_LIMIT_PER_MINUTE = 10
const PAGE_LIMIT = 300_000

/** GET: the saved taste and which AI providers have a key (presence only). */
export async function GET(): Promise<Response> {
  const access = await libraryUseAccess()
  if (!access.ok) return access.response
  return json({ ok: true, taste: await loadTaste(), providers: await aiKeyAvailability(), kinds: ASSIST_KINDS })
}

/**
 * POST /api/admin-design-assist
 *   { action: 'suggest', kind, notes?, url?, provider, remember? }  ranks up to 3 library examples that fit
 *   { action: 'like', key, title, kind }                            remembers an example the owner liked
 *   { action: 'forget' }                                           clears the taste
 * The model only ranks examples that exist in the owner's template libraries; nothing it writes is inserted.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const refusal = adminRequestRefusal(request)
    if (refusal) return json({ ok: false, error: refusal }, 403)
    const access = await libraryUseAccess()
    if (!access.ok) return access.response
    const body = (await request.json().catch((): null => null)) as Record<string, unknown> | null
    const action = body?.action

    if (action === 'forget') {
      await saveTaste(EMPTY_TASTE)
      return json({ ok: true, taste: EMPTY_TASTE })
    }
    if (action === 'like') {
      const key = typeof body?.key === 'string' ? body.key : ''
      if (!key) return json({ ok: false, error: 'Choose an example first.' }, 400)
      const taste = await saveTaste(addLiked(await loadTaste(), { key, title: typeof body?.title === 'string' ? body.title : '', kind: typeof body?.kind === 'string' ? body.kind : '' }))
      return json({ ok: true, taste })
    }
    if (action !== 'suggest') return json({ ok: false, error: 'Unknown action.' }, 400)

    if ((await hitShared(`design-assist:${clientKey(request)}`, RATE_LIMIT_PER_MINUTE)).limited) return json({ ok: false, error: 'Too many requests. Wait a minute and try again.' }, 429)
    const kind = ASSIST_KINDS.find((k) => k === body?.kind) as AssistKind | undefined
    if (!kind) return json({ ok: false, error: 'Choose what to build.' }, 400)
    const provider = body?.provider as AiProvider
    if (!AI_PROVIDERS.includes(provider)) return json({ ok: false, error: 'Choose Claude, OpenAI or Google Gemini.' }, 400)
    const apiKey = await readAiKey(provider).catch((): null => null)
    if (!apiKey) return json({ ok: false, error: `No ${provider === 'claude' ? 'Claude' : 'OpenAI'} API key is set in Integrations.` }, 400)
    const shared = await readBuilderSettings().catch((): null => null)
    if ((await readUsageSummary(shared?.capUsd ?? 0)).capReached) {
      return json({ ok: false, error: 'The monthly AI spend cap has been reached. Raise or clear it in Integrations.', code: 'cap_reached' }, 429)
    }

    const listing = await listLibraries(storeEngine(access.context))
    const candidates = candidatesFor(listing.items, kind)
    if (candidates.length === 0) return json({ ok: false, error: 'No examples of this kind in your template libraries yet. Check Settings > Template libraries.' }, 404)

    const notes = typeof body?.notes === 'string' ? body.notes.replace(/\s+/g, ' ').trim().slice(0, 500) : ''
    let digest: PageDigest | null = null
    if (typeof body?.url === 'string' && body.url.trim()) {
      let page: URL
      try {
        page = new URL(body.url.trim())
      } catch {
        return json({ ok: false, error: 'Enter the full address, starting with https://.' }, 400)
      }
      try {
        digest = digestPage(await readSiteText(page, PAGE_LIMIT), page.hostname)
      } catch (error) {
        return json({ ok: false, error: error instanceof Error && error.message.length <= 160 ? error.message : 'The site could not be read.' }, 400)
      }
    }

    let taste = await loadTaste()
    const themed = await loadThemeStyles()
    const colour = (id: string): string => themed.styles.colours.find((c) => c.id === id)?.value ?? ''
    const themeNote = [colour('primary') && `primary ${colour('primary')}`, colour('accent') && `accent ${colour('accent')}`, colour('background') && `background ${colour('background')}`].filter(Boolean).join(', ')

    const prompt = suggestPrompt({ kind, notes, taste, digest, themeNote, candidates })
    const raw = await callAi({ provider, prompt, maxTokens: 500, temperature: 0.3 }, { apiKey })
    await recordUsage({
      userId: null,
      provider,
      model: AI_MODELS[provider],
      mode: 'assistant',
      inputTokens: estimateTokensFromChars(prompt.length),
      outputTokens: estimateTokensFromChars(raw.length),
      ok: true,
      estimated: true,
    })
    const picks = parseSuggestions(raw, candidates)
    if (picks.length === 0) return json({ ok: false, error: 'The assistant did not name a usable example. Try again with a few more words about what you like.' }, 502)

    if (body?.remember !== false) {
      if (notes) taste = addNote(taste, notes)
      if (digest) taste = addSite(taste, digest.host, notes)
      if (notes || digest) taste = await saveTaste(taste)
    }
    const byKey = new Map(candidates.map((c) => [c.key, c]))
    const suggestions = picks.map((p) => {
      const item = byKey.get(p.key)!
      return { key: item.key, library: item.libraryId, slug: item.slug, title: item.title, theme: item.theme, previewUrl: item.previewUrl, reason: p.reason }
    })
    return json({ ok: true, kind, suggestions, taste, host: digest?.host ?? '' })
  } catch (error) {
    console.error('admin-design-assist error:', error instanceof Error ? error.name : 'unknown')
    return json({ ok: false, error: error instanceof AiError ? error.message : 'The assistant could not suggest a design.' }, 500)
  }
}
