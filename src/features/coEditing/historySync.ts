import type { SectionNode } from '@/lib/sectionTree'
import type { History } from '@/views/visualEditor/history'

import { applyBlockOps, type BlockOp } from './blockSync'

/**
 * Carries a collaborator's edits into the undo and redo snapshots, so that undoing your own step does not
 * also undo their work. Returns the same object when nothing changed.
 */
export function applyOpsToHistory(history: History, ops: BlockOp[]): History {
  if (!ops.length) return history
  const map = (blocks: SectionNode[]): SectionNode[] => applyBlockOps(blocks, ops)
  return {
    ...history,
    past: history.past.map((s) => ({ ...s, blocks: map(s.blocks) })),
    future: history.future.map((s) => ({ ...s, blocks: map(s.blocks) })),
  }
}
