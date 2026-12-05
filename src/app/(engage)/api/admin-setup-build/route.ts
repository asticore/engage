import { NextRequest, NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { adminRequestRefusal } from '@/features/forms/origin'
import { buildOrder } from '@/features/setup/wizard'
import { readSetup, saveSetup } from '@/features/setup/wizardStore'
import { getEngine } from '@/lib/engine'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' }
const json = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status, headers: NO_STORE })

/**
 * POST { scope? }: creates a draft page for each page in the confirmed review list, parents first. A page whose slug already
 * exists (the Home page, or an earlier run) is skipped, so a second call changes nothing. Nothing is published. Admins only.
 */
export async function POST(request: NextRequest): Promise<Response> {
  try {
    const originRefusal = adminRequestRefusal(request)
    if (originRefusal) return json({ ok: false, error: originRefusal }, 403)
    const context = await getAdminContext()
    if (!context.user || !context.isAdmin) return json({ ok: false, error: 'Forbidden' }, 403)
    const body = (await request.json().catch((): null => null)) as { scope?: string } | null
    const scope = /^[a-z0-9.-]{1,120}$/.test(body?.scope ?? 'install') ? (body?.scope ?? 'install') : null
    if (!scope) return json({ ok: false, error: 'Bad scope.' }, 400)
    const row = await readSetup(scope)
    if (row?.status === 'complete') return json({ ok: false, locked: true, error: 'Setup is finished and locked.' }, 409)
    const state = row?.state ?? {}
    const plan = state.review?.pages ?? []
    if (!state.review?.confirmed || plan.length === 0) return json({ ok: false, error: 'Confirm the page list first.' }, 400)

    const engine = await getEngine()
    const ids = new Map<string, number | string>()
    let created = 0
    for (const page of buildOrder(plan)) {
      const found = await engine.find({ collection: 'pages', overrideAccess: true, where: { slug: { equals: page.slug } }, limit: 1, depth: 0 })
      const existing = found.docs[0] as { id: number | string } | undefined
      if (existing) {
        ids.set(page.slug, existing.id)
        continue
      }
      const parent = page.parent ? ids.get(page.parent) : undefined
      const doc = (await engine.create({
        collection: 'pages',
        overrideAccess: true,
        data: { title: page.title, slug: page.slug, ...(parent !== undefined ? { parent } : {}), _status: 'draft', blocks: [] },
      } as never)) as { id: number | string }
      ids.set(page.slug, doc.id)
      created += 1
    }
    await saveSetup(scope, { ...state, review: { ...state.review, created: true } })
    return json({ ok: true, created, total: plan.length })
  } catch (error) {
    console.error('admin-setup-build error:', error instanceof Error ? error.name : 'unknown')
    return json({ ok: false, error: 'The pages could not be built.' }, 500)
  }
}
