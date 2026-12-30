import { NextResponse, type NextRequest } from 'next/server'

import { getAdminContext, isAdminUser } from '@/admin/auth'
import { COMPATIBLE_PROVIDERS, isCompatible, type CompatibleProvider } from '@/features/ai/compatible'
import { readAiKey } from '@/features/ai/keys'
import { AI_BUILDER_MODELS, AI_PROVIDER_NAMES, AI_PROVIDERS, type AiProvider } from '@/features/ai/models'
import { readProviderConfig, safeUrl, saveProviderConfig, saveProviderKey } from '@/features/ai/providerStore'
import { clientKey, hit } from '@/features/security/rateLimit'
import { adminRequestRefusal } from '@/features/forms/origin'
import { getEngine } from '@/lib/engine'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const INTEGRATION_FIELD: Partial<Record<AiProvider, string>> = { claude: 'claudeApiKey', openai: 'openaiApiKey' }

/** GET: each provider, whether it has a key (not the key itself), its model and address. Admin only. */
export async function GET(): Promise<Response> {
  const context = await getAdminContext()
  if (!isAdminUser(context.user)) return json({ error: 'Unauthorised' }, 401)
  const config = await readProviderConfig()
  const providers = await Promise.all(
    AI_PROVIDERS.map(async (id) => {
      const own: CompatibleProvider | null = isCompatible(id) ? COMPATIBLE_PROVIDERS[id] : null
      return {
        id,
        name: AI_PROVIDER_NAMES[id],
        hasKey: Boolean(await readAiKey(id).catch((): null => null)),
        // Claude and OpenAI choose their model in Integrations.
        editableModel: !INTEGRATION_FIELD[id],
        model: config.models[id] ?? '',
        defaultModel: AI_BUILDER_MODELS[id],
        url: config.urls[id] ?? '',
        defaultUrl: own?.url ?? null,
        hint: own?.hint ?? '',
      }
    }),
  )
  return json({ providers, preferred: config.preferred })
}

/** POST { preferred }, { provider, reveal: true } or { provider, key?, model?, url?, remove? }. Admin only. */
export async function POST(request: NextRequest): Promise<Response> {
  const refusal = adminRequestRefusal(request)
  if (refusal) return json({ error: refusal }, 403)
  const context = await getAdminContext()
  if (!isAdminUser(context.user)) return json({ error: 'Unauthorised' }, 401)
  if (hit(`admin-ai-providers:${clientKey(request)}`, 40).limited) return json({ error: 'Too many saves. Wait a minute.' }, 429)
  const body = (await request.json().catch((): null => null)) as { preferred?: unknown; provider?: unknown; key?: unknown; model?: unknown; url?: unknown; remove?: unknown; reveal?: unknown } | null
  const config = await readProviderConfig()

  if (body && typeof body.preferred === 'string') {
    await saveProviderConfig({ ...config, preferred: body.preferred as AiProvider })
    return json({ ok: true })
  }

  const id = body?.provider as AiProvider
  if (!body || !AI_PROVIDERS.includes(id)) return json({ error: 'Unknown provider.' }, 400)
  // The admin asked to see their own saved key. A POST, so it passes the origin guard and is not cached.
  if (body.reveal === true) return json({ key: (await readAiKey(id)) ?? '' })
  const key = typeof body.key === 'string' ? body.key.trim() : ''
  if (key.length > 2000) return json({ error: 'Paste a valid key.' }, 400)
  const url = typeof body.url === 'string' ? body.url.trim() : ''
  if (url && !safeUrl(url)) return json({ error: 'The address must start with https://.' }, 400)

  let moved = false
  if (isCompatible(id)) {
    const host = (value: string): string => (value ? new URL(value).host : '')
    const standard = COMPATIBLE_PROVIDERS[id].url
    moved = host(config.urls[id] || standard) !== host(safeUrl(url) || standard)
    if (url) config.urls[id] = url
    else delete config.urls[id]
  }
  if (!INTEGRATION_FIELD[id]) config.models[id] = typeof body.model === 'string' ? body.model : ''
  await saveProviderConfig(config)

  // A saved key is never sent to a new host: it is dropped unless it was typed again.
  const remove = body.remove === true || (moved && !key)
  if (key || remove) {
    const field = INTEGRATION_FIELD[id]
    if (field) {
      const engine = await getEngine()
      await engine.updateGlobal({ slug: 'integrations', data: { [field]: remove ? null : key }, user: context.user } as never)
    } else await saveProviderKey(id, remove ? '' : key)
  }
  return json({ ok: true, keyDropped: moved && !key })
}
