import { asBlockStyle } from '@/lib/blockStyle'

/** A block set to "Fit to content" (as wide as what is in it, so it can sit beside others). */
export const isFitBlock = (design: unknown): boolean => {
  const d = asBlockStyle(design)
  return d.selfWidth === 'auto' && !d.selfAlign
}

/** True when any block in the column is fit to content: the column then lets its blocks flow in a wrapping row. */
export const columnHasFit = (blocks: ReadonlyArray<{ design?: unknown }> | undefined): boolean => (blocks ?? []).some((node) => isFitBlock(node.design))
