import { describe, it, expect } from 'vitest'
import { applyBlockOps, diffBlocks } from '@/features/coEditing/blockSync'
import { createRoom, joinRoom, kickMember, KICK_BAN_MS, leaveRoom, markActive, MEMBER_TTL_MS, pollRoom, pushOps, pushSaved, setIdleLimit, touchMember, MAX_EVENTS } from '@/features/coEditing/roomState'
import type { SectionNode } from '@/lib/sectionTree'

const hero = (id: string, title: string): SectionNode => ({ blockType: 'hero', id, title, _id: `e-${id}` })
const section = (id: string, ...blocks: SectionNode[]): SectionNode => ({
  blockType: 'section',
  id,
  columns: [{ _id: `c-${id}`, blocks }],
})

describe('room presence', () => {
  it('join, select, leave', () => {
    const room = createRoom('e1')
    joinRoom(room, { clientId: 'a', userId: 1, label: 'Ann' }, 0)
    joinRoom(room, { clientId: 'b', userId: 2, label: 'Bob' }, 0)
    touchMember(room, { clientId: 'a', userId: 1, label: 'Ann' }, 1000, 'blk1')
    const seen = pollRoom(room, 'b', 0, 'e1', 2000)
    expect(seen.members.map((m) => m.label).sort()).toEqual(['Ann', 'Bob'])
    expect(seen.members.find((m) => m.clientId === 'a')?.selected).toBe('blk1')
    leaveRoom(room, 'a')
    expect(pollRoom(room, 'b', 0, 'e1', 2000).members.map((m) => m.label)).toEqual(['Bob'])
  })

  it('drops members that stop heartbeating', () => {
    const room = createRoom('e1')
    joinRoom(room, { clientId: 'a', userId: 1, label: 'Ann' }, 0)
    expect(pollRoom(room, 'b', 0, 'e1', MEMBER_TTL_MS + 1).members).toEqual([])
  })

  it('a heartbeat re-adds a member after the room was re-created', () => {
    const room = createRoom('e2')
    touchMember(room, { clientId: 'a', userId: 1, label: 'Ann' }, 5)
    expect(Object.keys(room.members)).toEqual(['a'])
  })
})

describe('room events', () => {
  it('delivers other clients events once and not the senders own', () => {
    const room = createRoom('e1')
    expect(pushOps(room, 'a', [{ t: 'remove', key: 'x' }])).toBe(true)
    pushSaved(room, 'a', '2026-01-01T00:00:00Z')
    expect(pollRoom(room, 'a', 0, 'e1', 0).events).toEqual([])
    const got = pollRoom(room, 'b', 0, 'e1', 0)
    expect(got.events.map((e) => e.kind)).toEqual(['ops', 'saved'])
    expect(pollRoom(room, 'b', got.seq, 'e1', 0).events).toEqual([])
  })

  it('asks for a resync when the epoch changed or the log moved on', () => {
    const room = createRoom('e1')
    expect(pollRoom(room, 'b', 0, 'old', 0).resync).toBe(true)
    for (let i = 0; i < MAX_EVENTS + 10; i++) pushOps(room, 'a', [{ t: 'remove', key: String(i) }])
    expect(pollRoom(room, 'b', 1, 'e1', 0).resync).toBe(true)
    expect(pollRoom(room, 'b', room.seq, 'e1', 0).resync).toBe(false)
  })

  it('refuses empty and oversized batches', () => {
    const room = createRoom('e1')
    expect(pushOps(room, 'a', [])).toBe(false)
    expect(pushOps(room, 'a', Array.from({ length: 201 }, () => ({ t: 'remove' as const, key: 'k' })))).toBe(false)
  })
})

