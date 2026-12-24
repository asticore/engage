import { NextRequest, NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { adminRequestRefusal } from '@/features/forms/origin'
import { saveDomainOverrides } from '@/features/themeStyles/domainStore'
import { PORTAL_LOOK_KEY } from '@/features/themeStyles/portalLook'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' }

/** POST /api/admin-portal-look { overrides }: saves the customer portal's own look. Blank values follow the website. Admins only. */
export async function POST(request: NextRequest): Promise<Response> {
  try {
    const originRefusal = adminRequestRefusal(request)
    if (originRefusal) return NextResponse.json({ ok: false, error: originRefusal }, { status: 403, headers: NO_STORE })
    const context = await getAdminContext()
    if (!context.user) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401, headers: NO_STORE })
    if (!context.isAdmin) return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403, headers: NO_STORE })
    const body = (await request.json().catch((): null => null)) as { overrides?: unknown } | null
    if (!body || typeof body.overrides !== 'object' || body.overrides === null) return NextResponse.json({ ok: false, error: 'Nothing to save.' }, { status: 400, headers: NO_STORE })
    return NextResponse.json({ ok: true, overrides: await saveDomainOverrides(PORTAL_LOOK_KEY, body.overrides) }, { headers: NO_STORE })
  } catch (error) {
    console.error('admin-portal-look POST error:', error instanceof Error ? error.name : 'unknown')
    return NextResponse.json({ ok: false, error: 'The portal look could not be saved. Try again.' }, { status: 500, headers: NO_STORE })
  }
}
