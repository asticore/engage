import { describe, expect, it } from 'vitest'

import { checkLockedTree, parseLocks } from '@/features/roles/locks'
import { canInsertInto, savedOnlyHere } from '@/views/visualEditor/lockState'
import { hideEverywhere } from '@/views/visualEditor/navigatorOps'

const editor = { id: 2, roles: ['editor'] }
const check = (locks: any, original: any, incoming: any) =>
  checkLockedTree({ user: editor, locks: parseLocks(locks), original, incoming, noun: 'page' })

const leaf = (id: string, extra: Record<string, unknown> = {}) => ({ blockType: 'element', elementType: 'text', _id: id, props: { text: id }, ...extra })
const section = (id: string, ...kids: any[]) => ({ blockType: 'section', _id: id, columns: [{ _id: `${id}-c`, blocks: kids }] })
const saved = (id: string) => ({ blockType: 'reusableSection', _id: id, section: 5 })

describe('structure lock: hide instead of delete', () => {
  const lock = { nodes: { S: { mode: 'structure', unlockRoles: [] as string[], editableProps: ['text'] } } }
  const before = [section('S', leaf('a'), leaf('b'))]

  it('allows hiding an element inside a structure-locked section', () => {
    const after = [section('S', leaf('a', { design: hideEverywhere(undefined) }), leaf('b'))]
    expect(check(lock, before, after).ok).toBe(true)
  })
  it('still refuses deleting it', () => {
    expect(check(lock, before, [section('S', leaf('b'))]).ok).toBe(false)
  })
  it('still refuses other style changes', () => {
    const after = [section('S', leaf('a', { design: { bgColor: '#f00' } }), leaf('b'))]
    expect(check(lock, before, after).ok).toBe(false)
  })
  it('does not let a full lock be hidden through', () => {
    const full = { nodes: { S: { mode: 'full', unlockRoles: [] as string[], editableProps: [] as string[] } } }
    const after = [section('S', leaf('a', { design: hideEverywhere(undefined) }), leaf('b'))]
    expect(check(full, before, after).ok).toBe(false)
  })
})

describe('saved lock: only saved sections can be added', () => {
  const lock = { nodes: { S: { mode: 'saved', unlockRoles: [] as string[], editableProps: [] as string[] } } }
  const before = [section('S', leaf('a'))]

  it('allows adding a saved section', () => {
    expect(check(lock, before, [section('S', leaf('a'), saved('n1'))]).ok).toBe(true)
  })
  it('refuses adding a plain element', () => {
    expect(check(lock, before, [section('S', leaf('a'), leaf('n2'))]).ok).toBe(false)
  })
  it('allows editing and removing what is already there', () => {
    expect(check(lock, before, [section('S', leaf('a', { props: { text: 'changed' } }))]).ok).toBe(true)
    expect(check(lock, before, [section('S')]).ok).toBe(true)
  })
  it('works for the whole document', () => {
    const doc = { document: { mode: 'saved', unlockRoles: [] as string[], editableProps: [] as string[] }, nodes: {} }
    expect(check(doc, [leaf('a')], [leaf('a'), saved('n1')]).ok).toBe(true)
    expect(check(doc, [leaf('a')], [leaf('a'), leaf('n2')]).ok).toBe(false)
  })
  it('editor insert rule follows the lock', () => {
    const locks = parseLocks(lock)
    const blocks: any[] = before
    expect(savedOnlyHere(blocks, [0, 0], locks, editor)).toBe(true)
    expect(canInsertInto(blocks, [0, 0], locks, editor, ['reusableSection'])).toBe(true)
    expect(canInsertInto(blocks, [0, 0], locks, editor, ['element'])).toBe(false)
    expect(canInsertInto(blocks, [0, 0], locks, { id: 1, roles: ['admin'] }, ['element'])).toBe(true)
  })
})
