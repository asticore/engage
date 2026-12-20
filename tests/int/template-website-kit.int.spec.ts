import { describe, expect, it } from 'vitest'

import { mapTemplateTokens } from '@/features/templateLibraries/themeMap'
import { colourSwaps, parseKit, parseSchemes, recolourTree, schemeHexMap, themeColoursFor } from '@/features/templateLibraries/website'

const styles = JSON.stringify({
  styles: [
    { id: 'shine-light', label: 'Shine Light', theme: 'light', colors: { primary: '#4f46e5', secondary: '#0ea5e9', accent: '#f59e0b', bg: '#ffffff', surface: '#f8fafc', text: '#0f172a', border: '#e2e8f0' } },
    { id: 'forest', label: 'Forest', theme: 'dark', colors: { primary: '#22c55e', secondary: '#14b8a6', accent: '#facc15', bg: '#0b1f14', surface: '#12291c', text: '#ecfdf5', border: '#1f3d2b' } },
    { id: 'broken', label: 'Broken', theme: 'light', colors: { primary: 'red' } },
  ],
})

describe('website kit', () => {
  it('reads pages and refuses a bad file', () => {
    const ok = parseKit(JSON.stringify({ pages: [{ slug: 'home', title: 'Home', path: '/', tree: [{ blockType: 'section' }] }], meta: { style: 'shine-light' } }))
    expect(ok.ok && ok.kit.pages[0].slug).toBe('home')
    expect(parseKit('nope').ok).toBe(false)
    expect(parseKit(JSON.stringify({ pages: [] })).ok).toBe(false)
    expect(parseKit(JSON.stringify({ pages: [{ slug: 'Bad Slug', title: 'x', tree: [{}] }] })).ok).toBe(false)
    expect(parseKit(JSON.stringify({ pages: [{ slug: 'a', title: 'A', tree: [{}] }, { slug: 'a', title: 'B', tree: [{}] }] })).ok).toBe(false)
  })

  it('keeps only complete colour schemes', () => {
    expect(parseSchemes(styles).map((s) => s.id)).toEqual(['shine-light', 'forest'])
    expect(parseSchemes('x')).toEqual([])
  })

  it('swaps colours inside values, gradients and shadows', () => {
    const [light, forest] = parseSchemes(styles)
    const swaps = colourSwaps(light.colors, forest.colors)
    const tree = { design: { bgColor: '#FFFFFF', bgGradient: 'linear-gradient(#4f46e5, #f59e0b)', shadow: '0 1px #e2e8f0', other: '#123456' }, label: 'No colour' }
    const out = recolourTree(tree, swaps)
    expect(out.design.bgColor).toBe('#0b1f14')
    expect(out.design.bgGradient).toBe('linear-gradient(#22c55e, #facc15)')
    expect(out.design.shadow).toBe('0 1px #1f3d2b')
    expect(out.design.other).toBe('#123456')
    expect(tree.design.bgColor).toBe('#FFFFFF')
  })

  it('writes scheme colours onto the matching theme colours only', () => {
    const [light, forest] = parseSchemes(styles)
    const existing = [
      { id: 'primary', value: '#111111', darkValue: '#eeeeee' },
      { id: 'background', value: '#ffffff', darkValue: '#000000' },
      { id: 'success', value: '#00aa00', darkValue: '' },
    ]
    const lightOut = themeColoursFor(existing, light)
    expect(lightOut[0]).toEqual({ id: 'primary', value: '#4f46e5', darkValue: '#eeeeee' })
    expect(lightOut[2]).toBe(existing[2])
    const darkOut = themeColoursFor(existing, forest)
    expect(darkOut[1]).toEqual({ id: 'background', value: '#0b1f14', darkValue: '' })
  })
})

describe('examples follow the site theme', () => {
  it('maps each colour of a scheme to the site colour it stands for', () => {
    const [light] = parseSchemes(styles)
    const map = schemeHexMap(light.colors)
    expect(map['#4f46e5']).toBe('primary')
    expect(map['#ffffff']).toBe('background')
    expect(map['#0f172a']).toBe('text')
  })

  it('turns an example\'s fixed colours into the site\'s theme colours', () => {
    const [light] = parseSchemes(styles)
    const tree = [{ design: { bgColor: '#4f46e5', color: '#FFFFFF', borderColor: '#123456' } }]
    const out = mapTemplateTokens(tree, { siteColourIds: ['primary', 'background', 'text'], hexMap: schemeHexMap(light.colors) })
    expect(out.tree[0].design).toEqual({ bgColor: 'var(--eg-c-primary)', color: 'var(--eg-c-background)', borderColor: '#123456' })
  })
})
