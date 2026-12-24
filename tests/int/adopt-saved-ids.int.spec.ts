import { describe, expect, it } from 'vitest'
import type { SectionNode } from '@/lib/sectionTree'
import { adoptSavedIds } from '@/views/visualEditor/treeOps'

const block = (blockType: string, _id: string, extra: Record<string, unknown> = {}): SectionNode => ({ blockType, _id, ...extra }) as SectionNode

describe('adoptSavedIds', () => {
  it('copies the server ids onto new top-level blocks', () => {
    const sent = [block('section', 'a'), block('section', 'b')]
    const saved = [{ blockType: 'section', id: 11 }, { blockType: 'section', id: 'b-22' }]
    const current = [block('section', 'a'), block('section', 'b')]
    const next = adoptSavedIds(current, sent, saved)
    expect(next.map((n) => n.id)).toEqual([11, 'b-22'])
    expect(next[0]._id).toBe('a')
    expect(current[0].id).toBeUndefined()
  })

  it('keeps edits made while the save was in flight', () => {
    const sent = [block('section', 'a')]
    const saved = [{ blockType: 'section', id: 5 }]
    const current = [block('section', 'a', { title: 'Edited meanwhile' }), block('section', 'new')]
    const next = adoptSavedIds(current, sent, saved)
    expect(next[0]).toMatchObject({ id: 5, title: 'Edited meanwhile' })
    expect(next[1].id).toBeUndefined()
  })

  it('ignores a saved list of a different length', () => {
    const current = [block('section', 'a')]
    expect(adoptSavedIds(current, [block('section', 'a')], [])).toBe(current)
    expect(adoptSavedIds(current, [block('section', 'a')], undefined)).toBe(current)
  })

  it('ignores a block whose blockType changed', () => {
    const current = [block('section', 'a')]
    expect(adoptSavedIds(current, [block('section', 'a')], [{ blockType: 'richText', id: 9 }])).toBe(current)
  })

  it('does not overwrite a block that already has an id', () => {
    const sent = [block('section', 'a', { id: 3 })]
    const current = [block('section', 'a', { id: 3 })]
    expect(adoptSavedIds(current, sent, [{ blockType: 'section', id: 99 }])).toBe(current)
  })

  it('returns the same reference when there is nothing to adopt', () => {
    const current = [block('section', 'a')]
    expect(adoptSavedIds(current, [block('section', 'a')], [{ blockType: 'section' }])).toBe(current)
    expect(adoptSavedIds(current, [block('section', 'a')], null)).toBe(current)
  })
})
