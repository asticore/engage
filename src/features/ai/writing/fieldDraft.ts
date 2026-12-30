/** One short piece of copy for one field, through the shared writing rules, key and monthly spend cap. Server only. */

import { readSiteContext } from '@/features/ai/builderContext'
import { estimateTokensFromChars, readUsageSummary, recordUsage } from '@/features/ai/builderUsage'
import { AiError, callAiDetailed } from '@/features/ai/client'
import { readAiKey, readBuilderSettings } from '@/features/ai/keys'
import { AI_PROVIDER_NAMES, AI_PROVIDERS, resolveBuilderModel } from '@/features/ai/models'

import { DRAFT_KINDS, draftPrompt, type DraftKind } from './fieldPrompt'
import { writingRules } from './rules'
import { readBrandProfile } from './settings'
import { cleanProse } from './slop'

export type FieldDraft = { ok: true; text: string } | { ok: false; error: string }

export const draftField = (kind: DraftKind, context: string, userId: string | null): Promise<FieldDraft> =>
  runWritingPrompt(draftPrompt(kind, context), DRAFT_KINDS[kind], userId)

export async function runWritingPrompt(prompt: string, limits: { tokens: number; max: number }, userId: string | null): Promise<FieldDraft> {
  let provider: (typeof AI_PROVIDERS)[number] | undefined
  let apiKey = ''
  for (const candidate of AI_PROVIDERS) {
    const key = await readAiKey(candidate).catch((): null => null)
    if (key) {
      provider = candidate
      apiKey = key
      break
    }
  }
  if (!provider) return { ok: false, error: 'Add an AI key under Integrations first.' }
  const settings = await readBuilderSettings()
  if ((await readUsageSummary(settings.capUsd)).capReached) return { ok: false, error: 'The monthly AI spend cap has been reached.' }
  const model = resolveBuilderModel(provider, settings.models[provider])
  const profile = await readBrandProfile(await readSiteContext())
  const system = `${writingRules(profile)}${settings.brandVoice ? `\n\nBrand voice: ${settings.brandVoice}` : ''}`
  const usage = (input: number, output: number, ok: boolean, estimated: boolean) =>
    recordUsage({ userId, provider, model, mode: 'assistant', inputTokens: input, outputTokens: output, ok, estimated })
  try {
    const reply = await callAiDetailed({ provider, model, system, prompt, maxTokens: limits.tokens }, { apiKey })
    await usage(
      reply.usage?.inputTokens ?? estimateTokensFromChars(system.length + prompt.length),
      reply.usage?.outputTokens ?? estimateTokensFromChars(reply.text.length),
      true,
      !reply.usage,
    )
    const text = cleanProse(reply.text).trim().replace(/^"([\s\S]*)"$/, '$1').slice(0, limits.max).trim()
    return text ? { ok: true, text } : { ok: false, error: 'The AI sent nothing back. Try again.' }
  } catch (error) {
    await usage(estimateTokensFromChars(system.length + prompt.length), 0, false, true)
    // AiError messages name the provider and the cause, never the key or a response body.
    if (!(error instanceof AiError)) return { ok: false, error: 'The AI request failed. Check the key under Integrations and try again.' }
    // The shared 400 message is about pictures; for text it is usually the account (no credit) or the model.
    return { ok: false, error: error.status === 400 ? `${AI_PROVIDER_NAMES[provider]} refused the request (400). Check that account has credit, and the model under Integrations.` : error.message }
  }
}
