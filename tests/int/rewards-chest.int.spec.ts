// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { pickChest } from '@/features/rewards/chest'
import { cheerCount, cheerKey } from '@/features/rewards/milestones'

const rolls = (...values: number[]) => () => values.shift() ?? 0

describe('reward chest', () => {
  it('gives points, a new theme or a pause week', () => {
    expect(pickChest([], rolls(0, 0.9))).toEqual({ kind: 'points', points: 50 })
    expect(pickChest([], rolls(0.6, 0))).toEqual({ kind: 'theme', theme: 'sunset' })
    expect(pickChest([], rolls(0.9))).toEqual({ kind: 'pause' })
  })

  it('never gives a theme the person already has', () => {
    expect(pickChest(['theme:sunset'], rolls(0.6, 0))).toEqual({ kind: 'theme', theme: 'ocean' })
    expect(pickChest(['theme:sunset', 'theme:ocean', 'theme:neon', 'theme:forest'], rolls(0.6))).toEqual({ kind: 'pause' })
  })

  it('names what came out in the celebration', () => {
    expect(cheerKey('chest.open', 'points:25:stage:2')).toBe('rewards.cheer.chestPoints')
    expect(cheerCount('points:25:stage:2')).toBe(25)
    expect(cheerKey('chest.open', 'theme:ocean:stage:2')).toBe('rewards.cheer.chestTheme')
  })
})
