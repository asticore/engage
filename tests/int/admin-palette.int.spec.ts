// @vitest-environment node
/**
 * Contrast and wiring guard for the bold admin palette (src/app/(engage)/palette.css).
 *
 * Loads literal-tokens.css, palette.css and custom.css into headless Chromium so that
 * light-dark(), color-mix() in oklab and the data-area / admin-shell selectors resolve exactly
 * as in the app. Each colour is resolved in the page: a probe element takes the token as its
 * background-color (or colour), getComputedStyle gives the value (possibly oklab(...)), and the
 * value is painted onto a 1x1 canvas to read the 8-bit sRGB pixel.
 *
 * Skips (rather than fails) when no Chromium binary can be launched.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const dir = join(process.cwd(), 'src/app/(engage)')
const read = (f: string) => readFileSync(join(dir, f), 'utf8').replace(/@import\s+['"][^'"]+['"];?/g, '')

const css = [read('literal-tokens.css'), read('palette.css'), read('custom.css')].join('\n')

const html = `<!doctype html><html><head><style>
${css}
body { margin: 20px; }
</style></head><body><div id="probe"></div><div id="probe-target"></div></body></html>`

const lum = ([r, g, b]: number[]) => {
  const f = (v: number) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!)
}
export const ratio = (fg: number[], bg: number[]) => {
  const a = lum(fg)
  const b = lum(bg)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

const COLOURS = ['sky', 'leaf', 'sun', 'flame', 'berry', 'coral', 'navy'] as const
const AREAS: Array<[string, (typeof COLOURS)[number]]> = [
  ['home', 'navy'],
  ['create', 'sky'],
  ['shop', 'leaf'],
  ['people', 'coral'],
  ['grow', 'sun'],
  ['automate', 'berry'],
  ['system', 'navy'],
]

type Rgb = [number, number, number]

let browser: Browser | null = null
let page: Page | null = null

beforeAll(async () => {
  try {
    browser = await chromium.launch()
    page = await browser.newPage()
    await page.setContent(html)
  } catch {
    browser = null
  }
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

/** Resolves a CSS value (e.g. `var(--ac-sky)`) for a property to an opaque sRGB triple, in the page. */
const resolve = async (p: Page, prop: 'color' | 'background-color', value: string): Promise<Rgb> => {
  const out = await p.evaluate(
    ([prop, value]) => {
      const probe = document.getElementById('probe')!
      probe.removeAttribute('style')
      probe.style.setProperty(prop, value)
      const computed = getComputedStyle(probe).getPropertyValue(prop)
      const canvas = document.createElement('canvas')
      canvas.width = 1
      canvas.height = 1
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = computed
      ctx.fillRect(0, 0, 1, 1)
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
      return { computed, rgb: [r, g, b], alpha: a }
    },
    [prop, value] as const,
  )
  expect(out.alpha, `${value} resolves to an opaque colour (computed: ${out.computed})`).toBe(255)
  return out.rgb as Rgb
}

const bg = (p: Page, token: string) => resolve(p, 'background-color', `var(${token})`)
const fg = (p: Page, token: string) => resolve(p, 'color', `var(${token})`)
const setTheme = (p: Page, theme: 'light' | 'dark') =>
  p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)

const WHITE: Rgb = [255, 255, 255]

