import { NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { adminRequestRefusal } from '@/features/forms/origin'
import { parseAutomation } from '@/features/emailAutomations/model'
import { deleteAutomation, readAutomations, saveAutomation } from '@/features/emailAutomations/store'
import { award } from '@/features/rewards/award'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/**
 * POST /api/admin-email-automations
 *   { kind: 'save', item }   adds or replaces one email or text template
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
      return json({ ok: true, list: await deleteAutomation(id) })
    }
    if (body.kind === 'save') {
      const parsed = parseAutomation(body.item)
      if (parsed.ok === false) return json({ error: parsed.error }, 400)
      const { automation } = parsed
      const stored = (await readAutomations()).find((a) => a.id === automation.id)
      const list = await saveAutomation(automation)
      if (automation.enabled && !stored?.enabled) award(context.user, { action: 'automation.on', itemId: `email-automations:${automation.id}` })
      return json({ ok: true, list })
    }
    return json({ error: 'Choose what to do.' }, 400)
  } catch (error) {
    console.error('admin-email-automations POST error:', error)
    return json({ error: 'It could not be saved. Try again.' }, 500)
  }
}
