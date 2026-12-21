import { describe, expect, it } from 'vitest'

import { resolveSectionTabs } from '@/admin/list/viewTabs'
import { NAV_STRUCTURE } from '@/components/admin/nav/navStructure'
import { adminCollectionPath } from '@/admin/adminPaths'
import { newestByUser, planUserTierChange } from '@/features/members/bulk'
import { groupCourseProgress } from '@/features/members/admin/userProgress'

const everything = { isAdmin: true, canRead: () => true, canUpdate: () => true }

describe('Users page tabs', () => {
  it('lists Membership tiers beside Users only while Members is on', () => {
    expect(resolveSectionTabs('users', { ...everything, features: { members: true } }).map((t) => t.label)).toEqual(['Users', 'Membership tiers'])
    expect(resolveSectionTabs('users', { ...everything, features: { members: false } }).map((t) => t.label)).toEqual(['Users'])
  })

  it('marks the tiers tab unavailable without read access on tiers', () => {
    const tabs = resolveSectionTabs('users', { isAdmin: false, canRead: (slug) => slug !== 'membership-tiers', canUpdate: () => false, features: { members: true } })
    expect(tabs.find((t) => t.key === 'tiers')?.allowed).toBe(false)
  })
})

describe('sidebar', () => {
  const group = NAV_STRUCTURE.find((g) => g.label === 'Users')

  it('has one Users entry and keeps the membership collections hidden in the group', () => {
    expect(group?.entities.filter((e) => !e.hidden).map((e) => e.slug)).toEqual(['users'])
    expect(group?.entities.filter((e) => e.hidden).map((e) => e.slug).sort()).toEqual(['membership-tiers', 'memberships'])
    expect(adminCollectionPath('users')).toBe('/admin/users/users')
  })

  it('no longer lists Bulk members, Lesson progress or All settings', () => {
    const shown = NAV_STRUCTURE.flatMap((g) => g.entities.filter((e) => !e.hidden).map((e) => e.slug))
    expect(shown).not.toContain('member-bulk')
    expect(shown).not.toContain('lesson-progress')
    expect(shown).not.toContain('all-settings')
  })
})

describe('planUserTierChange', () => {
  const have = [
    { id: 1, userId: 10, tierId: 5 },
    { id: 2, userId: 11, tierId: 6 },
    { id: 3, userId: 11, tierId: 7 },
    { id: 4, userId: 12, tierId: 6 },
  ]

  it('moves the newest membership, adds one for a user without, and skips users already there', () => {
    const plan = planUserTierChange([10, 11, 12, 13], have, 6)
    expect(plan.move).toEqual([1])
    expect(plan.create).toEqual([13])
    expect(plan.skipped).toEqual([
      { userId: 11, reason: 'Already holds that tier on an older membership.' },
      { userId: 12, reason: 'Already on this tier.' },
    ])
  })

  it('finds each user newest membership by highest id', () => {
    expect(newestByUser(have).get(11)?.id).toBe(3)
  })
})

describe('groupCourseProgress', () => {
  it('counts ticked lessons per course with the enrolment and total', () => {
    const rows = groupCourseProgress(
      [
        { course: { id: 1, title: 'Zebra' }, completed: true, completedAt: '2026-01-02T00:00:00Z' },
        { course: { id: 1, title: 'Zebra' }, completed: true, completedAt: '2026-01-05T00:00:00Z' },
        { course: { id: 1, title: 'Zebra' }, completed: false },
        { course: { id: 2, title: 'Alpha' }, completed: true },
      ],
      [{ course: { id: 1, title: 'Zebra' }, status: 'active' }, { course: { id: 3, title: 'Mid' }, status: 'completed' }],
      new Map([['1', 4]]),
    )
    expect(rows.map((r) => r.title)).toEqual(['Alpha', 'Mid', 'Zebra'])
    const zebra = rows.find((r) => r.title === 'Zebra')
    expect(zebra).toMatchObject({ done: 2, total: 4, enrolment: 'active', lastAt: '2026-01-05T00:00:00Z' })
    expect(rows.find((r) => r.title === 'Mid')).toMatchObject({ done: 0, enrolment: 'completed' })
  })
})
