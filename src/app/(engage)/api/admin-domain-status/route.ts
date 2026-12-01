import { NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { registeredSites } from '@/features/domains/adminSite'
import { normaliseHost } from '@/features/domains/host'
import { checkDomainStatus } from '@/features/domains/status'
import { can } from '@/features/roles/permissions'

export const dynamic = 'force-dynamic'

/** POST: check DNS and certificate for one registered domain. Body: { host }. Read only; the same permission as Connect domain. */
export async function POST(request: Request): Promise<Response> {
  try {
    const context = await getAdminContext()
    if (!context.user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })
    if (!context.isAdmin && !can(context.user as never, 'domains', 'update')) {
      return NextResponse.json({ error: 'Checking domains needs the Domain access permission.' }, { status: 403 })
    }
    let body: { host?: unknown }
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
    }
    const parsed = normaliseHost(body.host)
    if (parsed.ok === false) return NextResponse.json({ error: 'Choose a registered domain.' }, { status: 400 })
    const registered = (await registeredSites(context.engine)).some((site) => site.host === parsed.host)
    if (!registered) return NextResponse.json({ error: 'That domain is not registered.' }, { status: 400 })
    return NextResponse.json(await checkDomainStatus(parsed.host), { status: 200 })
  } catch (error) {
    console.error('admin-domain-status POST error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
