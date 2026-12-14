// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { buildPreviewDoc, forceStates } from '@/admin/views/themeStyles/ThemeStylesPreview'
import { PREVIEW_GROUPS } from '@/admin/views/themeStyles/previewKitchen'
import { sanitizeThemeStyles } from '@/features/themeStyles/sanitize'

const styles = sanitizeThemeStyles(null)

describe('theme preview kitchen sink', () => {
  it('has every group in the Elements view with a click target', () => {
    for (const g of PREVIEW_GROUPS) {
      const doc = buildPreviewDoc(styles, { view: 'elements', group: g.id })
      expect(doc).toContain(`data-tg="${g.id}"`)
    }
  })
  it('example page shows calendar, charts, tabs and alerts and sets dark mode', () => {
    const doc = buildPreviewDoc(styles, { view: 'example', group: 'forms', dark: true })
    for (const part of ['be-cal__month', 'be-el-chart', 'be-tabs', 'class="alert', 'data-theme="dark"']) expect(doc).toContain(part)
    if (process.env.PREVIEW_DUMP) writeFileSync(process.env.PREVIEW_DUMP, doc)
  })
  it('forces hover and focus states', () => {
    expect(forceStates('a:hover{x:1} b:focus-visible{x:1} c:focus{x:1}')).toBe('a:is(:hover,.is-hover){x:1} b:is(:focus-visible,.is-focus){x:1} c:is(:focus,.is-focus){x:1}')
  })
  it('generated preview css is current', () => {
    expect(() => execFileSync('node', ['scripts/generate-theme-preview-css.mjs', '--check'], { stdio: 'pipe' })).not.toThrow()
  })
})
