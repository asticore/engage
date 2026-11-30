import { describe, expect, it } from 'vitest'

import { applyParameters, cleanParameters, coerce } from '@/features/templateRepos/parameters'
import { validateTemplate } from '@/features/templateRepos/manifest'

const tree = [{ blockType: 'section', columns: [{ width: 12, blocks: [{ blockType: 'element', elementType: 'loop-grid', props: { columns: 3, label: 'x' } }] }] }]
const target = 'tree.0.columns.0.blocks.0.props.columns'

describe('template parameters on insert', () => {
  it('cleans definitions: drops bad names, types and targets, keeps up to 12', () => {
    const out = cleanParameters([
      { name: 'columns', type: 'number', label: 'Columns', default: 3, targets: [target] },
      { name: 'bad name', type: 'text', label: 'x', targets: [target] },
      { name: 'weird', type: 'nope', label: 'x', targets: [target] },
      { name: 'noTarget', type: 'text', label: 'x', targets: ['tree.__proto__.x'] },
      { name: 'columns', type: 'text', label: 'dup', targets: [target] },
      { name: 'size', type: 'choice', label: 'Size', options: ['s', 'm'], targets: [target] },
      { name: 'empty', type: 'choice', label: 'None', targets: [target] },
    ])
    expect(out.map((p) => p.name)).toEqual(['columns', 'size'])
    expect(cleanParameters(Array.from({ length: 20 }, (_, i) => ({ name: `p${i}`, type: 'text', label: 'l', targets: [target] })))).toHaveLength(12)
  })

  it('coerces values by type and refuses script text', () => {
    expect(coerce({ type: 'number' }, '4')).toBe(4)
    expect(coerce({ type: 'number' }, 'abc')).toBeUndefined()
    expect(coerce({ type: 'colour' }, '#fff')).toBe('#fff')
    expect(coerce({ type: 'colour' }, 'red; x')).toBeUndefined()
    expect(coerce({ type: 'link' }, 'javascript:alert(1)')).toBeUndefined()
    expect(coerce({ type: 'link' }, 'https://a.test')).toBe('https://a.test')
    expect(coerce({ type: 'image' }, 'http://a.test/x.jpg')).toBeUndefined()
    expect(coerce({ type: 'choice', options: ['a'] }, 'b')).toBeUndefined()
    expect(coerce({ type: 'text' }, '<script>x</script>')).toBeUndefined()
  })

  it('writes values into a copy and falls back to the default', () => {
    const params = cleanParameters([{ name: 'columns', type: 'number', label: 'Columns', default: 2, targets: [target, 'tree.0.columns.0.blocks.9.props.columns'] }])
    const filled = applyParameters(tree, params, { columns: '4' })
    expect(filled.applied).toBe(1)
    expect(JSON.stringify(filled.tree)).toContain('"columns":4')
    expect(JSON.stringify(tree)).toContain('"columns":3')
    expect(JSON.stringify(applyParameters(tree, params, { columns: 'x' }).tree)).toContain('"columns":2')
  })

  it('keeps parameters when a template file is read', () => {
    const res = validateTemplate({ format: 'engage-template', schemaVersion: 2, kind: 'section', tree, assets: [], requires: {}, meta: { parameters: [{ name: 'columns', type: 'number', label: 'Columns', targets: [target] }] } })
    expect(res.ok && res.value.parameters?.map((p) => p.name)).toEqual(['columns'])
  })
})
