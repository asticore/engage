import { describe, expect, it } from 'vitest'

import { makeThemeClass, newClassId, splitStyleForClass } from '@/features/themeStyles/classFromBlock'
import { countStyleClasses, removeClassFromContent, scanClassUsage, stripStyleClass, type ClassUsageEngine } from '@/features/themeStyles/classUsage'
import { buildClassesCss, buildThemeStylesCss } from '@/features/themeStyles/css'
import { sanitizeThemeClasses, sanitizeThemeStyles } from '@/features/themeStyles/sanitize'
import { LIMITS } from '@/features/themeStyles/types'
import { asBlockStyle, blockStyleClasses } from '@/lib/blockStyle'
import { V1_GROUP_OF } from '@/lib/design/v1Groups'
import { parseThemeClasses } from '@/views/visualEditor/useThemeClasses'

describe('theme classes sanitiser', () => {
  it('gives [] for absent or bad input and keeps the field on the document', () => {
    for (const input of [null, {}, { classes: 'x' }]) expect(sanitizeThemeStyles(input).classes).toEqual([])
  })

  it('drops bad ids, duplicates, unknown properties and unsafe values; caps the list', () => {
    const out = sanitizeThemeClasses([
      { id: 'Bad Id' },
      { id: 'btn-a', name: 'A', kind: 'button', declarations: { color: '#fff', 'background-color': 'url(x)', 'border-radius': '8px', position: 'fixed', padding: '1px;color:red', 'box-shadow': '0 1px 2px rgba(0,0,0,.2)' } },
      { id: 'btn-a', name: 'dup' },
      { id: 'c', kind: 'weird' },
    ])
    expect(out.map((c) => c.id)).toEqual(['btn-a', 'c'])
    expect(out[0]).toEqual({ id: 'btn-a', slug: 'btn-a', name: 'A', kind: 'button', declarations: { color: '#fff', 'border-radius': '8px', 'box-shadow': '0 1px 2px rgba(0,0,0,.2)' } })
    expect(out[1].kind).toBe('other')
    const many = Array.from({ length: 60 }, (_, i) => ({ id: `k${i}` }))
    expect(sanitizeThemeClasses(many)).toHaveLength(LIMITS.classes)
  })
})

describe('theme classes css', () => {
  const classes = sanitizeThemeClasses([{ id: 'pill', declarations: { 'border-radius': '99px', color: '#111111' } }])
  it('writes variables and the class rule', () => {
    const css = buildClassesCss(classes)
    expect(css).toContain('--eg-cls-pill-border-radius:99px;')
    expect(css).toContain('.eg-cls-pill.eg-cls-pill{color:var(--eg-cls-pill-color);border-radius:var(--eg-cls-pill-border-radius);}')
    expect(buildThemeStylesCss({ classes }, { saved: true })).toContain('.eg-cls-pill')
  })
  it('editing one class changes one rule that every block with the class shares', () => {
    const edit = (r: string) => buildClassesCss(sanitizeThemeClasses([{ id: 'pill', declarations: { 'border-radius': r } }]))
    expect(edit('4px')).not.toBe(edit('20px'))
    const ten = Array.from({ length: 10 }, () => blockStyleClasses(asBlockStyle({ styleClass: 'pill' })))
    expect(new Set(ten).size).toBe(1)
    expect(ten[0]).toContain('eg-cls-pill')
  })
  it('emits nothing for no classes', () => {
    expect(buildClassesCss([])).toBe('')
  })
})

describe('blockStyle styleClass', () => {
  it('ignores an invalid id and keeps a valid one', () => {
    expect(asBlockStyle({ styleClass: 'Bad Id!' }).styleClass).toBeUndefined()
    expect(blockStyleClasses(asBlockStyle({ styleClass: 'x"y' }))).not.toContain('eg-cls')
    expect(blockStyleClasses(asBlockStyle({ styleClass: 'good', customClass: 'mine' }))).toMatch(/eg-cls-good mine/)
  })
  it('an unknown id adds a class name with no rule, so it has no effect', () => {
    const css = buildThemeStylesCss({ classes: [] }, { saved: true })
    expect(css).not.toContain('eg-cls-ghost')
  })
  it('is in the design group map', () => {
    expect(V1_GROUP_OF.styleClass).toBe('meta')
  })
})

describe('create class from block', () => {
  it('moves the visual settings into the class and keeps the rest', () => {
    const { declarations, remaining } = splitStyleForClass({ bgType: 'color', bgColor: '#ff0000', anchorId: 'keep', customClass: 'mine' })
    expect(declarations['background-color']).toBe('#ff0000')
    expect(remaining).toEqual({ anchorId: 'keep', customClass: 'mine' })
  })
  it('makes unique slugs', () => {
    expect(newClassId('My Card!', [])).toBe('my-card')
    expect(newClassId('My Card!', ['my-card'])).toBe('my-card-2')
    expect(makeThemeClass('  ', 'card', {}, []).id).toBe('class')
  })
  it('lists classes for the editor picker', () => {
    expect(parseThemeClasses({ classes: [{ id: 'a', name: 'A', kind: 'card' }, { id: 'Bad id' }, null] })).toEqual([{ id: 'a', name: 'A', kind: 'card' }])
    expect(parseThemeClasses(null)).toEqual([])
  })
})

describe('class usage', () => {
  const page = { id: 1, title: 'P', layout: [{ blockType: 'a', style: { styleClass: 'x', v: 1 } }, { blockType: 'b', columns: [{ style: { groups: { meta: { styleClass: 'x' } } } }, { style: { styleClass: 'y' } }] }] }
  it('counts and strips per id without mutating', () => {
    expect(countStyleClasses(page)).toEqual({ x: 2, y: 1 })
    const { value, removed } = stripStyleClass(page, 'x')
    expect(removed).toBe(2)
    expect(countStyleClasses(value)).toEqual({ y: 1 })
    expect(countStyleClasses(page).x).toBe(2)
  })
  it('scans and removes across collections, writing only the changed fields', async () => {
    const writes: Array<Record<string, unknown>> = []
    const engine: ClassUsageEngine = {
      find: async ({ collection }) => (collection === 'pages' ? { docs: [page, { id: 2, title: 'none' }] } : collection === 'posts' ? Promise.reject(new Error('x')) : { docs: [] }),
      update: async (args) => { writes.push(args) },
    }
    const report = await scanClassUsage(engine, ['pages', 'posts'])
    expect(report).toEqual({ counts: { x: 2, y: 1 }, unchecked: ['posts'], truncated: [] })
    const res = await removeClassFromContent(engine, 'x', ['pages'])
    expect(res.removed).toBe(2)
    expect(writes).toHaveLength(1)
    expect(Object.keys(writes[0].data as object)).toEqual(['layout'])
  })
})
