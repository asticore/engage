import { NextResponse } from 'next/server'
import { getCloudflareContext } from '@opennextjs/cloudflare'
import { getAdminContext } from '@/admin/auth'
import { assertDocAccess, docAccessDenied } from '@/features/roles/docAccess'
import { readRegistry } from '@/localapi/registry'
import { readFeatureFlags } from '@/components/admin/shared/resolveEntities'
import type { RoomRequest } from '@/features/coEditing/CoEditRoom'
import type { BlockOp } from '@/features/coEditing/blockSync'

export const dynamic = 'force-dynamic'

/**
 * Real-time co-editing API (admin only). POST JSON {collection, id, action, clientId, ...}.
 * Actions: join, poll, leave, ops, saved, active. Forwarded to the document's room (a Durable Object).
 *
 * Returns {available:false} (200) when co-editing is off or the room binding is missing, so the editor
 * falls back to the plain edit lock. Never breaks the editor.
 */

const ACTIONS = ['join', 'poll', 'leave', 'ops', 'saved', 'active', 'kick', 'timeout']
const NO_STORE = { 'Cache-Control': 'no-store' }

export async function POST(request: Request): Promise<Response> {
  try {
    const context = await getAdminContext()
    if (!(context.isAdmin || context.can('admin-edit-lock', 'update'))) {
      return NextResponse.json({ error: 'unauthorised' }, { status: 401 })
    }
    const body = (await request.json()) as {
      collection?: string
      id?: number
      action?: string
      clientId?: string
      since?: number
      epoch?: string
      wait?: boolean
      pv?: number
      selected?: string | null
      ops?: BlockOp[]
      updatedAt?: string
      target?: string
      minutes?: number
    }
    const collection = body.collection ?? ''
    const id = body.id
    if (!/^[a-zA-Z0-9-]+$/.test(collection) || readRegistry.collections[collection] === undefined) {
      return NextResponse.json({ error: 'Invalid collection or id' }, { status: 400 })
    }
    if (!Number.isInteger(id) || (id as number) <= 0) return NextResponse.json({ error: 'Invalid collection or id' }, { status: 400 })
    if (!body.action || !ACTIONS.includes(body.action) || typeof body.clientId !== 'string' || !body.clientId) {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }

    const flags = await readFeatureFlags(context.engine)
    if (!flags.coedit) return NextResponse.json({ available: false }, { headers: NO_STORE })

    // Removing people and setting the idle timeout are for administrators only.
    if ((body.action === 'kick' || body.action === 'timeout') && !context.isAdmin) return NextResponse.json({ error: 'forbidden' }, { status: 403 })

    const access = await assertDocAccess(context, collection, id as number, 'update')
    if (!access.ok) return docAccessDenied(access)

    const { env } = await getCloudflareContext({ async: true })
    const rooms = (env as { CO_EDIT_ROOMS?: DurableObjectNamespace }).CO_EDIT_ROOMS
    if (!rooms) return NextResponse.json({ available: false }, { headers: NO_STORE })

    const stub = rooms.get(rooms.idFromName(`${collection}:${id}`))
    const forward: RoomRequest = {
      action: body.action as RoomRequest['action'],
      clientId: body.clientId.slice(0, 80),
      userId: context.user?.id ?? -1,
      // Others see a person's display name; the email is only the fallback.
      label: memberLabel(context.user),
      photo: (await memberPhoto(context.engine, context.user)) ?? undefined,
      since: Number.isFinite(body.since) ? Number(body.since) : 0,
      epoch: typeof body.epoch === 'string' ? body.epoch : undefined,
      wait: body.action === 'poll' && body.wait === true,
      pv: Number.isFinite(body.pv) ? Number(body.pv) : undefined,
      selected: body.selected === undefined ? undefined : body.selected === null ? null : String(body.selected),
      ops: Array.isArray(body.ops) ? body.ops : undefined,
      updatedAt: typeof body.updatedAt === 'string' ? body.updatedAt : undefined,
      target: typeof body.target === 'string' ? body.target : undefined,
      minutes: Number.isFinite(body.minutes) ? Number(body.minutes) : undefined,
    }
    const res = await stub.fetch('https://room.internal/', { method: 'POST', body: JSON.stringify(forward) })
    if (!res.ok) return NextResponse.json({ error: 'room_refused' }, { status: res.status, headers: NO_STORE })
    const data = (await res.json()) as Record<string, unknown>
    // `you` lets the editor tell its own other tabs apart from other people.
    return NextResponse.json({ available: true, ...data, you: context.user?.id ?? null }, { headers: NO_STORE })
  } catch (error) {
    console.error('admin-co-edit error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/** The name shown to others in the document: display name, then email, then a neutral word. */
function memberLabel(user: unknown): string {
  const u = (user ?? {}) as { displayName?: unknown; email?: unknown }
  if (typeof u.displayName === 'string' && u.displayName.trim()) return u.displayName.trim().slice(0, 80)
  if (typeof u.email === 'string' && u.email) return u.email
  return 'Someone'
}

const photoCache = new Map<string, { url: string | null; at: number }>()

/** The person's profile picture address, looked up at most once a minute per person. */
async function memberPhoto(engine: Parameters<typeof readFeatureFlags>[0], user: unknown): Promise<string | null> {
  const u = (user ?? {}) as { id?: number | string; photo?: number | string | { url?: string | null } | null }
  const ref = u.photo
  if (ref === null || ref === undefined || ref === '') return null
  if (typeof ref === 'object') return ref.url ?? null
  const key = String(u.id ?? ref)
  const hit = photoCache.get(key)
  if (hit && Date.now() - hit.at < 60_000) return hit.url
  const media = await engine.findByID({ collection: 'media', id: ref as number, depth: 0, overrideAccess: true }).catch((): null => null)
  const url = (media as { url?: string | null } | null)?.url ?? null
  photoCache.set(key, { url, at: Date.now() })
  return url
}
