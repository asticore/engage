import { NextResponse } from 'next/server'

import { getAdminContext } from '@/admin/auth'
import { adminRequestRefusal } from '@/features/forms/origin'
import {
  MAX_BULK_MEMBERSHIPS,
  filterSortMembers,
  isStatus,
  parseMemberCsv,
  planImport,
  newestByUser,
  planTierMove,
  planUserTierChange,
  type UserMembership,
  SORT_KEYS,
  type ExistingMembership,
  type ListRow,
  type PlanRow,
  type SortKey,
  type TierLite,
} from '@/features/members/bulk'
import { MEMBERSHIPS_SLUG, MEMBERSHIP_TIERS_SLUG } from '@/features/members/slugs'
import { getFeatureFlags } from '@/utilities/features'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

type Engine = {
  find: (a: Record<string, unknown>) => Promise<{ docs: Array<Record<string, unknown>> }>
  create: (a: Record<string, unknown>) => Promise<unknown>
  update: (a: Record<string, unknown>) => Promise<unknown>
}

async function guard(request: Request, write: boolean): Promise<{ response: Response } | { engine: Engine; actor: number }> {
  if (write) {
    const refusal = adminRequestRefusal(request)
    if (refusal) return { response: json({ error: refusal }, 403) }
  }
  const ctx = await getAdminContext()
  if (!ctx.user) return { response: json({ error: 'Please sign in again.' }, 401) }
  if (!ctx.isAdmin) return { response: json({ error: 'Only an admin can change memberships in bulk.' }, 403) }
  if (!(await getFeatureFlags()).members) return { response: json({ error: 'Switch Members on in Site Settings first.' }, 409) }
  return { engine: ctx.engine as never as Engine, actor: Number((ctx.user as { id?: unknown }).id) }
}

const num = (value: unknown): number => (typeof value === 'number' ? value : Number(value))

async function loadTiers(engine: Engine): Promise<TierLite[]> {
  const { docs } = await engine.find({ collection: MEMBERSHIP_TIERS_SLUG, limit: 200, depth: 0, overrideAccess: true })
  return docs.map((d) => ({ id: num(d.id), slug: String(d.slug ?? ''), name: String(d.name ?? '') }))
}

async function loadMemberships(engine: Engine): Promise<Array<Record<string, unknown>>> {
  const out: Array<Record<string, unknown>> = []
  for (let page = 1; page <= 10; page++) {
    const { docs } = await engine.find({ collection: MEMBERSHIPS_SLUG, limit: 200, page, depth: 1, overrideAccess: true })
    out.push(...docs)
    if (docs.length < 200) break
  }
  return out
}

/** GET ?q=&tier=&status=&sort=&dir=: the memberships with filters and sort, plus the tiers. Admin only. */
export async function GET(request: Request): Promise<Response> {
  const g = await guard(request, false)
  if ('response' in g) return g.response
  const params = new URL(request.url).searchParams
  if (params.get('tiersOnly') === '1') return json({ tiers: await loadTiers(g.engine) })
  const [tiers, memberships] = await Promise.all([loadTiers(g.engine), loadMemberships(g.engine)])
  const rows: ListRow[] = memberships.map((m) => {
    const user = (m.user && typeof m.user === 'object' ? m.user : {}) as { email?: string; name?: string }
    const tier = (m.tier && typeof m.tier === 'object' ? m.tier : {}) as { id?: unknown; name?: string }
    const tierId = num(tier.id ?? m.tier)
    return {
      id: num(m.id),
      email: user.email ?? '',
      name: user.name ?? '',
      tierId,
      tier: tier.name ?? tiers.find((t) => t.id === tierId)?.name ?? '',
      status: String(m.status ?? ''),
      startedAt: typeof m.startedAt === 'string' ? m.startedAt : null,
      renewsAt: typeof m.renewsAt === 'string' ? m.renewsAt : null,
    }
  })
  const sortParam = params.get('sort') ?? ''
  const sorted = filterSortMembers(rows, {
    q: params.get('q') ?? '',
    tier: Number(params.get('tier')) || undefined,
    status: params.get('status') || undefined,
    sort: (SORT_KEYS as readonly string[]).includes(sortParam) ? (sortParam as SortKey) : 'email',
    dir: params.get('dir') === 'desc' ? 'desc' : 'asc',
  })
  return json({ tiers, total: rows.length, rows: sorted.slice(0, 1000) })
}

