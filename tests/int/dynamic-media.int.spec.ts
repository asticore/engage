import { describe, expect, it } from 'vitest'

import { collectMediaIds, linkHref, safeImageUrl, substituteMedia, type MediaRef } from '@/components/blocks/elements/elementUtil'
import { resolveTagsDeep } from '@/lib/mergeTags'

const docs = new Map<number, MediaRef>([[7, { id: 7, url: '/media/fallback.jpg', alt: 'Fallback' }]])
const loopItem = { image: '/media/product.jpg', url: '/shop/mug' }

describe('dynamic image sources', () => {
  it('resolves {{image}} from a loop item into the picture url', () => {
    const resolved = resolveTagsDeep({ image: { tag: '{{image}}', fallback: 7 } }, loopItem)
    const out = substituteMedia(resolved, ['image'], docs)
    expect(out.image).toEqual({ url: '/media/product.jpg', alt: null })
  })

  it('uses the fallback picture when the tag is empty', () => {
    const resolved = resolveTagsDeep({ image: { tag: '{{image}}', fallback: 7 } }, { image: '' })
    expect(substituteMedia(resolved, ['image'], docs).image).toEqual(docs.get(7))
  })

  it('shows no image when the tag is empty and there is no fallback', () => {
    const resolved = resolveTagsDeep({ image: { tag: '{{image}}' } }, { image: '' })
    expect(substituteMedia(resolved, ['image'], docs).image).toBeUndefined()
  })

  it('uses the fallback on an unresolved tag in a single page', () => {
    const out = substituteMedia({ image: { tag: '{{image}}', fallback: 7 } }, ['image'], docs)
    expect(out.image).toEqual(docs.get(7))
  })

  it('rejects javascript:, data: and mailto: after resolution', () => {
    for (const bad of ['javascript:alert(1)', 'data:image/svg+xml;base64,AAAA', 'mailto:a@b.co', '//evil.example/x.png']) {
      expect(safeImageUrl(bad)).toBeNull()
      const resolved = resolveTagsDeep({ image: { tag: '{{field:pic}}', fallback: 7 } }, { 'field:pic': bad })
      expect(substituteMedia(resolved, ['image'], docs).image).toEqual(docs.get(7))
    }
  })

  it('collects the fallback id of a dynamic picture and leaves plain ids alone', () => {
    expect(collectMediaIds({ image: { tag: '{{image}}', fallback: 7 }, photo: 9 }, ['image', 'photo']).sort()).toEqual([7, 9])
  })

  it('keeps fixed ids working', () => {
    expect(substituteMedia({ image: 7 }, ['image'], docs).image).toEqual(docs.get(7))
  })

  it('resolves a dynamic link and refuses unsafe results', () => {
    expect(linkHref(resolveTagsDeep({ url: '{{url}}' }, loopItem))).toBe('/shop/mug')
    expect(linkHref(resolveTagsDeep({ url: '{{field:l}}' }, { 'field:l': 'javascript:alert(1)' }))).toBe('')
  })
})
