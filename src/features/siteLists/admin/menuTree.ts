import type { MenuRow } from '../sanitize'

/** A menu is a two level tree. The editor drags a flat list: each entry is a row plus its depth (0 top, 1 sub-item). */
export type FlatItem = { id: string; depth: 0 | 1; row: MenuRow }

/** Flatten the tree. Ids are positional ("0", "0-1"), so they are only stable until the next change. */
export function flattenMenu(items: MenuRow[]): FlatItem[] {
  const out: FlatItem[] = []
  items.forEach((row, i) => {
    const { children, ...rest } = row
    out.push({ id: String(i), depth: 0, row: rest })
    ;(children ?? []).forEach((child, j) => {
      const { children: _ignored, ...c } = child
      void _ignored
      out.push({ id: `${i}-${j}`, depth: 1, row: c })
    })
  })
  return out
}

/** Rebuild the tree. A sub-item with no top-level item above it becomes top-level. */
export function buildMenu(flat: Array<{ depth: 0 | 1; row: MenuRow }>): MenuRow[] {
  const out: MenuRow[] = []
  for (const { depth, row } of flat) {
    if (depth === 1 && out.length > 0) {
      const parent = out[out.length - 1]
      parent.children = [...(parent.children ?? []), row]
    } else {
      out.push({ ...row })
    }
  }
  return out
}

/** The id list of an item and the sub-items that travel with it (a top-level item takes its sub-items along). */
export function blockOf(flat: FlatItem[], id: string): FlatItem[] {
  const at = flat.findIndex((f) => f.id === id)
  if (at < 0) return []
  const block = [flat[at]]
  if (flat[at].depth === 0) for (let k = at + 1; k < flat.length && flat[k].depth === 1; k++) block.push(flat[k])
  return block
}

/**
 * Move the dragged item (with its sub-items) to the slot of the item it was dropped on, then set its depth from the
 * sideways drag: about 28px per level. A top-level item that carries sub-items cannot become a sub-item (only two
 * levels). A sub-item needs a top-level item above it.
 */
export function moveItem(items: MenuRow[], activeId: string, overId: string, deltaX: number): MenuRow[] {
  const flat = flattenMenu(items)
  const block = blockOf(flat, activeId)
  if (block.length === 0) return items
  const blockIds = new Set(block.map((b) => b.id))
  const rest = flat.filter((f) => !blockIds.has(f.id))
  const activeAt = flat.findIndex((f) => f.id === activeId)
  const overAt = flat.findIndex((f) => f.id === overId)
  if (overAt < 0) return items
  let insertAt = overId === activeId ? activeAt : rest.findIndex((f) => f.id === overId)
  if (insertAt < 0) return items // dropped on its own sub-item
  if (overId === activeId && block[0].depth === 1 && Math.round(deltaX / 28) < 0) {
    // Outdent in place: the item leaves its parent and lands after the parent's whole block.
    insertAt = activeAt
    while (insertAt < rest.length && rest[insertAt].depth === 1) insertAt++
  } else if (overAt > activeAt) {
    // Moving down: land after the target, and after its sub-items when it is a top-level item.
    let end = insertAt + 1
    if (flat[overAt].depth === 0) while (end < rest.length && rest[end].depth === 1) end++
    insertAt = end
  }
  const wantDepth = Math.round(deltaX / 28)
  const base = block[0].depth
  let depth: 0 | 1 = Math.max(0, Math.min(1, base + wantDepth)) as 0 | 1
  if (block.length > 1) depth = 0
  const above = rest.slice(0, insertAt)
  if (depth === 1 && !above.some((f) => f.depth === 0)) depth = 0
  const moved = block.map((b, k) => ({ depth: (k === 0 ? depth : 1) as 0 | 1, row: b.row }))
  return buildMenu([...above, ...moved, ...rest.slice(insertAt)].map((f) => ({ depth: f.depth, row: f.row })))
}

/** Insert new rows after the item dropped on (or at the end). They take that item's depth. */
export function insertRows(items: MenuRow[], rows: MenuRow[], afterId: string | null): MenuRow[] {
  const flat = flattenMenu(items)
  if (afterId === null) return buildMenu([...flat, ...rows.map((row) => ({ depth: 0 as const, row }))])
  const at = flat.findIndex((f) => f.id === afterId)
  if (at < 0) return buildMenu([...flat, ...rows.map((row) => ({ depth: 0 as const, row }))])
  let end = at + 1
  if (flat[at].depth === 0) while (end < flat.length && flat[end].depth === 1) end++
  const depth = flat[at].depth
  return buildMenu([...flat.slice(0, end), ...rows.map((row) => ({ depth, row })), ...flat.slice(end)])
}
