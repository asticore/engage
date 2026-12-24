// Points counter: which saves count, the one check after a save, the counter total, celebrations and the reduced-motion path.
import { act, cleanup, render, screen } from '@testing-library/react'
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { REWARD_ACTIONS } from '@/features/rewards/rewardActions'
import { PointsCounter } from '@/features/rewards/ui/PointsCounter'
import { PointsListener } from '@/features/rewards/ui/PointsListener'
import { watchedSave } from '@/features/rewards/ui/pointsStore'

const origin = window.location.origin

function save(path: string, method = 'POST') {
  act(() => {
    window.dispatchEvent(new CustomEvent('engage:admin-saved', { detail: { url: `${origin}${path}`, method } }))
  })
}

async function flush() {
  await act(async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve()
  })
}

async function settle(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
  await flush()
}

function serverAnswer(body: unknown) {
  return { ok: true, json: async () => body } as Response
}

function listener(total = 100, lastId = 5) {
  return React.createElement(PointsListener, { total, lastId })
}

function counter(total = 100) {
  return React.createElement(PointsCounter, { id: 'test', total })
}

const publish = { on: true, total: 120, awards: [{ id: 7, action: 'page.publish', itemId: 'pages:9', points: 20 }] }

let fetchMock: ReturnType<typeof vi.fn>
let animate: ReturnType<typeof vi.fn>

beforeEach(() => {
  vi.useFakeTimers()
  fetchMock = vi.fn(async () => serverAnswer({ on: false }))
  vi.stubGlobal('fetch', fetchMock)
  animate = vi.fn(() => ({ onfinish: null }))
  Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: animate })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  delete (Element.prototype as { animate?: unknown }).animate
  delete (window as { matchMedia?: unknown }).matchMedia
  document.querySelectorAll('.points-fly').forEach((el) => el.remove())
})

describe('watchedSave', () => {
  it('counts POST and PATCH saves to the earning paths, with an optional single id', () => {
    expect(watchedSave(new URL(`${origin}/api/pages`), 'POST')).toBe(true)
    expect(watchedSave(new URL(`${origin}/api/posts/12`), 'PATCH')).toBe(true)
    expect(watchedSave(new URL(`${origin}/api/media/3`), 'post')).toBe(true)
    expect(watchedSave(new URL(`${origin}/api/admin-bulk`), 'POST')).toBe(true)
  })

  it('rejects reads, deletes, deeper paths, unknown paths and draft or autosave saves', () => {
    expect(watchedSave(new URL(`${origin}/api/pages`), 'GET')).toBe(false)
    expect(watchedSave(new URL(`${origin}/api/pages/12`), 'DELETE')).toBe(false)
    expect(watchedSave(new URL(`${origin}/api/pages/12/extra`), 'POST')).toBe(false)
    expect(watchedSave(new URL(`${origin}/api/admin-bulk/3`), 'POST')).toBe(false)
    expect(watchedSave(new URL(`${origin}/api/unknown`), 'POST')).toBe(false)
    expect(watchedSave(new URL(`${origin}/api/pages?draft=true`), 'POST')).toBe(false)
    expect(watchedSave(new URL(`${origin}/api/pages/4?autosave=true`), 'PATCH')).toBe(false)
  })
})

