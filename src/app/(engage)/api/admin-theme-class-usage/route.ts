import { NextRequest, NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { adminRequestRefusal } from '@/features/forms/origin'
import { removeClassFromContent, scanClassUsage, type ClassUsageEngine } from '@/features/themeStyles/classUsage'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' }

/** GET /api/admin-theme-class-usage: blocks per style class id across the content. Admins only. */
export async function GET(): Promise<Response> {
  try {
    const context = await getAdminContext()
    if (!context.user) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401, headers: NO_STORE })
    if (!context.isAdmin) return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403, headers: NO_STORE })
    const report = await scanClassUsage(context.engine as unknown as ClassUsageEngine)
    return NextResponse.json({ ok: true, ...report }, { headers: NO_STORE })
  } catch (error) {
    console.error('admin-theme-class-usage GET error:', error instanceof Error ? error.name : 'unknown')
    return NextResponse.json({ ok: false, error: 'Usage could not be counted.' }, { status: 500, headers: NO_STORE })
  }
}

/** POST /api/admin-theme-class-usage { id }: removes the class from every block that uses it. Admins only. */
export async function POST(request: NextRequest): Promise<Response> {
  try {
    const originRefusal = adminRequestRefusal(request)
    if (originRefusal) return NextResponse.json({ ok: false, error: originRefusal }, { status: 403, headers: NO_STORE })
    const context = await getAdminContext()
    if (!context.user) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401, headers: NO_STORE })
    if (!context.isAdmin) return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403, headers: NO_STORE })
    const body = (await request.json().catch((): null => null)) as { id?: unknown } | null
    const id = typeof body?.id === 'string' && /^[a-z0-9-]{1,32}$/.test(body.id) ? body.id : ''
    if (!id) return NextResponse.json({ ok: false, error: 'Send a JSON body like { "id": "my-class" }.' }, { status: 400, headers: NO_STORE })
    const result = await removeClassFromContent(context.engine as unknown as ClassUsageEngine, id)
    return NextResponse.json({ ok: true, ...result }, { headers: NO_STORE })
  } catch (error) {
    console.error('admin-theme-class-usage POST error:', error instanceof Error ? error.name : 'unknown')
    return NextResponse.json({ ok: false, error: 'The class could not be removed from the content.' }, { status: 500, headers: NO_STORE })
  }
}
