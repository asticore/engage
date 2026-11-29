import { describe, expect, it } from 'vitest'

import { globalSourceId, globalTextFields, overlayGlobal, setAtPath } from '@/features/multilingual/globalText'

const header = {
  menu: [
    { label: 'Shop', children: [{ label: 'Sale' }, { label: '' }] },
    { label: 'About' },
  ],
  announcementBar: { enabled: true, text: 'Free shipping' },
}

describe('site-wide text translations', () => {
  it('lists every text value with its position', () => {
    const fields = globalTextFields('header', header)
    expect(fields.map((f) => f.path)).toEqual(['menu.0.label', 'menu.1.label', 'menu.0.children.0.label', 'announcementBar.text'])
    expect(fields[0]?.label).toBe('Menu item 1')
    expect(globalTextFields('nope', header)).toEqual([])
  })

  it('sets text through arrays without touching the source', () => {
    const next = setAtPath(header, 'menu.0.children.0.label', 'Soldes')
    expect(next.menu[0]?.children?.[0]?.label).toBe('Soldes')
    expect(header.menu[0]?.children?.[0]?.label).toBe('Sale')
    expect(Array.isArray(next.menu)).toBe(true)
  })

  it('overlays published translations and keeps the original otherwise', () => {
    const lookup = (sourceId: string, path: string, text: string) =>
      sourceId === globalSourceId('header') && path === 'menu.0.label' && text === 'Shop' ? 'Boutique' : null
    const out = overlayGlobal(header, 'header', lookup)
    expect(out.menu[0]?.label).toBe('Boutique')
    expect(out.menu[1]?.label).toBe('About')
    expect(out.announcementBar.text).toBe('Free shipping')
  })

  it('reads site name, tagline and the footer columns', () => {
    expect(globalTextFields('site-settings', { siteName: 'Rose', tagline: 'Hi' }).map((f) => f.path)).toEqual(['siteName', 'tagline'])
    const footer = { columns: [{ title: 'Help', links: [{ label: 'FAQ' }] }], copyrightText: '(c) Rose' }
    expect(globalTextFields('footer', footer).map((f) => f.path)).toEqual(['columns.0.title', 'columns.0.links.0.label', 'copyrightText'])
  })
})

describe('translatable form wording', () => {
  it('lists form labels, choices and messages and overlays them by position', async () => {
    const { fieldsForDocument } = await import('@/features/multilingual/translatableFields')
    const { overlayDocument } = await import('@/features/multilingual/overlay')
    const form = {
      id: 7,
      title: 'Contact',
      settings: { submitButtonLabel: 'Send' },
      fields: [
        { name: 'topic', label: 'Topic', options: [{ label: 'Sales', value: 'sales' }] },
        { name: 'msg', label: 'Message', placeholder: 'Tell us more' },
      ],
    }
    const paths = fieldsForDocument('forms', form).map((f) => f.path)
    expect(paths).toEqual(['title', 'settings.submitButtonLabel', 'settings.successMessage', 'settings.errorMessage', 'fields.0.label', 'fields.1.label', 'fields.1.placeholder', 'fields.0.options.0.label'])
    const out = overlayDocument(form, 'forms', 7, (_id, path) => ({ 'fields.0.label': 'Sujet', 'fields.0.options.0.label': 'Ventes' })[path] ?? null, true)
    expect(out.fields[0]?.label).toBe('Sujet')
    expect(out.fields[0]?.options?.[0]).toEqual({ label: 'Ventes', value: 'sales' })
    expect(out.fields[0]?.name).toBe('topic')
    expect(Array.isArray(out.fields)).toBe(true)
    expect(form.fields[0]?.label).toBe('Topic')
  })
})

describe('translated names (categories, tags, attributes)', () => {
  it('builds a dictionary from approved rows and falls back to the name', async () => {
    const { buildLabelDictionary, translateLabel, splitAttributeValues } = await import('@/features/multilingual/labelText')
    const row = (kind: string, name: string, value: string, status = 'approved') =>
      ({ locale: 'fr', sourceKind: 'global', sourceId: `labels:${kind}`, fieldPath: name, value, sourceText: name, status }) as never
    const dict = buildLabelDictionary([row('blog-category', 'News', 'Actualités'), row('attribute-value', 'Red', 'Rouge')], 'fr', { requireReview: false })
    expect(translateLabel(dict, 'blog-category', 'News')).toBe('Actualités')
    expect(translateLabel(dict, 'attribute-value', 'Red')).toBe('Rouge')
    expect(translateLabel(dict, 'blog-tag', 'News')).toBe('News')
    expect(translateLabel(null, 'blog-category', 'News')).toBe('News')
    expect(splitAttributeValues('Red | Blue|  ')).toEqual(['Red', 'Blue'])
  })
})
