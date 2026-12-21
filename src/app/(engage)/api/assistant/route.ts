import { writingRules } from '@/features/ai/writing/rules'
import { readBrandProfile } from '@/features/ai/writing/settings'
import { NextResponse } from 'next/server'

import { accountContext } from '@/features/accounts/session'
import { AiError, callAiDetailed } from '@/features/ai/client'
import { estimateTokensFromChars, readUsageSummary, recordUsage } from '@/features/ai/builderUsage'
import { aiKeyAvailability, readAiKey, readBuilderSettings } from '@/features/ai/keys'
import { AI_PROVIDERS, AI_TIMEOUT_MS, resolveBuilderModel, type AiProvider } from '@/features/ai/models'
import {
  ACTION_REQUIREMENTS,
  assistantSystemPrompt,
  authorizeAction,
  cleanHistory,
  clampGuide,
  mayUseAssistant,
  parseAssistantReply,
  DRAFT_ACTIONS,
} from '@/features/assistant/core'
import { generateGuide, readSavedGuide, recordAssistantAudit, runDraftAction, saveGuide, type AssistantEngine } from '@/features/assistant/service'
import { loadCustomMatrix } from '@/features/roles/resolve'
import type { PermissionUser } from '@/features/roles/permissions'

export const dynamic = 'force-dynamic'

const ASSISTANT_MAX_TOKENS = 3000

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

async function who() {
  const ctx = await accountContext()
  if (!ctx.user) return null
  const user = ctx.user as unknown as PermissionUser & { id?: number | string; email?: string; name?: string }
  const matrix = await loadCustomMatrix(ctx.engine, user as never)
  return { ctx, user, matrix, engine: ctx.engine as unknown as AssistantEngine }
}

/** What the person may and may not do, as plain phrases for the model and for the screen. */
function permissionPhrases(user: PermissionUser, matrix: Parameters<typeof authorizeAction>[2]) {
  const allowed: string[] = []
  const denied: string[] = []
  for (const type of DRAFT_ACTIONS) {
    ;(authorizeAction(user, type, matrix).ok ? allowed : denied).push(ACTION_REQUIREMENTS[type].label)
  }
  return { allowed, denied }
}

async function pickProvider(): Promise<AiProvider | null> {
  const have = await aiKeyAvailability()
  return AI_PROVIDERS.find((p) => have[p]) ?? null
}

/** GET: is the assistant available to this person? { available, reason?, allowed, denied, isAdmin, guide? } */
export async function GET(request: Request): Promise<Response> {
  const me = await who()
  if (!me) return json({ available: false, reason: 'Please sign in.' }, 401)
  const provider = await pickProvider()
  if (!provider) return json({ available: false, reason: 'No AI provider is connected.' })
  if (!mayUseAssistant(me.user, me.matrix)) return json({ available: false, reason: 'Your role cannot create or edit content.' })
  const { allowed, denied } = permissionPhrases(me.user, me.matrix)
  const isAdmin = Boolean(me.user.roles?.includes('admin'))
  const wantGuide = new URL(request.url).searchParams.get('guide') === '1'
  let guide: { text: string; edited: boolean } | undefined
  if (wantGuide && isAdmin) {
    const saved = await readSavedGuide()
    guide = { text: saved ?? (await generateGuide(me.engine, me.ctx.flags)), edited: saved !== null }
  }
  return json({ available: true, allowed, denied, isAdmin, guide })
}

/**
 * POST { messages: [{ role, content }] } -> { ok, message, action?: { type, title, id, link }, refused?: reason }
 * POST { guide: string } (admins only) saves the edited site guide; an empty string restores the generated one.
 */
export async function POST(request: Request): Promise<Response> {
  const me = await who()
  if (!me) return json({ ok: false, error: 'Please sign in again.' }, 401)
  const body = (await request.json().catch((): null => null)) as Record<string, unknown> | null
  if (!body) return json({ ok: false, error: 'Bad request.' }, 400)

  if (typeof body.guide === 'string') {
    if (!me.user.roles?.includes('admin')) return json({ ok: false, error: 'Only administrators can edit the site guide.' }, 403)
    await saveGuide(body.guide)
    return json({ ok: true })
  }

  if (!mayUseAssistant(me.user, me.matrix)) return json({ ok: false, error: 'Your role cannot create or edit content.' }, 403)
  const turns = cleanHistory(body.messages)
  if (!turns) return json({ ok: false, error: 'Write a message first.' }, 400)

  const provider = await pickProvider()
  if (!provider) return json({ ok: false, error: 'No AI provider is connected.' }, 400)
  const apiKey = await readAiKey(provider).catch((): null => null)
  if (!apiKey) return json({ ok: false, error: 'No AI provider is connected.' }, 400)
  const settings = await readBuilderSettings()
  const before = await readUsageSummary(settings.capUsd)
  if (before.capReached) return json({ ok: false, code: 'cap_reached', error: 'The monthly AI spend cap has been reached.' }, 429)

  const model = resolveBuilderModel(provider, settings.models[provider])
  const guide = clampGuide((await readSavedGuide()) ?? (await generateGuide(me.engine, me.ctx.flags)))
  const { allowed, denied } = permissionPhrases(me.user, me.matrix)
  const brand = await readBrandProfile()
  const system = assistantSystemPrompt({
    guide,
    userName: String((me.user as { name?: string }).name ?? me.user.email ?? ''),
    roles: me.user.roles ?? [],
    allowed,
    denied,
  }) + `\n\n${writingRules(brand)}`

  let text: string
  try {
    const result = await callAiDetailed({ provider, model, maxTokens: ASSISTANT_MAX_TOKENS, system, messages: turns }, { apiKey, timeoutMs: AI_TIMEOUT_MS * 3 })
    text = result.text
    await recordUsage({
      userId: me.user.id !== undefined ? String(me.user.id) : null,
      provider,
      model,
      mode: 'assistant',
      inputTokens: result.usage?.inputTokens ?? estimateTokensFromChars(system.length + turns.reduce((n, t) => n + t.content.length, 0)),
      outputTokens: result.usage?.outputTokens ?? estimateTokensFromChars(text.length),
      ok: true,
      estimated: !result.usage,
    })
  } catch (error) {
    return json({ ok: false, error: error instanceof AiError ? error.message : 'The assistant could not answer. Try again.' }, 502)
  }

  const reply = parseAssistantReply(text)
  if (!reply.action) return json({ ok: true, message: reply.message })

  // The same role check as the admin and the API. Refuse with the reason, never act.
  const verdict = authorizeAction(me.user, reply.action.type, me.matrix)
  if (verdict.ok === false) return json({ ok: true, message: reply.message, refused: verdict.reason })

  const result = await runDraftAction(me.engine, me.user, reply.action)
  if (result.ok === false) return json({ ok: true, message: reply.message, refused: result.reason })
  const label = reply.action.title ?? `#${result.id}`
  await recordAssistantAudit(
    me.engine,
    request,
    me.user,
    result.verb === 'created' ? 'create' : 'update',
    `Assistant ${result.verb} draft ${result.collection === 'pages' ? 'page' : 'post'} ${result.id}: ${label.slice(0, 80)}`,
    result.id,
    result.collection,
  )
  return json({
    ok: true,
    message: reply.message,
    action: { verb: result.verb, collection: result.collection, id: result.id, title: label, status: 'draft' },
  })
}
