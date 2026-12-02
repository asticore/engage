import { NextResponse } from 'next/server'
import { getAdminContext } from '@/admin/auth'
import { getAdminRoot } from '@/features/security/settings'
import { searchDocuments, type DocSearchEngine } from '@/features/commandPalette/searchDocs'

export const dynamic = 'force-dynamic'

/** Documents whose title matches `q`, for the admin command palette. Only what the signed-in person may read. */
export async function GET(request: Request): Promise<Response> {
  try {
    const context = await getAdminContext()
    if (!context.user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })
    const q = new URL(request.url).searchParams.get('q') ?? ''
    const hits = await searchDocuments(context.engine as unknown as DocSearchEngine, context.user as never, q, 4, await getAdminRoot())
    return NextResponse.json({ hits }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('admin-command-search GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
