import { newId } from './model'
import { validateAutoBlocks, type AutoBlock } from './blocks'

/**
 * Saved email headers and footers: a named run of blocks that can be inserted at the top or the end of any email
 * in the email builder. Pure parsing and checking, no I/O. Storage is one `eg_kv` row (see store.ts).
 */

export const PARTS_KEY = 'email-parts'
export const MAX_PARTS = 40
export const MAX_PART_NAME = 80

export type PartKind = 'header' | 'footer' | 'section'
export const PART_KINDS: PartKind[] = ['header', 'footer', 'section']

export type EmailPart = { id: string; name: string; kind: PartKind; blocks: AutoBlock[]; updatedAt: string }

export const PART_LABELS: Record<PartKind, string> = { header: 'Header', footer: 'Footer', section: 'Section' }

export const blankPart = (kind: PartKind): EmailPart => ({
  id: newId(),
  name: '',
  kind,
  updatedAt: '',
  blocks:
    kind === 'header'
      ? [{ type: 'heading', text: '{{siteName}}', level: 2, align: 'center' }, { type: 'divider' }]
      : kind === 'section'
        ? [{ type: 'section', background: '#f6f6f6', padding: 16, children: [{ type: 'text', text: 'Write your text here.', align: 'left' }] }]
        : [{ type: 'divider' }, { type: 'footerNote', text: 'You are receiving this because of your account with {{siteName}}.' }],
})

export type ParsedPart = { ok: true; part: EmailPart } | { ok: false; error: string }

/** Checks one part from the browser. Nothing sent is trusted. */
export function parsePart(input: unknown): ParsedPart {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Send the item as a JSON object.' }
  const raw = input as Record<string, unknown>
  const id = typeof raw.id === 'string' && /^[a-z0-9_-]{1,40}$/i.test(raw.id) ? raw.id : ''
  if (!id) return { ok: false, error: 'The item has no valid id.' }
  const name = (typeof raw.name === 'string' ? raw.name.replace(/\u0000/g, '').slice(0, MAX_PART_NAME) : '').trim()
  if (!name) return { ok: false, error: 'Give it a name.' }
  const kind = PART_KINDS.find((k) => k === raw.kind)
  if (!kind) return { ok: false, error: 'Choose header, footer or section.' }
  const blocks = validateAutoBlocks(raw.blocks)
  if (blocks.ok === false) return { ok: false, error: blocks.error }
  if (blocks.blocks.length === 0) return { ok: false, error: 'Add at least one block.' }
  const updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt.slice(0, 40) : ''
  return { ok: true, part: { id, name, kind, blocks: blocks.blocks, updatedAt } }
}

/** A stored list, skipping anything that no longer checks out. */
export function parsePartList(value: unknown): EmailPart[] {
  let raw: unknown = value
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw)
    } catch {
      return []
    }
  }
  if (!Array.isArray(raw)) return []
  const out: EmailPart[] = []
  const seen = new Set<string>()
  for (const item of raw.slice(0, MAX_PARTS)) {
    const parsed = parsePart(item)
    if (parsed.ok && !seen.has(parsed.part.id)) {
      seen.add(parsed.part.id)
      out.push(parsed.part)
    }
  }
  return out
}

/**
 * Copies of a part's blocks, added to an email: a header goes first, a footer goes last, a section goes at `at`
 * (default the end). Does not check the block limit.
 */
export const applyPart = (blocks: AutoBlock[], part: Pick<EmailPart, 'kind' | 'blocks'>, at: number = blocks.length): AutoBlock[] => {
  const copy = JSON.parse(JSON.stringify(part.blocks)) as AutoBlock[]
  if (part.kind === 'header') return [...copy, ...blocks]
  if (part.kind === 'footer') return [...blocks, ...copy]
  const index = Math.max(0, Math.min(at, blocks.length))
  return [...blocks.slice(0, index), ...copy, ...blocks.slice(index)]
}

export const newPartId = (): string => newId()
