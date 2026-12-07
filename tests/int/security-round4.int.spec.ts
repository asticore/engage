import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { SQLiteSyncDialect } from 'drizzle-orm/sqlite-core'
import { RichText } from '@/localapi/richtext'
import { buildWhere } from '@/cms/db/where'
import { safeUrl as importSafeUrl } from '@/features/importContent/htmlSafety'
import { securityHeaders } from '@/features/security/headers'

const doc = (url: string): never =>
  ({
    root: {
      type: 'root', version: 1, direction: null, format: '', indent: 0,
      children: [{ type: 'paragraph', version: 1, direction: null, format: '', indent: 0, children: [{ type: 'link', version: 1, fields: { url, linkType: 'custom' }, children: [{ type: 'text', version: 1, text: 'go', format: 0, mode: 'normal', style: '', detail: 0 }] }] }],
    },
  }) as never

describe('security round 4', () => {
  it('rich text never renders a javascript: link', () => {
    for (const bad of ['javascript:alert(1)', ' JaVa\tScript:alert(1)', 'data:text/html,<script>1</script>', 'vbscript:x']) {
      const html = renderToStaticMarkup(createElement(RichText, { data: doc(bad) }))
      expect(html.toLowerCase()).not.toContain('script:')
      expect(html.toLowerCase()).not.toContain('data:text')
    }
  })
  it('rich text keeps normal links', () => {
    const html = renderToStaticMarkup(createElement(RichText, { data: doc('https://example.com/a') }))
    expect(html).toContain('href="https://example.com/a"')
  })

  const table = sqliteTable('t', { title: text('title') })
  const dialect = new SQLiteSyncDialect()
  it('LIKE search treats % and _ literally', () => {
    const where = buildWhere({ title: table.title }, { title: { contains: '50%_off' } } as never)
    const q = dialect.sqlToQuery(where as never)
    expect(q.sql).toContain("ESCAPE '\\'")
    expect(q.params).toEqual(['%50\\%\\_off%'])
  })
  it('where ignores prototype member names as columns', () => {
    expect(() => buildWhere({ title: table.title }, { constructor: { equals: 'x' } } as never)).toThrow(/no column mapped/)
  })

  it('import menu links drop javascript: URLs', () => {
    expect(importSafeUrl('javascript:alert(1)')).toBeNull()
    expect(importSafeUrl('/about')).toBe('/about')
  })

  it('admin paths are never framable, even with the security feature off', () => {
    expect(securityHeaders(undefined, '/admin/pages')['X-Frame-Options']).toBe('SAMEORIGIN')
  })
})
