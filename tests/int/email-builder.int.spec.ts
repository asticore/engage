import { describe, expect, it } from 'vitest'

import { DEFAULT_EMAIL_BRAND } from '@/features/email/design/brand'
import { blankHtml, blankSection, blankTable, duplicateBlock, getAt, insertBlock, moveBlock, nudgeBlock, removeBlock, renderAutoEmail, validateAutoBlocks, type AutoBlock } from '@/features/emailAutomations/blocks'
import { fillCleanHtml, sanitizeEmailHtml } from '@/features/emailAutomations/sanitize'
import { toEsp } from '@/features/emailAutomations/esp'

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
  it('refuses a section inside a section, and columns inside a section', () => {
    expect(validateAutoBlocks([{ type: 'section', background: '', padding: 8, children: [blankSection()] }]).ok).toBe(false)
    expect(validateAutoBlocks([{ type: 'section', background: '', padding: 8, children: [{ type: 'columns2', left: [], right: [] }] }]).ok).toBe(false)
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
  const base = (): AutoBlock[] => [text('a'), { type: 'section', background: '', padding: 8, children: [{ type: 'text', text: 'c1', align: 'left' }, { type: 'text', text: 'c2', align: 'left' }] }, text('b')]
  const names = (blocks: AutoBlock[]): string[] => blocks.map((b) => (b.type === 'text' ? b.text : b.type === 'section' ? `[${b.children.map((c) => (c.type === 'text' ? c.text : c.type)).join(',')}]` : b.type))
  it('inserts at the top and inside a section, never a section in a section', () => {
    expect(names(insertBlock(base(), null, 0, text('z')))).toEqual(['z', 'a', '[c1,c2]', 'b'])
    expect(names(insertBlock(base(), 1, 1, text('z')))).toEqual(['a', '[c1,z,c2]', 'b'])
    const b = base()
    expect(insertBlock(b, 1, 0, blankSection())).toBe(b)
  })
  it('moves down the same list, counting positions before the move', () => {
    expect(names(moveBlock(base(), [0], null, 3))).toEqual(['[c1,c2]', 'b', 'a'])
    expect(names(moveBlock(base(), [2], null, 0))).toEqual(['b', 'a', '[c1,c2]'])
  })
  it('moves a block into and out of a section', () => {
    expect(names(moveBlock(base(), [0], 1, 1))).toEqual(['[c1,a,c2]', 'b'])
    expect(names(moveBlock(base(), [1, 0], null, 0))).toEqual(['c1', 'a', '[c2]', 'b'])
  })
  it('does not drop a section into itself', () => {
    const b = base()
    expect(moveBlock(b, [1], 1, 0)).toBe(b)
  })
  it('removes, duplicates and nudges', () => {
    expect(names(removeBlock(base(), [1, 0]))).toEqual(['a', '[c2]', 'b'])
    expect(names(duplicateBlock(base(), [0]))).toEqual(['a', 'a', '[c1,c2]', 'b'])
    expect(names(nudgeBlock(base(), [2], -1))).toEqual(['a', 'b', '[c1,c2]'])
    expect(getAt(base(), [1, 1])).toMatchObject({ text: 'c2' })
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

describe('export to an email service', () => {
  it('maps merge tags and adds the unsubscribe link', () => {
    const mc = toEsp('<body>Hi {{name}} {{orderNumber}}</body>', 'mailchimp')
    expect(mc.html).toContain('*|FNAME|*')
    expect(mc.html).toContain('*|UNSUB|*')
    expect(mc.unmapped).toEqual(['orderNumber'])
    expect(toEsp('<body>{{name}}</body>', 'campaign-monitor').html).toContain('<unsubscribe>')
    expect(toEsp('x {{name}}', 'plain')).toEqual({ html: 'x {{name}}', unmapped: [] })
  })
})
