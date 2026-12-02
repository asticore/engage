import { describe, expect, it } from 'vitest'

import { HIDDEN_NOINDEX, HIDDEN_ROBOTS_TXT, siteStatus } from '@/features/site/visibility'

describe('site status (Task 55)', () => {
  it('is live and visible with the switch off', () => {
    expect(siteStatus(false, false)).toMatchObject({ kind: 'live', hidden: false })
  })
  it('is live and hidden with the switch on', () => {
    expect(siteStatus(false, true)).toMatchObject({ kind: 'live-hidden', hidden: true })
  })
  it('is staging whatever the switch says, and always hidden', () => {
    expect(siteStatus(true, false)).toMatchObject({ kind: 'staging', hidden: true })
    expect(siteStatus(true, true)).toMatchObject({ kind: 'staging', hidden: true })
  })
  it('uses the noindex header value and a disallow-all robots.txt when hidden', () => {
    expect(HIDDEN_NOINDEX).toBe('noindex, nofollow, noarchive')
    expect(HIDDEN_ROBOTS_TXT).toBe('User-agent: *\nDisallow: /\n')
  })
})
