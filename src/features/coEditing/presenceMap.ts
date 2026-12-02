import { nodeKey } from '@/features/roles/locks'
import type { SectionNode } from '@/lib/sectionTree'
import { pathKey, type NodePath } from '@/views/visualEditor/treeOps'

import type { PublicMember } from './roomState'

const MAX_DEPTH = 40

/** The path of the block with this shared key, or null when it is not in the tree. */
export function pathForKey(blocks: SectionNode[], key: string, base: NodePath = [], depth = 0): NodePath | null {
  if (depth > MAX_DEPTH) return null
  for (let i = 0; i < blocks.length; i++) {
    if (nodeKey(blocks[i]) === key) return [...base, i]
    const columns = blocks[i].columns
    if (Array.isArray(columns)) {
      for (let c = 0; c < columns.length; c++) {
        const hit = pathForKey(columns[c].blocks || [], key, [...base, i, c], depth + 1)
        if (hit) return hit
      }
    }
  }
  return null
}

/** Other editors keyed by the path key of the block they have selected (the Navigator and canvas read this). */
export function presenceByPath(blocks: SectionNode[], others: readonly PublicMember[]): Record<string, { color: string; label: string }> {
  const out: Record<string, { color: string; label: string }> = {}
  for (const member of others) {
    if (!member.selected) continue
    const path = pathForKey(blocks, member.selected)
    if (!path) continue
    const key = pathKey(path)
    out[key] = out[key] ? { color: out[key].color, label: `${out[key].label}, ${member.label}` } : { color: member.color, label: member.label }
  }
  return out
}
