import { NextResponse } from 'next/server'

import { getAdminContext, hasAdminPanelAccess } from '@/admin/auth'
import { reviewerUsers } from '@/features/approval/notify'
import { isApprovalCollection, loadApprovalSettings, type ApprovalCollection } from '@/features/approval/settings'
import { WORKFLOWS_SLUG } from '@/features/approval/workflows'
import { flowStats, listItems, setItemEnabled, type ListDeps } from '@/features/automations/list'
import { nextRunAt, parseAutomation, isBuiltInStep } from '@/features/automations/model'
import { RECIPES } from '@/features/automations/recipes'
import { markRecipe, recipeAutomation, recipeStates, setShopRecipe } from '@/features/automations/recipeState'
import { processRuns } from '@/features/automations/runner'
import * as store from '@/features/automations/store'
import { dismissTip, nextTip } from '@/features/automations/tips'
import { rawD1 } from '@/features/ecommerce/server/db'
import { adminRequestRefusal } from '@/features/forms/origin'
import { award } from '@/features/rewards/award'
import { ensureNoteAutomation } from '@/features/rewards/noteAutomation'
import { rewardsOn } from '@/features/rewards/gate'
import { ensureGoalAutomations } from '@/features/rewards/goalAutomations'
import type { LockUser } from '@/features/roles/locks'
import { audit, auditContext } from '@/features/security/auditLog'
import { getSecuritySettings } from '@/features/security/settings'
import { loadSiteDetails } from '@/features/site/details'
import { minutesSavedThisMonth, readEstimates, saveEstimates } from '@/features/timeSaved/store'
import { listPeople } from '@/features/taskboard/store'
import { webhookStores } from '@/features/webhooks/runtime'
import { after } from '@/features/webhooks/after'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

type Engine = Parameters<typeof loadApprovalSettings>[0] & {
  find: (args: Record<string, unknown>) => Promise<{ docs: Array<Record<string, unknown>> }>
  findGlobal: (args: Record<string, unknown>) => Promise<Record<string, unknown>>
  updateGlobal: (args: Record<string, unknown>) => Promise<unknown>
  create: (args: Record<string, unknown>) => Promise<unknown>
}

async function guard() {
  const ctx = await getAdminContext()
  if (!hasAdminPanelAccess(ctx.user)) return { response: json({ error: 'Unauthorised' }, 401) }
  if (!ctx.isAdmin) return { response: json({ error: 'Forbidden' }, 403) }
  return { ctx, me: Number((ctx.user as { id: unknown }).id), engine: ctx.engine as unknown as Engine }
}

/** Switches a feature on, which creates its tables on a site that never used it: flows need Content approval, articles need the blog. */
async function needFeature(engine: Engine, user: unknown, key: 'approval' | 'blog'): Promise<void> {
  const site = (await engine.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true })) as Record<string, unknown>
  const features = site.features && typeof site.features === 'object' ? (site.features as Record<string, unknown>) : {}
  if (features[key] !== true) await engine.updateGlobal({ slug: 'site-settings', data: { features: { ...features, [key]: true } }, user })
}

const CANNOT_APPROVE = 'That person is not allowed to approve content. Give them review and publish rights under Roles, or pick someone else.'
const mayApprove = async (engine: Engine, collection: ApprovalCollection, id: number): Promise<boolean> => (await reviewerUsers(engine as unknown as Parameters<typeof reviewerUsers>[0], collection, null)).some((p) => p.id === id)

/** Turns the content approval switch on, keeping every other approval setting as it is. */
async function turnApprovalOn(engine: Engine, user: unknown): Promise<void> {
  const current = (await engine.findGlobal({ slug: 'security-settings', depth: 0, overrideAccess: true })) as Record<string, unknown>
  const approval = current.approval && typeof current.approval === 'object' ? (current.approval as Record<string, unknown>) : {}
  await engine.updateGlobal({ slug: 'security-settings', data: { approval: { ...approval, enabled: true } }, user })
}

