import { describe, expect, it } from 'vitest'

import { enrichFromCatalog, validateLibraryManifest } from '@/features/templateLibraries/manifest'
import { luminanceOf, siteLook } from '@/features/templateLibraries/siteLook'

const manifest = () => {
  const made = validateLibraryManifest({
    format: 'engage-library',
    schemaVersion: 2,
    name: 'Examples',
    items: [
      { slug: 'hero-a', kind: 'section', title: 'Hero A', category: 'Hero', preview: 'previews/hero-a.png', file: 'items/hero-a.json' },
      { slug: 'hero-b', kind: 'section', title: 'Hero B', category: 'Hero', preview: 'previews/hero-b.png', file: 'items/hero-b.json' },
    ],
  })
  if (!made.ok) throw new Error(made.error)
  return made.value
}

describe('enrichFromCatalog', () => {
  it('adds the dark picture, effects and description from the catalog', () => {
    const catalog = JSON.stringify({ items: [{ slug: 'hero-a', previewDark: 'previews/hero-a--dark.png', effects: ['animated', 'tilt'], description: 'A hero.' }] })
    const out = enrichFromCatalog(manifest(), catalog)
    expect(out.items[0]).toMatchObject({ previewDark: 'previews/hero-a--dark.png', effects: ['animated', 'tilt'], description: 'A hero.' })
    expect(out.items[1].previewDark).toBeUndefined()
  })

  it('refuses unsafe picture paths and odd effect names, and survives a broken catalog', () => {
    const bad = JSON.stringify({ items: [{ slug: 'hero-a', previewDark: '../secret.png', effects: ['<script>', 'ok-one'] }] })
    const out = enrichFromCatalog(manifest(), bad)
    expect(out.items[0].previewDark).toBeUndefined()
    expect(out.items[0].effects).toEqual(['ok-one'])
    expect(enrichFromCatalog(manifest(), 'not json')).toEqual(manifest())
    expect(enrichFromCatalog(manifest(), undefined)).toEqual(manifest())
  })

  it('never replaces a field the library file already sets', () => {
    const base = manifest()
    base.items[0].previewDark = 'previews/own-dark.png'
    const out = enrichFromCatalog(base, JSON.stringify({ items: [{ slug: 'hero-a', previewDark: 'previews/other.png' }] }))
    expect(out.items[0].previewDark).toBe('previews/own-dark.png')
  })
})

describe('siteLook', () => {
  it('knows black from white', () => {
    expect(luminanceOf('#000000')).toBe(0)
    expect(luminanceOf('#fff')).toBeCloseTo(1, 3)
    expect(luminanceOf('var(--x)')).toBeNull()
  })

  it('offers light and dark when the theme has both', () => {
    const look = siteLook([
      { id: 'background', value: '#f5f3f5', darkValue: '#14151c' },
      { id: 'primary', value: '#1f2230', darkValue: '#f5f3f5' },
      { id: 'accent', value: '#2e3192' },
    ])
    expect(look.shades).toEqual(['light', 'dark'])
    expect(look.swatches.dark[0]).toBe('#14151c')
    expect(look.swatches.dark[1]).toBe('#f5f3f5')
    expect(look.swatches.dark[2]).toBe('#2e3192')
  })

  it('offers only dark for a black site and only light for a white one', () => {
    expect(siteLook([{ id: 'background', value: '#000000' }]).shades).toEqual(['dark'])
    expect(siteLook([{ id: 'background', value: '#ffffff' }]).shades).toEqual(['light'])
    expect(siteLook([]).shades).toEqual(['light'])
  })
})

describe('fillEmptyForms', () => {
  it('picks a ready-made form from the example name', async () => {
    const { formPresetIdFor } = await import('@/views/visualEditor/libraryFormPresets')
    expect(formPresetIdFor('Newsletter strip')).toBe('newsletter-signup')
    expect(formPresetIdFor('Centered contact form card')).toBe('contact')
  })

  it('creates one form per kind and fills empty form blocks only', async () => {
    const { fillEmptyForms } = await import('@/views/visualEditor/libraryFormPresets')
    let calls = 0
    const fetchImpl = (async () => {
      calls += 1
      return { ok: true, json: async () => ({ doc: { id: 41 } }) }
    }) as unknown as typeof fetch
    const tree = [
      { blockType: 'section', columns: [{ width: 12, blocks: [{ blockType: 'form', showTitle: false }, { blockType: 'form', form: 7 }, { blockType: 'form' }] }] },
    ] as never
    const out = await fillEmptyForms(tree, 'Contact form', fetchImpl)
    const blocks = (out.tree[0] as unknown as { columns: Array<{ blocks: Array<{ form?: number }> }> }).columns[0].blocks
    expect(blocks.map((b) => b.form)).toEqual([41, 7, 41])
    expect(calls).toBe(1)
    expect(out.created).toBe(1)
    expect(out.failed).toBe(0)
  })
})

describe('fit to content width', () => {
  it('makes a block as wide as its content and leaves other widths alone', async () => {
    const { selfPositionCss } = await import('@/lib/blockStyle')
    expect(selfPositionCss({ selfWidth: 'auto' })).toMatchObject({ display: 'inline-block', width: 'auto', maxWidth: '100%' })
    expect(selfPositionCss({ selfWidth: 'full' }).display).toBeUndefined()
    expect(selfPositionCss({}).display).toBeUndefined()
  })
})
