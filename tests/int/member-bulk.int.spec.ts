import { describe, expect, it } from 'vitest'

import { csvCell, filterSortMembers, memberTemplateCsv, parseMemberCsv, planImport, planTierMove, splitCsv, summarizePlan, toCsv, type ListRow } from '@/features/members/bulk'

const tiers = [{ id: 1, slug: 'gold', name: 'Gold' }, { id: 2, slug: 'silver', name: 'Silver Plus' }]

describe('member bulk csv', () => {
  it('splits quoted cells and CRLF', () => {
    expect(splitCsv('a,b\r\n"x, y","say ""hi"""\r\n')).toEqual([['a', 'b'], ['x, y', 'say "hi"']])
  })
  it('needs an email column', () => {
    expect(parseMemberCsv('name\nbob').ok).toBe(false)
  })
  it('reads aliases and lowercases emails', () => {
    const r = parseMemberCsv('Email Address,Level,Expires\nBOB@x.com,gold,2027-01-01')
    expect(r.ok && r.rows[0]).toMatchObject({ email: 'bob@x.com', tier: 'gold', renewsAt: '2027-01-01', line: 2 })
  })
})

describe('planImport', () => {
  const rows = (text: string) => {
    const r = parseMemberCsv(text)
    if (r.ok === false) throw new Error(r.error)
    return r.rows
  }
  it('creates, updates and skips with reasons', () => {
    const plan = planImport(
      rows('email,tier,status\na@x.com,gold,active\nb@x.com,Silver Plus,\nc@x.com,gold,\nd@x.com,bronze,\nbad,gold,\na@x.com,gold,'),
      tiers,
      new Map([['a@x.com', 10], ['b@x.com', 11]]),
      [{ id: 99, userId: 11, tierId: 2 }],
    )
    expect(plan.map((p) => p.action)).toEqual(['create', 'update', 'skip', 'skip', 'skip', 'skip'])
    expect(plan[1]).toMatchObject({ membershipId: 99, status: 'active' })
    expect(plan[2].message).toMatch(/No account/)
    expect(plan[5].message).toMatch(/earlier/)
  })
  it('uses the default tier for blank cells and rejects bad status or dates', () => {
    const plan = planImport(rows('email,tier,status,renews\na@x.com,,,\nb@x.com,gold,weird,\nc@x.com,gold,,notadate'), tiers, new Map([['a@x.com', 1], ['b@x.com', 2], ['c@x.com', 3]]), [], 'gold')
    expect(plan.map((p) => p.action)).toEqual(['create', 'skip', 'skip'])
  })
})

describe('filterSortMembers', () => {
  const list: ListRow[] = [
    { id: 1, email: 'b@x.com', name: 'Bea', tierId: 1, tier: 'Gold', status: 'active', startedAt: null, renewsAt: '2027-02-01' },
    { id: 2, email: 'a@x.com', name: 'Al', tierId: 2, tier: 'Silver', status: 'expired', startedAt: null, renewsAt: null },
    { id: 3, email: 'c@x.com', name: 'Cy', tierId: 1, tier: 'Gold', status: 'active', startedAt: null, renewsAt: '2027-01-01' },
  ]
  it('filters by tier, status and text', () => {
    expect(filterSortMembers(list, { tier: 1 }).map((r) => r.id)).toEqual([1, 3])
    expect(filterSortMembers(list, { status: 'expired' })).toHaveLength(1)
    expect(filterSortMembers(list, { q: 'cy' })).toHaveLength(1)
  })
  it('sorts with blanks last either way', () => {
    expect(filterSortMembers(list, { sort: 'renewsAt', dir: 'asc' }).map((r) => r.id)).toEqual([3, 1, 2])
    expect(filterSortMembers(list, { sort: 'renewsAt', dir: 'desc' }).map((r) => r.id)).toEqual([1, 3, 2])
  })
})

describe('bulk helpers', () => {
  it('quotes csv cells and the template parses back', () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""')
    expect(toCsv([['x', 'y z'], ['1,2', '']])).toBe('x,y z\r\n"1,2",\r\n')
    const t = parseMemberCsv(memberTemplateCsv(tiers))
    expect(t.ok && t.rows.map((r) => r.tier)).toEqual(['gold', 'silver'])
  })
  it('summarizes a plan', () => {
    expect(summarizePlan([{ action: 'create' }, { action: 'skip' }, { action: 'skip' }])).toEqual({ create: 1, update: 0, skip: 2 })
  })
  it('skips tier moves that would duplicate or change nothing', () => {
    const ms = [{ id: 1, userId: 10, tierId: 1 }, { id: 2, userId: 10, tierId: 2 }, { id: 3, userId: 11, tierId: 2 }, { id: 4, userId: 12, tierId: 1 }]
    const r = planTierMove([1, 2, 3, 4, 9], ms, 2)
    expect(r.move).toEqual([4])
    expect(r.skipped.map((s) => s.id)).toEqual([1, 2, 3, 9])
  })
})
