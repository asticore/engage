import { describe, expect, it } from 'vitest'
import { libraryCards } from '@/views/visualEditor/blockSchemas'
import { elementIconName } from '@/views/visualEditor/elementIcons'

describe('element tile icons', () => {
  it('gives every library card an SVG icon name', () => {
    const cards = [...libraryCards({}), ...libraryCards({ formMode: true })]
    for (const card of cards) expect(elementIconName(card.slug, card.category)).toMatch(/^[a-z]+$/)
  })

  it('matches common elements by slug', () => {
    expect(elementIconName('section', 'layout')).toBe('section')
    expect(elementIconName('element:divider')).toBe('divider')
    expect(elementIconName('element:timeline')).toBe('timeline')
    expect(elementIconName('element:qr-code')).toBe('qr')
    expect(elementIconName('element:coupon-code')).toBe('tag')
    expect(elementIconName('element:ff-text')).toBe('input')
    expect(elementIconName('element:login-form')).toBe('lock')
    expect(elementIconName('element:something-new', 'el:commerce')).toBe('cart')
  })
})