/**
 * Settings > Automations. Admin only.
 * GET: the automations, every other kind of automatic thing, the latest runs, who can be picked, and whether content approval is on.
 * POST: { action: 'save', automation } | { action: 'toggle' | 'delete' | 'run' | 'retry' | 'dismiss', id } | { action: 'stop', id: <run id> }
 *   | { action: 'toggle-item', key, enabled } (any other kind in the list, see features/automations/list.ts)
 *   | { action: 'quick-approval', collection, approverId } (turns approval on with a one-step flow for one content type).
 */
export async function GET(request?: Request): Promise<Response> {
  const access = await guard()
  if (!access.ctx) return access.response!
  const d1 = (await rawD1()) as unknown as store.D1
  // The sidebar's red badge asks for the number alone.
  if (request && new URL(request.url).searchParams.has('health')) return json({ failing: await store.countFailing(d1).catch((): number => 0) })
  // The built-in weekly goal automations show here even before anyone has opened Home.
  if (await rewardsOn(access.ctx.user as LockUser)) await ensureGoalAutomations(d1).catch((error: unknown) => console.error('Could not add the weekly goal automations:', error))
  await ensureNoteAutomation(d1).catch((error: unknown) => console.error('Could not add the weekly note automation:', error))
  const deps = { d1, engine: access.engine, user: access.ctx.user, now: new Date() } as unknown as ListDeps
  const [automations, runs, people, approval, details, flows, items, stats] = await Promise.all([
    store.listAutomations(d1),
    store.recentRuns(d1),
    listPeople(d1 as never),
    loadApprovalSettings(access.engine),
    loadSiteDetails(),
    access.engine.find({ collection: WORKFLOWS_SLUG, where: { active: { equals: true } }, limit: 20, depth: 0, overrideAccess: true }).catch((): { docs: Array<Record<string, unknown>> } => ({ docs: [] })),
    listItems(deps),
    flowStats(deps),
  ])
  return json({
    automations: automations.map((a) => ({ ...a, stats: stats.get(String(a.id)) ?? { lastRun: null, runsThisWeek: 0, failures: 0 } })),
    items,
    recipes: await recipeStates(access.engine, d1, automations),
    tip: await nextTip(access.engine, d1).catch((): null => null),
    runs: runs.map((r) => ({ id: r.id, automationId: r.automationId, status: r.status, step: r.step, error: r.error, title: r.context.vars.title ?? '', startedAt: r.startedAt, finishedAt: r.finishedAt })),
    people: people.map((p) => ({ id: p.id, name: p.name || p.email })),
    me: access.me,
    estimates: await readEstimates(d1),
    savedMinutes: await minutesSavedThisMonth(d1),
    timeZone: details.timezone,
    webhooks: await webhookStores().store.list().then((list) => list.map((w) => ({ id: w.id, name: w.name }))).catch((): [] => []),
    approval: { enabled: approval.enabled, collections: flows.docs.map((f) => String(f.collection)) },
  })
}

