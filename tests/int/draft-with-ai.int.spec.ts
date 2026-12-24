import { describe, expect, it } from 'vitest'

import { draftContext, draftKindForPath, isDraftKind, MAX_DRAFT_CONTEXT } from '@/features/ai/writing/fieldPrompt'

describe('Draft with AI', () => {
  it('shows on copy fields only', () => {
    expect(draftKindForPath('seo.metaDescription')).toBe('seoDescription')
    expect(draftKindForPath('seo.canonicalUrl')).toBeNull()
    expect(draftKindForPath('constructor')).toBeNull()
    expect(isDraftKind('toString')).toBe(false)
  })

  it('writes from the copy fields, title first, and leaves the rest out', () => {
    const notes = draftContext({ content: { root: { children: [{ text: 'Fresh bread daily' }] } }, password: 'secret', customerEmail: 'a@b.co', title: 'Bakery' })
    expect(notes).toBe('title: Bakery\ncontent: Fresh bread daily')
    expect(draftContext({ title: 'x'.repeat(9000) })).toHaveLength(MAX_DRAFT_CONTEXT)
  })
})
