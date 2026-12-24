// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { ADMIN_THEMES } from '@/features/rewards/catalogue'
import { parseInventory } from '@/features/rewards/inventory'
import { settleWeeks } from '@/features/rewards/streak'
import { rewardThemeCss, THEME_COLOURS } from '@/features/rewards/themes'
import { adminAccentCheck } from '@/features/themeStyles/adminAccent'

describe('rewards shop', () => {
  it.each(ADMIN_THEMES)('%s passes the contrast check in light and dark', (name) => {
    expect(adminAccentCheck({ id: name, name, system: false, ...THEME_COLOURS[name] })).toEqual({ light: true, dark: true })
    expect(rewardThemeCss(name)).toContain(":root:root:root[data-theme='dark']")
  })

  it('ignores an unknown palette and a damaged record', () => {
    expect(rewardThemeCss('</style>')).toBe('')
    expect(parseInventory('{')).toMatchObject({ unlocks: [], pauses: 0, spent: 0 })
  })

  it('keeps the streak through a second missed week only when a pause week covers it', () => {
    const state = { through: '2026-03-02', count: 3, longest: 3, pausedMonth: '2026-03' }
    expect(settleWeeks(state, [], [], '2026-03-16')?.count).toBe(0)
    expect(settleWeeks(state, [], [], '2026-03-16', () => true)?.count).toBe(3)
  })
})
