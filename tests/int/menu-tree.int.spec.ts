import { describe, expect, it } from 'vitest'

import { buildMenu, flattenMenu, insertRows, moveItem } from '@/features/siteLists/admin/menuTree'
import type { MenuRow } from '@/features/siteLists/sanitize'

const r = (label: string, children?: MenuRow[]): MenuRow => ({ label, linkType: 'custom', customUrl: '/', ...(children ? { children } : {}) })
const names = (items: MenuRow[]) => items.map((i) => i.label + (i.children?.length ? `[${i.children.map((c) => c.label).join(',')}]` : '')).join(' ')
const tree = () => [r('A'), r('B', [r('B1'), r('B2')]), r('C')]

describe('menu tree drag', () => {
  it('flattens and rebuilds', () => {
    expect(flattenMenu(tree()).map((f) => f.id)).toEqual(['0', '1', '1-0', '1-1', '2'])
    expect(names(buildMenu(flattenMenu(tree())))).toBe('A B[B1,B2] C')
  })
  it('moves a top-level item up and down with its sub-items', () => {
    expect(names(moveItem(tree(), '2', '0', 0))).toBe('C A B[B1,B2]')
    expect(names(moveItem(tree(), '1', '2', 0))).toBe('A C B[B1,B2]')
    expect(names(moveItem(tree(), '0', '1', 0))).toBe('B[B1,B2] A C')
  })
  it('drags sideways to indent and outdent', () => {
    expect(names(moveItem(tree(), '2', '2', 40))).toBe('A B[B1,B2,C]')
    expect(names(moveItem(tree(), '2', '2', 0))).toBe('A B[B1,B2] C')
    expect(names(moveItem(tree(), '2', '1-1', 40))).toBe('A B[B1,C,B2]')
    expect(names(moveItem(tree(), '1-0', '1-0', -40))).toBe('A B[B2] B1 C')
  })
  it('keeps two levels: a parent with sub-items stays top-level', () => {
    expect(names(moveItem(tree(), '1', '0', 40))).toBe('B[B1,B2] A C')
  })
  it('a sub-item with nothing above becomes top-level', () => {
    expect(names(moveItem([r('A'), r('B')], '1', '0', 40))).toBe('B A')
  })
  it('inserts new rows after a dropped-on item or at the end', () => {
    expect(names(insertRows(tree(), [r('N')], '0'))).toBe('A N B[B1,B2] C')
    expect(names(insertRows(tree(), [r('N')], '1'))).toBe('A B[B1,B2] N C')
    expect(names(insertRows(tree(), [r('N')], '1-0'))).toBe('A B[B1,N,B2] C')
    expect(names(insertRows(tree(), [r('N')], null))).toBe('A B[B1,B2] C N')
  })
})
