import type { Engine, TypedUser } from '@/engine'

import { EDITOR_DOCK_LAYOUT_PREF_KEY, type DockLayout, isEmptyDockLayout, sanitizeDockLayout } from './dockLayout'

/** Saved per person in the shared `preferences` collection, like the admin sidebar layout. */

const ownedBy = (doc: unknown, user: TypedUser): boolean => {
  const owner = (doc as { user?: unknown }).user
  const first = Array.isArray(owner) ? owner[0] : owner
  if (first === null || first === undefined) return false
  const value = typeof first === 'object' ? ((first as { value?: unknown; id?: unknown }).value ?? (first as { id?: unknown }).id) : first
  const id = typeof value === 'object' && value !== null ? (value as { id?: unknown }).id : value
  return String(id) === String(user.id)
}

async function findMine(engine: Engine, user: TypedUser): Promise<{ id?: unknown; value?: unknown } | undefined> {
  const docs = await engine.find({
    collection: 'preferences',
    where: { key: { equals: EDITOR_DOCK_LAYOUT_PREF_KEY } },
    depth: 0,
    limit: 1000,
    pagination: false,
    user,
    overrideAccess: true,
  })
  return (docs.docs ?? []).find((doc) => ownedBy(doc, user)) as { id?: unknown; value?: unknown } | undefined
}

/** The person's saved dock layout, or an empty one. Errors read as no layout so the editor never breaks. */
export async function readDockLayout(engine: Engine, user: TypedUser | null): Promise<DockLayout> {
  if (!user) return { order: [], hidden: [] }
  try {
    return sanitizeDockLayout((await findMine(engine, user))?.value)
  } catch {
    return { order: [], hidden: [] }
  }
}

/** Saves the person's layout; an empty layout removes the row (Reset to default). */
export async function saveDockLayout(engine: Engine, user: TypedUser, layout: DockLayout): Promise<void> {
  const mine = await findMine(engine, user)
  if (isEmptyDockLayout(layout)) {
    if (mine) await engine.delete({ collection: 'preferences', id: mine.id as number, user, overrideAccess: true })
    return
  }
  if (mine) {
    await engine.update({ collection: 'preferences', id: mine.id as number, data: { value: layout }, user, overrideAccess: true })
    return
  }
  await engine.create({
    collection: 'preferences',
    data: { key: EDITOR_DOCK_LAYOUT_PREF_KEY, user: [user.id], value: layout } as never,
    user,
    overrideAccess: true,
  })
}