describe('PointsListener', () => {
  it('updates the total without the flying number when celebrations are not "all"', async () => {
    fetchMock.mockImplementationOnce(async () => serverAnswer(publish))
    render(React.createElement(React.Fragment, null, React.createElement(PointsListener, { total: 100, lastId: 5, fly: false }), counter()))
    save('/api/pages')
    await settle(1200)
    expect(screen.getByRole('button', { name: '120 points' })).toBeTruthy()
    expect(document.querySelector('.points-fly')).toBeNull()
  })

  it('sends one check after a save, updates the total and celebrates a publish', async () => {
    fetchMock.mockImplementationOnce(async () => serverAnswer(publish))
    const celebrate = vi.fn()
    window.addEventListener('engage:celebrate', celebrate)
    render(React.createElement(React.Fragment, null, listener(), counter()))

    save('/api/pages')
    save('/api/pages/9')
    await settle(1199)
    expect(fetchMock).not.toHaveBeenCalled()
    await settle(1)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0][0])).toBe('/api/admin-rewards?after=5')
    expect(screen.getByRole('button', { name: '120 points' })).toBeTruthy()
    expect(celebrate).toHaveBeenCalledTimes(1)
    expect(celebrate).toHaveBeenCalledWith(expect.objectContaining({ detail: { id: 7, action: 'page.publish', itemId: 'pages:9', milestone: true, points: 20 } }))
    window.removeEventListener('engage:celebrate', celebrate)
  })

  it('does not celebrate an automation run', async () => {
    fetchMock.mockImplementationOnce(async () => serverAnswer({ on: true, total: 101, awards: [{ id: 8, action: 'automation.run', itemId: 'automation-runs:1', points: 1 }] }))
    const celebrate = vi.fn()
    window.addEventListener('engage:celebrate', celebrate)
    render(listener())

    save('/api/admin-automations')
    await settle(1200)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(celebrate).not.toHaveBeenCalled()
    window.removeEventListener('engage:celebrate', celebrate)
  })

  it('makes no check for a draft or autosave', async () => {
    render(listener())

    save('/api/pages?draft=true')
    save('/api/posts/3?autosave=true', 'PATCH')
    await settle(5000)

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('tries once more after 3 seconds when no awards came back, then stops', async () => {
    render(listener())

    save('/api/products')
    await settle(1200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await settle(2999)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await settle(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    await settle(10000)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('flies "+N" with transform and opacity only, then removes it', async () => {
    fetchMock.mockImplementationOnce(async () => serverAnswer(publish))
    render(listener())

    save('/api/pages')
    await settle(1200)

    expect(animate).toHaveBeenCalledTimes(1)
    const [frames, options] = animate.mock.calls[0] as [Record<string, unknown>[], { duration: number }]
    expect(options.duration).toBe(900)
    for (const frame of frames) expect(Object.keys(frame).filter((key) => key !== 'offset').sort()).toEqual(['opacity', 'transform'])
    const fly = document.querySelector('.points-fly') as HTMLElement
    expect(fly.textContent).toBe('+20')
    expect(fly.getAttribute('aria-hidden')).toBe('true')
    const { onfinish } = animate.mock.results[0].value as { onfinish: () => void }
    act(() => onfinish())
    expect(document.querySelector('.points-fly')).toBeNull()
  })

  it('under reduced motion shows "+N" next to the counter without animation, for 2 seconds', async () => {
    fetchMock.mockImplementationOnce(async () => serverAnswer(publish))
    window.matchMedia = vi.fn(() => ({ matches: true })) as unknown as typeof window.matchMedia
    render(React.createElement(React.Fragment, null, listener(), counter()))

    save('/api/pages')
    await settle(1200)

    expect(animate).not.toHaveBeenCalled()
    expect(document.querySelector('.points-fly')?.textContent).toBe('+20')
    await settle(1999)
    expect(document.querySelector('.points-fly')).not.toBeNull()
    await settle(1)
    expect(document.querySelector('.points-fly')).toBeNull()
  })

  it('announces the points earned in a status region', async () => {
    fetchMock.mockImplementationOnce(async () => serverAnswer(publish))
    render(listener())

    expect(screen.getByRole('status').textContent).toBe('')
    save('/api/pages')
    await settle(1200)

    expect(screen.getByRole('status').textContent).toBe('You earned 20 points')
  })
})

describe('PointsCounter', () => {
  it('lists every reward action, highest points first, in a native popover', () => {
    render(React.createElement(React.Fragment, null, listener(42), counter(42)))

    const button = screen.getByRole('button', { name: '42 points' })
    expect(button.getAttribute('popovertarget')).toBe('points-how-test')
    const panel = document.getElementById('points-how-test') as HTMLElement
    expect(panel.getAttribute('popover')).toBe('auto')
    const rows = panel.querySelectorAll('tbody tr')
    expect(rows.length).toBe(Object.values(REWARD_ACTIONS).filter((rule) => rule.points > 0).length)
    expect(rows[0].querySelector('th')?.textContent).toBe('Your first sale')
  })
})
