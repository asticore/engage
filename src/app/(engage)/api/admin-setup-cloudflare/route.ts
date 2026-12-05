import { NextRequest, NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { adminRequestRefusal } from '@/features/forms/origin'
import { CLOUDFLARE_TOKEN_LINK, listCloudflareZones, verifyCloudflareToken } from '@/features/setup/cloudflareLogin'
import { readSetup } from '@/features/setup/wizardStore'
import { getEngine } from '@/lib/engine'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' }
const json = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status, headers: NO_STORE })

/** GET: the pre-filled Cloudflare "create token" link. Admins only. */
export async function GET(): Promise<Response> {
  const context = await getAdminContext()
  if (!context.user || !context.isAdmin) return json({ ok: false, error: 'Forbidden' }, 403)
  return json({ ok: true, tokenLink: CLOUDFLARE_TOKEN_LINK })
}

/**
 * POST { action: 'zones', token }: checks the token and lists the websites (zones) it reaches, so the person picks one.
 * POST { action: 'save', token, zoneId }: re-checks that the zone is reachable, then stores both encrypted in Integrations.
 * Refused once the install wizard is locked.
 */
export async function POST(request: NextRequest): Promise<Response> {
  try {
    const originRefusal = adminRequestRefusal(request)
    if (originRefusal) return json({ ok: false, error: originRefusal }, 403)
    const context = await getAdminContext()
    if (!context.user || !context.isAdmin) return json({ ok: false, error: 'Forbidden' }, 403)
    if ((await readSetup('install'))?.status === 'complete') return json({ ok: false, locked: true, error: 'Setup is locked. Use Integrations.' }, 409)

    const body = (await request.json().catch((): null => null)) as { action?: string; token?: string; zoneId?: string } | null
    const token = typeof body?.token === 'string' ? body.token.trim() : ''
    if (!token || token.length > 400) return json({ ok: false, error: 'Paste the Cloudflare token.' }, 400)
    if (!(await verifyCloudflareToken(token))) return json({ ok: false, error: 'Cloudflare did not accept that token.' }, 400)
    const zones = await listCloudflareZones(token)
    if (zones.length === 0) return json({ ok: false, error: 'The token reaches no website. Give it access to your zone.' }, 400)
    if (body?.action === 'zones') return json({ ok: true, zones })
    if (body?.action === 'save') {
      const zone = zones.find((z) => z.id === body.zoneId)
      if (!zone) return json({ ok: false, error: 'Pick one of the listed websites.' }, 400)
      const engine = await getEngine()
      await engine.updateGlobal({ slug: 'integrations', data: { cloudflare: { apiToken: token, zoneId: zone.id } }, user: context.user } as never)
      return json({ ok: true, zone: zone.name })
    }
    return json({ ok: false, error: 'Unknown action.' }, 400)
  } catch (error) {
    console.error('admin-setup-cloudflare error:', error instanceof Error ? error.name : 'unknown')
    return json({ ok: false, error: 'Cloudflare could not be connected.' }, 500)
  }
}
