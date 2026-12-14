import { NextRequest, NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { callAi } from '@/features/ai/client'
import { estimateTokensFromChars, recordUsage } from '@/features/ai/builderUsage'
import { readAiKey } from '@/features/ai/keys'
import { AI_MODELS, AI_PROVIDERS, type AiProvider } from '@/features/ai/models'
import { adminRequestRefusal } from '@/features/forms/origin'
import { clientKey, hitShared } from '@/features/security/rateLimit'
import { parseAiStyleGuide, parseStyleGuideText, pdfToText, STYLE_GUIDE_PROMPT } from '@/features/themeStyles/styleGuide'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' }
const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: NO_STORE })
const MAX_BYTES = 4_000_000
const RATE_LIMIT_PER_MINUTE = 6

type Kind = 'pdf' | 'png' | 'jpeg' | 'text'

/** The file type from its first bytes (the name and the declared type are not trusted). */
function sniff(bytes: Uint8Array): Kind | null {
  const head = (n: number) => String.fromCharCode(...bytes.slice(0, n))
  if (head(5) === '%PDF-') return 'pdf'
  if (bytes[0] === 0x89 && head(4).slice(1) === 'PNG') return 'png'
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpeg'
  // Plain text: no control characters in the first 2 KB.
  for (const b of bytes.slice(0, 2048)) if (b === 0 || (b < 9) || (b > 13 && b < 32)) return null
  return 'text'
}

/**
 * POST /api/admin-theme-styleguide (multipart: file, optional provider): reads colours and fonts from an uploaded style guide
 * (PDF, PNG, JPG, text, Markdown, CSS or JSON). The file is read in memory and never stored. Images need an AI key; with a key
 * the model also reads text and PDF files. Admins only, size limited and rate limited.
 */
export async function POST(request: NextRequest): Promise<Response> {
  try {
    const refusal = adminRequestRefusal(request)
    if (refusal) return json({ ok: false, error: refusal }, 403)
    const context = await getAdminContext()
    if (!context.user) return json({ ok: false, error: 'Unauthorized' }, 401)
    if (!context.isAdmin) return json({ ok: false, error: 'Forbidden' }, 403)
    if ((await hitShared(`theme-styleguide:${clientKey(request)}`, RATE_LIMIT_PER_MINUTE)).limited) return json({ ok: false, error: 'Too many uploads. Wait a minute and try again.' }, 429)

    const form = await request.formData().catch((): null => null)
    const file = form?.get('file')
    if (!(file instanceof File)) return json({ ok: false, error: 'Choose a file.' }, 400)
    if (file.size === 0 || file.size > MAX_BYTES) return json({ ok: false, error: 'The file must be under 4 MB.' }, 400)
    const bytes = new Uint8Array(await file.arrayBuffer())
    const kind = sniff(bytes)
    if (!kind) return json({ ok: false, error: 'Upload a PDF, PNG, JPG, or a text, Markdown, CSS or JSON file.' }, 400)

    const providerRaw = form?.get('provider')
    const provider = typeof providerRaw === 'string' && AI_PROVIDERS.includes(providerRaw as AiProvider) ? (providerRaw as AiProvider) : null
    const apiKey = provider ? await readAiKey(provider).catch((): null => null) : null

    if (kind === 'png' || kind === 'jpeg') {
      if (!provider || !apiKey) return json({ ok: false, error: 'Reading an image needs an AI key. Add one in Integrations, or upload a PDF or text version of the guide.' }, 400)
      const raw = await callAi({ provider, prompt: STYLE_GUIDE_PROMPT, image: { data: bytes, mimeType: kind === 'png' ? 'image/png' : 'image/jpeg' }, maxTokens: 600, temperature: 0 }, { apiKey })
      await recordUsage({ userId: null, provider, model: AI_MODELS[provider], mode: 'assistant', inputTokens: 1500, outputTokens: estimateTokensFromChars(raw.length), ok: true, estimated: true })
      const theme = parseAiStyleGuide(raw)
      if (!theme) return json({ ok: false, error: 'No colours or fonts could be read from that image.' }, 422)
      return json({ ok: true, host: file.name.slice(0, 60), theme })
    }

    const text = kind === 'pdf' ? await pdfToText(bytes) : new TextDecoder().decode(bytes)
    if (provider && apiKey && text.trim().length > 0) {
      const prompt = `${STYLE_GUIDE_PROMPT}\n\nStyle guide text:\n${text.slice(0, 12_000)}`
      const raw = await callAi({ provider, prompt, maxTokens: 600, temperature: 0 }, { apiKey }).catch((): string => '')
      if (raw) {
        await recordUsage({ userId: null, provider, model: AI_MODELS[provider], mode: 'assistant', inputTokens: estimateTokensFromChars(prompt.length), outputTokens: estimateTokensFromChars(raw.length), ok: true, estimated: true })
        const theme = parseAiStyleGuide(raw)
        if (theme) return json({ ok: true, host: file.name.slice(0, 60), theme })
      }
    }
    return json({ ok: true, host: file.name.slice(0, 60), theme: parseStyleGuideText(text) })
  } catch (error) {
    console.error('admin-theme-styleguide error:', error instanceof Error ? error.name : 'unknown')
    return json({ ok: false, error: 'The file could not be read.' }, 400)
  }
}
