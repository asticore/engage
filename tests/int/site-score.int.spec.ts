// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { addReading, canSeeScore, scoreDaysAgo, scoreFrom, SCORE_PARTS, type ScoreFacts } from '@/features/siteScore/model'

const perfect = Object.fromEntries(SCORE_PARTS.map((key) => [key, { share: 1, count: 0, path: '/x' }])) as ScoreFacts

describe('site score', () => {
  it('is 100 when everything is in good shape', () => {
    expect(scoreFrom(perfect)).toMatchObject({ score: 100, gaps: [] })
  })

  it('lists lost points, largest first, and gives a part that does not apply no weight', () => {
    const facts: ScoreFacts = { ...perfect, speed: null, alt: { share: 0.5, count: 3, path: '/content/media' }, seo: 'unchecked' }
    const result = scoreFrom(facts)
    expect(result.gaps.map((gap) => [gap.key, gap.count])).toEqual([['seo', 0], ['alt', 3]])
    expect(result.score + result.gaps.reduce((sum, gap) => sum + gap.lost, 0)).toBe(100)
    expect(result.gaps[0].path).toBe('/seo')
  })

  it('keeps one reading a day and reads back an older one', () => {
    let history = addReading([], { day: '2026-12-01', score: 40 })
    history = addReading(history, { day: '2026-12-24', score: 60 })
    history = addReading(history, { day: '2026-12-24', score: 70 })
    expect(history).toHaveLength(2)
    expect(scoreDaysAgo(history, 7, '2026-12-24')).toBe(40)
    expect(scoreDaysAgo(history, 30, '2026-12-24')).toBeNull()
  })

  it('is shown to admins and to people who can fix a part', () => {
    expect(canSeeScore({ isAdmin: true, can: () => false })).toBe(true)
    expect(canSeeScore({ isAdmin: false, can: () => false })).toBe(false)
    expect(canSeeScore({ isAdmin: false, can: (resource: string) => resource === 'media' })).toBe(true)
  })
})
