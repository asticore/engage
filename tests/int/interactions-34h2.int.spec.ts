// @vitest-environment node
/**
 * Task 15 34h2: block Interactions (trigger plus action, no code).
 * Unit: the sanitiser and `resolveInteraction`. Browser: a button hides box A and shows box B (real runtime in
 * headless Chromium; skips when none can be launched). A page without interactions carries no runtime.
 */
import { buildSync } from 'esbuild'
import { join } from 'node:path'
import React from 'react'
import { renderToString } from 'react-dom/server'
import { chromium, type Browser } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { StyledBlock } from '@/components/blocks/StyledBlock'
import { asBlockStyle, type BlockStyle } from '@/lib/blockStyle'
import {
  initiallyHiddenTargets,
  resolveInteraction,
  sanitizeInteractions,
  scrollPositionReached,
  type Interaction,
} from '@/lib/interactions'

const row = (over: Partial<Interaction> = {}): Interaction => ({ id: 'a', trigger: 'click', action: 'hide', target: 'boxA', ...over })

describe('sanitizeInteractions', () => {
  it('keeps valid rows and drops unknown values', () => {
    const out = sanitizeInteractions([
      row(),
      { id: 'b', trigger: 'wiggle', action: 'hide', target: 'x' },
      { id: 'c', trigger: 'click', action: 'explode', target: 'x' },
      { id: 'd', trigger: 'click', action: 'show', target: 'bad id!' },
      { id: 'e', trigger: 'click', action: 'toggle-class', target: 'x', className: 'a b' },
      { id: 'f', trigger: 'click', action: 'play-effect', target: 'x', effect: 'nuke' },
      'junk',
      null,
    ])
    expect(out).toEqual([row()])
  })
  it('strips a leading # and clamps numbers', () => {
    const [r] = sanitizeInteractions([{ id: 'a', trigger: 'scroll-position', triggerAt: -5, action: 'open-tab', target: '#tabs', tab: 99 }])!
    expect(r.target).toBe('tabs')
    expect(r.triggerAt).toBe(0)
    expect(r.tab).toBe(50)
  })
  it('gives repeated or missing ids a unique id, caps the list and returns undefined when empty', () => {
    const out = sanitizeInteractions([row({ id: 'a' }), row({ id: 'a' }), { trigger: 'hover', action: 'show', target: '' }])!
    expect(new Set(out.map((r) => r.id)).size).toBe(3)
    expect(sanitizeInteractions(Array.from({ length: 50 }, () => row()))!.length).toBe(20)
    expect(sanitizeInteractions([])).toBeUndefined()
    expect(sanitizeInteractions('x')).toBeUndefined()
  })
  it('asBlockStyle drops bad rows and the key when none are left', () => {
    expect(asBlockStyle({ interactions: [{ trigger: 'x' }] } as unknown as BlockStyle).interactions).toBeUndefined()
    expect(asBlockStyle({ interactions: [row()] } as unknown as BlockStyle).interactions).toEqual([row()])
  })
})

describe('resolveInteraction', () => {
  it('maps each action to one step', () => {
    const idle = { hidden: false, hasClass: false }
    expect(resolveInteraction(row({ action: 'show' }), idle)).toEqual({ op: 'show', target: 'boxA' })
    expect(resolveInteraction(row(), idle)).toEqual({ op: 'hide', target: 'boxA' })
    expect(resolveInteraction(row({ action: 'toggle-class', className: 'on' }), idle)).toEqual({ op: 'add-class', target: 'boxA', className: 'on' })
    expect(resolveInteraction(row({ action: 'toggle-class', className: 'on' }), { hidden: false, hasClass: true })).toEqual({ op: 'remove-class', target: 'boxA', className: 'on' })
    expect(resolveInteraction(row({ action: 'open-popup' }), idle)).toEqual({ op: 'open-popup', target: 'boxA' })
    expect(resolveInteraction(row({ action: 'open-tab' }), idle)).toEqual({ op: 'open-tab', target: 'boxA', tab: 1 })
    expect(resolveInteraction(row({ action: 'scroll-to-anchor' }), idle)).toEqual({ op: 'scroll-to', target: 'boxA' })
    expect(resolveInteraction(row({ action: 'play-effect', effect: 'shake' }), idle)).toEqual({ op: 'play-effect', target: 'boxA', effect: 'shake' })
  })
  it('scroll position and initial hiding', () => {
    expect(scrollPositionReached(299, 300)).toBe(false)
    expect(scrollPositionReached(300, 300)).toBe(true)
    expect(initiallyHiddenTargets([row({ action: 'show', target: 'B' }), row({ action: 'hide', target: 'A' }), row({ action: 'show', target: 'A' })])).toEqual(['B'])
  })
})

describe('markup', () => {
  const render = (style: BlockStyle) =>
    renderToString(React.createElement(StyledBlock, { index: 0, style } as React.ComponentProps<typeof StyledBlock>, 'hi'))
  it('a block with interactions carries data-eg-ix; one without does not', () => {
    const html = render({ interactions: [row()] } as BlockStyle)
    expect(html).toContain('data-eg-ix=')
    expect(render({ bgColor: '#fff' } as BlockStyle)).not.toContain('data-eg-ix')
    expect(render({} as BlockStyle)).not.toContain('data-eg-ix')
  })
})

describe('browser: a button hides box A and shows box B', () => {
  let browser: Browser | null = null
  beforeAll(async () => {
    try {
      browser = await chromium.launch()
    } catch {
      browser = null
    }
  })
  afterAll(async () => {
    await browser?.close()
  })
  it('click hides A and reveals B', async (ctx) => {
    if (!browser) return ctx.skip()
    const bundle = buildSync({
      entryPoints: [join(process.cwd(), 'src/components/site/interactions.client.ts')],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: 'ix',
      alias: { '@': join(process.cwd(), 'src') },
    }).outputFiles[0].text
    const button = [row({ id: 'r1', action: 'hide', target: 'boxA' }), row({ id: 'r2', action: 'show', target: 'boxB' })]
    const page = await browser.newPage()
    await page.setContent(`<style>.eg-ix-hidden{display:none!important}</style>
      <button id="btn" data-eg-ix='${JSON.stringify(button)}'>go</button><div id="boxA">A</div><div id="boxB">B</div>`)
    await page.addScriptTag({ content: bundle })
    await page.evaluate(() => (window as unknown as { ix: { startInteractions: () => void } }).ix.startInteractions())
    expect(await page.isVisible('#boxA')).toBe(true)
    expect(await page.isVisible('#boxB')).toBe(false)
    await page.click('#btn')
    expect(await page.isVisible('#boxA')).toBe(false)
    expect(await page.isVisible('#boxB')).toBe(true)
    await page.close()
  })
})
