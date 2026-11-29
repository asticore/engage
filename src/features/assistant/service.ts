/**
 * Home page assistant (Task 22): server side. Reads the site facts, keeps the editable guide in `eg_kv`,
 * and saves drafts as the signed-in user. Nothing here publishes: every write passes `draft: true`, and the
 * collection's own access rules run too because the engine is called with the person's user.
 */

import { rawD1 } from '@/features/ecommerce/server/db'
import { uniqueSlug } from '@/features/blogBuilder/draft'
import { slugify } from '@/features/blogBuilder/parse'
import { lexicalRoot, paragraph, textNode, type LexicalNode } from '@/features/importContent/lexical'
import { modernizeBlocks } from '@/features/legacyBlocks/convertTree'
import { FEATURES, type FeatureFlags } from '@/features/registry'
import { audit, auditContext } from '@/features/security/auditLog'
import { getSecuritySettings } from '@/features/security/settings'

import { buildSiteGuide, clampGuide, type DraftAction, type GuideFacts } from './core'

export const ASSISTANT_GUIDE_KEY = 'assistant-guide'

export type AssistantEngine = {
  find: (args: Record<string, unknown>) => Promise<{ docs: Array<Record<string, unknown>>; totalDocs?: number }>
  findByID: (args: Record<string, unknown>) => Promise<Record<string, unknown>>
  findGlobal: (args: Record<string, unknown>) => Promise<Record<string, unknown> | null>
  create: (args: Record<string, unknown>) => Promise<{ id: number | string }>
  update: (args: Record<string, unknown>) => Promise<{ id: number | string }>
}

type Doc = Record<string, unknown>

const str = (v: unknown): string => (typeof v === 'string' ? v : '')

const listDocs = async (engine: AssistantEngine, collection: string): Promise<GuideFacts['pages']> => {
  try {
    const { docs } = await engine.find({ collection, limit: 200, depth: 0, draft: true, overrideAccess: true, sort: 'title' })
    return docs.map((d: Doc) => ({ id: d.id as number, title: str(d.title) || str(d.slug), slug: str(d.slug), status: str(d._status) || undefined }))
  } catch {
    return []
  }
}

const countDocs = async (engine: AssistantEngine, collection: string): Promise<number | undefined> => {
  try {
    const { totalDocs } = await engine.find({ collection, limit: 1, depth: 0, overrideAccess: true })
    return typeof totalDocs === 'number' ? totalDocs : undefined
  } catch {
    return undefined
  }
}

/** Reads the site and builds the generated guide. Never throws. */
export async function generateGuide(engine: AssistantEngine, flags: FeatureFlags): Promise<string> {
  const settings = (await engine.findGlobal({ slug: 'site-settings', depth: 0 }).catch((): null => null)) as Doc | null
  const on = FEATURES.filter((f) => flags[f.key]).map((f) => f.key as string)
  const facts: GuideFacts = {
    siteName: str(settings?.siteName) || undefined,
    tagline: str(settings?.tagline) || undefined,
    pages: await listDocs(engine, 'pages'),
    posts: await listDocs(engine, 'posts'),
    productCount: (flags as Record<string, boolean>).ecommerce ? await countDocs(engine, 'products') : undefined,
    formCount: await countDocs(engine, 'forms'),
    featuresOn: on,
  }
  return buildSiteGuide(facts)
}

/** The saved, edited guide, or null when nobody has edited it. */
export async function readSavedGuide(): Promise<string | null> {
  try {
    const d1 = await rawD1()
    const row = await d1.prepare('SELECT `data` FROM `eg_kv` WHERE `key` = ?').bind(ASSISTANT_GUIDE_KEY).first<{ data: string }>()
    if (!row?.data) return null
    const parsed = JSON.parse(row.data) as { text?: unknown }
    return typeof parsed.text === 'string' && parsed.text.trim() ? parsed.text : null
  } catch {
    return null
  }
}

