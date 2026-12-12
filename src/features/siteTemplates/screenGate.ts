import { getEngine } from '@/lib/engine'

import { SITE_TEMPLATE_KINDS } from './kinds'
import { STARTERS } from './starters'
import type { SiteTemplate, SiteTemplateKind } from './types'

/**
 * Screens that exist only because a template of this kind exists (member account, sign-in and register, search).
 * With no enabled template that matches the visitor the screen answers "not found" instead of drawing itself.
 * A site that has never had a template of the kind gets an editable starter created the first time the screen is
 * opened, so nothing disappears on update.
 */
export const SCREEN_KINDS: readonly SiteTemplateKind[] = ['account', 'account-auth', 'search-results', 'cart', 'checkout', 'wishlist']

/** Kinds that also get a starter created when missing but never hide anything (the 404 page). */
const SEED_ONLY: readonly SiteTemplateKind[] = ['not-found']

export type ScreenState =
  /** Templates of this kind exist (switched on or off): leave the decision to the resolver. */
  | { state: 'exists' }
  /** None existed; an enabled starter was just created. */
  | { state: 'seeded'; template: SiteTemplate }
  /** Could not tell (database problem): draw the built-in screen rather than hide it. */
  | { state: 'unknown' }

const seeding = new Map<string, Promise<ScreenState>>()

async function ensure(kind: SiteTemplateKind): Promise<ScreenState> {
  try {
    if (!(SCREEN_KINDS.includes(kind) || SEED_ONLY.includes(kind)) || !SITE_TEMPLATE_KINDS.includes(kind)) return { state: 'unknown' }
    const engine = await getEngine()
    const found = (await engine.find({ collection: 'site-templates', where: { kind: { equals: kind } }, limit: 1, depth: 0, overrideAccess: true })) as unknown as { docs?: unknown[] }
    if ((found.docs ?? []).length > 0) return { state: 'exists' }
    const starter = STARTERS.find((s) => s.kind === kind)
    if (!starter) return { state: 'unknown' }
    const blocks = starter.blocks()
    const doc = (await engine.create({
      collection: 'site-templates',
      data: { name: starter.label, kind, enabled: true, conditions: starter.conditions ? starter.conditions() : [], blocks },
      overrideAccess: true,
    } as never)) as unknown as SiteTemplate
    return { state: 'seeded', template: { ...doc, blocks } as SiteTemplate }
  } catch {
    return { state: 'unknown' }
  }
}

/** Looks for templates of a screen kind and creates the starter when there are none. Concurrent calls share one run. */
export function ensureScreenTemplate(kind: SiteTemplateKind): Promise<ScreenState> {
  const running = seeding.get(kind)
  if (running) return running
  const run = ensure(kind).finally(() => {
    seeding.delete(kind)
  })
  seeding.set(kind, run)
  return run
}
