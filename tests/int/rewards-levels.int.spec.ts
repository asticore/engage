import { describe, expect, it } from 'vitest'

import { levelName, levelOf } from '@/features/rewards/levels'
import { cheerKey, levelAwards } from '@/features/rewards/milestones'

describe('site-owner levels', () => {
  it('turns points into a level and what comes next', () => {
    expect(levelOf(0)).toMatchObject({ level: 1, name: 'rewards.level.spark', next: { level: 2, at: 100 } })
    expect(levelOf(99).level).toBe(1)
    expect(levelOf(100).level).toBe(2)
    expect(levelOf(1750).name).toBe('rewards.level.automator')
    expect(levelOf(99_999)).toMatchObject({ level: 7, next: null })
    expect(levelName(3)).toBe('rewards.level.maker')
    expect(levelName(8)).toBeUndefined()
  })

  it('celebrates every level but the first', () => {
    expect(levelAwards(50)).toEqual([])
    expect(levelAwards(350)).toEqual([{ action: 'level.reach', itemId: 'level:3' }])
    expect(cheerKey('level.reach')).toBe('rewards.level.reached')
  })
})
