/**
 * Immutable operations over the visual editor's nested block tree.
 *
 * A path addresses any node at any depth:
 *   [2]           -> top-level block 2
 *   [2, 0, 1]     -> block 2 -> column 0 -> child block 1
 *   [2, 0, 1, 3]  -> ...that child's column 3   (even length = a column)
 *
 * Odd-length paths point at a block, even-length paths at a column. Keeping the
 * addressing this uniform is what lets one set of handlers (select, move,
 * delete, duplicate, insert) work at every nesting level instead of needing a
 * special case per depth.
 */

import type { SectionColumn, SectionNode } from '@/lib/sectionTree'

export type NodePath = number[]

export const pathKey = (path: NodePath): string => path.join('.')

const isColumnPath = (path: NodePath): boolean => path.length > 0 && path.length % 2 === 0

/** Reads the node at a block path, or undefined if the path no longer resolves. */
export function getNode(blocks: SectionNode[], path: NodePath): SectionNode | undefined {
  if (path.length === 0 || path.length % 2 === 0) return undefined

  let node: SectionNode | undefined = blocks[path[0]]
  for (let i = 1; i < path.length && node; i += 2) {
    const column = node.columns?.[path[i]]
    node = column?.blocks?.[path[i + 1]]
  }
  return node
}

/**
 * Returns a new tree with the block at `path` replaced by `updater`'s result.
 * Returning `null` from the updater deletes the node.
 */
export function updateNode(
  blocks: SectionNode[],
  path: NodePath,
  updater: (node: SectionNode) => SectionNode | null,
): SectionNode[] {
  if (path.length === 0) return blocks

  const [index, ...rest] = path
  const target = blocks[index]
  if (!target) return blocks

  if (rest.length === 0) {
    const next = updater(target)
    if (next === null) return blocks.filter((_, i) => i !== index)
    return blocks.map((block, i) => (i === index ? next : block))
  }

  const [columnIndex, ...deeper] = rest
  const columns = target.columns || []
  const column = columns[columnIndex]
  if (!column) return blocks

  const updatedColumn: SectionColumn = {
    ...column,
    blocks: updateNode(column.blocks || [], deeper, updater),
  }

  return blocks.map((block, i) =>
    i === index
      ? { ...block, columns: columns.map((c, ci) => (ci === columnIndex ? updatedColumn : c)) }
      : block,
  )
}

/** Returns a new tree with `column` at an even-length path replaced. */
function updateColumn(
  blocks: SectionNode[],
  path: NodePath,
  updater: (column: SectionColumn) => SectionColumn,
): SectionNode[] {
  if (!isColumnPath(path)) return blocks
  const ownerPath = path.slice(0, -1)
  const columnIndex = path[path.length - 1]

  return updateNode(blocks, ownerPath, (node) => {
    const columns = node.columns || []
    if (!columns[columnIndex]) return node
    return { ...node, columns: columns.map((c, i) => (i === columnIndex ? updater(c) : c)) }
  })
}

/** Inserts `node` into the list containing `path`, at position `at`. */
export function insertNode(
  blocks: SectionNode[],
  containerPath: NodePath,
  at: number,
  node: SectionNode,
): SectionNode[] {
  // Empty container path = the top-level block list.
  if (containerPath.length === 0) {
    const next = [...blocks]
    next.splice(Math.min(at, next.length), 0, node)
    return next
  }

  return updateColumn(blocks, containerPath, (column) => {
    const list = [...(column.blocks || [])]
    list.splice(Math.min(at, list.length), 0, node)
    return { ...column, blocks: list }
  })
}

/** Inserts several nodes at once (a template preset), preserving their order. */
export function insertNodes(
  blocks: SectionNode[],
  containerPath: NodePath,
  at: number,
  nodes: SectionNode[],
): SectionNode[] {
  if (containerPath.length === 0) {
    const next = [...blocks]
    next.splice(Math.min(at, next.length), 0, ...nodes)
    return next
  }

  return updateColumn(blocks, containerPath, (column) => {
    const list = [...(column.blocks || [])]
    list.splice(Math.min(at, list.length), 0, ...nodes)
    return { ...column, blocks: list }
  })
}

/** Moves a block within its own list. Cross-container drags are not supported. */
export function reorderWithin(
  blocks: SectionNode[],
  containerPath: NodePath,
  from: number,
  to: number,
): SectionNode[] {
  const move = (list: SectionNode[]): SectionNode[] => {
    if (from < 0 || to < 0 || from >= list.length || to >= list.length || from === to) return list
    const next = [...list]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    return next
  }

  if (containerPath.length === 0) return move(blocks)
  return updateColumn(blocks, containerPath, (column) => ({ ...column, blocks: move(column.blocks || []) }))
}

