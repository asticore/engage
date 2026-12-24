import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MilestoneHost } from '@/features/rewards/ui/MilestoneHost'
import { SHOW_MS } from '@/features/rewards/ui/MilestoneToast'

const fire = (detail: unknown) => act(() => void window.dispatchEvent(new CustomEvent('engage:celebrate', { detail })))
const title = () => document.querySelector('.milestone__title')?.textContent ?? null

describe('milestone toast', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.useFakeTimers()
    fetchMock = vi.fn(async () => ({ ok: true }) as Response)
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('shows waiting milestones one at a time, records them as seen and closes by itself', () => {
    render(React.createElement(MilestoneHost, { waiting: [{ id: 2, action: 'sale.first', itemId: 'orders:1' }, { id: 3, action: 'streak.reach', itemId: 'weeks:4:2026-12-21' }] }))
    expect(title()).toBe('Your first order is in')
    expect(fetchMock).toHaveBeenCalledWith('/api/admin-rewards', expect.objectContaining({ method: 'POST', body: '{"seen":2}' }))
    act(() => vi.advanceTimersByTime(SHOW_MS))
    expect(title()).toBe('4 weeks in a row')
    fireEvent.click(screen.getByRole('button', { name: 'Close', hidden: true }))
    expect(title()).toBeNull()
  })

  it('ignores ordinary awards and repeats', () => {
    render(React.createElement(MilestoneHost, { waiting: [] }))
    fire({ id: 4, action: 'post.publish', itemId: 'posts:1' })
    expect(title()).toBeNull()
    fire({ id: 5, action: 'page.publish', itemId: 'pages:1' })
    fire({ id: 5, action: 'page.publish', itemId: 'pages:1' })
    expect(title()).toBe('Your page is live')
    expect(fetchMock).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(SHOW_MS))
    expect(title()).toBeNull()
  })

  it('waits while the pointer is on it', () => {
    render(React.createElement(MilestoneHost, { waiting: [{ id: 6, action: 'stage.finish', itemId: 'stage:2' }] }))
    fireEvent.pointerEnter(document.querySelector('.milestone')!)
    act(() => vi.advanceTimersByTime(SHOW_MS * 2))
    expect(title()).toBe('Stage 2 finished')
  })
})
