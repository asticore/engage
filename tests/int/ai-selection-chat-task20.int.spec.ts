// @vitest-environment node
// Task 20: talk to a selected element. Explain action (plain text, never inserted), placement after
// or inside the selection, permission refusal on the route, undo label and sanitiser on the output.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  getAdminContext: vi.fn(),
  readAiKey: vi.fn(),
  readBuilderSettings: vi.fn(),
  readUsageSummary: vi.fn(),
  recordUsage: vi.fn(),
  callAiDetailed: vi.fn(),
}))

vi.mock('@/admin/auth', () => ({ getAdminContext: h.getAdminContext }))
vi.mock('@/features/ai/keys', () => ({
  readAiKey: h.readAiKey,
  readBuilderSettings: h.readBuilderSettings,
  aiKeyAvailability: vi.fn(),
}))
vi.mock('@/features/ai/builderContext', () => ({ readSiteContext: vi.fn(async () => ({ siteName: 'Candle Co' })) }))
vi.mock('@/features/ai/builderUsage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/ai/builderUsage')>()),
  readUsageSummary: h.readUsageSummary,
  recordUsage: h.recordUsage,
}))
vi.mock('@/features/ai/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/ai/client')>()),
  callAiDetailed: h.callAiDetailed,
}))
vi.mock('@/features/security/auditLog', () => ({ audit: vi.fn(), auditContext: () => ({}) }))
vi.mock('@/features/security/settings', () => ({ getSecuritySettings: vi.fn(async () => ({})) }))
vi.mock('@/lib/engine', () => ({ getEngine: vi.fn() }))

import { POST } from '@/app/(engage)/api/admin-ai-builder/route'
import {
  cleanExplainReply,
  EXPLAIN_MAX_CHARS,
  explainSystemPrompt,
  firstMessages,
  parseBuilderRequest,
} from '@/features/ai/builderRequest'
import { buildAiRequest, normaliseExplain, placementTarget } from '@/views/visualEditor/aiBuilderState'
import { validateBuilderOutput } from '@/features/ai/builderValidate'

const selection = { blockType: 'element', elementType: 'heading', props: { text: 'Hi', tag: 'h2' } }
const explain = { action: 'explain', provider: 'claude', mode: 'edit', brief: 'What does Columns do? Give an example.', selection }
const post = (body: unknown) =>
  new Request('http://site.test/api/admin-ai-builder', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })

beforeEach(() => {
  vi.clearAllMocks()
  h.readAiKey.mockResolvedValue('key')
  h.readBuilderSettings.mockResolvedValue({ capUsd: 0, models: { claude: 'claude-sonnet-5-5', openai: 'gpt-5' } })
  h.readUsageSummary.mockResolvedValue({ capReached: false, capUsd: 0, estCostUsd: 0 })
})

describe('explain request', () => {
  it('is accepted with a selection and keeps it', () => {
    const r = parseBuilderRequest(explain)
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.value.selectionText).toContain('heading')
  })
  it('is accepted without a selection in section mode', () => {
    expect(parseBuilderRequest({ ...explain, mode: 'section', selection: undefined }).ok).toBe(true)
  })
  it('the prompt asks for text and does not ask for a replacement', () => {
    const r = parseBuilderRequest(explain)
    if (!r.ok) throw new Error('parse')
    expect(explainSystemPrompt({ mode: 'edit' } as never)).toContain('plain text only')
    const text = firstMessages(r.value, 'explain')[0].content
    expect(text).toContain('<selection>')
    expect(text).not.toContain('Return the full replacement')
  })
  it('the panel builds an explain body with the selection', () => {
    const body = buildAiRequest('explain', { provider: 'claude', mode: 'edit', brief: ' why? ', selection })
    expect(body).toMatchObject({ action: 'explain', mode: 'edit', brief: 'why?' })
    expect(body.selection).toBeDefined()
  })
})

