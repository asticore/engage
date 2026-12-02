// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  ctx: { enabled: true, settings: null as Record<string, unknown> | null, siteName: 'Site', baseUrl: 'https://site.test' } as Record<string, unknown>,
}))

vi.mock('@/features/seo/settings', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/seo/settings')>()
  return { ...actual, getSeoContext: async () => state.ctx }
})

import { buildRobotsTxt } from '@/features/seo/robots'
import { AI_TRAINING_CRAWLERS } from '@/features/seo/aiCrawlers'

const withIndexing = (indexing: Record<string, unknown>) => {
  state.ctx = { ...state.ctx, settings: { indexing } }
}

describe('robots.txt Disallow AI training', () => {
  it('adds nothing when the switch is off', async () => {
    withIndexing({})
    const text = (await buildRobotsTxt('/admin')) as string
    for (const agent of AI_TRAINING_CRAWLERS) expect(text).not.toContain(`User-agent: ${agent}`)
  })

  it('adds a Disallow group per AI crawler when on, and leaves search crawlers alone', async () => {
    withIndexing({ disallowAiTraining: true })
    const text = (await buildRobotsTxt('/admin')) as string
    for (const agent of AI_TRAINING_CRAWLERS) expect(text).toContain(`User-agent: ${agent}\nDisallow: /`)
    expect(text).not.toMatch(/googlebot|bingbot/i)
    expect(text).toContain('User-agent: *\nAllow: /')
    expect(text).toContain('Sitemap: https://site.test/sitemap.xml')
  })

  it('is appended to a custom robots file', async () => {
    withIndexing({ disallowAiTraining: true, customRobotsTxt: 'User-agent: *\nDisallow: /private' })
    const text = (await buildRobotsTxt('/admin')) as string
    expect(text).toContain('Disallow: /private')
    expect(text).toContain('User-agent: GPTBot\nDisallow: /')
    expect(text).toContain('User-agent: CCBot\nDisallow: /')
  })
})
