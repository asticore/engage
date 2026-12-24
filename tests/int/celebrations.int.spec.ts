import { describe, expect, it, afterEach } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement as h, Fragment } from 'react'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { AdminUiProvider } from '@/admin/i18n/AdminUiProvider'
import { UI_STRING_SOURCE } from '@/features/uiStrings/keys'
import { celebrate, shouldCelebrate, type Celebration } from '@/features/rewards/celebrations/celebrate'
import { CAPTIONS, fillCaption, momentForAction, pickCaption, type Caption, type Moment } from '@/features/rewards/celebrations/captions'
import { MASCOT_NAME, MASCOT_POSES } from '@/features/rewards/celebrations/poses'
import { MascotArt } from '@/features/rewards/celebrations/MascotArt'
import { CelebrationHost } from '@/features/rewards/celebrations/CelebrationHost'

const SRC = (file: string) => readFileSync(resolve(process.cwd(), 'src/features/rewards/celebrations', file), 'utf8')

/** jsdom does not open popovers, so the card is hidden to role queries; `hidden: true` still finds it. */
const statusEl = () => screen.queryByRole('status', { hidden: true })

/** A spread of random values from 0 up to, not including, 1. */
const SWEEP = Array.from({ length: 50 }, (_, i) => i / 50)

/** One action per moment, plus an unknown one. */
const ACTION_FOR_MOMENT: Record<Moment, string> = {
  publish: 'publish.page',
  product: 'product.create',
  automation: 'automation.run',
  fixed: 'automation.fixed',
  score: 'score.seo',
  reply: 'reply.sent',
  campaign: 'campaign.send',
  sale: 'sale.order',
  level: 'level.up',
  general: 'general.thing',
}

const ALL_CAPTIONS: Caption[] = Object.values(CAPTIONS).flat()

const sequence = (values: number[]) => {
  let i = 0
  return () => values[i++ % values.length]!
}

describe('shouldCelebrate', () => {
  it('always shows a milestone, even while a card is busy', () => {
    expect(shouldCelebrate({ action: 'level.up', milestone: true }, false, () => 0.99)).toBe(true)
    expect(shouldCelebrate({ action: 'level.up', milestone: true }, true, () => 0.99)).toBe(true)
  })

  it('shows a small action when the random value is under a third', () => {
    expect(shouldCelebrate({ action: 'publish.page' }, false, () => 0.1)).toBe(true)
  })

  it('hides a small action when the random value is at or over a third', () => {
    expect(shouldCelebrate({ action: 'publish.page' }, false, () => 0.5)).toBe(false)
  })

  it('never shows a small action while busy', () => {
    expect(shouldCelebrate({ action: 'publish.page' }, true, () => 0.1)).toBe(false)
  })

  it('rejects a bad detail', () => {
    expect(shouldCelebrate(null, false, () => 0)).toBe(false)
    expect(shouldCelebrate(undefined, false, () => 0)).toBe(false)
    expect(shouldCelebrate({ action: 42 } as unknown as Celebration, false, () => 0)).toBe(false)
    expect(shouldCelebrate({ action: 42, milestone: true } as unknown as Celebration, false, () => 0)).toBe(false)
  })

  it('shows about one small action in three over 3000 evenly spaced values', () => {
    const values = Array.from({ length: 3000 }, (_, i) => (i + 0.5) / 3000)
    let i = 0
    const random = () => values[i++]!
    let shown = 0
    for (let n = 0; n < values.length; n++) if (shouldCelebrate({ action: 'publish.page' }, false, random)) shown++
    expect(Math.abs(shown / values.length - 1 / 3)).toBeLessThan(0.01)
  })
})

describe('pickCaption and momentForAction', () => {
  it('uses every mascot pose in at least one caption', () => {
    const used = new Set(ALL_CAPTIONS.map((c) => c.pose))
    for (const pose of MASCOT_POSES) expect(used.has(pose)).toBe(true)
  })

  it('never returns a milestone-only caption without milestone', () => {
    for (const action of Object.values(ACTION_FOR_MOMENT)) {
      for (const r of SWEEP) {
        const caption = pickCaption({ action }, null, () => r)
        expect(caption.milestone ?? false).toBe(false)
      }
    }
  })

  it('never returns a {count} caption without count', () => {
    for (const action of Object.values(ACTION_FOR_MOMENT)) {
      for (const r of SWEEP) {
        const caption = pickCaption({ action }, null, () => r)
        expect(`${caption.top}${caption.bottom}`.includes('{count}')).toBe(false)
      }
    }
  })

  it('never repeats the last caption, for every moment', () => {
    for (const [moment, action] of Object.entries(ACTION_FOR_MOMENT)) {
      for (const detail of [{ action }, { action, milestone: true, count: 7 }] as Celebration[]) {
        for (const r of SWEEP) {
          const first = pickCaption(detail, null, () => r)
          const second = pickCaption(detail, first, sequence(SWEEP.map((v) => (v + r) % 1)))
          expect(second, `moment ${moment}`).not.toBe(first)
        }
      }
    }
  })

  it('gives the general moment to an unknown action', () => {
    expect(momentForAction('zzz.unknown')).toBe('general')
    for (const r of SWEEP) {
      expect(CAPTIONS.general).toContain(pickCaption({ action: 'zzz.unknown' }, null, () => r))
    }
  })

  it('gives the fixed moment to automation.fixed', () => {
    expect(momentForAction('automation.fixed')).toBe('fixed')
    for (const r of SWEEP) {
      expect(CAPTIONS.fixed).toContain(pickCaption({ action: 'automation.fixed' }, null, () => r))
    }
  })

  it('fills the mascot name and the count into captions', () => {
    expect(fillCaption('{name} hit the dance floor', { name: MASCOT_NAME })).toBe(`${MASCOT_NAME} hit the dance floor`)
    expect(fillCaption('Site score {count}', { name: MASCOT_NAME, count: 91 })).toBe('Site score 91')
  })
})