export async function POST(request: Request): Promise<Response> {
  const refusal = adminRequestRefusal(request)
  if (refusal) return json({ error: refusal }, 403)
  const access = await guard()
  if (!access.ctx) return access.response!
  const { ctx, engine, me } = access
  const body = (await request.json().catch((): null => null)) as Record<string, unknown> | null
  const d1 = (await rawD1()) as unknown as store.D1
  const now = new Date()
  const nowIso = now.toISOString()

  const log = async (action: 'create' | 'update' | 'delete', detail: string): Promise<void> => {
    try {
      const settings = await getSecuritySettings(engine as unknown as Parameters<typeof getSecuritySettings>[0])
      await audit({ action, actorId: me, actorEmail: (ctx.user as { email?: string }).email ?? null, detail, ...auditContext(request) }, settings)
    } catch {
      // Best effort.
    }
  }

  if (body?.action === 'quick-approval') {
    const approverId = Number(body.approverId)
    if (!isApprovalCollection(body.collection)) return json({ error: 'Choose what needs approval.' }, 400)
    if (!Number.isInteger(approverId) || approverId < 1) return json({ error: 'Choose who approves.' }, 400)
    if (!(await mayApprove(engine, body.collection, approverId))) return json({ error: CANNOT_APPROVE }, 400)
    try {
      await needFeature(engine, ctx.user, 'approval')
      await engine.create({
        collection: WORKFLOWS_SLUG,
        data: { name: `Approve ${body.collection}`, collection: body.collection, active: true, submitterRoles: [], steps: [{ name: 'Approval', approverRoles: [], approverUsers: [approverId], alsoRoles: false, approvalsNeeded: 1 }] },
        user: ctx.user,
      })
    } catch (error) {
      return json({ error: error instanceof Error && error.message ? error.message : 'The approval could not be set up.' }, 400)
    }
    await turnApprovalOn(engine, ctx.user)
    await log('create', `Approval turned on for ${body.collection}`)
    return json({ ok: true })
  }

  const save = async (input: unknown): Promise<Response> => {
    const parsed = parseAutomation(input)
    if (parsed.ok === false) return json({ error: parsed.error }, 400)
    const automation = parsed.value
    const known = new Set((await listPeople(d1 as never)).map((p) => p.id))
    for (const [index, step] of automation.steps.entries()) {
      const person = step.type === 'request_approval' ? step.approverId : step.type === 'create_task' ? step.assigneeId : step.type === 'send_email' || step.type === 'send_push' ? step.personId : null
      if (person !== null && !known.has(person)) return json({ error: `Step ${index + 1}: that person is not on the team any more. Pick someone else.` }, 400)
    }
    const ask = automation.steps.find((s) => s.type === 'request_approval')
    if (ask) {
      const collection = automation.trigger.kind === 'event' && automation.trigger.collection ? automation.trigger.collection : 'posts'
      if (ask.approverId !== null && !(await mayApprove(engine, collection, ask.approverId))) return json({ error: CANNOT_APPROVE }, 400)
      await needFeature(engine, ctx.user, 'approval')
      const approval = await loadApprovalSettings(engine)
      if (!approval.enabled) {
        // Switching approval on is safe while no content type needs it: nothing is held back that was not before.
        const flows = await engine.find({ collection: WORKFLOWS_SLUG, where: { active: { equals: true } }, limit: 1, depth: 0, overrideAccess: true })
        if (flows.docs.length > 0 || Object.values(approval.requiredApprovals).some((n) => n > 0)) return json({ error: 'Content approval is switched off but has rules saved. Switch it on under Approvals first, then save this.' }, 409)
        await turnApprovalOn(engine, ctx.user)
      }
    }
    if (automation.steps.some((s) => s.type === 'write_post')) await needFeature(engine, ctx.user, 'blog')
    const stored = automation.id ? await store.getAutomation(d1, automation.id) : null
    const next = nextRunAt(automation.trigger, now, (await loadSiteDetails()).timezone)
    const id = await store.saveAutomation(d1, automation, next?.toISOString() ?? null, me, nowIso)
    if (id === null) return json({ error: 'That automation was deleted.' }, 404)
    if (automation.enabled && !stored?.enabled && automation.steps.some((s) => !isBuiltInStep(s))) award(ctx.user, { action: 'automation.on', itemId: `automations:${id}` })
    await log(automation.id ? 'update' : 'create', `Automation ${id}: ${automation.name}`)
    return json({ ok: true, id })
  }

  if (body?.action === 'toggle-item') {
    const key = String(body.key ?? '')
    const enabled = body.enabled === true
    const deps = { d1, engine, user: ctx.user, now } as unknown as ListDeps
    if (!(await setItemEnabled(deps, key, enabled))) return json({ error: 'That cannot be switched here.' }, 400)
    await log('update', `${key} switched ${enabled ? 'on' : 'off'}`)
    return json({ ok: true })
  }

  if (body?.action === 'estimates') {
    await saveEstimates(d1, body.estimates)
    await log('update', 'Time saved estimates changed')
    return json({ ok: true })
  }

  if (body?.action === 'save') return save(body.automation)

  if (body?.action === 'tip-off') return (await dismissTip(d1, String(body.kind))) ? json({ ok: true }) : json({ error: 'Unknown tip.' }, 400)

  if (body?.action === 'recipe') {
    const recipe = RECIPES.find((r) => r.key === body.key)
    if (!recipe) return json({ error: 'Unknown recipe.' }, 400)
    const on = body.on === true
    if (recipe.kind === 'shop') {
      try {
        await setShopRecipe(engine, ctx.user, recipe.key, on)
      } catch (error) {
        return json({ error: error instanceof Error && error.message ? error.message : 'That could not be changed.' }, 400)
      }
      await log('update', `Recipe ${recipe.key} switched ${on ? 'on' : 'off'}`)
      return json({ ok: true })
    }
    const existing = await recipeAutomation(d1, recipe.key)
    if (existing) {
      const next = nextRunAt(existing.trigger, now, (await loadSiteDetails()).timezone)
      await store.setEnabled(d1, existing.id, on, next?.toISOString() ?? null, nowIso)
      if (!on) await store.clearFailures(d1, existing.id)
      if (on && !existing.enabled) award(ctx.user, { action: 'automation.on', itemId: `automations:${existing.id}` })
      await log('update', `Automation ${existing.id} switched ${on ? 'on' : 'off'}: ${existing.name}`)
      return json({ ok: true })
    }
    if (!on) return json({ ok: true })
    const response = await save(recipe.build(me))
    if (response.ok) await markRecipe(d1, recipe.key, ((await response.clone().json()) as { id: number }).id)
    return response
  }

  const id = Number(body?.id)
  if (!Number.isInteger(id) || id < 1) return json({ error: 'Unknown automation.' }, 400)
  if (body?.action === 'stop') return (await store.stopRun(d1, id, nowIso)) ? json({ ok: true }) : json({ error: 'That run is not waiting any more.' }, 409)

  const automation = await store.getAutomation(d1, id)
  if (!automation) return json({ error: 'That automation was deleted.' }, 404)
  if (body?.action === 'delete') {
    await store.deleteAutomation(d1, id)
    await log('delete', `Automation ${id}: ${automation.name}`)
    return json({ ok: true })
  }
  if (body?.action === 'toggle') {
    const next = nextRunAt(automation.trigger, now, (await loadSiteDetails()).timezone)
    await store.setEnabled(d1, id, !automation.enabled, next?.toISOString() ?? null, nowIso)
    if (automation.enabled) await store.clearFailures(d1, id)
    if (!automation.enabled && automation.steps.some((s) => !isBuiltInStep(s))) award(ctx.user, { action: 'automation.on', itemId: `automations:${id}` })
    await log('update', `Automation ${id} switched ${automation.enabled ? 'off' : 'on'}: ${automation.name}`)
    return json({ ok: true })
  }
  if (body?.action === 'dismiss') {
    await store.clearFailures(d1, id)
    return json({ ok: true })
  }
  if (body?.action === 'retry') {
    if (await store.isWorking(d1, id)) return json({ error: 'It is already running. Wait for it to finish.' }, 409)
    if (!(await store.retryRun(d1, id, nowIso))) return json({ error: 'The latest run did not fail, so there is nothing to retry.' }, 409)
    after(processRuns(engine as never, d1, now, { budgetMs: 15_000, writing: false }).catch((): number => 0))
    return json({ ok: true })
  }
  if (body?.action === 'run') {
    if (automation.trigger.kind === 'event') return json({ error: 'This one starts by itself when its event happens.' }, 400)
    if (await store.isWorking(d1, id)) return json({ error: 'It is already running. Wait for it to finish.' }, 409)
    await store.startRun(d1, id, { vars: {} }, nowIso)
    after(processRuns(engine as never, d1, now, { budgetMs: 15_000, writing: false }).catch((): number => 0))
    return json({ ok: true })
  }
  return json({ error: 'Unknown action.' }, 400)
}
