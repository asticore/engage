import { describe, expect, it } from 'vitest'
import { withLoadedIds } from '@/views/visualEditor/treeOps'
import type { SectionNode } from '@/lib/sectionTree'

const tree = (): SectionNode[] =>
  [
    { id: 'sec-1', blockType: 'section', columns: [{ blocks: [{ blockType: 'element', elementType: 'heading', props: {} }] }] },
    { blockType: 'element', elementType: 'text', props: {} },
  ] as unknown as SectionNode[]

describe('Visual editor ids for live editing', () => {
  it('gives two sessions that load the same saved page the same ids', () => {
    const a = withLoadedIds(tree())
    const b = withLoadedIds(tree())
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
    const heading = (a[0] as unknown as { columns: Array<{ _id: string; blocks: Array<{ _id: string }> }> }).columns[0]
    expect(heading._id).toBe('vp-sec-1-c0')
    expect(heading.blocks[0]._id).toBe('vp-sec-1-c0-0')
    expect((a[1] as unknown as { _id: string })._id).toBe('vp-1')
  })
  it('keeps an id the node already has', () => {
    const [node] = withLoadedIds([{ blockType: 'element', _id: 'kept' }] as unknown as SectionNode[])
    expect((node as unknown as { _id: string })._id).toBe('kept')
  })
})
