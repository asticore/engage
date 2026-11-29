// @vitest-environment node
// Gemini request and reply shapes for the setup wizard page plan.
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/engine', () => ({ getEngine: vi.fn() }))

import { buildGeminiRequest, callGemini, extractGeminiText } from '@/features/ai/gemini'

describe('gemini helpers', () => {
  it('builds a system instruction and one user turn', () => {
    expect(buildGeminiRequest({ prompt: 'hi', system: 'sys' })).toEqual({
      systemInstruction: { parts: [{ text: 'sys' }] },
      contents: [{ role: 'user', parts: [{ text: 'hi' }] }],
      generationConfig: { maxOutputTokens: 1200 },
    })
  })
  it('reads text parts, and returns empty for anything else', () => {
    expect(extractGeminiText({ candidates: [{ content: { parts: [{ text: 'a' }, { text: 'b' }] } }] })).toBe('ab')
    expect(extractGeminiText({})).toBe('')
    expect(extractGeminiText(null)).toBe('')
  })
  it('sends the key in a header, not the url, and maps a rejected key', async () => {
    const ok = vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '[]' }] } }] })))
    expect(await callGemini({ prompt: 'x' }, { apiKey: 'K', fetch: ok as never })).toBe('[]')
    const [url, init] = ok.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).not.toContain('K')
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('K')
    const bad = vi.fn(async () => new Response('{}', { status: 403 }))
    await expect(callGemini({ prompt: 'x' }, { apiKey: 'K', fetch: bad as never })).rejects.toThrow('rejected the API key')
  })
})
