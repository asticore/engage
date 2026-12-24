import { describe, expect, it } from 'vitest'
import { shapeMonth } from '@/features/google/dashboard/monthTrend'
import { formatDuration } from '@/features/google/dashboard/GoogleMonthCharts'

const row = (date: string, views: number, sessions: number, seconds: number) => ({
  dimensionValues: [{ value: date }],
  metricValues: [{ value: String(views) }, { value: String(sessions) }, { value: String(seconds) }],
})

describe('shapeMonth', () => {
  it('fills missing days with zeros and averages time on page', () => {
    const data = shapeMonth({ rows: [row('20261201', 10, 4, 300), row('20261203', 2, 1, 50)] }, '2026-12-01', '2026-12-03')
    expect(data.days).toEqual([
      { day: '2026-12-01', views: 10, avgSeconds: 30 },
      { day: '2026-12-02', views: 0, avgSeconds: 0 },
      { day: '2026-12-03', views: 2, avgSeconds: 25 },
    ])
    expect(data.totals).toEqual({ views: 12, sessions: 5, avgSeconds: 29 })
  })

  it('returns zero totals when Google sends no rows', () => {
    const data = shapeMonth({}, '2026-12-01', '2026-12-02')
    expect(data.totals).toEqual({ views: 0, sessions: 0, avgSeconds: 0 })
    expect(data.days).toHaveLength(2)
  })
})

describe('month visitors', () => {
  it("takes Google's own total, which counts a returning visitor once", () => {
    const totals = [{ metricValues: [{ value: '12' }, { value: '5' }, { value: '350' }, { value: '1040' }] }]
    expect(shapeMonth({ rows: [], totals }, '2026-12-01', '2026-12-02').totals.visitors).toBe(1040)
  })
})

describe('formatDuration', () => {
  it('shows seconds under a minute and minutes after', () => {
    expect(formatDuration(45)).toBe('45s')
    expect(formatDuration(75)).toBe('1m 15s')
    expect(formatDuration(0)).toBe('0s')
  })
})
