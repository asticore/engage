import { NextResponse } from 'next/server'

import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { readMenu } from '@/components/blocks/elements/Wave38Elements'
import { loadMenus, saveMenus } from '@/features/siteLists/store'

export const dynamic = 'force-dynamic'
const NO_STORE = { 'Cache-Control': 'no-store' }

/**
 * Named menus. GET (anyone in the admin panel): the list; ?options=1 gives {options} for the Menu element's picker;
 * ?resolve=<id> (empty = main menu) gives the links the canvas previews. PUT (administrators): replaces the list.
 */
export async function GET(request: Request): Promise<Response> {
  const context = await getAdminContext()
  if (!context.user || !hasAdminPanelAccess(context.user)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE })
  const params = new URL(request.url).searchParams
  if (params.has('resolve')) {
    const items = await readMenu(params.get('resolve') ?? '')
    return NextResponse.json({ items }, { headers: NO_STORE })
  }
  const menus = await loadMenus()
  if (params.get('options') === '1') {
    return NextResponse.json({ options: [{ value: '', label: 'Main menu (Header settings)' }, ...menus.map((m) => ({ value: m.id, label: m.name }))] }, { headers: NO_STORE })
  }
  return NextResponse.json({ menus }, { headers: NO_STORE })
}

export async function PUT(request: Request): Promise<Response> {
  const context = await getAdminContext()
  if (!context.user || !context.isAdmin) return NextResponse.json({ error: 'Only administrators can change menus.' }, { status: 403, headers: NO_STORE })
  const body = (await request.json().catch((): null => null)) as unknown
  try {
    return NextResponse.json({ menus: await saveMenus(body) }, { headers: NO_STORE })
  } catch {
    return NextResponse.json({ error: 'The menus could not be saved.' }, { status: 500, headers: NO_STORE })
  }
}
