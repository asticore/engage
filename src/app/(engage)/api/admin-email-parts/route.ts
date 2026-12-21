import { NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { adminRequestRefusal } from '@/features/forms/origin'
import { parsePart } from '@/features/emailAutomations/parts'
import { deletePart, savePart } from '@/features/emailAutomations/store'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/**
 * POST /api/admin-email-parts
 *   { kind: 'save', item }   adds or replaces one saved header or footer
 *   { kind: 'delete', id }   removes one
 * Admins only. Every value is checked on the server before it is written.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const refusal = adminRequestRefusal(request)
    if (refusal) return json({ error: refusal }, 403)
    const context = await getAdminContext()
    if (!context.user) return json({ error: 'Unauthorised' }, 401)
    if (!context.isAdmin) return json({ error: 'Forbidden' }, 403)

    const body = (await request.json().catch((): null => null)) as Record<string, unknown> | null
    if (!body) return json({ error: 'Send a JSON object.' }, 400)

    if (body.kind === 'delete') {
      const id = typeof body.id === 'string' ? body.id : ''
      if (!/^[a-z0-9_-]{1,40}$/i.test(id)) return json({ error: 'Unknown item.' }, 400)
      return json({ ok: true, list: await deletePart(id) })
    }
    if (body.kind === 'save') {
      const parsed = parsePart(body.item)
      if (parsed.ok === false) return json({ error: parsed.error }, 400)
      return json({ ok: true, list: await savePart(parsed.part) })
    }
    return json({ error: 'Choose what to do.' }, 400)
  } catch (error) {
    console.error('admin-email-parts POST error:', error)
    return json({ error: 'It could not be saved. Try again.' }, 500)
  }
}
