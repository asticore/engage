import type { DraftEngine } from '@/features/blogBuilder/draft'
import type { BlogBrief, BlogMeta, BlogOutlineItem, ParseResult } from '@/features/blogBuilder/request'

import type { WritePostStep } from './model'

/**
 * Writes one blog article in small pieces: title, outline, one section at a time, details, then the draft. The state is
 * saved after every piece, so a run that is cut off carries on from there and never pays for the same text twice.
 * Same prompts, model, spend cap and quality pass as "Write with AI" on the Blog list. Always saves a draft.
 */

export type Writing = { topic?: string; title?: string; outline?: BlogOutlineItem[]; sections?: string[]; meta?: BlogMeta }

/** Asks the model once and parses the reply, with one retry. */
export type Writer = {
  ask: <T>(prompt: string, maxTokens: number, parse: (reply: string) => ParseResult<T>) => Promise<T>
  review: (text: string, earlier: string[]) => Promise<string>
}

/** An error the site owner has to fix (no key, cap reached), so trying again soon will not help. */
export class SetupError extends Error {}

const TIMEOUT_MS = 90_000

export async function createWriter(draftKey: string, userId: string | null): Promise<Writer> {
  const [{ AiError, callAiDetailed }, { resolveBuilderModel }, { readAiKey, readBuilderSettings }, { readSiteContext }, usage, { reviewProse }, { readBrandProfile }, { systemPrompt }] = await Promise.all([
    import('@/features/ai/client'),
    import('@/features/ai/models'),
    import('@/features/ai/keys'),
    import('@/features/ai/builderContext'),
    import('@/features/ai/builderUsage'),
    import('@/features/ai/writing/review'),
    import('@/features/ai/writing/settings'),
    import('@/features/blogBuilder/prompts'),
  ])
  const claude = await readAiKey('claude').catch((): null => null)
  const provider = claude ? ('claude' as const) : ('openai' as const)
  const apiKey = claude ?? (await readAiKey('openai').catch((): null => null))
  if (!apiKey) throw new SetupError('No AI key is set. Add a Claude or OpenAI key under Settings > System > Integrations.')
  const settings = await readBuilderSettings()
  const model = resolveBuilderModel(provider, settings.models[provider])
  const site = await readSiteContext()
  const profile = await readBrandProfile(site)
  const system = systemPrompt(site, settings.brandVoice ?? '', profile)

  const call = async (messages: { role: 'user' | 'assistant'; content: string }[], maxTokens: number): Promise<string> => {
    if ((await usage.readUsageSummary(settings.capUsd)).capReached) throw new SetupError('The monthly AI spend cap is reached. Raise it under Settings > System > Integrations.')
    const base = { userId, provider, model, mode: 'blog' as const, draftKey }
    try {
      const reply = await callAiDetailed({ provider, model, maxTokens, system, messages }, { apiKey, timeoutMs: TIMEOUT_MS })
      const chars = system.length + messages.reduce((sum, m) => sum + m.content.length, 0)
      await usage.recordUsage({ ...base, inputTokens: reply.usage?.inputTokens ?? usage.estimateTokensFromChars(chars), outputTokens: reply.usage?.outputTokens ?? usage.estimateTokensFromChars(reply.text.length), ok: true, estimated: !reply.usage })
      return reply.text
    } catch (error) {
      await usage.recordUsage({ ...base, inputTokens: 0, outputTokens: 0, ok: false })
      if (error instanceof AiError && (error.status === 401 || error.status === 403)) throw new SetupError(error.message)
      throw error
    }
  }

  return {
    ask: async (prompt, maxTokens, parse) => {
      const first = await call([{ role: 'user', content: prompt }], maxTokens)
      const parsed = parse(first)
      if (parsed.ok === true) return parsed.value
      const again = parse(await call([{ role: 'user', content: prompt }, { role: 'assistant', content: first }, { role: 'user', content: `That reply could not be used: ${parsed.error} Reply again in the required format only.` }], maxTokens))
      if (again.ok === true) return again.value
      throw new Error(again.error)
    },
    review: async (text, earlier) => (await reviewProse({ text, brand: { ...profile, seed: draftKey }, recent: earlier, ask: (prompt) => call([{ role: 'user', content: prompt }], 1800) })).text,
  }
}

const briefOf = (step: WritePostStep, topic: string, recentTitles: string[], keywords: string[]): BlogBrief => ({
  topic,
  audience: step.audience,
  tone: step.tone,
  length: step.length,
  keywords,
  callToAction: step.callToAction,
  ...(recentTitles.length > 0 ? { extras: [{ question: 'Already on the blog, so pick a clearly different angle', answer: recentTitles.join(' | ').slice(0, 1500) }] } : {}),
})

/**
 * Does the next piece. Returns the new state, or the saved draft once everything is written. `runNumber` (from 1)
 * works through the topic list in order and starts again at the end.
 */
export async function writeNextPiece(args: {
  step: WritePostStep
  state: Writing
  runNumber: number
  writer: Writer
  engine: DraftEngine
  user: unknown
}): Promise<{ done: false; state: Writing } | { done: true; id: number; title: string }> {
  const { step, state, writer, engine } = args
  const prompts = await import('@/features/blogBuilder/prompts')
  const parse = await import('@/features/blogBuilder/parse')
  const { parseKeywords } = await import('@/features/blogBuilder/request')
  const topic = state.topic ?? step.topics[(Math.max(1, args.runNumber) - 1) % step.topics.length]
  const keywords = parseKeywords(step.keywords)
  const brief = briefOf(step, topic, [], keywords)

  if (!state.title) {
    const { docs } = await engine.find({ collection: 'posts', limit: 30, sort: '-createdAt', depth: 0, draft: true, overrideAccess: true })
    const recent = docs.map((d) => (typeof d.title === 'string' ? d.title : '')).filter(Boolean)
    const titles = await writer.ask(prompts.titlesPrompt(briefOf(step, topic, recent, keywords)), 500, parse.parseTitles)
    const used = new Set(recent.map((t) => t.toLowerCase()))
    return { done: false, state: { ...state, topic, title: titles.find((t) => !used.has(t.toLowerCase())) ?? titles[0] } }
  }
  if (!state.outline) return { done: false, state: { ...state, outline: await writer.ask(prompts.outlinePrompt(brief, state.title), 900, parse.parseOutline) } }

  const sections = state.sections ?? []
  if (sections.length < state.outline.length) {
    const text = await writer.ask(prompts.sectionPrompt(brief, state.title, state.outline, sections.length, sections), 1800, (reply) => parse.parseSectionText(reply))
    return { done: false, state: { ...state, sections: [...sections, await writer.review(text, sections)] } }
  }
  const title = state.title
  if (!state.meta) {
    const details = await writer.ask(prompts.detailsPrompt(brief, title, state.outline, sections), 700, (reply) => parse.parseDetailsReply(reply, title))
    return { done: false, state: { ...state, meta: details.meta } }
  }
  const { createBlogDraft } = await import('@/features/blogBuilder/draft')
  const created = await createBlogDraft(engine, args.user, { title, outline: state.outline, sections, meta: state.meta })
  return { done: true, id: Number(created.id), title }
}
