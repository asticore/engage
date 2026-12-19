/**
 * Per-person admin sidebar layout: which menu items are hidden and in what order groups and items show.
 * Pure helpers (no I/O) so the server nav, the My preferences screen and the tests share one rule set.
 *
 * Rules:
 * - The layout only reorders and hides what the person is already allowed to see. It never adds an item, so a
 *   permission check always happens first (the caller passes in the permitted groups).
 * - Items or groups the layout has never heard of (new screens added later) show at the end of their list.
 * - Unknown ids in a saved layout (removed screens, or items the person lost permission for) are ignored.
 */

export const ADMIN_NAV_LAYOUT_PREF_KEY = 'admin-nav-layout'

export type NavLayout = {
  /** Group labels in the person's order. */
  groups: string[]
  /** Item slugs in the person's order, per group label. */
  items: Record<string, string[]>
  /** Hidden item slugs (hidden items stay reachable by direct link and Cmd+K). */
  hidden: string[]
}

export const EMPTY_NAV_LAYOUT: NavLayout = { groups: [], items: {}, hidden: [] }

export type LayoutEntity = { slug: string; section?: string }
export type LayoutGroup<E extends LayoutEntity = LayoutEntity> = { label: string; entities: E[] }
export type LayoutGroupView<E extends LayoutEntity = LayoutEntity> = { label: string; entities: (E & { hidden: boolean })[] }

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? [...new Set(value.filter((v): v is string => typeof v === 'string' && v.length > 0 && v.length < 200))] : []

/** Cleans anything read from storage or a request body into a NavLayout. Never throws. */
export function sanitizeNavLayout(raw: unknown): NavLayout {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_NAV_LAYOUT, items: {} }
  const record = raw as Record<string, unknown>
  const items: Record<string, string[]> = {}
  if (record.items && typeof record.items === 'object' && !Array.isArray(record.items)) {
    for (const [label, list] of Object.entries(record.items as Record<string, unknown>).slice(0, 50)) {
      if (label.length < 200) items[label] = strings(list)
    }
  }
  return { groups: strings(record.groups), items, hidden: strings(record.hidden) }
}

export function isEmptyLayout(layout: NavLayout): boolean {
  return layout.groups.length === 0 && layout.hidden.length === 0 && Object.values(layout.items).every((list) => list.length === 0)
}

/** Stable sort by a saved order; ids not in the order keep their relative order after the listed ones. */
function orderBy<T>(list: readonly T[], idOf: (item: T) => string, order: readonly string[]): T[] {
  const rank = new Map(order.map((id, index) => [id, index]))
  return list
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const ra = rank.get(idOf(a.item))
      const rb = rank.get(idOf(b.item))
      if (ra !== undefined && rb !== undefined) return ra - rb
      if (ra !== undefined) return -1
      if (rb !== undefined) return 1
      return a.index - b.index
    })
    .map((entry) => entry.item)
}

/**
 * Keeps each sidebar sub-heading's items together. Runs follow the default order (where each section first
 * appears in `defaults`); inside a run the person's own order stands. Groups without sections are unchanged.
 * Without this a layout saved before sub-headings existed would scatter items under the wrong heading.
 */
function keepSectionsTogether<E extends LayoutEntity>(ordered: E[], defaults: readonly E[]): E[] {
  if (!defaults.some((entity) => entity.section)) return ordered
  const rank = new Map<string, number>()
  defaults.forEach((entity, index) => {
    const key = entity.section ?? ''
    if (!rank.has(key)) rank.set(key, index)
  })
  return ordered
    .map((entity, index) => ({ entity, index }))
    .sort((a, b) => (rank.get(a.entity.section ?? '') ?? 0) - (rank.get(b.entity.section ?? '') ?? 0) || a.index - b.index)
    .map((entry) => entry.entity)
}

/**
 * Applies a layout to the permitted groups. With `showHidden` false (the sidebar) hidden items and groups left
 * empty by hiding are dropped; with `showHidden` true (the editor) every item stays and is flagged.
 */
export function applyNavLayout<E extends LayoutEntity>(
  groups: readonly LayoutGroup<E>[],
  layout: NavLayout,
  showHidden: boolean,
): LayoutGroupView<E>[] {
  const hidden = new Set(layout.hidden)
  const view = groups.map((group) => ({
    label: group.label,
    entities: keepSectionsTogether(orderBy(group.entities, (entity) => entity.slug, layout.items[group.label] ?? []), group.entities).map((entity) => ({
      ...entity,
      hidden: hidden.has(entity.slug),
    })),
  }))
  const ordered = orderBy(view, (group) => group.label, layout.groups)
  if (showHidden) return ordered
  return ordered
    .map((group) => ({ ...group, entities: group.entities.filter((entity) => !entity.hidden) }))
    .filter((group) => group.entities.length > 0)
}

/** The layout that describes the groups exactly as shown (used to save after a move or a switch). */
export function layoutFromView(view: readonly LayoutGroupView[]): NavLayout {
  return {
    groups: view.map((group) => group.label),
    items: Object.fromEntries(view.map((group) => [group.label, group.entities.map((entity) => entity.slug)])),
    hidden: view.flatMap((group) => group.entities.filter((entity) => entity.hidden).map((entity) => entity.slug)),
  }
}

const swap = <T>(list: readonly T[], from: number, to: number): T[] => {
  if (to < 0 || to >= list.length || from === to) return [...list]
  const next = [...list]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved as T)
  return next
}

/** Moves a group to a new position (up/down buttons and drag). Returns the new view. */
export function moveGroup<E extends LayoutEntity>(view: readonly LayoutGroupView<E>[], label: string, to: number): LayoutGroupView<E>[] {
  const from = view.findIndex((group) => group.label === label)
  return from < 0 ? [...view] : swap(view, from, to)
}

/** Moves an item inside its group. Returns the new view. */
export function moveItem<E extends LayoutEntity>(view: readonly LayoutGroupView<E>[], groupLabel: string, slug: string, to: number): LayoutGroupView<E>[] {
  return view.map((group) => {
    if (group.label !== groupLabel) return group
    const from = group.entities.findIndex((entity) => entity.slug === slug)
    return from < 0 ? group : { ...group, entities: swap(group.entities, from, to) }
  })
}

/** Flips one item's hidden flag. */
export function toggleItem<E extends LayoutEntity>(view: readonly LayoutGroupView<E>[], slug: string): LayoutGroupView<E>[] {
  return view.map((group) => ({
    ...group,
    entities: group.entities.map((entity) => (entity.slug === slug ? { ...entity, hidden: !entity.hidden } : entity)),
  }))
}
