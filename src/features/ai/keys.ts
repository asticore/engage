import { getEngine } from '@/lib/engine'

import { parseSavedPrompts, type SavedPrompt } from '../blogBuilder/savedPrompts'
import { COMPATIBLE_IDS, isCompatible, type CompatibleId } from './compatible'
import { readGeminiKey } from './gemini'
import { setAiOverrideSource } from './overrides'
import { readProviderConfig, readProviderKey } from './providerStore'
import { AI_BUILDER_MODELS, AI_PROVIDERS, isAllowedBuilderModel, type AiProvider } from './models'

setAiOverrideSource(readProviderConfig)

/**
 * Reads the AI keys from the Integrations global, server side only. The global's
 * field hooks decrypt them on read. Returns null for a missing key, and never
 * returns a key to anything that is not this server code.
 */
export async function readAiKey(provider: AiProvider): Promise<string | null> {
  if (provider === 'gemini') return readGeminiKey().catch((): null => null)
  if (isCompatible(provider)) return readProviderKey(provider).catch((): null => null)
  const engine = await getEngine()
  const integrations = (await engine
    .findGlobal({ slug: 'integrations', depth: 0, overrideAccess: true })
    .catch((): null => null)) as Record<string, unknown> | null
  const value = integrations?.[provider === 'claude' ? 'claudeApiKey' : 'openaiApiKey']
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

/** Which providers have a key set. Safe to send to the browser: it reports presence, not the key. */
export async function aiKeyAvailability(): Promise<Record<AiProvider, boolean>> {
  const result = {} as Record<AiProvider, boolean>
  for (const provider of AI_PROVIDERS) {
    result[provider] = Boolean(await readAiKey(provider).catch((): null => null))
  }
  return result
}

/**
 * The configured builder models, monthly cap, and the blog builder's brand voice and saved prompts. No keys.
 * Falls back to the defaults, no cap, no brand voice and no saved prompts.
 */
export async function readBuilderSettings(): Promise<{
  models: Record<AiProvider, string>
  capUsd: number
  brandVoice: string
  savedPrompts: SavedPrompt[]
}> {
  const engine = await getEngine()
  const g = (await engine
    .findGlobal({ slug: 'integrations', depth: 0, overrideAccess: true })
    .catch((): null => null)) as Record<string, unknown> | null
  const claude = g?.aiClaudeModel
  const openai = g?.aiOpenaiModel
  const cap = Number(g?.aiMonthlyCapUsd)
  const own = await readProviderConfig()
  const voice = typeof g?.blogBrandVoice === 'string' ? g.blogBrandVoice.trim().slice(0, 600) : ''
  return {
    models: {
      claude: isAllowedBuilderModel('claude', claude) ? claude : AI_BUILDER_MODELS.claude,
      openai: isAllowedBuilderModel('openai', openai) ? openai : AI_BUILDER_MODELS.openai,
      ...(Object.fromEntries(['gemini', ...COMPATIBLE_IDS].map((id) => [id, own.models[id] || AI_BUILDER_MODELS[id as AiProvider]])) as Record<CompatibleId | 'gemini', string>),
    },
    capUsd: Number.isFinite(cap) && cap > 0 ? cap : 0,
    brandVoice: voice,
    savedPrompts: parseSavedPrompts(g?.blogSavedPrompts),
  }
}
