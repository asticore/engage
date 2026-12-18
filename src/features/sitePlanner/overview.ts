/**
 * Task 23: site planner review. Pure data and rules for the interview, connections, themes and wireframes.
 * No React, no I/O. Labels are UI string keys (`planner.*`), translated in all twelve languages.
 */
import { updatePage, type Plan, type PlanPage } from './plan'

/** The first-check interview. Always asked, with or without an AI key; AI questions are added after these. */
export const BASE_QUESTIONS = ['business', 'goals', 'audience', 'brand', 'pages'] as const
export type BaseQuestion = (typeof BASE_QUESTIONS)[number]

/** Joins base answers and AI answers into the text the planner prompt reads. */
export function answersFromInterview(base: Record<string, string>, labels: Record<string, string>, extra: Array<{ question: string; answer: string }>): string {
  const lines: string[] = []
  for (const id of BASE_QUESTIONS) {
    const a = (base[id] ?? '').trim()
    if (a) lines.push(`${labels[id] ?? id}\n${a}`)
  }
  for (const e of extra) if (e.answer.trim()) lines.push(`${e.question}\n${e.answer.trim()}`)
  return lines.join('\n\n')
}

/** Drops AI questions that repeat a base question or each other (same words, ignoring case and punctuation). */
export function dedupeQuestions(ai: string[], baseLabels: string[]): string[] {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, '').replace(/\s+/g, ' ').trim()
  const seen = new Set(baseLabels.map(norm))
  const out: string[] = []
  for (const q of ai) {
    const n = norm(q)
    if (!n || seen.has(n)) continue
    seen.add(n)
    out.push(q)
  }
  return out
}

/** Connections the plan can use. `href` is the existing admin screen (the planner opens it, it never stores keys). */
export const CONNECTIONS: Array<{ id: 'ai' | 'analytics' | 'searchConsole' | 'email' | 'payments' | 'maps'; href: string }> = [
  { id: 'ai', href: '/settings/system#integrations/integrations-ai' },
  { id: 'analytics', href: '/google-connection' },
  { id: 'searchConsole', href: '/google-connection' },
  { id: 'email', href: '/settings/system#integrations/integrations-communications' },
  { id: 'payments', href: '/shop-settings' },
  { id: 'maps', href: '/maps-weather' },
]

/** Sets one connection's state; a null state clears it (back to not connected). */
export function setConnection(plan: Plan, id: string, state: 'connected' | 'skipped' | null): Plan {
  const next = { ...(plan.connections ?? {}) }
  if (state) next[id] = state
  else delete next[id]
  return { ...plan, connections: next }
}

/** Connections the person has not yet connected or skipped. */
export const pendingConnections = (plan: Plan, aiReady: boolean): string[] =>
  CONNECTIONS.filter((c) => !(c.id === 'ai' && aiReady) && !plan.connections?.[c.id]).map((c) => c.id)

/** Style directions from the existing style system: colours, font and tone. One system only (Shine). */
export const THEMES: Array<{ id: 'clean' | 'bold' | 'warm' | 'elegant'; bg: string; fg: string; accent: string; muted: string; font: string }> = [
  { id: 'clean', bg: '#ffffff', fg: '#111827', accent: '#2563eb', muted: '#e5e7eb', font: 'Open Sans, sans-serif' },
  { id: 'bold', bg: '#0f172a', fg: '#f8fafc', accent: '#f97316', muted: '#334155', font: 'Open Sans, sans-serif' },
  { id: 'warm', bg: '#fff7ed', fg: '#431407', accent: '#c2410c', muted: '#fed7aa', font: 'Georgia, serif' },
  { id: 'elegant', bg: '#fafaf9', fg: '#1c1917', accent: '#7c3aed', muted: '#d6d3d1', font: 'Georgia, serif' },
]
export const themeOf = (plan: Plan) => THEMES.find((t) => t.id === plan.themeId) ?? null

export type WireKind = 'hero' | 'features' | 'proof' | 'cta' | 'gallery' | 'form' | 'faq' | 'text'
const KEYWORDS: Array<[WireKind, RegExp]> = [
  ['hero', /\b(hero|banner|header|headline|intro)/i],
  ['cta', /\b(call to action|cta|sign ?up|subscribe|book|buy|get started)/i],
  ['form', /\b(form|contact|enquiry|inquiry|newsletter)/i],
  ['proof', /\b(testimonial|review|proof|logos?|trust|case stud|client)/i],
  ['gallery', /\b(gallery|portfolio|photos?|images?|team|products?)/i],
  ['faq', /\b(faq|questions)/i],
  ['features', /\b(features?|services?|benefits?|overview|how it works|pricing|steps)/i],
]
export const wireKind = (section: string): WireKind => KEYWORDS.find(([, re]) => re.test(section))?.[0] ?? 'text'

export type WireBlock = { index: number; kind: WireKind; label: string; height: number }
const HEIGHTS: Record<WireKind, number> = { hero: 96, features: 72, proof: 64, cta: 48, gallery: 80, form: 80, faq: 64, text: 48 }

/** The wireframe of a page: one block per section, in order. */
export const wireframe = (page: Pick<PlanPage, 'sections'>): WireBlock[] =>
  page.sections.map((label, index) => {
    const kind = wireKind(label)
    return { index, kind, label, height: HEIGHTS[kind] }
  })

/** Moves a section up or down on one page. Out of range moves leave the plan as it is. */
export function moveSection(plan: Plan, pageId: string, index: number, direction: -1 | 1): Plan {
  const page = plan.pages.find((p) => p.id === pageId)
  const to = index + direction
  if (!page || index < 0 || index >= page.sections.length || to < 0 || to >= page.sections.length) return plan
  const sections = [...page.sections]
  ;[sections[index], sections[to]] = [sections[to]!, sections[index]!]
  return updatePage(plan, pageId, { sections })
}

/** Swaps a section for a different kind of section (keeps its position). */
export function swapSection(plan: Plan, pageId: string, index: number, label: string): Plan {
  const page = plan.pages.find((p) => p.id === pageId)
  const text = label.replace(/\s+/g, ' ').trim()
  if (!page || !text || index < 0 || index >= page.sections.length) return plan
  const sections = [...page.sections]
  sections[index] = text
  return updatePage(plan, pageId, { sections })
}

/** Section kinds offered when swapping or adding. English plan text, because sections are plan content the person edits. */
export const SECTION_CHOICES = ['Hero with a clear headline', 'Services overview', 'Testimonials', 'Photo gallery', 'FAQ', 'Contact form', 'Call to action'] as const

/** Colour tokens a style direction writes to the site theme (ids `primary`, `background`, `text`, `muted`). Other tokens are left as they are. */
export function mergeThemeColours(existing: Array<{ id: string; label: string; value: string }>, themeId: string): Array<{ id: string; label: string; value: string }> {
  const theme = THEMES.find((t) => t.id === themeId)
  if (!theme) return existing
  const wanted = [
    { id: 'primary', label: 'Primary', value: theme.accent },
    { id: 'background', label: 'Background', value: theme.bg },
    { id: 'text', label: 'Text', value: theme.fg },
    { id: 'muted', label: 'Muted', value: theme.muted },
  ]
  const out = existing.map((c) => wanted.find((w) => w.id === c.id) ?? c)
  for (const w of wanted) if (!out.some((c) => c.id === w.id)) out.push(w)
  return out
}
