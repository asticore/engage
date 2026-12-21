import { describe, expect, it } from 'vitest'

import { validateAutoBlocks } from '@/features/emailAutomations/blocks'
import { EMAIL_EXAMPLES } from '@/features/emailAutomations/examples'
import { eventByKey } from '@/features/emailAutomations/model'
import { applyPart, blankPart, parsePart, parsePartList } from '@/features/emailAutomations/parts'
import { sanitizeEmailHtml } from '@/features/emailAutomations/sanitize'

describe('email examples', () => {
  it.each(EMAIL_EXAMPLES.map((e) => [e.id, e] as const))('%s is valid and only uses tags its events fill', (_id, ex) => {
    expect(validateAutoBlocks(ex.blocks).ok).toBe(true)
    const tags = [...JSON.stringify(ex.blocks).matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]!)
    for (const key of ex.suits) {
      const allowed = eventByKey(key)!.tags
      for (const t of tags) expect(allowed, `${ex.id} ${key} ${t}`).toContain(t)
    }
  })
})

describe('email parts', () => {
  it('accepts a blank header and footer once named', () => {
    for (const kind of ['header', 'footer'] as const) expect(parsePart({ ...blankPart(kind), name: 'Main' }).ok).toBe(true)
  })
  it('refuses no name, bad kind, empty blocks', () => {
    expect(parsePart({ ...blankPart('header'), name: ' ' }).ok).toBe(false)
    expect(parsePart({ ...blankPart('header'), name: 'x', kind: 'side' }).ok).toBe(false)
    expect(parsePart({ ...blankPart('header'), name: 'x', blocks: [] }).ok).toBe(false)
  })
  it('skips bad stored items', () => {
    expect(parsePartList(JSON.stringify([{ ...blankPart('footer'), name: 'A' }, { nope: 1 }]))).toHaveLength(1)
  })
  it('puts a header first and a footer last, as copies', () => {
    const body = [{ type: 'text', text: 'hi', align: 'left' }] as const
    const h = blankPart('header')
    const f = blankPart('footer')
    expect(applyPart([...body], h)[0]).toEqual(h.blocks[0])
    const out = applyPart([...body], f)
    expect(out[out.length - 1]).toEqual(f.blocks[f.blocks.length - 1])
    expect(out[out.length - 1]).not.toBe(f.blocks[f.blocks.length - 1])
  })
})

describe('sanitize', () => {
  it('does not double escape and is stable when run twice', () => {
    const once = sanitizeEmailHtml('<a href="https://x.com/?a=1&b=2" style="font-family:\'Arial\'">go</a>').html
    expect(once).not.toContain('&amp;amp;')
    expect(once).toContain('a=1&amp;b=2')
    expect(sanitizeEmailHtml(once).html).toBe(once)
  })
  it('drops doctype and xml declarations', () => {
    const out = sanitizeEmailHtml('<!doctype html><?xml version="1.0"?><p>x</p>').html
    expect(out).not.toMatch(/doctype|xml/i)
  })
})
