import { describe, expect, it } from 'vitest'

import { digestPage } from '@/features/designAssist/digest'
import { candidatesFor, parseSuggestions, suggestPrompt } from '@/features/designAssist/prompt'
import { loadTaste, saveTaste, type TasteD1 } from '@/features/designAssist/store'
import { addLiked, addNote, addSite, sanitizeTaste, tasteLines, EMPTY_TASTE } from '@/features/designAssist/taste'
import type { LibraryItemRow } from '@/features/templateLibraries/types'

const row = (slug: string, over: Partial<LibraryItemRow> = {}): LibraryItemRow => ({
  key: `lib:${slug}`, libraryId: 'lib', libraryLabel: 'Lib', slug, title: slug, kind: 'section', category: 'Footers', tags: ['dark'], previewUrl: `/p/${slug}`,
  type: 'site-template', industry: 'general', style: 'shine-dark', theme: 'dark', previewDarkUrl: '', pairWith: '', siteKind: 'footer', ...over,
})

describe('design assistant', () => {
  const items = [row('f1'), row('f2'), row('h1', { siteKind: 'header' }), row('card', { type: 'loop', siteKind: '' }), row('pop', { type: 'popup', siteKind: '' }), row('sec', { type: 'section', siteKind: '' })]

  it('lists only items that can become the wanted kind', () => {
    expect(candidatesFor(items, 'footer').map((i) => i.slug)).toEqual(['f1', 'f2'])
    expect(candidatesFor(items, 'loop').map((i) => i.slug)).toEqual(['card'])
    expect(candidatesFor(items, 'popup').map((i) => i.slug)).toEqual(['pop'])
  })

  it('keeps only known keys, no repeats, at most three, cut reasons', () => {
    const c = candidatesFor([...items, row('f3'), row('f4')], 'footer')
    const raw = `Sure: [{"key":"lib:f2","reason":"${'x'.repeat(300)}"},{"key":"lib:nope","reason":"bad"},{"key":"lib:f2","reason":"again"},{"key":"lib:f1","reason":"<b>ok</b>"},{"key":"lib:f3"},{"key":"lib:f4"}]`
    const out = parseSuggestions(raw, c)
    expect(out.map((s) => s.key)).toEqual(['lib:f2', 'lib:f1', 'lib:f3'])
    expect(out[0].reason).toHaveLength(140)
    expect(out[1].reason).toBe('bok/b')
    expect(parseSuggestions('no json', c)).toEqual([])
  })

  it('builds a prompt with the taste, the site summary and only listed candidates', () => {
    const digest = digestPage('<html><head><title>Acme Shoes</title><meta name="description" content="Boots"></head><body><nav><a href="/a">Shop</a><a href="/b">About</a></nav><h1>Walk far</h1><script>evil()</script></body></html>', 'acme.test')
    expect(digest).toMatchObject({ title: 'Acme Shoes', description: 'Boots', headings: ['Walk far'], menu: ['Shop', 'About'] })
    const taste = addNote(addLiked(EMPTY_TASTE, { key: 'lib:f1', title: 'Dark footer', kind: 'footer' }), 'big pictures')
    const prompt = suggestPrompt({ kind: 'footer', notes: 'calm', taste, digest, themeNote: 'primary #111', candidates: candidatesFor(items, 'footer') })
    expect(prompt).toContain('big pictures')
    expect(prompt).toContain('Dark footer')
    expect(prompt).toContain('acme.test')
    expect(prompt).toContain('lib:f1 | f1')
    expect(prompt).not.toContain('evil')
    expect(prompt).not.toContain('lib:h1')
  })

  it('caps and cleans the taste', () => {
    let t = EMPTY_TASTE
    for (let i = 0; i < 15; i++) t = addNote(t, `note ${i}`)
    expect(t.notes).toHaveLength(10)
    expect(t.notes[9]).toBe('note 14')
    t = addSite(addSite(t, 'A.test', 'one'), 'a.test', 'two')
    expect(t.sites).toEqual([{ host: 'a.test', note: 'two' }])
    expect(sanitizeTaste({ notes: [5, '  hi\n there '], liked: [{ key: '' }, { key: 'k', title: 't' }] })).toEqual({ notes: ['hi there'], liked: [{ key: 'k', title: 't', kind: '' }], sites: [] })
    expect(tasteLines(EMPTY_TASTE)).toEqual([])
  })

  it('stores the taste and loads an empty one when the table is missing', async () => {
    let saved = ''
    const d1: TasteD1 = {
      prepare: (sql) => ({
        bind: (...args) => ({
          all: async <T,>() => {
            if (sql.startsWith('SELECT')) return { results: (saved ? [{ data: saved }] : []) as T[] }
            return { results: [] as T[] }
          },
          run: async () => {
            if (sql.startsWith('INSERT')) saved = args[0] as string
          },
        }),
      }),
    }
    expect((await loadTaste(d1)).notes).toEqual([])
    await saveTaste(addNote(EMPTY_TASTE, 'calm'), d1)
    expect((await loadTaste(d1)).notes).toEqual(['calm'])
    const broken: TasteD1 = { prepare: () => { throw new Error('no such table: eg_design_taste') } }
    expect(await loadTaste(broken)).toEqual(EMPTY_TASTE)
  })
})
