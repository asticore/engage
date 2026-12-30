import { describe, expect, it } from 'vitest'
import { splitGlobalParts } from '@/admin/settings/splitGlobal'
import { asSwitches } from '@/admin/views/EditForm'
import type { Field } from '@/engine'

const group = (name: string, label: string): Field => ({ name, type: 'group', label, admin: { description: 'When.' }, fields: [{ name: 'enabled', type: 'checkbox', label: 'Send this email', admin: { description: 'Untick to stop.' } }] })

describe('automated email switches', () => {
  const fields = [group('a', 'Subscription started'), group('b', 'Payment received')]
  it('stays one dropdown', () => {
    expect(splitGlobalParts(fields as never, { slug: 'email-schedule', switchList: true })).toBeNull()
  })
  it('names each switch after its group and joins both descriptions', () => {
    const [first] = asSwitches(fields) as unknown as { name: string; fields: { label: string; admin: { description: string } }[] }[]
    expect(first.name).toBe('a')
    expect(first.fields[0].label).toBe('Subscription started')
    expect(first.fields[0].admin.description).toBe('When. Untick to stop.')
  })
})
