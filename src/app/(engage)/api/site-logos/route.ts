import { NextResponse } from 'next/server'

import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { loadLogos, saveLogos } from '@/features/siteLists/store'
import { getEngine } from '@/lib/engine'

export const dynamic = 'force-dynamic'
const NO_STORE = { 'Cache-Control': 'no-store' }

/**
 * Extra logos for the site (Theme styles > Logos). GET (anyone in the admin panel): the list; ?options=1 gives {options}
 * for the Site logo element's picker; ?current=1 gives the main logo and site name for the canvas preview.
 * PUT (administrators): replaces the list.
 */
export async function GET(request: Request): Promise<Response> {
  const context = await getAdminContext()
  if (!context.user || !hasAdminPanelAccess(context.user)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE })
  const params = new URL(request.url).searchParams
  const logos = await loadLogos()
  if (params.get('options') === '1') {
    return NextResponse.json({ options: [{ value: '', label: 'Main logo (Settings > General)' }, ...logos.map((l) => ({ value: l.id, label: l.name }))] }, { headers: NO_STORE })
  }
  if (params.get('current') === '1') {
    const engine = await getEngine()
    const doc = (await engine.findGlobal({ slug: 'site-settings', depth: 1 }).catch((): null => null)) as unknown as { siteName?: unknown; logo?: { url?: unknown; width?: unknown; height?: unknown } | null } | null
    const logo = doc?.logo && typeof doc.logo === 'object' && typeof doc.logo.url === 'string' ? { url: doc.logo.url, width: Number(doc.logo.width) || 0, height: Number(doc.logo.height) || 0 } : null
    return NextResponse.json({ siteName: typeof doc?.siteName === 'string' ? doc.siteName : '', logo, logos }, { headers: NO_STORE })
  }
  return NextResponse.json({ logos }, { headers: NO_STORE })
}

export async function PUT(request: Request): Promise<Response> {
  const context = await getAdminContext()
  if (!context.user || !context.isAdmin) return NextResponse.json({ error: 'Only administrators can change logos.' }, { status: 403, headers: NO_STORE })
  const body = (await request.json().catch((): null => null)) as unknown
  try {
    return NextResponse.json({ logos: await saveLogos(body) }, { headers: NO_STORE })
  } catch {
    return NextResponse.json({ error: 'The logos could not be saved.' }, { status: 500, headers: NO_STORE })
  }
}
