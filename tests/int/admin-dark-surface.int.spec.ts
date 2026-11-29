// @vitest-environment node
// Dark theme regressions: the admin body must paint the theme ground (Shine's reset painted it white) and
// `.card` must take the theme text colour (Shine's own dark text sat on the dark surface). Light is the default.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const css = readFileSync(join(process.cwd(), 'src/app/(engage)/custom.css'), 'utf8')

const block = (selector: string): string => {
  const start = css.lastIndexOf(`\n${selector} {`)
  expect(start, `${selector} rule exists`).toBeGreaterThan(-1)
  return css.slice(start, css.indexOf('}', start))
}

describe('admin dark theme surfaces', () => {
  it('body paints the theme ground', () => {
    expect(block('body')).toContain('background-color: var(--ac-ground)')
  })
  it('a card uses the theme text colour', () => {
    expect(block('.card')).toContain('color: var(--theme-text)')
  })
})
