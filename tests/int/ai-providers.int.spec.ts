import { describe, expect, it, vi } from 'vitest'

import { callAiDetailed } from '@/features/ai/client'
import { COMPATIBLE_IDS, COMPATIBLE_PROVIDERS } from '@/features/ai/compatible'
import { AI_PROVIDER_NAMES, AI_PROVIDERS, isAllowedBuilderModel, resolveBuilderModel } from '@/features/ai/models'
import { cleanProviderConfig, safeUrl } from '@/features/ai/providerStore'

const reply = (body: unknown, status = 200) => vi.fn(async (_url: unknown, _init?: RequestInit) => new Response(JSON.stringify(body), { status }))

describe('AI providers', () => {
  it('lists every provider with a name and an https address', () => {
    expect(AI_PROVIDERS).toHaveLength(16)
    for (const id of AI_PROVIDERS) expect(AI_PROVIDER_NAMES[id]).toBeTruthy()
    for (const id of COMPATIBLE_IDS) if (id !== 'copilot') expect(safeUrl(COMPATIBLE_PROVIDERS[id].url)).toBeTruthy()
  })

  it('calls a compatible provider at its own address with its own token parameter', async () => {
    const fetch = reply({ choices: [{ message: { content: 'ok' } }] })
    await callAiDetailed({ provider: 'minimax', prompt: 'hi', maxTokens: 5 }, { apiKey: 'k', fetch: fetch as never })
    expect(fetch.mock.calls[0]![0]).toBe(COMPATIBLE_PROVIDERS.minimax.url)
    expect(JSON.parse(String(fetch.mock.calls[0]![1]!.body))).toMatchObject({ model: COMPATIBLE_PROVIDERS.minimax.model, max_completion_tokens: 5 })
  })

  it('says why the provider refused, without the key', async () => {
    const fetch = reply({ error: { message: 'Your credit balance is too low for secret-key-123' } }, 400)
    await expect(callAiDetailed({ provider: 'claude', prompt: 'hi' }, { apiKey: 'secret-key-123', fetch: fetch as never })).rejects.toThrow('credit balance is too low for …')
  })

  it('keeps only https addresses and sane model ids', () => {
    expect(cleanProviderConfig({ preferred: 'nope', models: { mistral: 'a b', xai: 'grok-5' }, urls: { qwen: 'http://x.test', amazon: 'https://u:p@x.test' } })).toEqual({ preferred: '', models: { xai: 'grok-5' }, urls: {} })
    expect(isAllowedBuilderModel('gemini', 'gemini-3.5-flash')).toBe(true)
    expect(resolveBuilderModel('claude', 'made-up')).toBe('claude-sonnet-4-5')
  })
})
