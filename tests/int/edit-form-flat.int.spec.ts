import { describe, expect, it } from 'vitest'
import { isFlatForm, splitFieldSections } from '@/admin/views/EditForm'
import type { Field } from '@/engine'

const fields: Field[] = [{ name: 'rssEnabled', type: 'checkbox' }]

describe('settings forms never nest a lone card', () => {
  it('shows a global with only ungrouped fields as plain fields', () => {
    expect(isFlatForm(splitFieldSections(fields).length, fields, { globalSlug: 'blog-settings' })).toBe(true)
  })
  it('keeps cards when there are several parts, or outside a global', () => {
    expect(isFlatForm(2, fields, { globalSlug: 'blog-settings' })).toBe(false)
    expect(isFlatForm(1, fields, {})).toBe(false)
  })
})
