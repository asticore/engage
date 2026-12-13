import { describe, expect, it } from 'vitest'

import { parseMenuLinks } from '@/features/accounts/memberEvents'

describe('extra account menu links', () => {
  it('reads Label | /path lines and keeps only same-site paths', () => {
    const text = 'Helpful documents | /member-documents\nNewsletters|/member-newsletters\nBad | https://example.com\nProtocol relative | //example.com\nNo path\n | /x\nSpaces | /a b'
    expect(parseMenuLinks(text)).toEqual([
      { label: 'Helpful documents', href: '/member-documents' },
      { label: 'Newsletters', href: '/member-newsletters' },
    ])
  })
  it('gives nothing for empty input', () => {
    expect(parseMenuLinks(null)).toEqual([])
    expect(parseMenuLinks('')).toEqual([])
  })
})
