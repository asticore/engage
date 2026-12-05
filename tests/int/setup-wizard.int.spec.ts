// @vitest-environment node
// One-time setup wizard rules: steps per flow, blockers, reference clean-up, finish gate.
import { describe, expect, it } from 'vitest'

import {
  INSTALL_STEPS,
  SITE_STEPS,
  applyPatch,
  canFinish,
  markDone,
  nextStep,
  normaliseReferences,
  stepBlockers,
  stepsFor,
  type WizardState,
} from '@/features/setup/wizard'

describe('setup wizard rules', () => {
  it('add-site flow skips account and connections', () => {
    expect(stepsFor('site')).toEqual(SITE_STEPS)
    expect(SITE_STEPS).not.toContain('account')
    expect(SITE_STEPS).not.toContain('connections')
    expect(INSTALL_STEPS[0]).toBe('account')
  })

  it('blocks account until email and password are both changed', () => {
    expect(stepBlockers('account', {})).toHaveLength(2)
    expect(stepBlockers('account', { account: { emailChanged: true, passwordChanged: true } })).toEqual([])
  })

  it('needs at least one AI provider', () => {
    expect(stepBlockers('connections', {})).not.toEqual([])
    expect(stepBlockers('connections', { connections: { ai: ['gemini'] } })).toEqual(['Connect GitHub.', 'Connect Cloudflare.'])
    expect(stepBlockers('connections', { connections: { ai: ['gemini'], github: true, cloudflare: true } })).toEqual([])
  })

  it('accepts liked examples when there is no reference website', () => {
    expect(stepBlockers('references', {})).not.toEqual([])
    expect(stepBlockers('references', { references: { likedExamples: ['a'] } })).toEqual([])
  })

  it('cleans, dedupes and caps reference urls', () => {
    expect(normaliseReferences(['example.com', 'https://example.com/', 'nope', 5, ' http://a.org/x '])).toEqual(['https://example.com', 'http://a.org/x'])
    expect(normaliseReferences(Array.from({ length: 30 }, (_, i) => `s${i}.com`))).toHaveLength(10)
  })

  it('review needs a confirmed, non-empty page list', () => {
    expect(stepBlockers('review', { review: { pages: [{ slug: 'a', title: 'A' }] } })).not.toEqual([])
    expect(stepBlockers('review', { review: { confirmed: true, pages: [{ slug: 'a', title: 'A' }] } })).toEqual([])
  })

  it('markDone refuses unknown or blocked steps and never lets a patch set done', () => {
    expect(markDone('site', {}, 'account').blockers).toEqual(['Unknown step.'])
    expect(markDone('install', {}, 'connections').state.done).toBeUndefined()
    const patched = applyPatch({}, { done: ['account'] } as never)
    expect(patched.done).toBeUndefined()
  })

  it('finishes only when every step is done, in order', () => {
    let state: WizardState = {}
    expect(canFinish('site', state)).toBe(false)
    state = { done: [...SITE_STEPS.slice(0, -1)] }
    expect(nextStep('site', state)).toBe('review')
    expect(canFinish('site', state)).toBe(false)
    state = { done: [...SITE_STEPS] }
    expect(nextStep('site', state)).toBeNull()
    expect(canFinish('site', state)).toBe(true)
  })
})

import { cleanPlan, parsePlanReply } from '@/features/setup/wizard'

describe('page plan clean-up', () => {
  it('dedupes slugs, drops unknown parents and bad rows', () => {
    expect(
      cleanPlan([{ title: 'Home' }, { title: 'Home' }, { title: 'Team', parent: 'about' }, { title: 'About' }, { title: 'Kids', parent: 'about' }, { title: 'Lost', parent: 'zzz' }, 5, {}]),
    ).toEqual([{ slug: 'home', title: 'Home' }, { slug: 'team', title: 'Team', parent: 'about' }, { slug: 'about', title: 'About' }, { slug: 'kids', title: 'Kids', parent: 'about' }, { slug: 'lost', title: 'Lost' }])
  })
  it('reads a json array out of a chatty reply', () => {
    expect(parsePlanReply('Here: [{"title":"Shop"}] done')).toEqual([{ slug: 'shop', title: 'Shop' }])
    expect(parsePlanReply('no json')).toEqual([])
  })
})

describe('buildOrder', () => {
  it('puts parents before children and keeps other order', async () => {
    const { buildOrder } = await import('@/features/setup/wizard')
    const out = buildOrder([
      { slug: 'team', title: 'Team', parent: 'about' },
      { slug: 'home', title: 'Home' },
      { slug: 'about', title: 'About' },
    ])
    expect(out.map((p) => p.slug)).toEqual(['home', 'about', 'team'])
  })
})
