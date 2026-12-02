import { describe, expect, it } from 'vitest'
import { dayKey, filterItems, groupByDay, isDraggable, isHeld, monthGrid, moveToDay, parseMonth, shiftMonth, zonedTimeToIso, type CalendarItem } from '@/features/schedule/calendarCore'

const item = (over: Partial<CalendarItem>): CalendarItem => ({ key: 'k', kind: 'scheduled', collection: 'posts', docId: 1, title: 'T', at: '2026-12-05T00:00:00.000Z', status: 'draft', held: false, ...over })

describe('calendar core', () => {
  it('puts an instant on the day in the site zone', () => {
    expect(dayKey('2026-12-05T20:00:00.000Z', 'Australia/Sydney')).toBe('2026-12-06')
    expect(dayKey('2026-12-05T20:00:00.000Z', 'UTC')).toBe('2026-12-05')
  })
  it('groups by day in the zone and sorts by time', () => {
    const m = groupByDay([item({ key: 'b', at: '2026-12-05T22:00:00.000Z' }), item({ key: 'a', at: '2026-12-05T15:00:00.000Z' })], 'Australia/Sydney')
    expect([...m.keys()]).toEqual(['2026-12-06'])
    expect(m.get('2026-12-06')?.map((i) => i.key)).toEqual(['a', 'b'])
  })
  it('round trips wall clock time over daylight saving', () => {
    expect(zonedTimeToIso(2026, 12, 6, 9, 30, 'Australia/Sydney')).toBe('2026-12-05T22:30:00.000Z')
    expect(zonedTimeToIso(2026, 6, 6, 9, 30, 'Australia/Sydney')).toBe('2026-06-05T23:30:00.000Z')
  })
  it('moves to another day keeping the time of day', () => {
    expect(moveToDay('2026-12-05T22:30:00.000Z', '2026-12-10', 'Australia/Sydney')).toBe('2026-12-09T22:30:00.000Z')
    expect(moveToDay('2026-12-05T22:30:00.000Z', 'bad', 'UTC')).toBeNull()
  })
  it('builds Monday first month grids', () => {
    const g = monthGrid(2026, 12)
    expect(g[0][0].key).toBe('2026-11-30')
    expect(g[0][1]).toMatchObject({ key: '2026-12-01', inMonth: true })
    expect(g.every((w) => w.length === 7)).toBe(true)
  })
  it('only lets unheld scheduled items be dragged', () => {
    expect(isDraggable(item({}))).toBe(true)
    expect(isDraggable(item({ held: true }))).toBe(false)
    expect(isDraggable(item({ kind: 'published' }))).toBe(false)
    expect(isDraggable(item({ kind: 'release' }))).toBe(false)
    expect(isHeld('in_review')).toBe(true)
    expect(isHeld('approved')).toBe(false)
  })
  it('filters and parses months', () => {
    expect(filterItems([item({}), item({ kind: 'published', collection: 'pages' })], { types: ['pages'] })).toHaveLength(1)
    expect(parseMonth('2026-03', '2026-12-01T00:00:00Z', 'UTC')).toEqual({ year: 2026, month: 3 })
    expect(parseMonth('x', '2026-12-01T00:00:00Z', 'UTC')).toEqual({ year: 2026, month: 12 })
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 })
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 })
  })
})
