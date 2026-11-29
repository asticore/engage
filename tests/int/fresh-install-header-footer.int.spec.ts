// @vitest-environment node
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Footer } from '@/components/Footer'
import { defaultLinks } from '@/components/Header'

describe('fresh install header and footer', () => {
  it('default menu has no Shop or Events while those sections are off', () => {
    expect(defaultLinks('/shop').map((l) => l.label)).toEqual(['About'])
  })

  it('default menu adds Shop and Events once they are on', () => {
    expect(defaultLinks('/shop', true, true).map((l) => l.label)).toEqual(['Shop', 'Events', 'About'])
  })

  it('footer hides the Visit column with no contact details', () => {
    expect(renderToStaticMarkup(React.createElement(Footer, {}))).not.toContain('Visit')
  })

  it('footer keeps the Visit column when there is a contact detail', () => {
    const html = renderToStaticMarkup(React.createElement(Footer, { contactEmail: 'a@b.co' }))
    expect(html).toContain('Visit')
    expect(html).toContain('a@b.co')
  })
})
