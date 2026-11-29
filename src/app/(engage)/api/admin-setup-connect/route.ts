import { NextRequest, NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { adminRequestRefusal } from '@/features/forms/origin'
import { saveGeminiKey } from '@/features/ai/gemini'
import { aiKeyAvailability } from '@/features/ai/keys'
import { readSetup } from '@/features/setup/wizardStore'
import { getEngine } from '@/lib/engine'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' }
const json = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status, headers: NO_STORE })

async function adminUser() {
  const context = await getAdminContext()
  return context.user && context.isAdmin ? context.user : null
}

/** GET: which connections already exist (presence only, never a key). */
export async function GET(): Promise<Response> {
  if (!(await adminUser())) return json({ ok: false, error: 'Forbidden' }, 403)
  return json({ ok: true, ai: await aiKeyAvailability().catch((): null => null) })
}

/**
 * POST { ai: { provider: 'gemini' | 'claude' | 'openai', key } } or { cloudflare: { token, zoneId } }: saves a key
 * into Integrations (encrypted by the global). Refused once the install wizard is locked.
 */
export async function POST(request: NextRequest): Promise<Response> {
  try {
    const originRefusal = adminRequestRefusal(request)
    if (originRefusal) return json({ ok: false, error: originRefusal }, 403)
    const user = await adminUser()
    if (!user) return json({ ok: false, error: 'Forbidden' }, 403)
    if ((await readSetup('install'))?.status === 'complete') return json({ ok: false, locked: true, error: 'Setup is locked. Use Integrations.' }, 409)

    const body = (await request.json().catch((): null => null)) as {
      ai?: { provider?: string; key?: string }
      cloudflare?: { token?: string; zoneId?: string }
    } | null
    const data: Record<string, unknown> = {}
    if (body?.ai) {
      const key = String(body.ai.key ?? '').trim()
      if (!key || key.length > 400) return json({ ok: false, error: 'Paste a valid key.' }, 400)
      if (body.ai.provider === 'gemini') {
        await saveGeminiKey(key)
        return json({ ok: true })
      } else if (body.ai.provider === 'claude') data.claudeApiKey = key
      else if (body.ai.provider === 'openai') data.openaiApiKey = key
      else return json({ ok: false, error: 'Unknown provider.' }, 400)
    }
    if (body?.cloudflare) {
      const token = String(body.cloudflare.token ?? '').trim()
      const zoneId = String(body.cloudflare.zoneId ?? '').trim()
      if (!token || !/^[a-f0-9]{32}$/i.test(zoneId)) return json({ ok: false, error: 'Enter the API token and the 32-character zone ID.' }, 400)
      data.cloudflare = { apiToken: token, zoneId }
    }
    if (Object.keys(data).length === 0) return json({ ok: false, error: 'Nothing to save.' }, 400)
    const engine = await getEngine()
    await engine.updateGlobal({ slug: 'integrations', data, user } as never)
    return json({ ok: true })
  } catch (error) {
    console.error('admin-setup-connect error:', error instanceof Error ? error.name : 'unknown')
    return json({ ok: false, error: 'The connection could not be saved.' }, 500)
  }
}
