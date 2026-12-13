import { describe, expect, it, vi } from 'vitest'

const text = (id: string) => ({ blockType: 'element', elementType: 'heading', props: { text: id } })
const panel = { blockType: 'element', elementType: 'dropdown-panel', props: { templateId: 1 } }
const state = vi.hoisted(() => ({ template: null as unknown, blocks: [] as unknown[], rendered: [] as unknown[] }))

vi.mock('@/features/siteTemplates/resolve', () => ({
  loadSiteTemplate: vi.fn(async () => state.template),
  prepareTemplateBlocks: vi.fn(async () => state.blocks),
}))
vi.mock('@/features/siteTemplates/render', () => ({
  renderTemplateBlocks: (blocks: unknown[]) => {
    state.rendered = blocks
    return 'RENDERED'
  },
}))

describe('dropdown panel element', () => {
  it('is a registered site element with a template field', async () => {
    const { ELEMENTS } = await import('@/lib/elements/registry')
    const { SITE_ELEMENT_TYPES } = await import('@/lib/elements/wave38Defs')
    expect(ELEMENTS.some((e) => e.type === 'dropdown-panel')).toBe(true)
    expect(SITE_ELEMENT_TYPES.has('dropdown-panel')).toBe(true)
    expect(ELEMENTS.some((e) => e.type === 'portal-menu')).toBe(true)
  })

  it('passes the chosen template to the panel and drops a panel nested inside it', async () => {
    const { DropdownPanelElement } = await import('@/components/blocks/elements/DropdownPanelServer')
    state.template = { id: 1, enabled: true, blocks: [] }
    state.blocks = [text('links'), panel]
    const el = (await DropdownPanelElement({ templateId: 1, label: 'Account', mode: 'offcanvas-right' })) as unknown as { props: Record<string, unknown> }
    expect(el.props.mode).toBe('offcanvas-right')
    expect(el.props.children).toBe('RENDERED')
    expect(JSON.stringify(state.rendered)).toContain('links')
    expect(JSON.stringify(state.rendered)).not.toContain('dropdown-panel')
  })

  it('still draws the button when the template is missing or off', async () => {
    const { DropdownPanelElement } = await import('@/components/blocks/elements/DropdownPanelServer')
    state.template = { id: 1, enabled: false, blocks: [] }
    const el = (await DropdownPanelElement({ templateId: 1 })) as unknown as { props: Record<string, unknown> }
    expect(el.props.children).toBeNull()
    expect(el.props.mode).toBe('dropdown')
  })
})
