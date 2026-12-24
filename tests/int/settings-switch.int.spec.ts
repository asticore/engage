import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { createElement as h, type ReactNode } from 'react'

vi.mock('@/engine/ui', async () => {
  const ctx = await import('@/admin/context/DocumentInfoContext')
  return { useField: () => ({ value: true, setValue: vi.fn() }), useDocumentInfo: ctx.useDocumentInfo }
})
vi.mock('@/admin/i18n/AdminUiProvider', () => ({ useAdminFieldLabel: () => (_p: string, _n: string, text: string) => text }))

import { DocumentInfoProvider } from '@/admin/context/DocumentInfoContext'
import { CheckboxFieldRenderer } from '@/admin/fields/CheckboxField'

const field = { name: 'enabled', type: 'checkbox', label: 'Enabled' } as never
const inside = (globalSlug: string | undefined, node: ReactNode) =>
  h(DocumentInfoProvider, { value: { globalSlug, collectionSlug: globalSlug ? undefined : 'pages', id: 1 }, children: node })

describe('checkbox fields on settings pages', () => {
  afterEach(() => cleanup())

  it('renders a switch on a global (settings) page', () => {
    const { container } = render(inside('site-settings', h(CheckboxFieldRenderer, { field, path: 'enabled' })))
    const input = container.querySelector('input')!
    expect(input.getAttribute('role')).toBe('switch')
    expect(input.classList.contains('eg-switch')).toBe(true)
    expect(input.getAttribute('type')).toBe('checkbox')
  })

  it('keeps a plain checkbox on a collection edit form', () => {
    const { container } = render(inside(undefined, h(CheckboxFieldRenderer, { field, path: 'enabled' })))
    const input = container.querySelector('input')!
    expect(input.getAttribute('role')).toBeNull()
    expect(input.classList.contains('eg-switch')).toBe(false)
  })

  it('keeps a plain checkbox when there is no document provider at all', () => {
    const { container } = render(h(CheckboxFieldRenderer, { field, path: 'enabled' }))
    expect(container.querySelector('input')!.getAttribute('role')).toBeNull()
  })
})