/** The block list for a container path ([] = the page, otherwise a column path), or undefined if it no longer resolves. */
export function getList(blocks: SectionNode[], containerPath: NodePath): SectionNode[] | undefined {
  if (containerPath.length === 0) return blocks
  if (!isColumnPath(containerPath)) return undefined
  const owner = getNode(blocks, containerPath.slice(0, -1))
  const column = owner?.columns?.[containerPath[containerPath.length - 1]]
  return column ? column.blocks || [] : undefined
}

type MovePlan = { container: NodePath; index: number }

/**
 * Where a move lands once the node has been taken out of its old spot, or null when the move is
 * refused (bad paths, into itself or a descendant) or changes nothing. `toIndex` is a slot
 * position in the target list as it is BEFORE the move (the same numbers the canvas insert slots use).
 */
function planMove(blocks: SectionNode[], fromPath: NodePath, toContainerPath: NodePath, toIndex: number): MovePlan | null {
  if (fromPath.length === 0 || fromPath.length % 2 === 0) return null
  if (toContainerPath.length % 2 !== 0) return null
  if (!getNode(blocks, fromPath)) return null
  // A node cannot be dropped inside itself: its own column paths start with its path.
  if (toContainerPath.length >= fromPath.length && fromPath.every((v, i) => toContainerPath[i] === v)) return null

  const fromContainer = fromPath.slice(0, -1)
  const k = fromPath[fromPath.length - 1]
  let container = toContainerPath
  let index = toIndex

  const same = fromContainer.length === toContainerPath.length && fromContainer.every((v, i) => toContainerPath[i] === v)
  if (same) {
    if (index > k) index -= 1
  } else if (
    toContainerPath.length > fromContainer.length &&
    fromContainer.every((v, i) => toContainerPath[i] === v) &&
    toContainerPath[fromContainer.length] > k
  ) {
    // The old list loses an entry in front of the target branch, so its index shifts down by one.
    container = toContainerPath.map((v, i) => (i === fromContainer.length ? v - 1 : v))
  }

  const remaining = getList(updateNode(blocks, fromPath, () => null), container)
  if (!remaining) return null
  index = Math.max(0, Math.min(index, remaining.length))
  if (same && index === k) return null
  return { container, index }
}

/**
 * Moves the block at `fromPath` into the list `toContainerPath` at slot `toIndex` (numbered as
 * before the move). Works within one list, between columns and across nesting levels. Returns
 * `blocks` unchanged when refused (into itself/a descendant, unresolved path) or a no-op.
 */
export function moveNode(
  blocks: SectionNode[],
  fromPath: NodePath,
  toContainerPath: NodePath,
  toIndex: number,
): SectionNode[] {
  const plan = planMove(blocks, fromPath, toContainerPath, toIndex)
  const node = getNode(blocks, fromPath)
  if (!plan || !node) return blocks
  return insertNode(updateNode(blocks, fromPath, () => null), plan.container, plan.index, node)
}

/** Where the block ends up after moveNode with the same arguments, or null if that move does nothing. */
export function movedNodePath(
  blocks: SectionNode[],
  fromPath: NodePath,
  toContainerPath: NodePath,
  toIndex: number,
): NodePath | null {
  const plan = planMove(blocks, fromPath, toContainerPath, toIndex)
  return plan ? [...plan.container, plan.index] : null
}

/** Path of the list a block lives in, and its index within that list. */
export function splitPath(path: NodePath): { containerPath: NodePath; index: number } {
  return { containerPath: path.slice(0, -1), index: path[path.length - 1] }
}

/** Deep-clones a node, giving it and every descendant fresh ids. */
export function cloneNode(node: SectionNode, makeId: () => string): SectionNode {
  const clone: SectionNode = { ...node, _id: makeId() }
  if (Array.isArray(node.columns)) {
    clone.columns = node.columns.map((column) => ({
      ...column,
      _id: makeId(),
      blocks: (column.blocks || []).map((child) => cloneNode(child, makeId)),
    }))
  }
  return clone
}

/**
 * Strips editor-only ids before the tree is written back to the CMS. A nested node whose id is in
 * `keep` (it carries a section lock) keeps it: that id is the lock's saved identity.
 */
export function stripEditorIds(nodes: SectionNode[], keep?: ReadonlySet<string>, nested = false): SectionNode[] {
  return nodes.map((node) => {
    const { _id: ownId, ...rest } = node as SectionNode & { _id?: string }
    const cleaned: SectionNode = { ...rest }
    if (nested && keep && typeof ownId === 'string' && keep.has(ownId)) cleaned._id = ownId
    if (Array.isArray(node.columns)) {
      cleaned.columns = node.columns.map((column) => {
        const { _id: _ignoredColumnId, ...restColumn } = column as SectionColumn & { _id?: string }
        return { ...restColumn, blocks: stripEditorIds(column.blocks || [], keep, true) }
      })
    }
    return cleaned
  })
}

/* ------------------------------------------------------------------ */
/* CSS ids (design.anchorId) must stay unique on the page              */
/* ------------------------------------------------------------------ */

const anchorOf = (design: unknown): string | null => {
  const id = (design as { anchorId?: unknown } | undefined)?.anchorId
  return typeof id === 'string' && id ? id : null
}

