import { NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { MAX_RULES, validateRuleInput, type DomainRule } from '@/features/domainSignup/core'
import * as store from '@/features/domainSignup/store'
import { rawD1 } from '@/features/ecommerce/server/db'
import { adminRequestRefusal } from '@/features/forms/origin'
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
  if (!context.isAdmin) return { response: json({ error: 'Only an admin can manage sign-up by email domain.' }, 403) }
  return { context }
}

/** GET: every rule. */
export async function GET(request: Request): Promise<Response> {
  const g = await guard(request, false)
  if (!g.context) return g.response
  const rules = await store.listRulesSafe((await rawD1()) as never as store.D1)
  return json({ rules })
}

/** POST { action: 'save', domain, role, allowSubdomains?, tierSlug?, requireApproval?, allowFreeMail? } | { action: 'toggle', id, enabled } | { action: 'delete', id } */
export async function POST(request: Request): Promise<Response> {
  const g = await guard(request, true)
  if (!g.context) return g.response
  const body = (await request.json().catch((): null => null)) as Record<string, unknown> | null
  if (!body) return json({ error: 'Invalid request.' }, 400)
  const d1 = (await rawD1()) as never as store.D1
  const settings = await readSecuritySettingsFromD1()
  const ctx = auditContext(request)
  const actor = { actorId: g.context.user.id, actorEmail: g.context.user.email ?? null }
  const log = (detail: string): void => {
    void audit({ action: 'domain-signup.rule', detail, ...actor, ...ctx }, settings)
  }

  if (body.action === 'save') {
    const checked = validateRuleInput(body)
    if (checked.ok === false) return json({ error: checked.error }, 400)
    const existing: DomainRule[] = await store.listRulesSafe(d1)
    if (!existing.some((r) => r.domain === checked.value.domain) && existing.length >= MAX_RULES) return json({ error: `At most ${MAX_RULES} domains.` }, 400)
    await store.saveRule(d1, checked.value, new Date().toISOString())
    log(`saved ${checked.value.domain} -> ${checked.value.role}${checked.value.requireApproval ? ' (approval)' : ''}${checked.value.allowSubdomains ? ' (+subdomains)' : ''}`)
    return json({ ok: true, warning: checked.warning ?? null })
  }
  const id = Number(body.id)
  if (!Number.isInteger(id) || id <= 0) return json({ error: 'Unknown rule.' }, 400)
  if (body.action === 'toggle') {
    await store.setEnabled(d1, id, body.enabled === true)
    log(`rule ${id} ${body.enabled === true ? 'switched on' : 'switched off'}`)
    return json({ ok: true })
  }
  if (body.action === 'delete') {
    await store.deleteRule(d1, id)
    log(`rule ${id} removed`)
    return json({ ok: true })
  }
  return json({ error: 'Unknown action.' }, 400)
}
