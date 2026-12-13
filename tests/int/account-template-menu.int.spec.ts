import { describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ template: null as unknown }))
vi.mock('@/features/siteTemplates/resolve', () => ({ resolveSiteTemplate: vi.fn(async () => state.template) }))
vi.mock('@/features/siteTemplates/render', () => ({ renderWithTemplate: vi.fn() }))
vi.mock('@/features/accounts/portalCopy', () => ({ accountTexts: vi.fn() }))
vi.mock('@/features/accounts/memberEvents', () => ({ portalSettings: vi.fn() }))

describe('account template with a member menu', () => {
  it('hides the built-in tabs only when the template holds a Member menu', async () => {
    const { templateHasMenu } = await import('@/features/accounts/components/AccountShell')
    state.template = null
    expect(await templateHasMenu()).toBe(false)
    state.template = { blocks: [{ blockType: 'section', columns: [{ blocks: [{ blockType: 'element', elementType: 'content-slot', props: {} }] }] }] }
    expect(await templateHasMenu()).toBe(false)
    state.template = { blocks: [{ blockType: 'section', columns: [{ blocks: [{ blockType: 'element', elementType: 'portal-menu', props: {} }] }] }] }
    expect(await templateHasMenu()).toBe(true)
  })
})
