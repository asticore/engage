import { getElementDef } from '@/lib/elements/registry'
import { describe, expect, it } from 'vitest'
import { examplePresetCards, examplePresetNode, filterExamplePresetCards } from '@/views/visualEditor/libraryExamplePresets'

describe('example presets', () => {
  it('builds every card', () => {
    for (const c of examplePresetCards()) expect(examplePresetNode(c.id)?.blockType).toBe('section')
    expect(examplePresetNode('nope')).toBeNull()
  })
  it('blog sidebar uses the categories and tags element', () => {
    const node = examplePresetNode('blog-sidebar') as { columns: { blocks: { elementType?: string }[] }[] }
    expect(node.columns[0].blocks.filter((b) => b.elementType === 'taxonomy-list')).toHaveLength(2)
  })
  it('has the common examples and no unknown element types', () => {
    const ids = examplePresetCards().map((c) => c.id)
    for (const id of ['pricing-comparison', 'schedule', 'leaderboard', 'team', 'faq', 'feature-grid', 'testimonials', 'stats-row']) expect(ids).toContain(id)
    const walk = (n: unknown, out: string[]): string[] => {
      if (Array.isArray(n)) n.forEach((x) => walk(x, out))
      else if (n && typeof n === 'object') {
        const o = n as { elementType?: string; columns?: unknown; blocks?: unknown }
        if (o.elementType) out.push(o.elementType)
        walk(o.columns, out); walk(o.blocks, out)
      }
      return out
    }
    for (const id of ids) for (const t of walk(examplePresetNode(id), []).filter((x) => x !== 'text')) expect(getElementDef(t), `${id}:${t}`).toBeTruthy()
  })
  it('filters by label', () => {
    expect(filterExamplePresetCards(examplePresetCards(), 'ticket').map((c) => c.id)).toEqual(['ticket-card'])
  })
})
