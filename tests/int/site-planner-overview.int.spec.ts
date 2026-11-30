import { describe, expect, it } from 'vitest'

import { answersFromInterview, dedupeQuestions, mergeThemeColours, moveSection, pendingConnections, setConnection, swapSection, wireKind, wireframe } from '@/features/sitePlanner/overview'
import { normalisePlan, updateSettings, type Plan } from '@/features/sitePlanner/plan'

const plan = (): Plan => ({ pages: [{ id: 'p1', title: 'Home', slug: 'home', parentId: null, brief: '', sections: ['Hero with a clear headline', 'Testimonials', 'Contact form'], status: 'idea', pageId: null }] })

describe('site planner overview (Task 23)', () => {
  it('keeps goal, audience, theme and connections, drops unknown values', () => {
    const p = normalisePlan({ ...plan(), goal: ' Sell  plants ', audience: 'Gardeners', themeId: 'warm', connections: { ai: 'skipped', maps: 'connected', bogus: 'connected', email: 'maybe' } })
    expect(p.goal).toBe('Sell plants')
    expect(p.themeId).toBe('warm')
    expect(p.connections).toEqual({ ai: 'skipped', maps: 'connected' })
    expect(normalisePlan({ ...plan(), themeId: 'neon' }).themeId).toBeUndefined()
  })

  it('updateSettings carries the new settings through page edits', () => {
    const p = updateSettings(plan(), { goal: 'Get enquiries', themeId: 'bold' })
    expect(p.goal).toBe('Get enquiries')
    expect(p.themeId).toBe('bold')
  })

  it('merges base answers and AI answers and drops repeated questions', () => {
    const text = answersFromInterview({ business: 'Florist', goals: ' ' }, { business: 'What does the business do?', goals: 'Goal?' }, [{ question: 'Opening hours?', answer: '9 to 5' }])
    expect(text).toBe('What does the business do?\nFlorist\n\nOpening hours?\n9 to 5')
    expect(dedupeQuestions(['Who is the site for?', 'Do you ship?', 'do you ship'], ['Who is the site for?'])).toEqual(['Do you ship?'])
  })

  it('tracks connections as connected, skipped or pending', () => {
    let p = plan()
    expect(pendingConnections(p, true)).not.toContain('ai')
    p = setConnection(p, 'maps', 'skipped')
    expect(pendingConnections(p, false)).not.toContain('maps')
    expect(setConnection(p, 'maps', null).connections).toEqual({})
  })

  it('draws a wireframe from sections and reorders or swaps them', () => {
    expect(wireKind('Hero with a clear headline')).toBe('hero')
    expect(wireKind('Contact form')).toBe('form')
    expect(wireKind('Something else')).toBe('text')
    expect(wireframe(plan().pages[0]!).map((b) => b.kind)).toEqual(['hero', 'proof', 'form'])
    const moved = moveSection(plan(), 'p1', 2, -1)
    expect(moved.pages[0]!.sections).toEqual(['Hero with a clear headline', 'Contact form', 'Testimonials'])
    expect(moveSection(plan(), 'p1', 0, -1)).toEqual(plan())
    expect(swapSection(plan(), 'p1', 1, 'FAQ').pages[0]!.sections[1]).toBe('FAQ')
  })

  it('merges a style direction into the site colours without dropping other tokens', () => {
    const out = mergeThemeColours([{ id: 'primary', label: 'Brand', value: '#000000' }, { id: 'danger', label: 'Danger', value: '#ff0000' }], 'bold')
    expect(out.find((c) => c.id === 'primary')?.value).toBe('#f97316')
    expect(out.find((c) => c.id === 'primary')?.label).toBe('Primary')
    expect(out.find((c) => c.id === 'danger')?.value).toBe('#ff0000')
    expect(out.map((c) => c.id).sort()).toEqual(['background', 'danger', 'muted', 'primary', 'text'])
    expect(mergeThemeColours([], 'nope')).toEqual([])
  })
})