/** Every anchor id used by a block or column, nested ones included. */
function collectAnchorIds(nodes: SectionNode[], into: Set<string>): void {
  for (const node of nodes) {
    const own = anchorOf(node.design)
    if (own) into.add(own)
    for (const column of Array.isArray(node.columns) ? node.columns : []) {
      const colAnchor = anchorOf(column.design)
      if (colAnchor) into.add(colAnchor)
      collectAnchorIds(column.blocks ?? [], into)
    }
  }
}

/** Returns `id` if free, otherwise the first free `id-2`, `id-3`, ... (kept within the 64-char id limit). Marks it taken. */
function claimAnchorId(id: string, taken: Set<string>): string {
  if (!taken.has(id)) {
    taken.add(id)
    return id
  }
  for (let n = 2; ; n += 1) {
    const suffix = `-${n}`
    const candidate = `${id.slice(0, 64 - suffix.length)}${suffix}`
    if (!taken.has(candidate)) {
      taken.add(candidate)
      return candidate
    }
  }
}

function claimDesignAnchor<T extends { design?: unknown }>(item: T, taken: Set<string>): T {
  const id = anchorOf(item.design)
  if (!id) return item
  const next = claimAnchorId(id, taken)
  return next === id ? item : { ...item, design: { ...(item.design as object), anchorId: next } }
}

function renameIncomingAnchors(nodes: SectionNode[], taken: Set<string>): SectionNode[] {
  return nodes.map((node) => {
    let next = claimDesignAnchor(node, taken)
    if (Array.isArray(node.columns)) {
      next = {
        ...next,
        columns: node.columns.map((column) => {
          const claimed = claimDesignAnchor(column, taken)
          return column.blocks ? { ...claimed, blocks: renameIncomingAnchors(column.blocks, taken) } : claimed
        }),
      }
    }
    return next
  })
}

/**
 * Gives incoming blocks (a duplicate, a paste, a template) CSS ids that do not clash with the page
 * or with each other: the first copy keeps its id, later clashes become `id-2`, `id-3`, ...
 * `existing` is the current page tree. Pure: returns new objects and never mutates its input.
 */
export function uniquifyAnchors(existing: SectionNode[], incoming: SectionNode[]): SectionNode[] {
  const taken = new Set<string>()
  collectAnchorIds(existing, taken)
  return renameIncomingAnchors(incoming, taken)
}

/**
 * Gives every node in a loaded tree a client id for selection, locks and live editing. The id comes from the node's
 * place in the saved tree (under its section's saved id), so two people who open the same saved page get the same ids
 * and each other's live edits land on the right element. A random id here meant edits inside sections never synced.
 */
export function withLoadedIds(nodes: SectionNode[], path = 'vp'): SectionNode[] {
  return nodes.map((node, index) => {
    const savedId = (node as { id?: unknown }).id
    const base = typeof savedId === 'string' || typeof savedId === 'number' ? `vp-${String(savedId)}` : `${path}-${index}`
    const next: SectionNode = { ...node, _id: node._id || base }
    if (node.blockType === 'section' && Array.isArray(node.columns)) {
      next.columns = node.columns.map((column, columnIndex) => ({
        ...column,
        _id: column._id || `${base}-c${columnIndex}`,
        blocks: withLoadedIds(column.blocks || [], `${base}-c${columnIndex}`),
      }))
    }
    return next
  })
}

/**
 * Copies the permanent ids the server assigned on save onto top-level blocks that were new when they were sent.
 * A new top-level block gets its permanent `id` from the server on its first save. Without adopting it here the
 * Lock panel keeps saying "Save the page once" until a reload. `sent` is the tree that was saved and `saved` is the
 * same-length list the server returned. Only blocks with no id yet, matched by position and blockType, get one, and
 * any edits made while the save was in flight are kept. Pure: returns `current` itself when nothing changes.
 */
export function adoptSavedIds(current: SectionNode[], sent: SectionNode[], saved: unknown): SectionNode[] {
  if (!Array.isArray(saved) || saved.length !== sent.length) return current

  const adopted = new Map<string, string | number>()
  sent.forEach((node, i) => {
    const hasId = typeof node.id === 'string' || typeof node.id === 'number'
    const savedNode = saved[i] as { id?: unknown; blockType?: unknown } | null
    if (hasId || typeof node._id !== 'string' || !savedNode || typeof savedNode !== 'object') return
    const savedId = savedNode.id
    if ((typeof savedId !== 'string' && typeof savedId !== 'number') || savedNode.blockType !== node.blockType) return
    adopted.set(node._id, savedId)
  })
  if (adopted.size === 0) return current

  let changed = false
  const next = current.map((node) => {
    const id = node._id ? adopted.get(node._id) : undefined
    const hasId = typeof node.id === 'string' || typeof node.id === 'number'
    if (id === undefined || hasId) return node
    changed = true
    return { ...node, id }
  })
  return changed ? next : current
}
