import { describe, it, expect } from 'vitest'
import { rankItems, scoreItem, moveIndex, isPaletteShortcut, insideVisualEditor, pushRecent, type PaletteItem } from '@/features/commandPalette/rank'
import { searchDocuments, sourceScope, type DocSearchEngine } from '@/features/commandPalette/searchDocs'

const item = (id: string, label: string, group: PaletteItem['group'] = 'screens', extra: Partial<PaletteItem> = {}): PaletteItem => ({ id, label, group, ...extra })

describe('command palette ranking', () => {
  it('ranks exact, prefix, word prefix, substring, then hint matches', () => {
    const items = [item('hint', 'Zeta', 'screens', { hint: 'speed tools' }), item('sub', 'Fastspeed'), item('word', 'Site speed'), item('pre', 'Speed report'), item('exact', 'Speed')]
    expect(rankItems(items, 'speed').map((i) => i.id)).toEqual(['exact', 'pre', 'word', 'sub', 'hint'])
  })
  it('drops non-matches and needs every word', () => {
    expect(scoreItem(item('a', 'Shop reports'), 'shop zebra')).toBe(0)
    expect(scoreItem(item('a', 'Shop reports'), 'shop rep')).toBeGreaterThan(0)
  })
  it('ignores case and accents', () => {
    expect(scoreItem(item('a', 'Café'), 'CAFE')).toBeGreaterThan(0)
  })
  it('orders groups actions, recent, screens, documents', () => {
    const items = [item('d', 'Home', 'documents'), item('s', 'Home', 'screens'), item('a', 'Home', 'actions')]
    expect(rankItems(items, 'home').map((i) => i.group)).toEqual(['actions', 'screens', 'documents'])
  })
})

describe('command palette keyboard', () => {
  it('wraps up and down', () => {
    expect(moveIndex(0, -1, 3)).toBe(2)
    expect(moveIndex(2, 1, 3)).toBe(0)
    expect(moveIndex(0, 1, 0)).toBe(0)
  })
  it('detects Cmd+K and Ctrl+K only', () => {
    const base = { key: 'k', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }
    expect(isPaletteShortcut({ ...base, metaKey: true })).toBe(true)
    expect(isPaletteShortcut({ ...base, ctrlKey: true, key: 'K' })).toBe(true)
    expect(isPaletteShortcut(base)).toBe(false)
    expect(isPaletteShortcut({ ...base, ctrlKey: true, shiftKey: true })).toBe(false)
  })
  it('stays out of the visual editor', () => {
    expect(insideVisualEditor('/admin/visual-editor/collection/pages/3')).toBe(true)
    expect(insideVisualEditor('/admin/content/pages')).toBe(false)
  })
  it('keeps five distinct recents, newest first', () => {
    let list: { href: string; label: string }[] = []
    for (const n of [1, 2, 3, 4, 5, 6, 2]) list = pushRecent(list, { href: `/${n}`, label: `${n}` })
    expect(list.map((r) => r.href)).toEqual(['/2', '/6', '/5', '/4', '/3'])
  })
})

describe('command palette document search permissions', () => {
  const calls: Record<string, unknown>[] = []
  const engine: DocSearchEngine = {
    find: async (args) => {
      calls.push(args)
      return { docs: [{ id: 7, title: 'Hello', name: 'Gold', customerEmail: 'a@b.c' }] }
    },
  }
  it('searches nothing for a customer', async () => {
    calls.length = 0
    expect(await searchDocuments(engine, { id: 1, roles: ['customer'] }, 'hello')).toEqual([])
    expect(calls).toHaveLength(0)
  })
  it('admin searches every source and links to the document', async () => {
    calls.length = 0
    const hits = await searchDocuments(engine, { id: 1, roles: ['admin'] }, 'hello')
    expect(calls.length).toBeGreaterThan(5)
    expect(hits.find((h) => h.id === 'pages:7')?.href).toBe('/admin/content/pages/7')
  })
  it('needs two characters', async () => {
    expect(await searchDocuments(engine, { id: 1, roles: ['admin'] }, 'h')).toEqual([])
  })
  it('scope is false for unknown or secret resources for non-admins', () => {
    expect(sourceScope({ id: 1, roles: ['customer'] }, 'orders')).toBe(false)
    expect(sourceScope({ id: 1, roles: ['admin'] }, 'pages')).toBe('all')
  })
})