describe('caption tone', () => {
  it('uses no losing, late, failing, behind or streak words', () => {
    const banned = /\b(lost|lose|fail|late|behind|streak)\b/i
    for (const caption of ALL_CAPTIONS) {
      expect(banned.test(caption.top), caption.top).toBe(false)
      expect(banned.test(caption.bottom), caption.bottom).toBe(false)
    }
  })
})

describe('MascotArt', () => {
  afterEach(() => cleanup())

  it.each([...MASCOT_POSES])('draws pose %s as an aria-hidden svg that uses only our own picture layers', (pose) => {
    const { container } = render(h(MascotArt, { pose }))
    const svg = container.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg!.getAttribute('aria-hidden')).toBe('true')
    const images = Array.from(container.querySelectorAll('image'), (image) => image.getAttribute('href') ?? '')
    expect(images.length).toBeGreaterThan(0)
    for (const href of images) {
      expect(href).toMatch(/^\/mascot\/[a-z-]+\.webp$/)
      expect(existsSync(`public${href}`), href).toBe(true)
    }
    for (const el of Array.from(svg!.querySelectorAll('*'))) {
      for (const attr of Array.from(el.attributes)) {
        if (/href/i.test(attr.name)) expect(attr.value).not.toMatch(/https?:/i)
      }
    }
  })
})

describe('CelebrationHost', () => {
  afterEach(() => cleanup())

  const renderHost = () =>
    render(
      h(
        AdminUiProvider,
        { locale: 'en', dir: 'ltr', dict: UI_STRING_SOURCE as never, children: null },
        h(Fragment, null, h('button', { id: 'opener', type: 'button' }, 'opener'), h(CelebrationHost)),
      ),
    )

  const fire = () => act(() => celebrate({ action: 'level.up', milestone: true }))

  it('renders nothing at first', () => {
    const { container } = renderHost()
    expect(container.querySelector('.eg-celebration')).toBeNull()
    expect(statusEl()).toBeNull()
  })

  it('shows a polite status card without moving focus or opening a dialog', async () => {
    renderHost()
    const before = document.activeElement
    fire()
    const status = await waitFor(() => screen.getByRole('status', { hidden: true }))
    expect(document.activeElement).toBe(before)
    expect(screen.queryByRole('dialog', { hidden: true })).toBeNull()
    await waitFor(() => expect(status.textContent).not.toBe(''))
    expect(status.textContent).toMatch(/Level up|New level/)
    expect(status.textContent).not.toMatch(/\{name\}|\{count\}/)
  }, 10000)

  it('removes the card after about 4 seconds', async () => {
    renderHost()
    fire()
    const status = await waitFor(() => screen.getByRole('status', { hidden: true }))
    const card = status.parentElement!
    await new Promise((resolve) => setTimeout(resolve, 3000))
    expect(document.body.contains(card)).toBe(true)
    await waitFor(() => expect(statusEl()).toBeNull(), { timeout: 3000 })
  }, 12000)

  it('keeps the card while the pointer is on it', async () => {
    renderHost()
    fire()
    const status = await waitFor(() => screen.getByRole('status', { hidden: true }))
    const card = status.parentElement!
    fireEvent.pointerEnter(card)
    await new Promise((resolve) => setTimeout(resolve, 4500))
    expect(statusEl()).not.toBeNull()
  }, 12000)

  it('removes the card at once when Close is pressed', async () => {
    renderHost()
    fire()
    await waitFor(() => screen.getByRole('status', { hidden: true }))
    fireEvent.click(screen.getByRole('button', { name: 'Close', hidden: true }))
    expect(statusEl()).toBeNull()
  }, 10000)
})

describe('mascot name placement', () => {
  it('keeps the MASCOT_NAME literal out of captions.ts and CelebrationToast.tsx', () => {
    const name = new RegExp(`\\b${MASCOT_NAME}\\b`)
    expect(name.test(SRC('captions.ts'))).toBe(false)
    expect(name.test(SRC('CelebrationToast.tsx'))).toBe(false)
    expect(SRC('poses.ts')).toContain(`'${MASCOT_NAME}'`)
  })
})
