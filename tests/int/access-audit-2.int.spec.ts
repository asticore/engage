import { describe, expect, it } from 'vitest'

import { Users } from '@/collections/Users'
import { assertDocAccess } from '@/features/roles/docAccess'
import { deniedFolders, deniedMediaIds } from '@/features/media/folderGuard'
import { blankRecord } from '@/features/media/folderRecords'

type Field = { name?: string; access?: Record<string, (a: never) => boolean> }
const field = (name: string): Field => (Users.fields as Field[]).find((f) => f.name === name) as Field

describe('users verification fields are server-only', () => {
  it.each(['emailVerifiedAt', 'emailVerifyTokenHash', 'emailVerifyExpiresAt'])('%s cannot be written by a customer', (name) => {
    const access = field(name).access
    expect(access?.create?.({} as never)).toBe(false)
    expect(access?.update?.({} as never)).toBe(false)
  })
})

describe('assertDocAccess', () => {
  const engine = {} as never
  it('refuses a user with no grant on the content collection', async () => {
    const result = await assertDocAccess({ isAdmin: false, user: { id: 5, roles: ['customer'] }, engine } as never, 'pages', 3, 'update')
    expect(result.ok).toBe(false)
  })
  it('lets an editor through and always lets an admin through', async () => {
    expect((await assertDocAccess({ isAdmin: false, user: { id: 5, roles: ['editor'] }, engine } as never, 'pages', 3, 'update')).ok).toBe(true)
    expect((await assertDocAccess({ isAdmin: true, user: { id: 1, roles: ['admin'] }, engine } as never, 'pages', 3, 'update')).ok).toBe(true)
  })
})

describe('media folder guard', () => {
  const restricted = { ...blankRecord('secret'), allowedRoles: ['admin'] }
  const rows: Record<string, unknown[]> = {
    'SELECT * FROM eg_media_folders': [],
  }
  void rows
  const d1 = (records: unknown[], media: Array<{ id: number; folder: string }>) =>
    ({
      prepare: (sql: string) => ({
        bind: (..._args: unknown[]) => ({
          all: async () => ({ results: sql.includes('eg_media_folders') ? records : media }),
          run: async () => ({}),
          first: async () => null,
        }),
      }),
    }) as never
  const record = (r: typeof restricted) => ({ path: r.path, allowed_roles: r.allowedRoles.join(','), allowed_companies: '', color: '#888888', description: '', alt_prefix: '', default_licence: '', visibility: 'inherit' })

  it('admins are never held back', async () => {
    expect(await deniedFolders(d1([record(restricted)], []), { id: 1, roles: ['admin'] }, true)).toEqual([])
  })
  it('a viewer is denied the restricted folder and the files in it', async () => {
    const db = d1([record(restricted)], [{ id: 7, folder: 'secret/q1' }, { id: 8, folder: 'public' }])
    expect(await deniedFolders(db, { id: 2, roles: ['viewer'] }, false)).toEqual(['secret'])
    expect(await deniedMediaIds(db, { id: 2, roles: ['viewer'] }, false, [7, 8])).toEqual([7])
  })
})
