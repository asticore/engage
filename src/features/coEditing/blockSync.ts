/**
 * Live block sync (pure). Turns one editor's change to the block tree into small ops, and applies ops from
 * other editors to the local tree.
 *
 * Blocks are matched by a shared key (the saved block `id`, else the editor `_id`). Different blocks and
 * different fields merge; the same field edited by two people is last write wins (the later op in the room
 * log is applied last). A section whose column structure changes is replaced as a whole field. Everything is
 * defensive: an op that points at a block that is gone is skipped, never thrown.
 */

import { nodeKey } from '@/features/roles/locks'
import type { SectionNode } from '@/lib/sectionTree'

type Json = unknown
type Column = { _id?: string; blocks?: SectionNode[]; [key: string]: Json }

export type BlockOp =
  | { t: 'set'; key: string; field: string; value?: Json; del?: true }
  | { t: 'setCol'; key: string; col: number; field: string; value?: Json; del?: true }
  | { t: 'insert'; parent: string | null; col: number; after: string | null; node: SectionNode }
  | { t: 'remove'; key: string }
  | { t: 'move'; key: string; parent: string | null; col: number; after: string | null }
  | { t: 'order'; parent: string | null; col: number; keys: string[] }

type Slot = { node: SectionNode; parent: string | null; col: number; after: string | null }

const COLUMNS_FIELD = 'columns'
const MAX_DEPTH = 40

const keyOf = (node: SectionNode): string | undefined => nodeKey(node)
const same = (a: Json, b: Json): boolean => JSON.stringify(a) === JSON.stringify(b)

/** Strips editor-only ids that differ per browser from a value used for comparison. */
function comparable(value: Json): string {
  return JSON.stringify(value, (k, v) => (k === '_id' ? undefined : v))
}

function collect(list: SectionNode[], parent: string | null, col: number, into: Map<string, Slot>, depth = 0): void {
  if (depth > MAX_DEPTH || !Array.isArray(list)) return
  let after: string | null = null
  for (const node of list) {
    const key = keyOf(node)
    if (key) {
      into.set(key, { node, parent, col, after })
      after = key
    }
    if (key && Array.isArray(node.columns)) {
      node.columns.forEach((c, i) => collect((c as Column).blocks || [], key, i, into, depth + 1))
    }
  }
}

function slots(blocks: SectionNode[]): Map<string, Slot> {
  const out = new Map<string, Slot>()
  collect(blocks, null, 0, out)
  return out
}

function containerOrder(map: Map<string, Slot>): Map<string, string[]> {
  const out = new Map<string, string[]>()
  for (const [key, slot] of map) {
    const id = `${slot.parent ?? ''}|${slot.col}`
    const list = out.get(id) ?? []
    list.push(key)
    out.set(id, list)
  }
  return out
}

function ownFields(node: SectionNode): Record<string, Json> {
  const { columns: _columns, ...rest } = node as Record<string, Json>
  return rest
}

function columnFields(column: Column): Record<string, Json> {
  const { blocks: _blocks, ...rest } = column
  return rest
}

/** The ops that turn `prev` into `next`. Empty when nothing a collaborator needs changed. */
export function diffBlocks(prev: SectionNode[], next: SectionNode[]): BlockOp[] {
  const a = slots(prev)
  const b = slots(next)
  const ops: BlockOp[] = []

  // Removed: only the topmost removed node (its children go with it).
  for (const [key, slot] of a) {
    if (b.has(key)) continue
    if (slot.parent && !b.has(slot.parent) && a.has(slot.parent)) continue
    ops.push({ t: 'remove', key })
  }

  // Added: only the topmost added node, carried with its whole subtree.
  for (const [key, slot] of b) {
    if (a.has(key)) continue
    if (slot.parent && !a.has(slot.parent) && b.has(slot.parent)) continue
    ops.push({ t: 'insert', parent: slot.parent, col: slot.col, after: slot.after, node: slot.node })
  }

  // Changed in place.
  for (const [key, slotB] of b) {
    const slotA = a.get(key)
    if (!slotA) continue
    const fa = ownFields(slotA.node)
    const fb = ownFields(slotB.node)
    for (const field of new Set([...Object.keys(fa), ...Object.keys(fb)])) {
      if (field === '_id') continue
      if (!(field in fb)) ops.push({ t: 'set', key, field, del: true })
      else if (comparable(fa[field]) !== comparable(fb[field])) ops.push({ t: 'set', key, field, value: fb[field] })
    }
    const ca = (slotA.node.columns ?? []) as Column[]
    const cb = (slotB.node.columns ?? []) as Column[]
    if (ca.length !== cb.length) {
      if (Array.isArray(slotB.node.columns)) ops.push({ t: 'set', key, field: COLUMNS_FIELD, value: slotB.node.columns })
      else ops.push({ t: 'set', key, field: COLUMNS_FIELD, del: true })
    } else {
      cb.forEach((column, i) => {
        const x = columnFields(ca[i])
        const y = columnFields(column)
        for (const field of new Set([...Object.keys(x), ...Object.keys(y)])) {
          if (field === '_id') continue
          if (!(field in y)) ops.push({ t: 'setCol', key, col: i, field, del: true })
          else if (comparable(x[field]) !== comparable(y[field])) ops.push({ t: 'setCol', key, col: i, field, value: y[field] })
        }
      })
    }
    // Moved to another container.
    if (slotA.parent !== slotB.parent || slotA.col !== slotB.col) {
      ops.push({ t: 'move', key, parent: slotB.parent, col: slotB.col, after: slotB.after })
    }
  }

  // Reordered inside a container that kept the same members.
  const oa = containerOrder(a)
  const ob = containerOrder(b)
  for (const [id, keys] of ob) {
    const before = (oa.get(id) ?? []).filter((k) => keys.includes(k))
    const now = keys.filter((k) => before.includes(k))
    if (before.length > 1 && !same(before, now)) {
      const [parent, col] = id.split('|')
      ops.push({ t: 'order', parent: parent || null, col: Number(col), keys })
    }
  }
  return ops
}

