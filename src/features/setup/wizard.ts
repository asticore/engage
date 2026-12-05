/**
 * One-time setup wizard: pure rules, no React, no I/O.
 *
 * Two flows share one framework:
 *  - 'install': the first-install wizard. Locked for good once finished.
 *  - 'site': add another website after install. Skips account and connections (already done),
 *    and asks whether to keep the current theme or go in a new direction.
 */
export const INSTALL_STEPS = ['account', 'connections', 'company', 'images', 'references', 'content', 'style', 'generate', 'review'] as const
export const SITE_STEPS = ['company', 'images', 'references', 'content', 'style', 'generate', 'review'] as const
export type WizardStep = (typeof INSTALL_STEPS)[number]
export type WizardFlow = 'install' | 'site'

export const AI_PROVIDERS = ['gemini', 'claude', 'openai'] as const
export type AiProvider = (typeof AI_PROVIDERS)[number]

export type WizardState = {
  /** Steps the person has finished, in any order. */
  done?: WizardStep[]
  account?: { emailChanged?: boolean; passwordChanged?: boolean }
  connections?: { ai?: AiProvider[]; cloudflare?: boolean; github?: boolean }
  /** Answers of the existing setup questionnaire (src/features/setup/questionnaire.ts). */
  company?: Record<string, unknown>
  images?: { uploaded?: number; skipped?: boolean }
  references?: { urls?: string[]; likedExamples?: string[] }
  content?: { uploads?: number; templateDownloaded?: boolean; notes?: string }
  style?: { theme?: 'same' | 'new'; guideUploaded?: boolean; palette?: string; mood?: string }
  /** AI proposal: rough page count and titles only. */
  generate?: { pages?: PlannedPage[]; generatedAt?: string }
  /** Final list after the person adds or deletes pages; building the pages uses all collected info. */
  review?: { pages?: PlannedPage[]; confirmed?: boolean; created?: boolean }
  reason?: string
}

export type PlannedPage = { slug: string; title: string; parent?: string }

export const stepsFor = (flow: WizardFlow): readonly WizardStep[] => (flow === 'install' ? INSTALL_STEPS : SITE_STEPS)

/** Max reference websites kept. */
export const MAX_REFERENCES = 10

const cleanUrl = (raw: string): string | null => {
  const text = raw.trim()
  if (!text) return null
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
    if (!url.hostname.includes('.')) return null
    return url.origin + (url.pathname === '/' ? '' : url.pathname)
  } catch {
    return null
  }
}

export function normaliseReferences(urls: unknown): string[] {
  if (!Array.isArray(urls)) return []
  const out: string[] = []
  for (const item of urls) {
    const url = typeof item === 'string' ? cleanUrl(item) : null
    if (url && !out.includes(url)) out.push(url)
    if (out.length >= MAX_REFERENCES) break
  }
  return out
}

/** Reasons a step is not complete yet. Empty means it may be marked done. */
export function stepBlockers(step: WizardStep, state: WizardState): string[] {
  switch (step) {
    case 'account':
      return [
        ...(state.account?.emailChanged ? [] : ['Change the start email.']),
        ...(state.account?.passwordChanged ? [] : ['Change the start password.']),
      ]
    case 'connections':
      return [
        ...((state.connections?.ai?.length ?? 0) > 0 ? [] : ['Connect at least one AI provider.']),
        ...(state.connections?.github ? [] : ['Connect GitHub.']),
        ...(state.connections?.cloudflare ? [] : ['Connect Cloudflare.']),
      ]
    case 'company':
      return state.company && Object.keys(state.company).length > 0 ? [] : ['Answer the company questions.']
    case 'references':
      // No reference site is fine when liked examples are picked instead.
      return (state.references?.urls?.length ?? 0) + (state.references?.likedExamples?.length ?? 0) > 0
        ? []
        : ['List a reference website, or pick examples you like.']
    case 'style':
      return state.style?.theme ? [] : ['Choose a style direction.']
    case 'generate':
      return state.generate?.pages?.length ? [] : ['Generate the page plan first.']
    case 'review':
      return state.review?.confirmed && state.review.pages?.length ? [] : ['Confirm the page list (add or delete pages first).']
    case 'images':
    case 'content':
      return []
  }
}

