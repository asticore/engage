import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createElement as h, type FormEvent } from 'react'

import { confirmFormSubmit } from '@/admin/ui/inPageDialog'
import { EditLockBanner } from '@/admin/views/EditLockBanner'
import { NAV_STRUCTURE } from '@/components/admin/nav/navStructure'
import { adminCollectionPath } from '@/admin/adminPaths'
import { CoEditRoom } from '@/features/coEditing/CoEditRoom'

const handle = (removed: 'kicked' | 'idle' | null) => ({ available: true as const, others: [] as never[], clientId: 'c1', pushOps: () => {}, pushSaved: () => {}, removed, idleMs: 0, kick: () => {}, setIdleMinutes: () => {} })

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('a person removed from a page', () => {
  it('is told so in the plain form editor, and saving is blocked', () => {
    const onLockedByOther = vi.fn()
    render(h(EditLockBanner, { collectionSlug: 'pages', id: 5, coEdit: handle('kicked'), onLockedByOther }))
    expect(screen.getByTestId('co-edit-removed').textContent).toContain('An admin removed you')
    expect(onLockedByOther).toHaveBeenLastCalledWith(true)
  })

  it('leaves everyone else free to save', () => {
    const onLockedByOther = vi.fn()
    render(h(EditLockBanner, { collectionSlug: 'pages', id: 5, coEdit: handle(null), onLockedByOther }))
    expect(screen.queryByTestId('co-edit-removed')).toBeNull()
    expect(onLockedByOther).not.toHaveBeenCalledWith(true)
  })

  it('typing in a form counts as activity for the idle timeout', async () => {
    const now = vi.spyOn(Date, 'now')
    const room = new CoEditRoom()
    const send = async (at: number, action: string, extra: Record<string, unknown> = {}) => {
      now.mockReturnValue(at)
      const res = await room.fetch(new Request('https://room.internal/', { method: 'POST', body: JSON.stringify({ userId: 1, label: 'A', clientId: 'a', action, ...extra }) }))
      return (await res.json()) as { removed?: string }
    }
    const minute = 60_000
    await send(0, 'join')
    await send(0, 'timeout', { minutes: 5 })
    for (let m = 0.5; m <= 8; m += 0.5) await send(m * minute, m === 4 ? 'active' : 'poll')
    expect((await send(8.5 * minute, 'poll')).removed).toBeUndefined()
    for (let m = 9; m <= 9.5; m += 0.5) await send(m * minute, 'poll')
    expect((await send(10 * minute, 'poll')).removed).toBe('idle')
  })
})

describe('sidebar', () => {
  it('keeps the raw order tables out of the sidebar but at the same address', () => {
    const shop = NAV_STRUCTURE.find((group) => group.label === 'Shop')!
    for (const slug of ['carts', 'addresses', 'transactions']) {
      expect(shop.entities.find((entity) => entity.slug === slug)?.hidden, slug).toBe(true)
      expect(adminCollectionPath(slug)).toBe(`/admin/shop/${slug}`)
    }
  })

  it('puts every Tools item under a sub-heading, each heading in one run', () => {
    const tools = NAV_STRUCTURE.find((group) => group.label === 'Tools')!
    const runs = tools.entities.map((entity) => entity.section).filter((section, i, all) => section !== all[i - 1])
    expect(runs).toEqual(['nav.sub.sales', 'nav.sub.conversations', 'nav.sub.agency', 'nav.sub.work'])
  })
})

describe('confirm before submitting a form', () => {
  const setup = () => {
    HTMLDialogElement.prototype.showModal = function () { this.open = true }
    HTMLDialogElement.prototype.close = function () { this.open = false }
    const sent = vi.fn()
    const nativeConfirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(
      h('form', {
        'data-testid': 'form',
        onSubmit: (event: FormEvent<HTMLFormElement>) => {
          confirmFormSubmit(event, 'Remove this address?', { confirmLabel: 'Remove', cancelLabel: 'Keep' })
          if (event.defaultPrevented) return
          event.preventDefault()
          sent()
        },
      }),
    )
    fireEvent.submit(screen.getByTestId('form'))
    return { sent, nativeConfirm }
  }

  it('submits once after the person confirms, without the browser pop-up', async () => {
    const { sent, nativeConfirm } = setup()
    expect(sent).not.toHaveBeenCalled()
    await act(async () => screen.getByText('Remove').click())
    expect(sent).toHaveBeenCalledTimes(1)
    expect(nativeConfirm).not.toHaveBeenCalled()
    fireEvent.submit(screen.getByTestId('form'))
    expect(sent).toHaveBeenCalledTimes(1)
    await act(async () => screen.getByText('Keep').click())
  })

  it('does nothing when the person cancels', async () => {
    const { sent } = setup()
    await act(async () => screen.getByText('Keep').click())
    expect(sent).not.toHaveBeenCalled()
    expect(document.querySelector('dialog')).toBeNull()
  })
})
