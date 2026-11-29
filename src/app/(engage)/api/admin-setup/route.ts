import { NextRequest, NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { adminRequestRefusal } from '@/features/forms/origin'
import { applyPatch, markDone, stepsFor, type WizardState, type WizardStep } from '@/features/setup/wizard'
import { completeSetup, flowOf, readSetup, saveSetup } from '@/features/setup/wizardStore'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' }
const json = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status, headers: NO_STORE })

/** Scope is 'install' or a site host: letters, digits, dot and dash only. */
const parseScope = (raw: string | null): string | null => {
  const scope = (raw ?? 'install').trim().toLowerCase()
  return /^[a-z0-9.-]{1,120}$/.test(scope) ? scope : null
}

async function adminRefusal(): Promise<Response | null> {
  const context = await getAdminContext()
  if (!context.user) return json({ ok: false, error: 'Unauthorized' }, 401)
  if (!context.isAdmin) return json({ ok: false, error: 'Forbidden' }, 403)
  return null
}

/** GET /api/admin-setup?scope=install: the saved wizard state and whether it is locked. Admins only. */
export async function GET(request: NextRequest): Promise<Response> {
  try {
    const refusal = await adminRefusal()
    if (refusal) return refusal
    const scope = parseScope(request.nextUrl.searchParams.get('scope'))
    if (!scope) return json({ ok: false, error: 'Bad scope.' }, 400)
    const row = await readSetup(scope)
    return json({ ok: true, scope, steps: stepsFor(flowOf(scope)), locked: row?.status === 'complete', state: row?.state ?? {} })
  } catch (error) {
    console.error('admin-setup GET error:', error instanceof Error ? error.name : 'unknown')
    return json({ ok: false, error: 'The setup state could not be loaded.' }, 500)
  }
}

/**
 * POST /api/admin-setup { scope?, patch?, done?, complete? }: saves answers, marks a step done, or
 * finishes. A finished run is locked (409). Admins only.
 */
export async function POST(request: NextRequest): Promise<Response> {
  try {
    const originRefusal = adminRequestRefusal(request)
    if (originRefusal) return json({ ok: false, error: originRefusal }, 403)
    const refusal = await adminRefusal()
    if (refusal) return refusal
    const body = (await request.json().catch((): null => null)) as { scope?: string; patch?: unknown; done?: unknown; complete?: unknown } | null
    if (!body || typeof body !== 'object') return json({ ok: false, error: 'Send a JSON body.' }, 400)
    const scope = parseScope(body.scope ?? null)
    if (!scope) return json({ ok: false, error: 'Bad scope.' }, 400)
    const flow = flowOf(scope)

    const row = await readSetup(scope)
    if (row?.status === 'complete') return json({ ok: false, locked: true, error: 'Setup is finished and locked.' }, 409)
    let state: WizardState = row?.state ?? {}

    if (body.patch && typeof body.patch === 'object' && !Array.isArray(body.patch)) {
      state = applyPatch(state, body.patch as WizardState)
    }
    let blockers: string[] = []
    if (typeof body.done === 'string') {
      const result = markDone(flow, state, body.done as WizardStep)
      state = result.state
      blockers = result.blockers
    }
    if (!(await saveSetup(scope, state))) return json({ ok: false, locked: true, error: 'Setup is finished and locked.' }, 409)
    if (body.complete === true) {
      if (!(await completeSetup(scope))) return json({ ok: false, state, blockers: ['Finish every step first.'] }, 400)
      return json({ ok: true, locked: true, state })
    }
    return json({ ok: blockers.length === 0, state, blockers, locked: false }, blockers.length ? 400 : 200)
  } catch (error) {
    console.error('admin-setup POST error:', error instanceof Error ? error.name : 'unknown')
    return json({ ok: false, error: 'The setup state could not be saved.' }, 500)
  }
}
