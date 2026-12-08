// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'

import { cleanCustomElement, composeCustomElement, exportCustomElement, parseCustomElementImport, parsePropValues, safeJson } from '@/lib/customElement'
import { EMBED_CODE_SANDBOX, findEmbedSnippet, snippetHash } from '@/lib/embedCode'
import { getElementDef } from '@/lib/elements/registry'
import { SITE_ELEMENT_TYPES } from '@/lib/elements/wave38Defs'
import { composeFromProps } from '@/features/customElements/compose'
import { cleanCondition, matchesProduct } from '@/features/productTemplates/conditions'
import { resolveProductTemplate, type ProductTemplate } from '@/features/productTemplates/resolve'

let isAdmin = false
let signedIn = true
vi.mock('@/admin/auth', () => ({
  getAdminContext: async () => ({ user: signedIn ? { id: 7, roles: [isAdmin ? 'admin' : 'editor'] } : null, isAdmin }),
  hasAdminPanelAccess: (user: { roles?: string[] } | null) => Boolean(user?.roles?.some((role) => ['admin', 'editor', 'viewer'].includes(role))),
}))
vi.mock('@/features/forms/origin', () => ({ adminRequestRefusal: (): null => null }))
vi.mock('@/features/security/settings', () => ({ readSecuritySettingsFromD1: async (): Promise<object> => ({}) }))
vi.mock('@/features/security/auditLog', () => ({ audit: async (): Promise<void> => undefined, auditContext: (): object => ({}) }))
const saved: Array<{ id: string; name: string }> = []
vi.mock('@/features/customElements/store', () => ({
  listCustomElements: async () => saved.map((e) => ({ ...e, html: '', css: '', js: '', props: [] as never[], icon: '' })),
  getCustomElement: async (id: string) => saved.find((e) => e.id === id) ?? null,
  saveCustomElement: async (e: { id: string; name: string }) => { saved.push(e) },
  deleteCustomElement: async (): Promise<void> => undefined,
  newElementId: () => 'ce_new',
}))

