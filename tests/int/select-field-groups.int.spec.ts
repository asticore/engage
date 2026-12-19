import { describe, expect, it } from 'vitest'
import { timeZoneGroups } from '@/admin/fields/SelectField'
import { TIME_ZONE_OPTIONS } from '@/features/site/detailsModel'

describe('Time zone select groups', () => {
  it('groups the site time zones by region and keeps every option', () => {
    const groups = timeZoneGroups(TIME_ZONE_OPTIONS)!
    expect(groups.map((g) => g.label)).toEqual(['Pacific', 'Australia', 'Asia', 'Africa', 'Europe', 'Americas', 'Other'])
    expect(groups.flatMap((g) => g.options)).toHaveLength(TIME_ZONE_OPTIONS.length)
  })
  it('leaves short and non-zone lists alone', () => {
    expect(timeZoneGroups([{ label: 'A', value: 'a' }])).toBeNull()
    expect(timeZoneGroups(Array.from({ length: 13 }, (_, i) => ({ label: String(i), value: `v${i}` })))).toBeNull()
  })
})

describe('long multi-pick lists', () => {
  it('switches to the filterable checkbox list above 12 options', async () => {
    const { LONG_MULTI_LIST } = await import('@/admin/fields/SelectField')
    expect(LONG_MULTI_LIST).toBe(12)
  })
})
