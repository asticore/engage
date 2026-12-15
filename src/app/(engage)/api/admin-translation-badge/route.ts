import { NextResponse } from 'next/server'

import { buildAdminContext, getAdminSessionUser, hasAdminPanelAccess } from '@/admin/auth'
import { getMultilingualSettings } from '@/features/multilingual/settings'
import { countItemsNeedingTranslation } from '@/features/multilingual/views/translationsData'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'private, no-store' }

/**
 * GET: how many items still have a language to finish, for the Translations badge in the admin menu. The count
 * reads every translatable document, so the menu asks for it after the page has loaded instead of the page waiting
 * for it. Only people who may open the Translations screen get a number.
 */
export async function GET(): Promise<Response> {
  try {
    const sessionUser = await getAdminSessionUser()
    if (!sessionUser || !hasAdminPanelAccess(sessionUser)) return NextResponse.json({ error: 'unauthorised' }, { status: 401, headers: NO_STORE })
    const context = await buildAdminContext(sessionUser)
    const { engine, user } = context
    if (!user || !(context.isAdmin || context.can('translations', 'read'))) return NextResponse.json({ count: 0 }, { headers: NO_STORE })
    const settings = await getMultilingualSettings(engine as never)
    const count = await countItemsNeedingTranslation({ engine: engine as never, user, settings })
    return NextResponse.json({ count }, { headers: NO_STORE })
  } catch (error) {
    console.error('admin-translation-badge GET error:', error)
    return NextResponse.json({ count: 0 }, { headers: NO_STORE })
  }
}