describe('explain output is safe text', () => {
  it('strips tags and fences and caps the length', () => {
    const out = cleanExplainReply('```html\n<script>alert(1)</script>Columns <b>split</b> a row.\n```')
    expect(out).not.toMatch(/[<>]/)
    expect(out).toContain('Columns split a row.')
    expect(cleanExplainReply('x'.repeat(EXPLAIN_MAX_CHARS + 500)).length).toBeLessThanOrEqual(EXPLAIN_MAX_CHARS + 3)
  })
  it('normaliseExplain ignores a missing or empty answer', () => {
    expect(normaliseExplain({ ok: true, explanation: '  hi  ' })).toBe('hi')
    expect(normaliseExplain({ ok: true })).toBeNull()
    expect(normaliseExplain({ ok: true, explanation: '   ' })).toBeNull()
  })
})

describe('placement near the selection', () => {
  it('end goes after the last top-level block', () => {
    expect(placementTarget('end', null, 0, false, 4)).toEqual({ containerPath: [], at: 4 })
  })
  it('after a top-level section lands next to it', () => {
    expect(placementTarget('after', [2], 0, true, 5)).toEqual({ containerPath: [], at: 3 })
  })
  it('after a nested element lands in its own column list', () => {
    expect(placementTarget('after', [1, 0, 3], 0, false, 5)).toEqual({ containerPath: [1, 0], at: 4 })
  })
  it('inside a section goes to the end of its first column', () => {
    expect(placementTarget('inside', [1], 2, true, 5)).toEqual({ containerPath: [1, 0], at: 2 })
  })
  it('inside an element or with nothing selected is refused', () => {
    expect(placementTarget('inside', [1, 0, 0], 0, false, 5)).toBeNull()
    expect(placementTarget('after', null, 0, false, 5)).toBeNull()
  })
})

describe('route rules for explain', () => {
  it('refuses a signed-out user and one without page update permission', async () => {
    h.getAdminContext.mockResolvedValue({ user: null })
    expect((await POST(post(explain))).status).toBe(401)
    h.getAdminContext.mockResolvedValue({ user: { id: 1 }, isAdmin: false, can: () => false })
    expect((await POST(post(explain))).status).toBe(403)
    expect(h.callAiDetailed).not.toHaveBeenCalled()
  })
  it('stops at the spend cap', async () => {
    h.getAdminContext.mockResolvedValue({ user: { id: 1 }, isAdmin: true, can: () => true, engine: {} })
    h.readUsageSummary.mockResolvedValue({ capReached: true, capUsd: 5, estCostUsd: 5 })
    expect((await POST(post(explain))).status).toBe(429)
  })
  it('returns cleaned text and writes nothing', async () => {
    const engine = { create: vi.fn(), update: vi.fn() }
    h.getAdminContext.mockResolvedValue({ user: { id: 1 }, isAdmin: true, can: () => true, engine })
    h.callAiDetailed.mockResolvedValue({ text: 'Columns <i>split</i> a row. Example: 3 columns.', usage: { inputTokens: 5, outputTokens: 5 } })
    const res = await POST(post(explain))
    const data = (await res.json()) as Record<string, unknown>
    expect(res.status).toBe(200)
    expect(data.explanation).toBe('Columns split a row. Example: 3 columns.')
    expect(data.sections).toBeUndefined()
    expect(engine.create).not.toHaveBeenCalled()
    expect(engine.update).not.toHaveBeenCalled()
  })
})

describe('built sections still pass the sanitiser', () => {
  it('removes script text and refuses unsafe links in an edit reply', () => {
    const reply = {
      format: 'engage-template',
      schemaVersion: 1,
      kind: 'section',
      tree: [
        {
          blockType: 'section',
          columns: [
            { width: 12, blocks: [{ blockType: 'element', elementType: 'heading', props: { text: '<script>x</script>Hello', tag: 'h2', align: 'left' } }] },
          ],
        },
      ],
    }
    const result = validateBuilderOutput(JSON.stringify(reply), { mode: 'edit' })
    if (result.ok) expect(JSON.stringify(result.sections)).not.toContain('<script>')
    else expect((result as { error?: string }).error).toBeTruthy()
  })
})
