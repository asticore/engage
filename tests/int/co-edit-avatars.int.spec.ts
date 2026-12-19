import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { createElement as h } from 'react'
import { CoEditAvatars } from '@/admin/views/EditLockBanner'

const member = (n: number, label: string) => ({ clientId: `c${n}`, label, color: '#4f46e5', selected: null as string | null, self: false, photo: undefined as string | undefined })
const handle = (others: ReturnType<typeof member>[], available: boolean | null = true) =>
  ({ available, others, clientId: 'me', pushOps: () => {}, pushSaved: () => {} }) as never

describe('CoEditAvatars', () => {
  afterEach(cleanup)

  it('renders nothing with nobody else or co-editing off', () => {
    expect(render(h(CoEditAvatars, { coEdit: handle([]) })).container.innerHTML).toBe('')
    cleanup()
    expect(render(h(CoEditAvatars, { coEdit: handle([member(1, 'Ann Lee')], false) })).container.innerHTML).toBe('')
  })

  it('shows initials with the full name as the hover label', () => {
    const { container } = render(h(CoEditAvatars, { coEdit: handle([member(1, 'Ann Lee'), member(2, 'Matt')]) }))
    const badges = container.querySelectorAll('.co-edit-avatar')
    expect(badges.length).toBe(2)
    expect(badges[0]!.textContent).toContain('AL')
    expect(badges[0]!.querySelector('.co-edit-avatar__tip')!.textContent).toBe('Ann Lee')
    expect(badges[1]!.getAttribute('aria-label')).toBe('Matt')
  })

  it('collapses past four into a +N badge listing the rest', () => {
    const six = [1, 2, 3, 4, 5, 6].map((n) => member(n, `Person ${n}`))
    const { container } = render(h(CoEditAvatars, { coEdit: handle(six) }))
    expect(container.querySelectorAll('.co-edit-avatar').length).toBe(5)
    expect(container.querySelector('.co-edit-avatar--more')!.textContent).toContain('+2')
  })
})

describe('CoEditAvatars photo', () => {
  afterEach(cleanup)
  it('shows the profile picture when there is one', () => {
    const withPhoto = { ...member(1, 'Ann Lee'), photo: '/media/ann.png' }
    const { container } = render(h(CoEditAvatars, { coEdit: handle([withPhoto]) }))
    expect(container.querySelector('img.co-edit-avatar__img')!.getAttribute('src')).toBe('/media/ann.png')
  })
})
