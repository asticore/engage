// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { breakSpans, cleanHoliday, currentStreak, settleWeeks, siteOffSpans, weekOf, type StreakState } from '@/features/rewards/streak'

// Mondays: 2026-11-30, 12-07, 12-14, 12-21, 12-28, 2027-01-04, 01-11.
const settle = (days: string[], thisWeek: string, spans: { from: string; until: string }[] = [], state: StreakState | null = null) => settleWeeks(state, days, spans, thisWeek)

describe('weekly streak', () => {
  it('runs weeks from Monday to Sunday', () => {
    expect(weekOf('2026-12-21')).toBe('2026-12-21')
    expect(weekOf('2026-12-27')).toBe('2026-12-21')
  })

  it('counts weeks with at least one action, however many days were active', () => {
    expect(settle(['2026-11-30', '2026-12-01', '2026-12-13', '2026-12-14'], '2026-12-21')).toMatchObject({ count: 3, longest: 3, through: '2026-12-14' })
  })

  it('pauses one missed week a month for free, and starts again after a second', () => {
    expect(settle(['2026-11-30', '2026-12-14'], '2026-12-21')).toMatchObject({ count: 2, pausedMonth: '2026-12' })
    expect(settle(['2026-11-30', '2026-12-14'], '2026-12-28')).toMatchObject({ count: 0, longest: 2 })
    expect(settle(['2026-12-14', '2026-12-28'], '2027-01-11')).toMatchObject({ count: 2, pausedMonth: '2027-01' })
  })

  it('never breaks on a holiday week and keeps the free pause', () => {
    const spans = breakSpans({ holidays: [{ from: '2026-12-13', to: '2026-12-21' }], off: [] })
    expect(settle(['2026-11-30'], '2026-12-28', spans)).toMatchObject({ count: 1, pausedMonth: '' })
  })

  it('treats time with the layer switched off as a pause', () => {
    const user = { id: 1, roles: ['editor'] }
    const log = [
      { from: '', settings: { on: true, roles: ['admin', 'editor'], board: false } },
      { from: '2026-12-08', settings: { on: false, roles: ['admin', 'editor'], board: false } },
      { from: '2026-12-21', settings: { on: true, roles: ['admin', 'editor'], board: false } },
    ]
    expect(siteOffSpans(log, user)).toEqual([{ from: '2026-12-08', until: '2026-12-21' }])
    expect(settle(['2026-11-30'], '2026-12-21', siteOffSpans(log, user))).toMatchObject({ count: 1, pausedMonth: '' })
    expect(breakSpans({ holidays: [], off: [{ from: '2026-12-08', until: null }] })[0]?.until).toBe('9999-12-31')
  })

  it('gives the same answer settled week by week as all at once', () => {
    const days = ['2026-11-30', '2026-12-14', '2026-12-30', '2027-01-11']
    let state: StreakState | null = null
    for (const week of ['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11', '2027-01-18']) {
      state = settle(days.filter((d) => !state || weekOf(d) > state.through).filter((d) => d < week), week, [], state)
    }
    expect(state).toEqual(settle(days, '2027-01-18'))
  })

  it('does nothing before the first action', () => {
    expect(settle([], '2026-12-21')).toBeNull()
    expect(settle(['2026-12-22'], '2026-12-21')).toBeNull()
    expect(currentStreak(null, [], [], '2026-12-22')).toEqual({ weeks: 0, longest: 0, status: 'none', pauseFree: true })
  })

  it('shows where the current week stands', () => {
    const state = { through: '2026-12-14', count: 4, longest: 6, pausedMonth: '' }
    expect(currentStreak(state, ['2026-12-22'], [], '2026-12-23')).toEqual({ weeks: 5, longest: 6, status: 'done', pauseFree: true })
    expect(currentStreak(state, [], [], '2026-12-26')).toMatchObject({ weeks: 4, status: 'open', pauseFree: true })
    const used = { ...state, pausedMonth: '2026-12' }
    expect(currentStreak(used, [], [], '2026-12-24')).toMatchObject({ status: 'open', pauseFree: false })
    expect(currentStreak(used, [], [], '2026-12-25')).toMatchObject({ status: 'risk' })
    expect(currentStreak(used, [], [{ from: '2026-12-24', until: '2026-12-27' }], '2026-12-25')).toMatchObject({ status: 'paused' })
    expect(currentStreak({ ...state, count: 0 }, [], [], '2026-12-25')).toMatchObject({ weeks: 0, longest: 6, status: 'none' })
  })

  it('takes holidays only from today on, for at most 60 days', () => {
    const today = '2026-12-24'
    expect(cleanHoliday({ from: '2026-12-24', to: '2027-01-03' }, today)).toEqual({ from: '2026-12-24', to: '2027-01-03' })
    for (const bad of [{ from: '2026-12-23', to: '2026-12-26' }, { from: '2026-12-26', to: '2026-12-25' }, { from: '2026-12-24', to: '2027-02-22' }, { from: '2028-12-24', to: '2028-12-25' }, { from: '2027-02-30', to: '2027-03-01' }, { from: 5 }, null]) {
      expect(cleanHoliday(bad, today)).toBeNull()
    }
  })
})
