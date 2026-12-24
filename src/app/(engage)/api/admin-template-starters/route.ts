import { NextResponse } from 'next/server'
import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { KIND_LABELS, SITE_TEMPLATE_KINDS } from '@/features/siteTemplates/kinds'
import { getStarter, STARTERS } from '@/features/siteTemplates/starters'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/** GET: the starters ({ starters: [{ id, kind, label, description }] }). */
export async function GET(): Promise<Response> {
  try {
    const context = await getAdminContext()
    if (!hasAdminPanelAccess(context.user)) return json({ error: 'Unauthorised' }, 401)
    return json({ starters: STARTERS.map(({ id, kind, label, description }) => ({ id, kind, label, description })) })
  } catch (error) {
    console.error('admin-template-starters GET error:', error)
    return json({ error: 'Internal server error' }, 500)
  }
}

/** A template name from the request: text only, no control characters, trimmed, at most 120 characters. Empty means none. */
const cleanName = (value: unknown): string => (typeof value === 'string' ? value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 120).trim() : '')

/** POST { starterId } or { kind } (blank), with an optional { name }: creates a draft (disabled) site template and returns its id. */
export async function POST(request: Request): Promise<Response> {
  try {
    const context = await getAdminContext()
    if (!hasAdminPanelAccess(context.user)) return json({ error: 'Unauthorised' }, 401)
    if (!(context.isAdmin || context.can('site-templates', 'create'))) return json({ error: 'Forbidden' }, 403)

    const body = (await request.json().catch((): null => null)) as { starterId?: unknown; kind?: unknown; name?: unknown } | null
    const name = cleanName(body?.name)
    let data: Record<string, unknown>
    if (body?.starterId !== undefined) {
      const starter = getStarter(body.starterId)
      if (!starter || !SITE_TEMPLATE_KINDS.includes(starter.kind)) return json({ error: 'Unknown starter.' }, 400)
      data = { name: name || `${starter.label} (draft)`, kind: starter.kind, enabled: false, conditions: starter.conditions ? starter.conditions() : [], blocks: starter.blocks() }
    } else {
      // Blank draft for a kind that has no starter yet. Same defaults as a starter: switched off, everywhere for its type.
      const kind = SITE_TEMPLATE_KINDS.find((k) => k === body?.kind)
      if (!kind) return json({ error: 'Unknown template type.' }, 400)
      data = { name: name || `${KIND_LABELS[kind]} (draft)`, kind, enabled: false, conditions: [], blocks: [] }
    }

    const doc = await context.engine.create({ collection: 'site-templates', data, overrideAccess: true } as never)
    const id = (doc as { id: number | string }).id
    return json({ ok: true, id, editorUrl: `/admin/visual-editor/collection/site-templates/${id}` })
  } catch (error) {
    console.error('admin-template-starters POST error:', error)
    return json({ error: 'Internal server error' }, 500)
  }
}
