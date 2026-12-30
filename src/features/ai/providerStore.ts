/**
 * Keys, models and addresses of the providers that have no Integrations column (that table is at D1's limit). Keys
 * are encrypted in `eg_engage_meta`, like the Gemini key. Server only.
 */

import { resolveD1Binding } from '@/cms/db/connect'
import { getMeta, setMeta } from '@/features/updates/state'
import { decryptSecret, encryptSecret } from '@/utilities/secretField'

import { isModelId } from './compatible'
import { AI_PROVIDERS, type AiProvider } from './models'

const CONFIG = 'ai_provider_config'
const keyName = (provider: AiProvider): string => (provider === 'gemini' ? 'gemini_api_key' : `ai_key_${provider}`)

export type ProviderConfig = { preferred: AiProvider | ''; models: Record<string, string>; urls: Record<string, string> }

/** Only https addresses without credentials are kept. */
export const safeUrl = (value: unknown): string => {
  if (typeof value !== 'string' || value.length > 300) return ''
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' && !url.username && !url.password ? url.toString() : ''
  } catch {
    return ''
  }
}

export function cleanProviderConfig(value: unknown): ProviderConfig {
  let v = value
  if (typeof v === 'string') {
    try {
      v = JSON.parse(v)
    } catch {
      v = null
    }
  }
  const raw = (v ?? {}) as { preferred?: unknown; models?: Record<string, unknown>; urls?: Record<string, unknown> }
  const out: ProviderConfig = { preferred: AI_PROVIDERS.includes(raw.preferred as AiProvider) ? (raw.preferred as AiProvider) : '', models: {}, urls: {} }
  for (const id of AI_PROVIDERS) {
    const model = String(raw.models?.[id] ?? '').trim()
    if (isModelId(model)) out.models[id] = model
    const url = safeUrl(raw.urls?.[id])
    if (url) out.urls[id] = url
  }
  return out
}

export async function readProviderConfig(): Promise<ProviderConfig> {
  const db = await resolveD1Binding().catch((): null => null)
  return cleanProviderConfig(db ? await getMeta(db, CONFIG).catch((): null => null) : null)
}

export async function saveProviderConfig(config: ProviderConfig): Promise<void> {
  await setMeta(await resolveD1Binding(), CONFIG, JSON.stringify(cleanProviderConfig(config)))
}

export async function readProviderKey(provider: AiProvider): Promise<string | null> {
  const db = await resolveD1Binding().catch((): null => null)
  if (!db) return null
  const stored = await getMeta(db, keyName(provider)).catch((): null => null)
  const value = stored?.trim() ? String(decryptSecret(stored)).trim() : ''
  return value || null
}

/** An empty key removes the saved one. */
export async function saveProviderKey(provider: AiProvider, key: string): Promise<void> {
  await setMeta(await resolveD1Binding(), keyName(provider), key ? String(encryptSecret(key)) : ' ')
}