const post = (body: unknown): Request => new Request('http://x/api/admin-custom-elements', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

describe('custom element builder API', () => {
  it('refuses a non-administrator on every action and on the code listing', async () => {
    const { GET, POST } = await import('@/app/(engage)/api/admin-custom-elements/route')
    isAdmin = false
    expect((await POST(post({ action: 'save', name: 'X', html: '<p>x</p>' }))).status).toBe(403)
    expect((await POST(post({ action: 'delete', id: 'a' }))).status).toBe(403)
    expect((await GET(new Request('http://x/api/admin-custom-elements'))).status).toBe(403)
    expect(saved).toHaveLength(0)
  })
  it('lets page editors read the names for the picker only', async () => {
    const { GET } = await import('@/app/(engage)/api/admin-custom-elements/route')
    isAdmin = false
    expect((await GET(new Request('http://x/api/admin-custom-elements?options=1'))).status).toBe(200)
    signedIn = false
    expect((await GET(new Request('http://x/api/admin-custom-elements?options=1'))).status).toBe(401)
    signedIn = true
  })
  it('needs the risk notice answered before JavaScript is saved', async () => {
    const { POST } = await import('@/app/(engage)/api/admin-custom-elements/route')
    isAdmin = true
    expect((await POST(post({ action: 'save', name: 'Spin', html: '<p>x</p>', js: 'alert(1)' }))).status).toBe(400)
    expect((await POST(post({ action: 'save', name: 'Spin', html: '<p>x</p>', js: 'alert(1)', acknowledgeRisk: true }))).status).toBe(200)
    expect(saved[0]).toMatchObject({ id: 'ce_new', name: 'Spin' })
  })
})

describe('custom element code', () => {
  it('runs in the same sandbox as Embed code, without allow-same-origin', () => {
    expect(EMBED_CODE_SANDBOX).toContain('allow-scripts')
    expect(EMBED_CODE_SANDBOX).not.toContain('allow-same-origin')
  })
  it('is a registered server element that is inert without a saved element', async () => {
    expect(getElementDef('custom-element')).toBeTruthy()
    expect(SITE_ELEMENT_TYPES.has('custom-element')).toBe(true)
    expect(await composeFromProps({ elementId: 'nope' }, { prepare: () => ({ bind: () => ({ all: async () => ({ results: [] }), run: async () => undefined }) }) })).toBeNull()
  })
  it('serves the custom code only from a published page: the hash is found through the page tree, never from a draft', async () => {
    const resolve = async () => ({ snippet: '<p>hi</p>', title: 'T' })
    const page = { layout: [{ columns: [{ blocks: [{ elementType: 'custom-element', props: { elementId: 'a' } }] }] }] }
    const hash = await snippetHash('<p>hi</p>')
    expect((await findEmbedSnippet(page, hash, resolve))?.snippet).toBe('<p>hi</p>')
    expect(await findEmbedSnippet(page, hash)).toBeNull()
    expect(await findEmbedSnippet({ layout: [] }, hash, resolve)).toBeNull()
  })
  it('the frame route answers 404 for an unpublished page, so no custom JavaScript is served', async () => {
    vi.doMock('@/utilities/pagePaths', () => ({ findPageByPath: async (): Promise<null> => null, getHomepage: async (): Promise<null> => null }))
    vi.doMock('next/headers', () => ({ cookies: async () => ({ get: (): undefined => undefined }) }))
    vi.doMock('@/lib/engine', () => ({ getEngine: async () => ({ find: async () => ({ docs: [] as never[] }) }) }))
    vi.doMock('@/features/visibility/gate', () => ({ getPasswordGateState: async (): Promise<string> => 'open' }))
    const { GET } = await import('@/app/(embed)/embed-frame/[hash]/route')
    const res = await GET(new Request(`http://x/embed-frame/${'a'.repeat(32)}?path=/draft-page`), { params: Promise.resolve({ hash: 'a'.repeat(32) }) })
    expect(res.status).toBe(404)
  })
  it('composes CSS, HTML, props and JavaScript, and cannot be closed early by its own text', () => {
    const doc = composeCustomElement({ html: '<b id="x"></b>', css: 'b{color:red}</style><script>bad()</script>', js: 'x();</script><script>bad()' }, { n: '</script>' })
    expect(doc).toContain('<b id="x"></b>')
    expect(doc).toContain('window.egProps=')
    expect(doc).toContain('window.egSlot')
    expect(doc).not.toContain('</script><script>bad()')
    expect(doc.match(/<\/style/gi)).toHaveLength(1)
    expect(safeJson({ a: '</script>' })).not.toContain('</script>')
  })
  it('cleans props, round-trips an export and refuses a foreign file', () => {
    const cleaned = cleanCustomElement({ name: ' Spinner ', html: '<p/>', props: [{ key: '1 bad key!', label: '', type: 'weird', default: 'x' }, { key: 'size', type: 'number', default: '3' }, { key: 'size' }] })
    if ('error' in cleaned) throw new Error(cleaned.error)
    expect(cleaned.value.name).toBe('Spinner')
    expect(cleaned.value.props.map((p) => p.key)).toEqual(['bad_key'.replace('_', ''), 'size'].map((k) => k))
    const back = parseCustomElementImport(exportCustomElement({ id: 'ce1', ...cleaned.value }))
    expect(back).toMatchObject({ ok: true, value: { name: 'Spinner' } })
    expect(parseCustomElementImport('{"name":"x"}').ok).toBe(false)
    expect(parseCustomElementImport('nope').ok).toBe(false)
    expect(cleanCustomElement({ name: '' }).ok).toBe(false)
  })
  it('reads page values only for the element\'s own props and by type', () => {
    const defs = [{ key: 'size', label: 'Size', type: 'number' as const, default: '3' }, { key: 'on', label: 'On', type: 'checkbox' as const, default: '' }, { key: 'tint', label: 'Tint', type: 'color' as const, default: '' }]
    expect(parsePropValues(defs, 'size = 9\non = yes\ntint = red\nother = 1')).toEqual({ size: 9, on: true, tint: '' })
    expect(parsePropValues(defs, '')).toEqual({ size: 3, on: false, tint: '' })
  })
})

describe('product template conditions', () => {
  const product = { id: 12, slug: 'case-x', categories: ['Phones'], tags: ['Tough', 'New'] }
  it('matches by product, category or tag and fails closed on anything else', () => {
    expect(matchesProduct(cleanCondition({ kind: 'product', value: 'case-x' }), product)).toBe(true)
    expect(matchesProduct(cleanCondition({ kind: 'product', value: '12' }), product)).toBe(true)
    expect(matchesProduct(cleanCondition({ kind: 'category', value: 'phones' }), product)).toBe(true)
    expect(matchesProduct(cleanCondition({ kind: 'tag', value: 'tough' }), product)).toBe(true)
    expect(matchesProduct(cleanCondition({ kind: 'tag', value: 'rugged' }), product)).toBe(false)
    expect(matchesProduct(cleanCondition({ kind: 'colour', value: 'x' }), product)).toBe(false)
    expect(matchesProduct(cleanCondition(''), product)).toBe(false)
    expect(matchesProduct(null, product)).toBe(false)
  })
  it('the first enabled matching template wins and applies to that product only', () => {
    const t = (id: string, sort: number, kind: string, value: string, enabled = true): ProductTemplate => ({ id, name: id, condition: cleanCondition({ kind, value }), pageId: 5, css: '', sort, enabled })
    const list = [t('b', 2, 'category', 'Phones'), t('a', 1, 'tag', 'Tough', false), t('c', 3, 'product', 'case-x')]
    expect(resolveProductTemplate(list, product)?.id).toBe('b')
    expect(resolveProductTemplate(list, { id: 99, slug: 'other', categories: ['Hats'], tags: [] })).toBeNull()
    expect(resolveProductTemplate([{ ...t('d', 1, 'product', '12'), pageId: null }], product)).toBeNull()
  })
})
