import { describe, expect, it } from 'vitest'

import { DEFAULT_EMAIL_BRAND } from '@/features/email/design/brand'
import { AUTO_LIMITS, blankColumns, blankHtml, blankSection, blankTable, canDrop, duplicateBlock, getAt, insertBlock, moveBlock, nudgeBlock, removeBlock, renderAutoEmail, resizeColumns, validateAutoBlocks, type AutoBlock, type Slot } from '@/features/emailAutomations/blocks'
import { fillCleanHtml, sanitizeEmailHtml } from '@/features/emailAutomations/sanitize'

const text = (t: string) => ({ type: 'text' as const, text: t, align: 'left' as const })

describe('sanitizeEmailHtml', () => {
  it('removes scripts, forms, iframes with their content', () => {
    const out = sanitizeEmailHtml('<p>Hi</p><script>alert(1)</script><iframe src="https://x.com"></iframe><form action="/x"><input name="a"></form>')
    expect(out.html).toBe('<p>Hi</p>')
    expect(out.removed.join(' ')).toMatch(/script/)
    expect(out.removed.join(' ')).toMatch(/iframe/)
    expect(out.removed.join(' ')).toMatch(/form/i)
  })
  it('keeps tables and inline styles, drops position, float, class, id and url()', () => {
    const out = sanitizeEmailHtml('<table class="x" id="y" width="100%"><tr><td style="color:#111;position:absolute;float:left;background:url(x.png);padding:8px">A</td></tr></table>')
    expect(out.html).toContain('<table width="100%">')
    expect(out.html).toContain('style="color:#111;padding:8px"')
    expect(out.html).not.toMatch(/class=|id=|position|float|url\(/)
  })
  it('drops event handlers and unsafe links, keeps https images only', () => {
    const out = sanitizeEmailHtml('<a href="javascript:alert(1)" onclick="x()">go</a><img src="http://a.com/a.png"><img src="https://a.com/a.png" alt="a">')
    expect(out.html).not.toMatch(/javascript|onclick|http:\/\//)
    expect(out.html).toContain('<img src="https://a.com/a.png" alt="a" />')
  })
  it('keeps a merge tag as a link target', () => {
    expect(sanitizeEmailHtml('<a href="{{orderLink}}">View</a>').html).toBe('<a href="{{orderLink}}">View</a>')
  })
  it('closes open tags and is idempotent', () => {
    const once = sanitizeEmailHtml('<div><p>Open')
    expect(once.html).toBe('<div><p>Open</p></div>')
    expect(sanitizeEmailHtml(once.html)).toEqual({ html: once.html, removed: [] })
  })
  it('fills tags with escaped values and drops an unsafe link', () => {
    expect(fillCleanHtml('<p>{{name}}</p>', { name: '<b>x</b>' })).toBe('<p>&lt;b&gt;x&lt;/b&gt;</p>')
    expect(fillCleanHtml('<a href="{{u}}">x</a>', { u: 'javascript:1' })).toBe('<a >x</a>')
  })
})

describe('validateAutoBlocks', () => {
  it('accepts every block kind, and cleans stored code', () => {
    const r = validateAutoBlocks([text('hi'), blankTable(), { type: 'html', html: '<script>x</script><p>ok</p>' }, { ...blankSection() }])
    expect(r.ok).toBe(true)
    expect(r.ok && (r.blocks[2] as { html: string }).html).toBe('<p>ok</p>')
  })
  it('allows a section inside a section and columns inside a section, up to three levels', () => {
    expect(validateAutoBlocks([{ type: 'section', background: '', padding: 8, children: [blankSection()] }]).ok).toBe(true)
    expect(validateAutoBlocks([{ type: 'section', background: '', padding: 8, children: [blankColumns(3)] }]).ok).toBe(true)
    const deep: unknown = { type: 'section', background: '', padding: 8, children: [{ type: 'section', background: '', padding: 8, children: [{ type: 'section', background: '', padding: 8, children: [{ type: 'section', background: '', padding: 8, children: [] }] }] }] }
    expect(validateAutoBlocks([deep]).ok).toBe(false)
  })
  it('turns an old two column block into columns, and limits the column count', () => {
    const r = validateAutoBlocks([{ type: 'columns2', left: [{ type: 'text', text: 'L', align: 'left' }], right: [] }])
    expect(r.ok && r.blocks[0]).toMatchObject({ type: 'columns', widths: [50, 50] })
    expect(validateAutoBlocks([{ type: 'columns', widths: [50], cells: [[]] }]).ok).toBe(false)
    expect(validateAutoBlocks([{ type: 'columns', widths: Array(7).fill(14), cells: Array(7).fill([]) }]).ok).toBe(false)
  })
  it('squares up a ragged table and clamps its size', () => {
    const r = validateAutoBlocks([{ type: 'table', header: true, borderColor: 'nope', headerBackground: '#fff', rows: [['a'], ['b', 'c']] }])
    expect(r.ok && (r.blocks[0] as { rows: string[][] }).rows).toEqual([['a', ''], ['b', 'c']])
    expect(validateAutoBlocks([{ type: 'table', rows: [] }]).ok).toBe(false)
  })
  it('refuses an unsafe link inside a section child', () => {
    const bad = { type: 'section', background: '', padding: 8, children: [{ type: 'button', label: 'Go', url: 'javascript:1', align: 'center' }] }
    expect(validateAutoBlocks([bad]).ok).toBe(false)
  })
})

describe('tree editing', () => {
  const t = (x: string): AutoBlock => ({ type: 'text', text: x, align: 'left' })
  const section = (children: AutoBlock[]): AutoBlock => ({ type: 'section', background: '', padding: 8, children })
  const base = (): AutoBlock[] => [t('a'), section([t('c1'), t('c2')]), t('b')]
  const top: Slot = { owner: null, slot: 0 }
  const inSection: Slot = { owner: [1], slot: 0 }
  const label = (b: AutoBlock): string => (b.type === 'text' ? b.text : b.type === 'section' ? `[${b.children.map(label).join(',')}]` : b.type === 'columns' ? `<${b.cells.map((c) => c.map(label).join('+')).join('|')}>` : b.type)
  const names = (blocks: AutoBlock[]): string[] => blocks.map(label)
  it('inserts at the top, inside a section, and a section inside a section', () => {
    expect(names(insertBlock(base(), top, 0, t('z')))).toEqual(['z', 'a', '[c1,c2]', 'b'])
    expect(names(insertBlock(base(), inSection, 1, t('z')))).toEqual(['a', '[c1,z,c2]', 'b'])
    expect(names(insertBlock(base(), inSection, 0, blankSection()))).toEqual(['a', '[[],c1,c2]', 'b'])
  })
  it('puts any block in any column', () => {
    const cols = blankColumns(3)
    let blocks: AutoBlock[] = [cols]
    blocks = insertBlock(blocks, { owner: [0], slot: 1 }, 0, t('mid'))
    blocks = insertBlock(blocks, { owner: [0], slot: 2 }, 0, section([t('deep')]))
    expect(names(blocks)).toEqual(['<|mid|[deep]>'])
    expect(getAt(blocks, [0, 2, 0, 0, 0])).toMatchObject({ text: 'deep' })
  })
  it('refuses a drop past three levels, and a block into its own subtree', () => {
    let blocks: AutoBlock[] = [section([section([section([])])])]
    const deepest: Slot = { owner: [0, 0, 0, 0, 0], slot: 0 }
    expect(canDrop(blocks, t('x'), deepest)).toBe(false)
    expect(insertBlock(blocks, deepest, 0, t('x'))).toBe(blocks)
    blocks = [section([section([])])]
    expect(moveBlock(blocks, [0], { owner: [0, 0], slot: 0 }, 0)).toBe(blocks)
  })
  it('moves down the same list, counting positions before the move', () => {
    expect(names(moveBlock(base(), [0], top, 3))).toEqual(['[c1,c2]', 'b', 'a'])
    expect(names(moveBlock(base(), [2], top, 0))).toEqual(['b', 'a', '[c1,c2]'])
  })
  it('moves a block into and out of a section', () => {
    expect(names(moveBlock(base(), [0], { owner: [0], slot: 0 }, 1))).toHaveLength(3)
    expect(names(moveBlock(base(), [0], inSection, 1))).toEqual(['[c1,a,c2]', 'b'])
    expect(names(moveBlock(base(), [1, 0, 0], top, 0))).toEqual(['c1', 'a', '[c2]', 'b'])
  })
  it('moves a block between columns', () => {
    const blocks: AutoBlock[] = [{ type: 'columns', widths: [50, 50], cells: [[t('a'), t('b')], [t('c')]] }]
    expect(names(moveBlock(blocks, [0, 0, 0], { owner: [0], slot: 1 }, 1))).toEqual(['<b|c+a>'])
  })
  it('removes, duplicates and nudges', () => {
    expect(names(removeBlock(base(), [1, 0, 0]))).toEqual(['a', '[c2]', 'b'])
    expect(names(duplicateBlock(base(), [0]))).toEqual(['a', 'a', '[c1,c2]', 'b'])
    expect(names(nudgeBlock(base(), [2], -1))).toEqual(['a', 'b', '[c1,c2]'])
    expect(getAt(base(), [1, 0, 1])).toMatchObject({ text: 'c2' })
  })
  it('changes the number of columns and keeps the blocks of removed columns', () => {
    const four = resizeColumns({ type: 'columns', widths: [50, 50], cells: [[t('a')], [t('b')]] }, 4)
    expect(four.cells).toHaveLength(4)
    expect(four.widths).toEqual([25, 25, 25, 25])
    const back = resizeColumns({ ...four, cells: [[t('a')], [t('b')], [t('c')], [t('d')]] }, 2)
    expect(names([back])).toEqual(['<a|b+c+d>'])
    expect(resizeColumns(back, 99).cells).toHaveLength(AUTO_LIMITS.maxCols)
  })
})

describe('rendering', () => {
  it('draws a table, a section and cleaned code with merge tags filled', () => {
    const html = renderAutoEmail(
      [blankTable(), { type: 'section', background: '#eeeeee', padding: 20, children: [text('Hi {{name}}')] }, { type: 'html', html: '<p style="color:red;position:fixed">{{name}}</p>' }],
      DEFAULT_EMAIL_BRAND,
      { vars: { name: 'Sam' } },
    )
    expect(html).toContain('<th')
    expect(html).toContain('bgcolor="#eeeeee"')
    expect(html).toContain('Hi Sam')
    expect(html).toContain('<p style="color:red;">Sam</p>'.replace(';"', '"'))
    expect(html).not.toContain('position')
    expect(blankHtml().type).toBe('html')
  })
})

describe('columns rendering', () => {
  it('draws every column with its blocks, including nested ones', () => {
    const html = renderAutoEmail([{ type: 'columns', widths: [30, 70], cells: [[text('Left')], [{ type: 'section', background: '#eeeeee', padding: 8, children: [text('Right {{name}}')] }]] }], DEFAULT_EMAIL_BRAND, { vars: { name: 'Sam' } })
    expect(html).toContain('Left')
    expect(html).toContain('Right Sam')
    expect(html).toContain('bgcolor="#eeeeee"')
  })
})