export function nextStep(flow: WizardFlow, state: WizardState): WizardStep | null {
  const done = new Set(state.done ?? [])
  return stepsFor(flow).find((s) => !done.has(s)) ?? null
}

export const canFinish = (flow: WizardFlow, state: WizardState): boolean =>
  stepsFor(flow).every((s) => (state.done ?? []).includes(s))

/** Merge a patch into the state; `done` is only ever grown here, and only by markDone. */
export function applyPatch(state: WizardState, patch: Partial<Omit<WizardState, 'done'>>): WizardState {
  const { done: _ignored, ...clean } = patch as WizardState
  const next: WizardState = { ...state, ...clean }
  if (patch.references?.urls) next.references = { ...patch.references, urls: normaliseReferences(patch.references.urls) }
  return next
}

export function markDone(flow: WizardFlow, state: WizardState, step: WizardStep): { state: WizardState; blockers: string[] } {
  if (!stepsFor(flow).includes(step)) return { state, blockers: ['Unknown step.'] }
  const blockers = stepBlockers(step, state)
  if (blockers.length > 0) return { state, blockers }
  return { state: { ...state, done: [...new Set([...(state.done ?? []), step])] }, blockers: [] }
}

/** Starter page plan used when the AI is unavailable or fails: the AI result replaces it. */
export function fallbackPlan(companyName?: string): PlannedPage[] {
  return [
    { slug: 'home', title: companyName ? `${companyName}` : 'Home' },
    { slug: 'about', title: 'About' },
    { slug: 'services', title: 'Services' },
    { slug: 'contact', title: 'Contact' },
  ]
}

const slugify = (text: string): string =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)

/** Max pages in a plan. */
export const MAX_PLAN_PAGES = 40

/** Cleans a page list from the AI or the browser: unique slugs, known parents, capped. */
export function cleanPlan(input: unknown): PlannedPage[] {
  if (!Array.isArray(input)) return []
  const out: PlannedPage[] = []
  for (const item of input) {
    if (!item || typeof item !== 'object') continue
    const raw = item as Record<string, unknown>
    const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 80) : ''
    const slug = slugify(typeof raw.slug === 'string' && raw.slug ? raw.slug : title)
    if (!title || !slug || out.some((p) => p.slug === slug)) continue
    const parent = typeof raw.parent === 'string' ? slugify(raw.parent) : ''
    out.push({ slug, title, ...(parent && parent !== slug ? { parent } : {}) })
    if (out.length >= MAX_PLAN_PAGES) break
  }
  return out.map((p) => (p.parent && !out.some((q) => q.slug === p.parent) ? { slug: p.slug, title: p.title } : p))
}

/** Pulls the first JSON array out of a model reply and cleans it. */
export function parsePlanReply(reply: string): PlannedPage[] {
  const start = reply.indexOf('[')
  const end = reply.lastIndexOf(']')
  if (start < 0 || end <= start) return []
  try {
    return cleanPlan(JSON.parse(reply.slice(start, end + 1)))
  } catch {
    return []
  }
}

/** Build order for the final step: a parent always comes before its children, the rest keep the person's order. */
export function buildOrder(pages: PlannedPage[]): PlannedPage[] {
  const placed = new Set<string>()
  const out: PlannedPage[] = []
  const remaining = [...pages]
  while (remaining.length > 0) {
    const index = remaining.findIndex((p) => !p.parent || placed.has(p.parent))
    const [page] = remaining.splice(index < 0 ? 0 : index, 1)
    placed.add(page!.slug)
    out.push(page!)
  }
  return out
}
