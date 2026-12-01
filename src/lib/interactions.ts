/**
 * Interactions: a trigger and an action picked from lists, no code. Pure helpers shared by the sanitiser
 * (blockStyle.ts), the renderer (StyledBlock) and the browser runtime (components/site/interactions.client.ts).
 *
 * The rows live in the block's Design JSON as `interactions`. Targets are element anchors (the "Anchor ID" in
 * the element's settings); an empty target means the element itself
 * (for open-popup, open-tab and scroll-to-anchor that finds nothing to act on, so the row does nothing).
 */

export const INTERACTION_TRIGGERS = ['click', 'hover', 'scroll-into-view', 'scroll-position'] as const
export const INTERACTION_ACTIONS = ['show', 'hide', 'toggle-class', 'open-popup', 'open-tab', 'scroll-to-anchor', 'play-effect'] as const
export const INTERACTION_EFFECTS = ['pulse', 'shake', 'bounce', 'flash', 'zoom', 'fade-in'] as const

export type InteractionTrigger = (typeof INTERACTION_TRIGGERS)[number]
export type InteractionAction = (typeof INTERACTION_ACTIONS)[number]
export type InteractionEffect = (typeof INTERACTION_EFFECTS)[number]

export type Interaction = {
  id: string
  trigger: InteractionTrigger
  /** scroll-position only: pixels scrolled from the top at which it fires. */
  triggerAt?: number
  action: InteractionAction
  /** Anchor id of the element acted on; empty = this element. */
  target: string
  /** toggle-class only. */
  className?: string
  /** play-effect only. */
  effect?: InteractionEffect
  /** open-tab only: which tab, counting from 1 (default 1). */
  tab?: number
}

export const MAX_INTERACTIONS = 20
const ID = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/
const CLASS = /^[A-Za-z_][A-Za-z0-9_-]{0,60}$/

const has = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v)

/** Keeps well-formed rows only (unknown triggers, actions and effects, bad ids and rows missing their value are dropped). */
export function sanitizeInteractions(raw: unknown): Interaction[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: Interaction[] = []
  const seen = new Set<string>()
  for (const item of raw.slice(0, MAX_INTERACTIONS)) {
    if (!item || typeof item !== 'object') continue
    const r = item as Record<string, unknown>
    if (!has(INTERACTION_TRIGGERS, r.trigger) || !has(INTERACTION_ACTIONS, r.action)) continue
    const target = typeof r.target === 'string' ? r.target.trim().replace(/^#/, '') : ''
    if (target && !ID.test(target)) continue
    let id = typeof r.id === 'string' && ID.test(r.id) ? r.id : `ix${out.length + 1}`
    while (seen.has(id)) id = `${id}x`
    seen.add(id)
    const row: Interaction = { id, trigger: r.trigger, action: r.action, target }
    if (r.trigger === 'scroll-position') {
      const at = typeof r.triggerAt === 'number' && Number.isFinite(r.triggerAt) ? Math.round(r.triggerAt) : 0
      row.triggerAt = Math.min(100000, Math.max(0, at))
    }
    if (r.action === 'toggle-class') {
      if (typeof r.className !== 'string' || !CLASS.test(r.className.trim())) continue
      row.className = r.className.trim()
    }
    if (r.action === 'play-effect') {
      if (!has(INTERACTION_EFFECTS, r.effect)) continue
      row.effect = r.effect
    }
    if (r.action === 'open-tab') {
      const n = typeof r.tab === 'number' && Number.isFinite(r.tab) ? Math.round(r.tab) : 1
      row.tab = Math.min(50, Math.max(1, n))
    }
    out.push(row)
  }
  return out.length ? out : undefined
}

/** What one fired row asks the browser to do. */
export type InteractionStep =
  | { op: 'hide' | 'show' | 'open-popup' | 'scroll-to'; target: string }
  | { op: 'add-class' | 'remove-class'; target: string; className: string }
  | { op: 'open-tab'; target: string; tab: number }
  | { op: 'play-effect'; target: string; effect: InteractionEffect }

/** What the browser knows about the target right now. */
export type TargetState = { hidden: boolean; hasClass: boolean }

/** Turns a row into the one step to run. Pure, so the decision can be unit tested without a DOM. */
export function resolveInteraction(ix: Interaction, state: TargetState): InteractionStep {
  switch (ix.action) {
    case 'show':
      return { op: 'show', target: ix.target }
    case 'hide':
      return { op: 'hide', target: ix.target }
    case 'toggle-class':
      return { op: state.hasClass ? 'remove-class' : 'add-class', target: ix.target, className: ix.className ?? '' }
    case 'open-popup':
      return { op: 'open-popup', target: ix.target }
    case 'open-tab':
      return { op: 'open-tab', target: ix.target, tab: ix.tab ?? 1 }
    case 'scroll-to-anchor':
      return { op: 'scroll-to', target: ix.target }
    case 'play-effect':
      return { op: 'play-effect', target: ix.target, effect: ix.effect ?? 'pulse' }
  }
}

/** True once the page has scrolled to `at` pixels or further. */
export const scrollPositionReached = (scrollY: number, at: number | undefined): boolean => Number.isFinite(scrollY) && scrollY >= (at ?? 0)

/** Anchors that a `show` row targets: they start hidden so the row has something to reveal. */
export function initiallyHiddenTargets(rows: Interaction[]): string[] {
  const hide = new Set(rows.filter((r) => r.action === 'hide' && r.target).map((r) => r.target))
  return Array.from(new Set(rows.filter((r) => r.action === 'show' && r.target && !hide.has(r.target)).map((r) => r.target)))
}
