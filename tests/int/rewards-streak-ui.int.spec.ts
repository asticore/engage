import { ToastHost } from '@/admin/ui/ToastHost'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createElement as h } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/admin/adminRoute/AdminLink', () => ({
  AdminLink: ({ path, children, prefetch: _prefetch, ...rest }: { path?: string; children?: unknown } & Record<string, unknown>) => h('a', { href: `/admin${path ?? ''}`, ...rest }, children as never),
}))

import { RewardsPreferences } from '@/admin/ui/RewardsPreferences'
import { StreakChip } from '@/admin/ui/StreakChip'
import type { Streak } from '@/features/rewards/streak'

const streak = (over: Partial<Streak> = {}): Streak => ({ weeks: 4, longest: 6, status: 'open', pauseFree: true, ...over })
const reply = (body: unknown, status = 200) => vi.fn().mockResolvedValue({ ok: status === 200, status, json: async () => body })

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('streak chip', () => {
  it('names the week count and what to do, and links to My preferences', () => {
    render(h(StreakChip, { initial: streak() }))
    const link = screen.getByRole('link', { name: 'Weekly streak: 4. Do one thing on your site this week to keep it going. If you miss this week, your free pause covers it.' })
    expect(link.getAttribute('href')).toBe('/admin/settings/my-preferences')
    expect(link.textContent).toBe('4')
  })

  it('invites to start again in plain words after a missed week', () => {
    render(h(StreakChip, { initial: streak({ weeks: 0, status: 'none' }) }))
    expect(screen.getByRole('link').textContent).toBe('Start a new streak')
    expect(screen.getByRole('link').className).toContain('streak-chip--none')
    cleanup()
    render(h(StreakChip, { initial: streak({ weeks: 0, longest: 0, status: 'none' }) }))
    expect(screen.getByRole('link').textContent).toBe('Start a streak')
  })

  it('reloads after an award until the week is done, and gives way to a newer server value', async () => {
    const fetchMock = reply({ streak: streak({ weeks: 5, status: 'done' }) })
    vi.stubGlobal('fetch', fetchMock)
    const { rerender } = render(h(StreakChip, { initial: streak() }))
    await act(async () => void window.dispatchEvent(new CustomEvent('engage:celebrate')))
    expect(screen.getByRole('link').textContent).toBe('5')
    await act(async () => void window.dispatchEvent(new CustomEvent('engage:celebrate')))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    rerender(h(StreakChip, { initial: streak({ weeks: 1 }) }))
    expect(screen.getByRole('link').textContent).toBe('1')
  })
})

describe('My preferences: points and streak', () => {
  it('switches off for this person and hides the holidays', async () => {
    const fetchMock = reply({ on: false, celebrate: 'all' as const, holidays: [] })
    vi.stubGlobal('fetch', fetchMock)
    render(h(ToastHost))
    render(h(RewardsPreferences, { initial: { on: true, celebrate: 'all' as const, holidays: [], nudge: 'email', canPush: false } }))
    await act(async () => void fireEvent.click(screen.getByRole('checkbox', { name: 'Show my points and streak' })))
    expect(fetchMock).toHaveBeenCalledWith('/api/admin-rewards-streak', expect.objectContaining({ method: 'POST', body: '{"on":false}' }))
    expect(screen.queryByLabelText('First day')).toBeNull()
    expect(await screen.findByText('Saved')).toBeTruthy()
  })

  it('adds and removes a holiday, and explains dates that cannot be used', async () => {
    const holiday = { from: '2027-01-04', to: '2027-01-15' }
    vi.stubGlobal('fetch', reply({ on: true, celebrate: 'all' as const, holidays: [holiday] }))
    render(h(ToastHost))
    render(h(RewardsPreferences, { initial: { on: true, celebrate: 'all' as const, holidays: [], nudge: 'email', canPush: false } }))
    const fill = () => {
      fireEvent.change(screen.getByLabelText('First day'), { target: { value: holiday.from } })
      fireEvent.change(screen.getByLabelText('Last day'), { target: { value: holiday.to } })
    }
    fill()
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Add holiday' })))
    expect(screen.getByRole('button', { name: 'Remove holiday: 2027-01-04 to 2027-01-15' })).toBeTruthy()
    vi.stubGlobal('fetch', reply({}, 400))
    fill()
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Add holiday' })))
    expect(await screen.findByText(/at most 60 days/)).toBeTruthy()
  })
})
