// @vitest-environment node
/**
 * Contrast guard for the admin colour roles (src/app/(engage)/tokens.css) in both themes, plus Forced Colors.
 * Text needs 4.5:1, chart series and other non-text marks need 3:1. The CSS is loaded into headless Chromium
 * and each colour is painted on a canvas, so light-dark() and color-mix() count as the browser resolves them.
 *
 * Skips (rather than fails) when no Chromium binary can be launched.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const read = (f: string) => readFileSync(join(process.cwd(), f), 'utf8').replace(/@import\s+['"][^'"]+['"];?/g, '')
const css = [
  ...['literal-tokens', 'palette', 'tokens', 'custom', 'settings-tabs'].map((f) => `src/app/(engage)/${f}.css`),
  'src/admin/charts/admin-chart.css',
]
  .map(read)
  .join('\n')

const html = `<!doctype html><html><head><style>${css}</style></head><body>
<button id="tab" class="settings-tabs__tab" aria-selected="false">One</button>
<button id="tab-on" class="settings-tabs__tab" aria-selected="true">Two</button>
<a id="list" class="list-tab">One</a><a id="list-on" class="list-tab list-tab--active">Two</a>
<svg><rect id="bar" class="admin-chart__bar" width="9" height="9" /></svg>
</body></html>`

const lum = (rgb: number[]) => {
  const [r = 0, g = 0, b = 0] = rgb.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (x: number[], y: number[]) => (Math.max(lum(x), lum(y)) + 0.05) / (Math.min(lum(x), lum(y)) + 0.05)

let browser: Browser | null = null
let page: Page | null = null
beforeAll(async () => {
  try {
    browser = await chromium.launch()
    page = await browser.newPage()
    await page.setContent(html)
  } catch {
    browser = null
    page = null
  }
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

/** Resolves a token to sRGB. An unknown token gives the magenta marker, so a missing name cannot pass. */
const colour = (p: Page, token: string) =>
  p.evaluate((name) => {
    const probe = document.createElement('i')
    probe.style.backgroundColor = `var(${name}, rgb(255, 0, 254))`
    document.body.appendChild(probe)
    const ctx = document.createElement('canvas').getContext('2d')!
    ctx.fillStyle = getComputedStyle(probe).backgroundColor
    ctx.fillRect(0, 0, 1, 1)
    probe.remove()
    const px = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3)
    if (px[0] === 255 && px[1] === 0 && px[2] === 254) throw new Error(`${name} is not defined`)
    return px
  }, token)

const ROLES = ['primary', 'reward', 'success', 'area-create', 'area-shop', 'area-people', 'area-grow', 'area-automate']

for (const theme of ['light', 'dark'] as const) {
  describe(`${theme} theme`, () => {
    const check = async (p: Page, fg: string, bg: string, min: number) => {
      await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
      expect(ratio(await colour(p, fg), await colour(p, bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(min)
    }
    for (const role of ROLES) {
      it(`${role}: text pairs are >= 4.5:1`, async (ctx) => {
        if (!page) return ctx.skip()
        await check(page, `--ac-${role}-on`, `--ac-${role}`, 4.5)
        for (const bg of ['--ac-surface', '--ac-ground', `--ac-${role}-tint`]) await check(page, `--ac-${role}-text`, bg, 4.5)
        await check(page, '--theme-text', `--ac-${role}-tint`, 4.5)
      })
      it(`${role}: the shade is darker than the fill`, async (ctx) => {
        if (!page) return ctx.skip()
        await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
        expect(lum(await colour(page, `--ac-${role}-shade`))).toBeLessThan(lum(await colour(page, `--ac-${role}`)))
      })
    }
    for (const n of [1, 2, 3, 4]) {
      it(`chart series ${n} is >= 3:1 on the card`, async (ctx) => {
        if (!page) return ctx.skip()
        await check(page, `--ac-chart-${n}`, '--ac-surface', 3)
      })
    }
  })
}

describe('forced colors', () => {
  it('keeps the selected tab and the chart bars visible', async (ctx) => {
    if (!page) return ctx.skip()
    await page.emulateMedia({ forcedColors: 'active' })
    try {
      const style = (id: string, prop: string) => page!.$eval(`#${id}`, (el, p) => getComputedStyle(el).getPropertyValue(p), prop)
      const canvas = await page.evaluate(() => {
        const probe = document.createElement('i')
        probe.style.color = 'Canvas'
        document.body.appendChild(probe)
        const value = getComputedStyle(probe).color
        probe.remove()
        return value
      })
      for (const id of ['tab', 'list']) {
        await expect.poll(() => style(id, 'border-bottom-color')).toBe(canvas)
        await expect.poll(() => style(`${id}-on`, 'border-bottom-color')).not.toBe(canvas)
      }
      expect(await style('bar', 'fill')).not.toBe(canvas)
    } finally {
      await page.emulateMedia({ forcedColors: 'none' })
    }
  })
})
