import { createContext, useContext } from 'react'

import { readFlatDesign } from '@/lib/design/upgrade'
import type { SectionNode } from '@/lib/sectionTree'

/** The anchors (Anchor ID in an element's settings) set on this page, offered as Interaction targets. */
export const PageAnchorsCtx = createContext<string[]>([])
export const usePageAnchors = (): string[] => useContext(PageAnchorsCtx)

/** Every anchor id in the tree (blocks and columns), in page order, without repeats. */
export function collectAnchors(nodes: SectionNode[]): string[] {
  const out: string[] = []
  const add = (design: unknown) => {
    const id = readFlatDesign(design).anchorId
    if (typeof id === 'string' && id && !out.includes(id)) out.push(id)
  }
  const walk = (list: SectionNode[]) => {
    for (const node of list) {
      add(node.design)
      for (const column of Array.isArray(node.columns) ? node.columns : []) {
        add(column.design)
        walk(column.blocks || [])
      }
    }
  }
  walk(nodes)
  return out
}
