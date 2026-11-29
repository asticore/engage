import { resolveD1Binding } from '@/cms/db/connect'
import { getMeta, setMeta } from '@/features/updates/state'
import { decryptSecret, encryptSecret } from '@/utilities/secretField'

import { AiError } from './client'

/** Google Gemini via the Generative Language REST API. Text only; used by the setup wizard page plan. */
export const GEMINI_MODEL = 'gemini-2.5-flash'
const GEMINI_URL = (model: string) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`

/**
 * The key lives encrypted in the small key/value table (`eg_engage_meta`, like the GitHub update token), not in a
 * column of Integrations: that table is at D1's column limit.
 */
const KEY = 'gemini_api_key'

export async function readGeminiKey(): Promise<string | null> {
  const db = await resolveD1Binding().catch((): null => null)
  if (!db) return null
  const stored = await getMeta(db, KEY).catch((): null => null)
  const value = typeof stored === 'string' && stored ? String(decryptSecret(stored)).trim() : ''
  return value || null
}

export async function saveGeminiKey(key: string): Promise<void> {
  await setMeta(await resolveD1Binding(), KEY, String(encryptSecret(key)))
}

export function buildGeminiRequest(args: { prompt: string; system?: string; maxTokens?: number }): Record<string, unknown> {
  return {
    ...(args.system ? { systemInstruction: { parts: [{ text: args.system }] } } : {}),
    contents: [{ role: 'user', parts: [{ text: args.prompt }] }],
    generationConfig: { maxOutputTokens: args.maxTokens ?? 1200 },
  }
}

export function extractGeminiText(body: unknown): string {
  const parts = (body as { candidates?: { content?: { parts?: { text?: unknown }[] } }[] } | null)?.candidates?.[0]?.content?.parts
  if (!Array.isArray(parts)) return ''
  return parts.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('').trim()
}

export async function callGemini(
  args: { prompt: string; system?: string; maxTokens?: number },
  options: { apiKey: string; timeoutMs?: number; fetch?: typeof fetch },
): Promise<string> {
  if (!options.apiKey) throw new AiError('No Google (Gemini) API key is set in Integrations.')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 25000)
  try {
    const response = await (options.fetch ?? fetch)(GEMINI_URL(GEMINI_MODEL), {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': options.apiKey },
      body: JSON.stringify(buildGeminiRequest(args)),
      signal: controller.signal,
    })
    if (!response.ok) {
      const bad = response.status === 400 || response.status === 401 || response.status === 403
      throw new AiError(bad ? 'Google rejected the API key. Check it in Integrations.' : `Google returned an error (${response.status}).`, response.status)
    }
    return extractGeminiText(await response.json().catch((): null => null))
  } catch (error) {
    if (error instanceof AiError) throw error
    throw new AiError('Google could not be reached. Try again shortly.')
  } finally {
    clearTimeout(timer)
  }
}