describe('block sync merge', () => {
  const base = [hero('a', 'One'), hero('b', 'Two'), section('s', hero('c', 'Three'))]

  it('edits to different blocks both survive', () => {
    const mine = base.map((n) => (n.id === 'a' ? { ...n, title: 'One (mine)' } : n))
    const theirs = base.map((n) => (n.id === 'b' ? { ...n, title: 'Two (theirs)' } : n))
    const merged = applyBlockOps(mine, diffBlocks(base, theirs))
    expect(merged.map((n) => n.title)).toEqual(['One (mine)', 'Two (theirs)', undefined])
  })

  it('edits to different fields of the same block both survive', () => {
    const mine = base.map((n) => (n.id === 'a' ? { ...n, title: 'T' } : n))
    const theirs = base.map((n) => (n.id === 'a' ? { ...n, subtitle: 'S' } : n))
    const merged = applyBlockOps(mine, diffBlocks(base, theirs))
    expect(merged[0]).toMatchObject({ title: 'T', subtitle: 'S' })
  })

  it('same field is last write wins', () => {
    const one = base.map((n) => (n.id === 'a' ? { ...n, title: 'first' } : n))
    const two = base.map((n) => (n.id === 'a' ? { ...n, title: 'second' } : n))
    const merged = applyBlockOps(applyBlockOps(base, diffBlocks(base, one)), diffBlocks(base, two))
    expect(merged[0].title).toBe('second')
  })

  it('insert, nested edit and remove', () => {
    const next = [hero('a', 'One'), hero('n', 'New'), hero('b', 'Two'), section('s', { ...hero('c', 'Three!') })]
    const out = applyBlockOps(base, diffBlocks(base, next))
    expect(out.map((n) => n.id)).toEqual(['a', 'n', 'b', 's'])
    const col = (out[3].columns as { blocks: SectionNode[] }[])[0]
    expect(col.blocks[0].title).toBe('Three!')
    const gone = applyBlockOps(out, diffBlocks(next, [hero('a', 'One')]))
    expect(gone.map((n) => n.id)).toEqual(['a'])
  })

  it('reorder and move into a column', () => {
    const reordered = [base[1], base[0], base[2]]
    expect(applyBlockOps(base, diffBlocks(base, reordered)).map((n) => n.id)).toEqual(['b', 'a', 's'])
    const moved = [base[0], section('s', hero('c', 'Three'), hero('b', 'Two'))]
    const out = applyBlockOps(base, diffBlocks(base, moved))
    expect(out.map((n) => n.id)).toEqual(['a', 's'])
    expect((out[1].columns as { blocks: SectionNode[] }[])[0].blocks.map((n) => n.id)).toEqual(['c', 'b'])
  })

  it('skips ops for blocks that are gone and never mutates the input', () => {
    const snapshot = JSON.stringify(base)
    const out = applyBlockOps(base, [{ t: 'set', key: 'zzz', field: 'title', value: 'x' }, { t: 'remove', key: 'zzz' }])
    expect(out).toBe(base)
    applyBlockOps(base, [{ t: 'set', key: 'a', field: 'title', value: 'x' }])
    expect(JSON.stringify(base)).toBe(snapshot)
  })

  it('no ops when only editor ids differ', () => {
    const copy = base.map((n) => ({ ...n, _id: `other-${n.id}` }))
    expect(diffBlocks(base, copy)).toEqual([])
  })
})

import { presenceByPath } from '@/features/coEditing/presenceMap'
import { applyOpsToHistory } from '@/features/coEditing/historySync'
import { createHistory, pushHistory } from '@/views/visualEditor/history'

describe('presence map and history', () => {
  const tree = [hero('a', 'One'), section('s', hero('c', 'Three'))]
  it('maps a selected block key to its path key and joins people on one block', () => {
    const map = presenceByPath(tree, [
      { clientId: '1', userId: 1, label: 'Ann', color: '#111', selected: 'c' },
      { clientId: '2', userId: 2, label: 'Bob', color: '#222', selected: 'c' },
      { clientId: '3', userId: 3, label: 'Cy', color: '#333', selected: 'gone' },
      { clientId: '4', userId: 4, label: 'Di', color: '#444', selected: null },
    ])
    expect(map).toEqual({ '1.0.0': { color: '#111', label: 'Ann, Bob' } })
  })
  it('keeps a collaborator edit when you undo your own step', () => {
    const mine = tree.map((n) => (n.id === 'a' ? { ...n, title: 'mine' } : n))
    let h = pushHistory(createHistory(), { blocks: tree, selectedPath: null })
    h = applyOpsToHistory(h, diffBlocks(tree, tree.map((n) => (n.id === 's' ? { ...n, note: 'theirs' } : n))))
    const undone = h.past[0].blocks
    expect(undone[1]).toMatchObject({ note: 'theirs' })
    expect(mine[0].title).toBe('mine')
  })
})

