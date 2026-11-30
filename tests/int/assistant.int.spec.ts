import { describe, expect, it, vi } from 'vitest'

import { ASSISTANT_SUGGESTIONS, authorizeAction, buildSiteGuide, cleanHistory, DRAFT_ACTIONS, mayUseAssistant, parseAssistantReply } from '@/features/assistant/core'
import { runDraftAction, type AssistantEngine } from '@/features/assistant/service'

const editor = { id: 2, roles: ['editor'] }
const customer = { id: 3, roles: ['customer'] }
const admin = { id: 1, roles: ['admin'] }

describe('assistant permissions', () => {
  it('refuses a user without page edit rights, with a reason', () => {
    const v = authorizeAction(customer, 'create_page')
    expect(v.ok).toBe(false)
    if (v.ok === false) expect(v.reason).toMatch(/not allowed to create pages/)
    expect(authorizeAction(customer, 'edit_post').ok).toBe(false)
    expect(mayUseAssistant(customer)).toBe(false)
  })
  it('allows an editor and an admin', () => {
    expect(authorizeAction(editor, 'create_page').ok).toBe(true)
    expect(authorizeAction(admin, 'edit_post').ok).toBe(true)
    expect(mayUseAssistant(editor)).toBe(true)
  })
  it('refuses anything that is not a draft action, including publish', () => {
    for (const type of ['publish_page', 'publish', 'delete_page', 'update_settings']) {
      const v = authorizeAction(admin, type)
      expect(v.ok).toBe(false)
      if (v.ok === false) expect(v.reason).toMatch(/only save drafts/)
    }
    expect(DRAFT_ACTIONS.some((t) => /publish|delete|settings/.test(t))).toBe(false)
  })
  it('refuses when signed out', () => {
    expect(authorizeAction(null, 'create_page').ok).toBe(false)
  })
})

describe('assistant reply parsing', () => {
  it('splits message and action', () => {
    const r = parseAssistantReply('Made it.\nACTION: {"type":"create_page","title":"About","body":"Hi\\n\\nThere"}')
    expect(r.message).toBe('Made it.')
    expect(r.action).toMatchObject({ type: 'create_page', title: 'About' })
  })
  it('treats bad JSON as plain text and keeps unknown types for refusal', () => {
    expect(parseAssistantReply('Hello ACTION: {oops').action).toBeUndefined()
    expect(parseAssistantReply('ok\nACTION: {"type":"publish","id":4}').action?.type).toBe('publish')
  })
  it('cleans history to start and end with the user', () => {
    expect(cleanHistory([{ role: 'assistant', content: 'x' }, { role: 'user', content: 'hi' }])).toEqual([{ role: 'user', content: 'hi' }])
    expect(cleanHistory([{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'yo' }])).toBeNull()
  })
})

describe('assistant suggestions and guide', () => {
  it('has start suggestions with prompts', () => {
    expect(ASSISTANT_SUGGESTIONS.map((s) => s.label)).toEqual(expect.arrayContaining(['Create a page', 'Check my SEO']))
    expect(ASSISTANT_SUGGESTIONS.every((s) => s.prompt.length > 3)).toBe(true)
  })
  it('builds a guide with pages, posts and features', () => {
    const g = buildSiteGuide({ siteName: 'Acme', pages: [{ id: 1, title: 'Home', slug: 'home' }], posts: [], formCount: 2, featuresOn: ['events'] })
    expect(g).toContain('Acme')
    expect(g).toContain('#1 "Home" (/home)')
    expect(g).toContain('events')
  })
})

describe('assistant never publishes', () => {
  const fake = () => {
    const calls: Array<{ op: string; args: Record<string, unknown> }> = []
    const engine: AssistantEngine = {
      find: vi.fn(async () => ({ docs: [] })),
      findByID: vi.fn(async () => ({ id: 5, blocks: [], seo: {} })),
      findGlobal: vi.fn(async () => null),
      create: vi.fn(async (args) => (calls.push({ op: 'create', args }), { id: 9 })),
      update: vi.fn(async (args) => (calls.push({ op: 'update', args }), { id: 5 })),
    }
    return { engine, calls }
  }
  it('every write is a draft, as the signed-in user', async () => {
    const { engine, calls } = fake()
    for (const type of DRAFT_ACTIONS) {
      await runDraftAction(engine, editor, { type, id: 5, title: 'T', body: 'Para', summary: 'S' })
    }
    expect(calls.length).toBe(4)
    for (const c of calls) {
      expect(c.args.draft).toBe(true)
      expect(c.args.user).toBe(editor)
      expect(JSON.stringify(c.args.data)).not.toMatch(/"_status":"published"/)
    }
  })
  it('reports a refusal when the engine denies access', async () => {
    const { engine } = fake()
    engine.findByID = vi.fn(async () => {
      throw new Error('Forbidden')
    })
    const r = await runDraftAction(engine, customer, { type: 'edit_page', id: 5, title: 'x' })
    expect(r.ok).toBe(false)
  })
})
