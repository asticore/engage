// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'

import { labelTables } from '@/admin/ui/labelTables'

const render = (html: string) => {
  document.body.innerHTML = `<main class="admin-shell__content">${html}</main>`
  labelTables(document.body)
}

describe('labelTables', () => {
  it('names each cell after its column and adds roles', () => {
    render(`<table><thead><tr><th><button>Name ▲</button></th><th>Total</th></tr></thead>
      <tbody><tr><td>A</td><td>1</td></tr><tr><td colspan="2">more</td></tr></tbody></table>`)
    const cells = [...document.querySelectorAll('td')]
    expect(cells.map((c) => c.getAttribute('data-label'))).toEqual(['Name', 'Total', ''])
    expect(document.querySelector('th')?.getAttribute('role')).toBe('columnheader')
    expect(document.querySelector('table')?.getAttribute('role')).toBe('table')
  })

  it('leaves opted-out and headerless tables alone', () => {
    render(`<table data-no-cards><thead><tr><th>A</th></tr></thead></table><table><tbody><tr><td>x</td></tr></tbody></table>`)
    expect(document.querySelectorAll('[data-cards]')).toHaveLength(0)
  })
})