describe('same account in another window', () => {
  it('polls as fast as for another person once a second window is open', async () => {
    const { nextPollDelay, POLL_MS } = await import('@/features/coEditing/useCoEditing')
    expect(nextPollDelay(false, 1)).toBe(POLL_MS)
  })
})

describe('long poll support in the room state', () => {
  const who = (clientId: string) => ({ clientId, userId: 1, label: 'Matt' })
  it('bumps the presence version when someone joins, selects a block or leaves', () => {
    const room = createRoom('e')
    const start = room.pv
    joinRoom(room, who('a'), 1000)
    expect(room.pv).toBeGreaterThan(start)
    const afterJoin = room.pv
    touchMember(room, who('a'), 2000, null)
    expect(room.pv).toBe(afterJoin)
    touchMember(room, who('a'), 3000, 'block-1')
    expect(room.pv).toBe(afterJoin + 1)
    touchMember(room, who('a'), 4000, 'block-1')
    expect(room.pv).toBe(afterJoin + 1)
    leaveRoom(room, 'a')
    expect(room.pv).toBe(afterJoin + 2)
  })

  it('reports the presence version in a poll', () => {
    const room = createRoom('e')
    joinRoom(room, who('a'), 1000)
    expect(pollRoom(room, 'a', 0, undefined, 1500).pv).toBe(room.pv)
  })
})

describe('admin removal and idle timeout', () => {
  const ann = { clientId: 'a', userId: 1, label: 'Ann' }
  const bob = { clientId: 'b', userId: 2, label: 'Bob' }

  it('removes every window of a person, tells them, and keeps them out for a while', () => {
    const room = createRoom('e1')
    joinRoom(room, ann, 0)
    joinRoom(room, { ...bob, clientId: 'b1' }, 0)
    joinRoom(room, { ...bob, clientId: 'b2' }, 0)
    expect(kickMember(room, 'b1', 1000)).toBe(2)
    expect(pollRoom(room, 'a', 0, 'e1', 1000).members.map((m) => m.label)).toEqual(['Ann'])
    expect(pollRoom(room, 'b1', 0, 'e1', 1000).removed).toBe('kicked')
    expect(pollRoom(room, 'b2', 0, 'e1', 1000).removed).toBe('kicked')
    // A new window of the same person is refused until the ban ends.
    expect(joinRoom(room, { ...bob, clientId: 'b3' }, 2000)).toBe(false)
    expect(pollRoom(room, 'b3', 0, 'e1', 2000).removed).toBe('kicked')
    expect(joinRoom(room, { ...bob, clientId: 'b4' }, 1000 + KICK_BAN_MS + 1)).toBe(true)
  })

  it('a removed window cannot slip back in with a heartbeat', () => {
    const room = createRoom('e1')
    joinRoom(room, bob, 0)
    kickMember(room, 'b', 10)
    expect(touchMember(room, bob, 20)).toBe(false)
    expect(Object.keys(room.members)).toEqual([])
  })

  it('removes people who stop editing, not people who are working', () => {
    const room = createRoom('e1')
    joinRoom(room, ann, 0)
    joinRoom(room, bob, 0)
    setIdleLimit(room, 5)
    touchMember(room, ann, 200_000, 'blk')
    markActive(room, 'a', 250_000)
    touchMember(room, ann, 300_000)
    touchMember(room, bob, 300_000)
    const later = pollRoom(room, 'a', 0, 'e1', 310_000)
    expect(later.members.map((m) => m.label)).toEqual(['Ann'])
    expect(pollRoom(room, 'b', 0, 'e1', 310_000).removed).toBe('idle')
    expect(later.idleMs).toBe(300_000)
  })

  it('only offers the listed timeouts', () => {
    const room = createRoom('e1')
    setIdleLimit(room, 7)
    expect(room.idleMs).toBe(0)
    setIdleLimit(room, 30)
    expect(room.idleMs).toBe(30 * 60_000)
  })
})
