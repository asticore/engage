import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { createElement as h } from 'react'

import { PreviewAsPicker } from '@/views/visualEditor/PreviewAsPicker'

const KEY = 'eg-preview-as:12'
const ctx = { post: { title: 'Hello' } }

function mockFetch(itemStatus: number) {
  return vi.fn(async (url: string) => {
    if (url.includes('&id=')) {
      return itemStatus === 200
        ? { ok: true, json: async () => ({ context: ctx }) }
        : { ok: false, status: itemStatus, json: async () => ({}) }
    }
    return { ok: true, json: async () => ({ items: [{ id: 7, title: 'Hello' }] }) }
  })
}

describe('PreviewAsPicker storageKey', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('restores the stored item and audience once the collection is known', async () => {
    window.sessionStorage.setItem(KEY, JSON.stringify({ picked: '7', audience: 'members' }))
    vi.stubGlobal('fetch', mockFetch(200))
    const onContext = vi.fn()
    render(h(PreviewAsPicker, { kind: 'single-post', onContext, storageKey: KEY }))
    await waitFor(() => expect(onContext).toHaveBeenLastCalledWith({ ...ctx, audience: 'members' }))
  })

  it('does not restore a picked item while the kind is unknown, only the audience', async () => {
    window.sessionStorage.setItem(KEY, JSON.stringify({ picked: '7', audience: 'guests' }))
    const fetchMock = mockFetch(200)
    vi.stubGlobal('fetch', fetchMock)
    const onContext = vi.fn()
    render(h(PreviewAsPicker, { kind: null, onContext, storageKey: KEY }))
    await waitFor(() => expect(onContext).toHaveBeenLastCalledWith({ audience: 'guests' }))
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('&id='))).toBe(false)
  })

  it('forgets a stored item that no longer loads and keeps the audience', async () => {
    window.sessionStorage.setItem(KEY, JSON.stringify({ picked: '7', audience: 'members' }))
    vi.stubGlobal('fetch', mockFetch(404))
    const onContext = vi.fn()
    render(h(PreviewAsPicker, { kind: 'single-post', onContext, storageKey: KEY }))
    await waitFor(() => expect(onContext).toHaveBeenLastCalledWith({ audience: 'members' }))
    expect(JSON.parse(window.sessionStorage.getItem(KEY) || '{}')).toEqual({ picked: '', audience: 'members' })
  })

  it('writes the audience the person picks', async () => {
    vi.stubGlobal('fetch', mockFetch(200))
    const onContext = vi.fn()
    const { getByLabelText } = render(h(PreviewAsPicker, { kind: 'single-post', onContext, storageKey: KEY }))
    fireEvent.change(getByLabelText('Preview audience'), { target: { value: 'guests' } })
    expect(JSON.parse(window.sessionStorage.getItem(KEY) || '{}')).toEqual({ picked: '', audience: 'guests' })
    expect(onContext).toHaveBeenLastCalledWith({ audience: 'guests' })
  })

  it('stores nothing without a storageKey', async () => {
    vi.stubGlobal('fetch', mockFetch(200))
    const onContext = vi.fn()
    const { getByLabelText } = render(h(PreviewAsPicker, { kind: 'single-post', onContext }))
    fireEvent.change(getByLabelText('Preview audience'), { target: { value: 'members' } })
    expect(window.sessionStorage.length).toBe(0)
  })
})
