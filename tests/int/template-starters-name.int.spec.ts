// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

const create = vi.fn(async (_args: unknown) => ({ id: 4 }))

vi.mock('@/admin/auth', () => ({
  getAdminContext: async () => ({ user: {}, isAdmin: true, can: () => true, engine: { create } }),
  hasAdminPanelAccess: () => true,
}))

import { STARTERS } from '@/features/siteTemplates/starters'
import { POST } from '@/app/(engage)/api/admin-template-starters/route'

const post = (body: unknown) =>
  POST(new Request('http://localhost/api/admin-template-starters', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }))

describe('admin-template-starters POST name', () => {
  beforeEach(() => create.mockClear())

  it('uses the given name for a blank template, trimmed', async () => {
    const res = await post({ kind: 'header', name: '  Main header  ' })
    expect(res.status).toBe(200)
    expect(create.mock.calls[0][0]).toMatchObject({ data: { name: 'Main header' } })
  })

  it('uses the given name for a starter template', async () => {
    await post({ starterId: STARTERS[0].id, name: 'Spring page' })
    expect(create.mock.calls[0][0]).toMatchObject({ data: { name: 'Spring page', kind: STARTERS[0].kind } })
  })

  it('keeps the default name when no name is sent or it is blank', async () => {
    await post({ starterId: STARTERS[0].id })
    expect(create.mock.calls[0][0]).toMatchObject({ data: { name: `${STARTERS[0].label} (draft)` } })
    await post({ kind: 'header', name: '   ' })
    expect((create.mock.calls[1][0] as { data: { name: string } }).data.name).toMatch(/\(draft\)$/)
  })

  it('removes control characters and cuts the name to 120 characters', async () => {
    await post({ kind: 'header', name: `A\u0007${'b'.repeat(200)}` })
    const name = (create.mock.calls[0][0] as { data: { name: string } }).data.name
    expect(name).toBe(`A${'b'.repeat(119)}`)
    expect(name.length).toBe(120)
  })
})
