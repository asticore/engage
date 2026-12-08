import { NextResponse } from 'next/server'

import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { deleteCustomElement, getCustomElement, listCustomElements, newElementId, saveCustomElement } from '@/features/customElements/store'
import { adminRequestRefusal } from '@/features/forms/origin'
import { audit, auditContext } from '@/features/security/auditLog'
import { readSecuritySettingsFromD1 } from '@/features/security/settings'
import { cleanCustomElement, exportCustomElement, parseCustomElementImport } from '@/lib/customElement'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/** Custom elements run code, so only an administrator may list their code or change them. The page element picker reads only names. */
async function guard(request: Request, write: boolean, adminOnly = true) {
  if (write) {
    const refusal = adminRequestRefusal(request)
    if (refusal) return { response: json({ error: refusal }, 403) }
  }
  const context = await getAdminContext()
  if (!context.user) return { response: json({ error: 'Please sign in again.' }, 401) }
  if (adminOnly && !context.isAdmin) return { response: json({ error: 'Only an administrator can build custom elements.' }, 403) }
  return { context }
}

/** GET: all saved elements, or `?options=1` the { options } list the page element picker uses, or `?export=<id>` one JSON file. */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  // The picker on a page element lists names only, for anyone who can edit pages; the code itself is administrator only.
  const g = await guard(request, false, !url.searchParams.get('options'))
  if (!g.context) return g.response
  if (url.searchParams.get('options')) {
    if (!hasAdminPanelAccess(g.context.user)) return json({ error: 'Only staff can list custom element names.' }, 403)
    return json({ options: (await listCustomElements()).map((e) => ({ label: e.name, value: e.id })) })
  }
  const exportId = url.searchParams.get('export')
  if (exportId) {
    const el = await getCustomElement(exportId)
    if (!el) return json({ error: 'Not found.' }, 404)
    return new Response(exportCustomElement(el), { headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="custom-element-${el.id}.json"`, 'Cache-Control': 'no-store' } })
  }
  return json({ elements: await listCustomElements() })
}

/**
 * POST { action: 'save', id?, name, html, css, js, props, icon, acknowledgeRisk }  creates or updates one element
 *      { action: 'import', file }                                                  creates one from an exported file
 *      { action: 'delete', id }
 * Code can only be saved with `acknowledgeRisk: true`, the answer to the risk notice the form shows first.
 */
export async function POST(request: Request): Promise<Response> {
  const g = await guard(request, true)
  if (!g.context) return g.response
  const body = (await request.json().catch((): null => null)) as Record<string, unknown> | null
  if (!body) return json({ error: 'Invalid request.' }, 400)
  const settings = await readSecuritySettingsFromD1()
  const userId = (g.context.user as { id?: number | string } | null)?.id ?? null
  if (body.action === 'delete') {
    const id = typeof body.id === 'string' ? body.id : ''
    if (!(await getCustomElement(id))) return json({ error: 'Not found.' }, 404)
    await deleteCustomElement(id)
    void audit({ action: 'custom-element.delete', detail: id, ...auditContext(request) }, settings)
    return json({ ok: true, elements: await listCustomElements() })
  }
  if (body.action !== 'save' && body.action !== 'import') return json({ error: 'Unknown action.' }, 400)
  const parsed = body.action === 'import' ? parseCustomElementImport(body.file) : cleanCustomElement(body)
  if ('error' in parsed) return json({ error: parsed.error }, 400)
  if ((parsed.value.js.trim() || body.action === 'import') && body.acknowledgeRisk !== true) return json({ error: 'Confirm the risk notice before saving JavaScript.' }, 400)
  const existing = body.action === 'save' && typeof body.id === 'string' && body.id ? await getCustomElement(body.id) : null
  if (body.action === 'save' && typeof body.id === 'string' && body.id && !existing) return json({ error: 'Not found.' }, 404)
  const id = existing?.id ?? newElementId()
  await saveCustomElement({ id, ...parsed.value }, userId)
  void audit({ action: 'custom-element.save', detail: `${id} ${parsed.value.name}`.slice(0, 200), ...auditContext(request) }, settings)
  return json({ ok: true, id, elements: await listCustomElements() })
}
