import { describe, expect, it } from 'vitest'

import { browserCredsFromEnv, countSmallTargets, measureTapTargets } from '@/features/seo/crawl/tapTargets'

describe('tap target check (16p)', () => {
  it('counts only visible targets under 24 px', () => {
    expect(countSmallTargets([{ width: 40, height: 40 }, { width: 20, height: 44 }, { width: 44, height: 10 }, { width: 0, height: 0 }, {}])).toEqual({ checked: 3, small: 2 })
  })

  it('reads the credentials from the environment, or null when either is missing', () => {
    expect(browserCredsFromEnv({ CF_BROWSER_ACCOUNT_ID: 'a', CF_BROWSER_API_TOKEN: 't' })).toEqual({ accountId: 'a', token: 't' })
    expect(browserCredsFromEnv({ CF_BROWSER_ACCOUNT_ID: 'a' })).toBeNull()
    expect(browserCredsFromEnv({})).toBeNull()
  })

  it('measures through the scrape endpoint and returns null on any failure', async () => {
    let called = ''
    const ok = async (u: string) => {
      called = u
      return new Response(JSON.stringify({ success: true, result: [{ selector: 'a', results: [{ width: 30, height: 30 }, { width: 10, height: 30 }] }] }), { status: 200 })
    }
    expect(await measureTapTargets('https://x.test/', { accountId: 'acc', token: 't' }, ok)).toEqual({ checked: 2, small: 1 })
    expect(called).toContain('/accounts/acc/browser-rendering/scrape')
    expect(await measureTapTargets('https://x.test/', { accountId: 'acc', token: 't' }, async () => new Response('no', { status: 403 }))).toBeNull()
    expect(await measureTapTargets('https://x.test/', { accountId: 'acc', token: 't' }, async () => { throw new Error('down') })).toBeNull()
  })
})
