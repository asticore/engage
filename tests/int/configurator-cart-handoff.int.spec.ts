// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { addOnSummary, choicePrices, normaliseAddOnDefs, parseAddOnInputs, priceAddOns, splitChoices } from '@/features/ecommerce/lib/addOns'
import { configuratorAddOns, selectionOf } from '@/features/ecommerce/lib/configuratorHandoff'
import { parseConfigurator, productIdOf } from '@/components/blocks/elements/ThreeDElements'

const defs = normaliseAddOnDefs([
  { id: 'a1', label: 'Colour', inputType: 'select', choices: 'Black | White' },
  { id: 'a2', label: 'Case', inputType: 'select', choices: 'None | Armour = 15 | Gold = 24.5' },
])
const groups = parseConfigurator('Colour | Black | /media/black.png | 0\nColour | White | /media/white.png | 0\nCase | None | | 0\nCase | Armour | /media/armour.png | 15')

describe('drop-down choices with a price', () => {
  it('strips the price from the name and reads it in cents', () => {
    expect(splitChoices('None | Armour = 15 | Gold = 24.5')).toEqual(['None', 'Armour', 'Gold'])
    expect(choicePrices('None | Armour = 15 | Gold = 24.5')).toEqual({ Armour: 1500, Gold: 2450 })
    expect(choicePrices('A = -5 | B = x')).toEqual({})
  })
})

describe('configurator cart hand-off', () => {
  it('sends each group as a labelled add-on answer with the option picture', () => {
    expect(configuratorAddOns(groups, [1, 1])).toEqual([
      { id: 'label:Colour', value: 'White', image: '/media/white.png' },
      { id: 'label:Case', value: 'Armour', image: '/media/armour.png' },
    ])
    expect(selectionOf(groups, [0, 1])).toEqual({ Colour: 'Black', Case: 'Armour' })
  })
  it('a configured product adds a line with the notes, the picture and the price from the product', () => {
    const priced = priceAddOns(defs, configuratorAddOns(groups, [1, 1]))
    expect(priced.ok).toBe(true)
    expect(priced.cents).toBe(1500)
    expect(addOnSummary(priced.choices)).toBe('Colour: White; Case: Armour')
    expect(priced.choices[1]).toMatchObject({ cents: 1500, image: '/media/armour.png' })
  })
  it('the browser cannot set the price or use a choice the product does not list', () => {
    expect(priceAddOns(defs, [{ id: 'label:Case', value: 'Armour' }, { id: 'label:Colour', value: 'Black' }]).cents).toBe(1500)
    expect(priceAddOns(defs, [{ id: 'label:Case', value: 'Diamond' }]).ok).toBe(false)
    expect(priceAddOns(defs, [{ id: 'label:Sky', value: 'x' }]).ok).toBe(false)
  })
  it('keeps only a safe picture address', () => {
    const inputs = parseAddOnInputs([
      { id: 'label:Case', value: 'Armour', image: 'javascript:alert(1)' },
      { id: 'label:Colour', value: 'Black', image: 'http://insecure.example/a.png' },
    ])
    expect(inputs.every((i) => i.image === undefined)).toBe(true)
    expect(parseAddOnInputs([{ id: 'label:Case', value: 'Armour', image: 'https://cdn.example/a.png' }])[0]?.image).toBe('https://cdn.example/a.png')
  })
  it('reads the product from the element', () => {
    expect(productIdOf(7)).toBe(7)
    expect(productIdOf('12')).toBe(12)
    expect(productIdOf({ id: 3 })).toBe(3)
    expect(productIdOf('x')).toBeNull()
    expect(productIdOf(undefined)).toBeNull()
  })
})
