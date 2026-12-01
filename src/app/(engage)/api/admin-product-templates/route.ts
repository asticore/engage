import { NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { adminRequestRefusal } from '@/features/forms/origin'
import { cleanTemplateInput, deleteProductTemplate, listProductTemplates, saveProductTemplate } from '@/features/productTemplates/store'
import { audit, auditContext } from '@/features/security/auditLog'
import { readSecuritySettingsFromD1 } from '@/features/security/settings'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

async function guard(request: Request, write: boolean) {
  if (write) {
    const refusal = adminRequestRefusal(request)
    if (refusal) return { response: json({ error: refusal }, 403) }
  }
  const context = await getAdminContext()
  if (!context.user) return { response: json({ error: 'Please sign in again.' }, 401) }
  if (!context.isAdmin) return { response: json({ error: 'Only an administrator can change product templates.' }, 403) }
  return { context }
}

export async function GET(request: Request): Promise<Response> {
  const g = await guard(request, false)
  if (!g.context) return g.response
  return json({ templates: await listProductTemplates() })
}

/** POST { action: 'save', id?, name, condition: { kind, value }, pageId, css, sort, enabled } or { action: 'delete', id }. */
export async function POST(request: Request): Promise<Response> {
  const g = await guard(request, true)
  if (!g.context) return g.response
  const body = (await request.json().catch((): null => null)) as Record<string, unknown> | null
  if (!body) return json({ error: 'Invalid request.' }, 400)
  const settings = await readSecuritySettingsFromD1()
  if (body.action === 'delete') {
    if (typeof body.id !== 'string' || !body.id) return json({ error: 'Not found.' }, 404)
    await deleteProductTemplate(body.id)
    return json({ ok: true, templates: await listProductTemplates() })
  }
  if (body.action !== 'save') return json({ error: 'Unknown action.' }, 400)
  const parsed = cleanTemplateInput(body)
  if ('error' in parsed) return json({ error: parsed.error }, 400)
  const id = typeof body.id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(body.id) ? body.id : `pt${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`
  await saveProductTemplate(id, parsed.value)
  void audit({ action: 'product-template.save', detail: `${id} ${parsed.value.name}`.slice(0, 200), ...auditContext(request) }, settings)
  return json({ ok: true, id, templates: await listProductTemplates() })
}
