import { describe, expect, it } from 'vitest'

import { addParamsToBlocks, findParamDecls, removeParamFromBlocks, resolveReusable } from '@/lib/sectionParams'

const el = (elementType: string, props: Record<string, unknown>) => ({ blockType: 'element', elementType, props })
const card = () => [
  { blockType: 'section', design: { bgColor: '#2e3192' }, columns: [{ blocks: [el('heading', { text: 'Card title', tag: 'h3' }), el('button', { text: 'Go', url: '/start' })] }] },
]

describe('reusable section properties (Task 15 / 34h3)', () => {
  const master = addParamsToBlocks(card(), [
    { key: 'title', label: 'Title', type: 'text', find: 'Card title' },
    { key: 'link', label: 'Link', type: 'link', find: '/start' },
    { key: 'bg', label: 'Background', type: 'colour', find: '#2e3192' },
  ]).blocks

  it('exposing makes the declarations and puts tokens in place', () => {
    expect(findParamDecls(master).map((d) => d.key)).toEqual(['title', 'link', 'bg'])
    expect(JSON.stringify(master)).toContain('{{param:title}}')
    expect(master[0]).toMatchObject({ elementType: 'section-params' })
  })

  it('three instances show three headings and the master is unchanged', () => {
    const before = JSON.stringify(master)
    const heads = ['One', 'Two', 'Three'].map((text) => JSON.stringify(resolveReusable(master, { title: text })))
    expect(heads[0]).toContain('One')
    expect(heads[1]).toContain('Two')
    expect(heads[2]).toContain('Three')
    expect(JSON.stringify(master)).toBe(before)
  })

  it('an instance that sets nothing follows the declared default', () => {
    expect(JSON.stringify(resolveReusable(master, {}))).toContain('Card title')
  })

  it('a colour changed on the master reaches all three instances', () => {
    const decls = findParamDecls(master)
    const recoloured = master.map((n) => ((n as { elementType?: string }).elementType === 'section-params' ? { ...n, props: { params: decls.map((d) => (d.key === 'bg' ? { ...d, default: '#d33' } : d)) } } : n))
    for (const text of ['A', 'B', 'C']) expect(JSON.stringify(resolveReusable(recoloured, { title: text }))).toContain('#d33')
  })

  it('exposing again keeps earlier properties and replaces a repeated key', () => {
    const again = addParamsToBlocks(master, [{ key: 'title', label: 'Heading', type: 'text', find: '{{param:title}}' }]).blocks
    const decls = findParamDecls(again)
    expect(decls.map((d) => d.key)).toEqual(['link', 'bg', 'title'])
  })

  it('removing a property puts its default back', () => {
    const back = removeParamFromBlocks(master, 'title')
    expect(findParamDecls(back).map((d) => d.key)).toEqual(['link', 'bg'])
    expect(JSON.stringify(back)).toContain('Card title')
    expect(JSON.stringify(back)).not.toContain('param:title')
  })
})
