import { describe, expect, it } from 'vitest'

import { connectionProblem } from '@/features/email/validateConnections'
import { mergeConnections } from '@/features/email/connections'
import { resolveProvider } from '@/features/email/providers'

describe('connectionProblem: choosing a provider needs its own fields', () => {
  it('names both Cloudflare Email fields and the section when both are blank', () => {
    const msg = connectionProblem({ communications: { defaultProvider: 'cloudflare' } }, {})
    expect(msg).toContain('"Cloudflare Email" section')
    expect(msg).toContain('Cloudflare Email API token')
    expect(msg).toContain('Cloudflare Email account ID')
  })

  it('names only the missing field', () => {
    const msg = connectionProblem(
      { communications: { defaultProvider: 'cloudflare', cloudflare: { apiToken: 'tok' } } },
      {},
    )
    expect(msg).toContain('Cloudflare Email account ID')
    expect(msg).not.toContain('API token')
  })

  it('allows the choice when both are filled, in this save or already stored', () => {
    expect(
      connectionProblem({ communications: { defaultProvider: 'cloudflare', cloudflare: { apiToken: 'a', accountId: 'b' } } }, {}),
    ).toBeNull()
    expect(
      connectionProblem(
        { communications: { defaultProvider: 'cloudflare' } },
        { communications: { cloudflare: { apiToken: 'a', accountId: 'b' } } },
      ),
    ).toBeNull()
  })

  it('does not count the cache purge Cloudflare fields as email fields', () => {
    const msg = connectionProblem(
      { communications: { defaultProvider: 'cloudflare' }, cloudflare: { apiToken: 'a', accountId: 'b' } },
      {},
    )
    expect(msg).toContain('Cloudflare Email')
  })

  it('never blocks an unchanged, old provider choice', () => {
    const doc = { communications: { defaultProvider: 'cloudflare' } }
    expect(connectionProblem(doc, doc)).toBeNull()
  })

  it('checks the fallback choice too, and ignores none', () => {
    expect(connectionProblem({ communications: { fallbackProvider: 'none' } }, {})).toBeNull()
    expect(connectionProblem({ communications: { fallbackProvider: 'brevo' } }, {})).toContain('fallback')
  })

  it('status names exact missing Cloudflare Email fields', () => {
    const settings = mergeConnections({ cloudflare: { apiToken: 'x' } }, null)
    expect(resolveProvider('cloudflare', settings).missing).toEqual(['Cloudflare Email account ID'])
  })
})