for (const theme of ['light', 'dark'] as const) {
  describe(`admin palette contrast, ${theme} theme`, () => {
    beforeAll(async () => {
      if (page) await setTheme(page, theme)
    })

    for (const c of COLOURS) {
      describe(c, () => {
        it(`--ac-on-${c} on --ac-${c} is >= 4.5:1`, async (ctx) => {
          if (!page) return ctx.skip()
          const ratioValue = ratio(await fg(page, `--ac-on-${c}`), await bg(page, `--ac-${c}`))
          expect(ratioValue).toBeGreaterThanOrEqual(4.5)
        })

        it(`#ffffff on --ac-${c}-strong is >= 4.5:1`, async (ctx) => {
          if (!page) return ctx.skip()
          const ratioValue = ratio(WHITE, await bg(page, `--ac-${c}-strong`))
          expect(ratioValue).toBeGreaterThanOrEqual(4.5)
        })

        it(`--ac-on-${c} on --ac-${c}-edge is >= ${c === 'navy' ? 4.5 : 3}:1`, async (ctx) => {
          if (!page) return ctx.skip()
          const ratioValue = ratio(await fg(page, `--ac-on-${c}`), await bg(page, `--ac-${c}-edge`))
          expect(ratioValue).toBeGreaterThanOrEqual(c === 'navy' ? 4.5 : 3)
        })

        it(`--ac-${c}-ink on --ac-surface, --ac-${c}-tint and --ac-${c}-soft is >= 4.5:1`, async (ctx) => {
          if (!page) return ctx.skip()
          const ink = await fg(page, `--ac-${c}-ink`)
          for (const surface of ['--ac-surface', `--ac-${c}-tint`, `--ac-${c}-soft`]) {
            const ratioValue = ratio(ink, await bg(page, surface))
            expect(ratioValue, `${c}-ink on ${surface}`).toBeGreaterThanOrEqual(4.5)
          }
        })

        it(`--theme-elevation-500 and --theme-elevation-800 body text on --ac-${c}-tint is >= 4.5:1`, async (ctx) => {
          if (!page) return ctx.skip()
          const tint = await bg(page, `--ac-${c}-tint`)
          for (const text of ['--theme-elevation-500', '--theme-elevation-800']) {
            const ratioValue = ratio(await fg(page, text), tint)
            expect(ratioValue, `${text} on --ac-${c}-tint`).toBeGreaterThanOrEqual(4.5)
          }
        })

        it(`--ac-${c}-edge is darker than --ac-${c}`, async (ctx) => {
          if (!page) return ctx.skip()
          const edge = lum(await bg(page, `--ac-${c}-edge`))
          const base = lum(await bg(page, `--ac-${c}`))
          expect(edge).toBeLessThan(base)
        })

        if (theme === 'dark') {
          it(`dark: --ac-${c} on --ac-surface is >= 3:1 (non-text)`, async (ctx) => {
            if (!page) return ctx.skip()
            const ratioValue = ratio(await bg(page, `--ac-${c}`), await bg(page, '--ac-surface'))
            expect(ratioValue).toBeGreaterThanOrEqual(3)
          })
        }
      })
    }
  })
}

describe('automatic theme and explicit dark theme agree', () => {
  it('no data-theme + prefers dark gives the same --ac-navy-ink as data-theme=dark', async (ctx) => {
    if (!page) return ctx.skip()
    try {
      await page.evaluate(() => document.documentElement.removeAttribute('data-theme'))
      await page.emulateMedia({ colorScheme: 'dark' })
      const automatic = await fg(page, '--ac-navy-ink')
      await setTheme(page, 'dark')
      const explicit = await fg(page, '--ac-navy-ink')
      expect(automatic).toEqual(explicit)
    } finally {
      await page.emulateMedia({ colorScheme: 'light' })
    }
  })
})

describe('data-area resolves --ac-area', () => {
  for (const theme of ['light', 'dark'] as const) {
    for (const [area, colour] of AREAS) {
      it(`${theme}: data-area="${area}" gives --ac-${colour}`, async (ctx) => {
        if (!page) return ctx.skip()
        await setTheme(page, theme)
        await page.evaluate((a) => {
          document.body.insertAdjacentHTML('beforeend', `<div id="area-test" data-area="${a}"><div id="area-probe"></div></div>`)
          document.getElementById('area-probe')!.style.backgroundColor = 'var(--ac-area)'
        }, area)
        const actual = await page.$eval('#area-probe', (el) => getComputedStyle(el).backgroundColor)
        await page.evaluate(() => document.getElementById('area-test')?.remove())
        const actualRgb = await resolve(page, 'background-color', actual)
        const expected = await bg(page, `--ac-${colour}`)
        expect(actualRgb).toEqual(expected)
      })
    }
  }
})

describe('admin shell main area takes the area tint', () => {
  for (const theme of ['light', 'dark'] as const) {
    it(`${theme}: .admin-shell[data-area="shop"] > .admin-shell__main has --ac-leaf-tint`, async (ctx) => {
      if (!page) return ctx.skip()
      await setTheme(page, theme)
      await page.evaluate(() => {
        document.body.insertAdjacentHTML(
          'beforeend',
          '<div id="shell-test" class="admin-shell" data-area="shop"><div class="admin-shell__main" id="shell-main">x</div></div>',
        )
      })
      const actual = await page.$eval('#shell-main', (el) => getComputedStyle(el).backgroundColor)
      const actualRgb = await resolve(page, 'background-color', actual)
      const expected = await bg(page, '--ac-leaf-tint')
      expect(actualRgb).toEqual(expected)
      await page.evaluate(() => document.getElementById('shell-test')?.remove())
    })
  }
})