const userIdOf = (m: Record<string, unknown>): number => num((m.user && typeof m.user === 'object' ? (m.user as { id?: unknown }).id : m.user) ?? 0)

async function membershipsOfUsers(engine: Engine, userIds: number[]): Promise<Array<Record<string, unknown>>> {
  const out: Array<Record<string, unknown>> = []
  for (let i = 0; i < userIds.length; i += 100) {
    const { docs } = await engine.find({ collection: MEMBERSHIPS_SLUG, where: { user: { in: userIds.slice(i, i + 100) } }, limit: 1000, depth: 0, overrideAccess: true })
    out.push(...docs)
  }
  return out
}

/**
 * POST one of:
 *  { action: 'setTierForUsers', userIds, tier }     move each user's newest membership to a tier (adds one for a user with none)
 *  { action: 'setStatusForUsers', userIds, status } set the status of each user's newest membership
 *  { action: 'setTier', ids, tier }       move the chosen memberships to a tier
 *  { action: 'setStatus', ids, status }   set the status of the chosen memberships
 *  { action: 'import', csv, dryRun?, defaultTier? }  add or update memberships from a CSV (dryRun returns the plan only)
 * Admin only. Each row is handled on its own and reports its own result.
 */
export async function POST(request: Request): Promise<Response> {
  const g = await guard(request, true)
  if ('response' in g) return g.response
  const body = (await request.json().catch((): null => null)) as Record<string, unknown> | null
  if (!body) return json({ error: 'Send a JSON body.' }, 400)
  const { engine } = g

  if (body.action === 'setTierForUsers' || body.action === 'setStatusForUsers') {
    const userIds = Array.isArray(body.userIds) ? [...new Set(body.userIds.map(Number).filter((n) => Number.isInteger(n) && n > 0))] : []
    if (userIds.length === 0) return json({ error: 'Choose at least one user.' }, 400)
    if (userIds.length > MAX_BULK_MEMBERSHIPS) return json({ error: `Choose at most ${MAX_BULK_MEMBERSHIPS} at a time.` }, 400)
    const docs = await membershipsOfUsers(engine, userIds)
    const have: UserMembership[] = docs.map((m) => ({ id: num(m.id), userId: userIdOf(m), tierId: num((m.tier && typeof m.tier === 'object' ? (m.tier as { id?: unknown }).id : m.tier) ?? 0) }))
    const results: Array<{ id: number; ok: boolean; error?: string }> = []
    const fail = (id: number, error: unknown): void => { results.push({ id, ok: false, error: error instanceof Error ? error.message.slice(0, 160) : 'Could not save.' }) }
    if (body.action === 'setTierForUsers') {
      const tier = (await loadTiers(engine)).find((t) => t.id === Number(body.tier))
      if (!tier) return json({ error: 'Choose a tier.' }, 400)
      const plan = planUserTierChange(userIds, have, tier.id)
      for (const s of plan.skipped) results.push({ id: s.userId, ok: false, error: s.reason })
      for (const userId of plan.create) {
        try {
          await engine.create({ collection: MEMBERSHIPS_SLUG, data: { user: userId, tier: tier.id, status: 'active', startedAt: new Date().toISOString() }, overrideAccess: true })
          results.push({ id: userId, ok: true })
        } catch (error) { fail(userId, error) }
      }
      for (const membershipId of plan.move) {
        const userId = have.find((m) => m.id === membershipId)?.userId ?? membershipId
        try {
          await engine.update({ collection: MEMBERSHIPS_SLUG, id: membershipId, data: { tier: tier.id }, overrideAccess: true })
          results.push({ id: userId, ok: true })
        } catch (error) { fail(userId, error) }
      }
    } else {
      if (!isStatus(body.status)) return json({ error: 'Choose a status.' }, 400)
      const newest = newestByUser(have)
      for (const userId of userIds) {
        const latest = newest.get(userId)
        if (!latest) { results.push({ id: userId, ok: false, error: 'No membership to change.' }); continue }
        try {
          await engine.update({ collection: MEMBERSHIPS_SLUG, id: latest.id, data: { status: body.status }, overrideAccess: true })
          results.push({ id: userId, ok: true })
        } catch (error) { fail(userId, error) }
      }
    }
    return json({ ok: true, done: results.filter((r) => r.ok).length, results })
  }

  if (body.action === 'setTier' || body.action === 'setStatus') {
    const ids = Array.isArray(body.ids) ? [...new Set(body.ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))] : []
    if (ids.length === 0) return json({ error: 'Choose at least one membership.' }, 400)
    if (ids.length > MAX_BULK_MEMBERSHIPS) return json({ error: `Choose at most ${MAX_BULK_MEMBERSHIPS} at a time.` }, 400)
    let data: Record<string, unknown>
    let skippedMoves: Array<{ id: number; reason: string }> = []
    if (body.action === 'setTier') {
      const tiers = await loadTiers(engine)
      const tier = tiers.find((t) => t.id === Number(body.tier))
      if (!tier) return json({ error: 'Choose a tier.' }, 400)
      data = { tier: tier.id }
      const all: ExistingMembership[] = (await loadMemberships(engine)).map((m) => ({
        id: num(m.id),
        userId: num((m.user && typeof m.user === 'object' ? (m.user as { id?: unknown }).id : m.user) ?? 0),
        tierId: num((m.tier && typeof m.tier === 'object' ? (m.tier as { id?: unknown }).id : m.tier) ?? 0),
      }))
      const moved = planTierMove(ids, all, tier.id)
      ids.length = 0
      ids.push(...moved.move)
      skippedMoves = moved.skipped
    } else {
      if (!isStatus(body.status)) return json({ error: 'Choose a status.' }, 400)
      data = { status: body.status }
    }
    const results: Array<{ id: number; ok: boolean; error?: string }> = skippedMoves.map((s) => ({ id: s.id, ok: false, error: s.reason }))
    for (const id of ids) {
      try {
        await engine.update({ collection: MEMBERSHIPS_SLUG, id, data, overrideAccess: true })
        results.push({ id, ok: true })
      } catch (error) {
        results.push({ id, ok: false, error: error instanceof Error ? error.message.slice(0, 160) : 'Could not update.' })
      }
    }
    return json({ ok: true, done: results.filter((r) => r.ok).length, results })
  }

  if (body.action === 'import') {
    const parsed = parseMemberCsv(typeof body.csv === 'string' ? body.csv : '')
    if (parsed.ok === false) return json({ error: parsed.error }, 400)
    const tiers = await loadTiers(engine)
    const emails = [...new Set(parsed.rows.map((r) => r.email).filter(Boolean))]
    const usersByEmail = new Map<string, number>()
    for (let i = 0; i < emails.length; i += 100) {
      const { docs } = await engine.find({ collection: 'users', where: { email: { in: emails.slice(i, i + 100) } }, limit: 100, depth: 0, overrideAccess: true })
      for (const u of docs) usersByEmail.set(String(u.email).toLowerCase(), num(u.id))
    }
    const existing: ExistingMembership[] = (await loadMemberships(engine)).map((m) => ({
      id: num(m.id),
      userId: num((m.user && typeof m.user === 'object' ? (m.user as { id?: unknown }).id : m.user) ?? 0),
      tierId: num((m.tier && typeof m.tier === 'object' ? (m.tier as { id?: unknown }).id : m.tier) ?? 0),
    }))
    const plan: PlanRow[] = planImport(parsed.rows, tiers, usersByEmail, existing, typeof body.defaultTier === 'string' ? body.defaultTier : undefined)
    if (body.dryRun !== false) return json({ ok: true, dryRun: true, plan })
    const results: Array<{ line: number; email: string; ok: boolean; message: string }> = []
    for (const p of plan) {
      if (p.action === 'skip') { results.push({ line: p.line, email: p.email, ok: false, message: p.message }); continue }
      const data = { user: p.userId, tier: p.tierId, status: p.status, ...(p.startedAt ? { startedAt: p.startedAt } : {}), ...(p.renewsAt ? { renewsAt: p.renewsAt } : {}) }
      try {
        if (p.action === 'update' && p.membershipId) await engine.update({ collection: MEMBERSHIPS_SLUG, id: p.membershipId, data, overrideAccess: true })
        else await engine.create({ collection: MEMBERSHIPS_SLUG, data: { ...data, startedAt: p.startedAt ?? new Date().toISOString() }, overrideAccess: true })
        results.push({ line: p.line, email: p.email, ok: true, message: p.message })
      } catch (error) {
        results.push({ line: p.line, email: p.email, ok: false, message: error instanceof Error ? error.message.slice(0, 160) : 'Could not save.' })
      }
    }
    return json({ ok: true, dryRun: false, done: results.filter((r) => r.ok).length, results })
  }

  return json({ error: 'Unknown action.' }, 400)
}
