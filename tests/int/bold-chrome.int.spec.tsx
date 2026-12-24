// @vitest-environment node
/** Task 63al: hub header bands, sidebar chips and pill, primary buttons, progress bars and rings. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { chromium, type Browser } from '@playwright/test'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AreaHeader } from '@/admin/ui/AreaHeader'
import { meterPercent, ProgressBar, ProgressRing } from '@/admin/ui/ProgressMeter'

const read = (file: string) => readFileSync(join(process.cwd(), 'src/app/(engage)', file), 'utf8')
const css = ['literal-tokens.css', 'palette.css', 'custom.css', 'settings-page.css', 'contrast.css', 'bold-chrome.css'].map((f) => read(f).replace(/@import\s+[^;]+;/g, '')).join('\n')
const AREAS = ['home', 'create', 'shop', 'people', 'grow', 'automate', 'system']

describe('AreaHeader', () => {
  it('takes its area from the slug and shows the key number', () => {
    const html = renderToStaticMarkup(<AreaHeader slug="orders" stat={{ value: 12, label: 'orders today' }}><h1>Orders</h1></AreaHeader>)
    expect(html).toContain('data-area="shop"')
    expect(html).toContain('<strong>12</strong> <span>orders today</span>')
  })
  it('leaves the number out when it is not known', () => {
    expect(renderToStaticMarkup(<AreaHeader slug="orders"><h1>Orders</h1></AreaHeader>)).not.toContain('area-band__stat')
  })
})

describe('progress meters', () => {
  it('reads 100 only when finished', () => {
    expect([meterPercent(199, 200), meterPercent(200, 200), meterPercent(-1), meterPercent(3, 0)]).toEqual([99, 100, 0, 0])
  })
  it('sparkles only at 100%', () => {
    expect(renderToStaticMarkup(<ProgressBar label="Tasks" value={9} max={10} />)).not.toContain('ac-sparkles')
    expect(renderToStaticMarkup(<ProgressBar label="Tasks" value={10} max={10} />)).toContain('ac-sparkles')
    expect(renderToStaticMarkup(<ProgressRing label="Score" value={100} />)).toContain('ac-sparkles')
  })
})

it('uses no gradients: those are kept for the Home band and celebrations', () => {
  expect(read('bold-chrome.css')).not.toMatch(/gradient\(/)
})

describe('contrast of the bold chrome', () => {
  let browser: Browser | null = null
  beforeAll(async () => {
    browser = await chromium.launch().catch((): null => null)
  }, 60_000)
  afterAll(async () => {
    await browser?.close()
  })

  for (const theme of ['light', 'dark']) {
    it(`${theme}: text 4.5:1, icons and bars 3:1`, async (ctx) => {
      if (!browser) return ctx.skip()
      const page = await browser.newPage()
      const areas = AREAS.map((a) => `<div class="area-band" data-area="${a}" data-pair="4.5"><span class="area-band__icon" data-pair="3"></span><div class="area-band__actions"><button class="btn btn--primary" data-pair="4.5">New</button></div></div>
        <a class="nav__link nav__link--active" data-area="${a}" data-pair="4.5">Orders</a><span class="nav-group__chip" data-area="${a}" data-pair="3"></span>`).join('')
      await page.setContent(`<!doctype html><html data-theme="${theme}"><head><style>${css}</style></head><body style="background:var(--ac-surface)"><nav class="nav" style="position:static">${areas}</nav>
        <button class="btn btn--primary" data-pair="4.5">Save</button><button class="btn btn--style-primary" data-pair="4.5">Save</button>
        <div class="ac-meter"><div class="ac-meter__track"><div class="ac-meter__fill" style="width:50%" data-border="3"></div></div></div></body></html>`)
      const failures = await page.evaluate(() => {
        const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
        const lum = (c: string) => {
          g.fillStyle = c
          g.fillRect(0, 0, 1, 1)
          const [r, gr, b] = Array.from(g.getImageData(0, 0, 1, 1).data).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
          return 0.2126 * r + 0.7152 * gr + 0.0722 * b
        }
        const ratio = (a: string, b: string) => {
          const [x, y] = [lum(a), lum(b)]
          return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
        }
        const out: string[] = []
        const note = (el: Element, got: number, want: number) => {
          if (got < want) out.push(`${el.className} ${el.closest('[data-area]')?.getAttribute('data-area') ?? ''}: ${got.toFixed(2)}`)
        }
        for (const el of document.querySelectorAll('[data-pair]')) {
          const cs = getComputedStyle(el)
          note(el, ratio(cs.color, cs.backgroundColor), Number(el.getAttribute('data-pair')))
        }
        for (const el of document.querySelectorAll('[data-border]')) {
          note(el, ratio(getComputedStyle(el).borderTopColor, getComputedStyle(document.body).backgroundColor), 3)
        }
        return out
      })
      await page.close()
      expect(failures).toEqual([])
    }, 60_000)
  }
})