/* ---------------------------------------------------------------- apply */

function cloneTree(blocks: SectionNode[]): SectionNode[] {
  return JSON.parse(JSON.stringify(blocks)) as SectionNode[]
}

function findNode(list: SectionNode[], key: string, depth = 0): { list: SectionNode[]; index: number } | null {
  if (depth > MAX_DEPTH) return null
  for (let i = 0; i < list.length; i++) {
    if (keyOf(list[i]) === key) return { list, index: i }
    const cols = list[i].columns
    if (Array.isArray(cols)) {
      for (const c of cols as Column[]) {
        const hit = findNode(c.blocks || [], key, depth + 1)
        if (hit) return hit
      }
    }
  }
  return null
}

function containerList(root: SectionNode[], parent: string | null, col: number): SectionNode[] | null {
  if (parent === null) return root
  const hit = findNode(root, parent)
  if (!hit) return null
  const columns = hit.list[hit.index].columns as Column[] | undefined
  if (!Array.isArray(columns) || !columns[col]) return null
  if (!Array.isArray(columns[col].blocks)) columns[col].blocks = []
  return columns[col].blocks as SectionNode[]
}

function placeAfter(list: SectionNode[], node: SectionNode, after: string | null): void {
  if (after === null) {
    list.unshift(node)
    return
  }
  const at = list.findIndex((n) => keyOf(n) === after)
  if (at < 0) list.push(node)
  else list.splice(at + 1, 0, node)
}

/** Applies ops from other editors. Returns the same array when nothing changed. */
export function applyBlockOps(blocks: SectionNode[], ops: BlockOp[]): SectionNode[] {
  if (!ops.length) return blocks
  const root = cloneTree(blocks)
  let changed = false
  for (const op of ops) {
    try {
      if (op.t === 'set') {
        const hit = findNode(root, op.key)
        if (!hit) continue
        const node = hit.list[hit.index] as Record<string, Json>
        if (op.del) delete node[op.field]
        else node[op.field] = op.value
        changed = true
      } else if (op.t === 'setCol') {
        const hit = findNode(root, op.key)
        const column = hit && ((hit.list[hit.index].columns as Column[] | undefined) ?? [])[op.col]
        if (!column) continue
        if (op.del) delete column[op.field]
        else column[op.field] = op.value
        changed = true
      } else if (op.t === 'insert') {
        const node = op.node
        const key = keyOf(node)
        if (key && findNode(root, key)) continue
        const list = containerList(root, op.parent, op.col)
        if (!list) continue
        placeAfter(list, JSON.parse(JSON.stringify(node)) as SectionNode, op.after)
        changed = true
      } else if (op.t === 'remove') {
        const hit = findNode(root, op.key)
        if (!hit) continue
        hit.list.splice(hit.index, 1)
        changed = true
      } else if (op.t === 'move') {
        const hit = findNode(root, op.key)
        if (!hit) continue
        const [node] = hit.list.splice(hit.index, 1)
        const list = containerList(root, op.parent, op.col)
        if (!list) {
          hit.list.splice(hit.index, 0, node)
          continue
        }
        placeAfter(list, node, op.after)
        changed = true
      } else if (op.t === 'order') {
        const list = containerList(root, op.parent, op.col)
        if (!list) continue
        const rank = new Map(op.keys.map((k, i) => [k, i]))
        const keyed = list.filter((n) => rank.has(keyOf(n) as string))
        keyed.sort((x, y) => (rank.get(keyOf(x) as string) as number) - (rank.get(keyOf(y) as string) as number))
        let i = 0
        const next = list.map((n) => (rank.has(keyOf(n) as string) ? keyed[i++] : n))
        if (!next.every((n, j) => n === list[j])) {
          list.splice(0, list.length, ...next)
          changed = true
        }
      }
    } catch {
      // A damaged op is skipped.
    }
  }
  return changed ? root : blocks
}
