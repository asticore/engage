import { describe, expect, it } from 'vitest'

import { collectAnchors } from '@/views/visualEditor/interactionTargets'
import type { SectionNode } from '@/lib/sectionTree'

// A Loop element stores `columns: 3` (a number). Tree walkers must not treat it as a column list.
describe('Loop element with a numeric columns setting', () => {
  it('collectAnchors does not throw', () => {
    const nodes = [{ blockType: 'loop', source: 'products', limit: 6, columns: 3 }] as unknown as SectionNode[]
    expect(collectAnchors(nodes)).toEqual([])
  })
})