/** Saves an edited guide; an empty text clears it so the generated one is used again. */
export async function saveGuide(text: string): Promise<void> {
  const d1 = await rawD1()
  const clean = clampGuide(text.trim())
  if (!clean) {
    await d1.prepare('DELETE FROM `eg_kv` WHERE `key` = ?').bind(ASSISTANT_GUIDE_KEY).run()
    return
  }
  const data = JSON.stringify({ text: clean })
  const updated = await d1.prepare('UPDATE `eg_kv` SET `data` = ? WHERE `key` = ?').bind(data, ASSISTANT_GUIDE_KEY).run()
  if (!updated.meta?.changes) await d1.prepare('INSERT INTO `eg_kv` (`key`, `data`) VALUES (?, ?)').bind(ASSISTANT_GUIDE_KEY, data).run()
}

const paragraphs = (body: string): LexicalNode[] =>
  body.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => paragraph([textNode(p)]))

export type ActionResult = { ok: true; id: number | string; slug?: string; collection: 'pages' | 'posts'; verb: 'created' | 'updated' } | { ok: false; reason: string }

/** Saves one authorized action as a draft. The caller has already run `authorizeAction`. */
export async function runDraftAction(engine: AssistantEngine, user: unknown, action: DraftAction): Promise<ActionResult> {
  const isPage = action.type === 'create_page' || action.type === 'edit_page'
  const collection = isPage ? 'pages' : 'posts'
  try {
    if (action.type === 'create_page' || action.type === 'create_post') {
      if (!action.title) return { ok: false, reason: 'I need a title to create it.' }
      const slug = await uniqueSlug(engine as never, slugify(action.title))
      const nodes = action.body ? paragraphs(action.body) : []
      const data: Doc = { title: action.title, slug }
      if (isPage) {
        if (nodes.length) data.blocks = modernizeBlocks([{ blockType: 'richText', content: lexicalRoot(nodes) }])
        if (action.summary) data.seo = { metaDescription: action.summary }
      } else {
        data.content = lexicalRoot(nodes)
        if (action.summary) data.excerpt = action.summary
      }
      const doc = await engine.create({ collection, data, draft: true, user })
      return { ok: true, id: doc.id, slug, collection, verb: 'created' }
    }
    if (!action.id) return { ok: false, reason: 'I need to know which one to change. Tell me its name or number.' }
    // Not overrideAccess: the person's own read and update rules apply.
    const existing = await engine.findByID({ collection, id: action.id, depth: 0, draft: true, user })
    const data: Doc = {}
    if (action.title) data.title = action.title
    if (isPage) {
      if (action.body) {
        const blocks = Array.isArray(existing.blocks) ? (existing.blocks as unknown[]) : []
        data.blocks = [...blocks, ...modernizeBlocks([{ blockType: 'richText', content: lexicalRoot(paragraphs(action.body)) }])]
      }
      if (action.summary) data.seo = { ...((existing.seo as Doc) ?? {}), metaDescription: action.summary }
    } else if (action.summary) {
      data.excerpt = action.summary
    }
    if (!Object.keys(data).length) return { ok: false, reason: 'There was nothing to change.' }
    await engine.update({ collection, id: action.id, data, draft: true, user })
    return { ok: true, id: action.id, collection, verb: 'updated' }
  } catch {
    return { ok: false, reason: 'The site refused that change. You may not have access to it, or it no longer exists.' }
  }
}

/** One activity log entry per action, recorded as done by the user through the assistant. Never throws. */
export async function recordAssistantAudit(
  engine: AssistantEngine,
  request: Request,
  user: { id?: number | string; email?: string } | null,
  kind: 'create' | 'update',
  detail: string,
  documentId?: number | string,
  collection?: string,
): Promise<void> {
  try {
    const settings = await getSecuritySettings(engine as never)
    await audit(
      {
        action: kind,
        actorId: user?.id ?? null,
        actorEmail: user?.email ?? null,
        collectionSlug: collection ?? null,
        documentId: documentId ?? null,
        detail: `${detail} (by ${user?.email ?? 'user'} through the assistant)`,
        ...auditContext(request),
      },
      settings,
    )
  } catch {
    // The audit write logs its own failures; the draft is already saved.
  }
}
