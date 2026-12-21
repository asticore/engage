import { describe, expect, it } from 'vitest'

import { columnHasFit, isFitBlock } from '@/lib/fitBlocks'

describe('fit to content blocks', () => {
  it('knows a block set to fit, and a column that holds one', () => {
    const fit = { design: { selfWidth: 'auto' } }
    expect(isFitBlock(fit.design)).toBe(true)
    expect(isFitBlock({ selfWidth: 'auto', selfAlign: 'center' })).toBe(false)
    expect(isFitBlock({ selfWidth: 'full' })).toBe(false)
    expect(columnHasFit([{ design: {} }, fit])).toBe(true)
    expect(columnHasFit([{ design: {} }])).toBe(false)
    expect(columnHasFit(undefined)).toBe(false)
  })
})
