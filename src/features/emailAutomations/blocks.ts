import { cleanColor, isHexColor, type EmailBrand, fontCss } from '@/features/email/design/brand'
import { escapeHtml, inlineToHtml } from '@/features/email/design/inline'
import { renderInner, renderRows, type RenderContext } from '@/features/email/design/renderBlocks'
import type { ColumnBlock, EmailBlock } from '@/features/email/design/types'
import { renderEmailDocument, type RenderEmailOptions } from '@/features/email/design/render'
import { validateEmailBlocks } from '@/features/email/design/validate'
import { fillPlain } from '@/features/email/design/inline'
import type { TemplateValues } from '@/features/email/renderTemplate'

import { fillCleanHtml, sanitizeEmailHtml } from './sanitize'

/**
 * The email builder's blocks: everything the standard email designer has, plus three that make layouts:
 * a Section (a coloured, padded box that holds other blocks), a Table, and a Code block for pasted HTML.
 * Pure: no I/O. Rendering reuses the standard renderers, so every block stays email-safe.
 */

export type TableBlock = { type: 'table'; header: boolean; borderColor: string; headerBackground: string; rows: string[][] }
export type HtmlBlock = { type: 'html'; html: string }
/** What a Section can hold. Sections do not nest and have no columns inside. */
export type SectionChild = Exclude<EmailBlock, { type: 'columns2' }> | TableBlock | HtmlBlock
export type SectionBlock = { type: 'section'; background: string; padding: number; children: SectionChild[] }
export type AutoBlock = EmailBlock | TableBlock | HtmlBlock | SectionBlock

export const AUTO_LIMITS = { maxBlocks: 60, maxChildren: 30, maxRows: 12, maxCols: 6, maxCell: 500, maxHtml: 20_000 } as const

const NEW_TYPES = ['section', 'table', 'html'] as const
export const isNewType = (type: string): boolean => (NEW_TYPES as readonly string[]).includes(type)

export const blankTable = (): TableBlock => ({ type: 'table', header: true, borderColor: '#dddddd', headerBackground: '#f4f4f4', rows: [['Item', 'Details'], ['', ''], ['', '']] })
export const blankSection = (): SectionBlock => ({ type: 'section', background: '#f7f7f7', padding: 16, children: [{ type: 'text', text: 'Write here.', align: 'left' }] })
export const blankHtml = (): HtmlBlock => ({ type: 'html', html: '<p style="margin:0;">Paste HTML here.</p>' })

const clamp = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback
}

type Result<T> = { ok: true; value: T } | { ok: false; error: string }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function cleanTable(raw: Record<string, unknown>): Result<TableBlock> {
  const rowsIn = Array.isArray(raw.rows) ? (raw.rows as unknown[]) : []
  if (rowsIn.length === 0 || rowsIn.length > AUTO_LIMITS.maxRows) return { ok: false, error: `A table needs 1 to ${AUTO_LIMITS.maxRows} rows.` }
  const rows = rowsIn.map((r) => (Array.isArray(r) ? (r as unknown[]).slice(0, AUTO_LIMITS.maxCols).map((c) => (typeof c === 'string' ? c.replace(/\r\n?/g, '\n').slice(0, AUTO_LIMITS.maxCell) : '')) : []))
  const cols = Math.max(1, ...rows.map((r) => r.length))
  return {
    ok: true,
    value: {
      type: 'table',
      header: raw.header !== false,
      borderColor: cleanColor(raw.borderColor, '#dddddd'),
      headerBackground: cleanColor(raw.headerBackground, '#f4f4f4'),
      rows: rows.map((r) => Array.from({ length: cols }, (_, i) => r[i] ?? '')),
    },
  }
}

function cleanHtml(raw: Record<string, unknown>): Result<HtmlBlock> {
  const html = typeof raw.html === 'string' ? raw.html : ''
  if (html.length > AUTO_LIMITS.maxHtml) return { ok: false, error: `Code blocks can hold up to ${AUTO_LIMITS.maxHtml} characters.` }
  // What is saved is already cleaned, as an email service does on upload.
  return { ok: true, value: { type: 'html', html: sanitizeEmailHtml(html).html } }
}

function cleanChild(raw: unknown): Result<SectionChild> {
  if (!isObj(raw)) return { ok: false, error: 'A block in the section is not valid.' }
  if (raw.type === 'table') return cleanTable(raw)
  if (raw.type === 'html') return cleanHtml(raw)
  if (raw.type === 'section' || raw.type === 'columns2') return { ok: false, error: 'A section cannot hold another section or columns.' }
  const checked = validateEmailBlocks([raw])
  if (checked.ok === false) return { ok: false, error: checked.error }
  return { ok: true, value: checked.blocks[0] as SectionChild }
}

/** Checks a submitted design. Nothing sent is trusted. */
export function validateAutoBlocks(input: unknown): { ok: true; blocks: AutoBlock[]; error?: undefined } | { ok: false; error: string; blocks?: undefined } {
  if (!Array.isArray(input)) return { ok: false, error: 'The design must be a list of blocks.' }
  if (input.length > AUTO_LIMITS.maxBlocks) return { ok: false, error: `A design can have at most ${AUTO_LIMITS.maxBlocks} blocks.` }
  const out: AutoBlock[] = []
  for (const raw of input as unknown[]) {
    if (!isObj(raw)) return { ok: false, error: 'A block in the design is not valid.' }
    if (raw.type === 'table') {
      const t = cleanTable(raw)
      if (t.ok === false) return { ok: false, error: t.error }
      out.push(t.value)
    } else if (raw.type === 'html') {
      const h = cleanHtml(raw)
      if (h.ok === false) return { ok: false, error: h.error }
      out.push(h.value)
    } else if (raw.type === 'section') {
      const kids = Array.isArray(raw.children) ? (raw.children as unknown[]) : []
      if (kids.length > AUTO_LIMITS.maxChildren) return { ok: false, error: `A section can hold at most ${AUTO_LIMITS.maxChildren} blocks.` }
      const children: SectionChild[] = []
      for (const k of kids) {
        const c = cleanChild(k)
        if (c.ok === false) return { ok: false, error: c.error }
        children.push(c.value)
      }
      out.push({ type: 'section', background: isHexColor(raw.background) ? cleanColor(raw.background, '#f7f7f7') : '', padding: clamp(raw.padding, 0, 60, 16), children })
    } else {
      const c = validateEmailBlocks([raw])
      if (c.ok === false) return { ok: false, error: c.error }
      out.push(c.blocks[0] as EmailBlock)
    }
  }
  return { ok: true, blocks: out }
}

/** The standard blocks inside a design, with sections opened up and tables and code blocks left out. For the standard checks. */
export function coreBlocks(blocks: AutoBlock[]): EmailBlock[] {
  const out: EmailBlock[] = []
  for (const b of blocks) {
    if (b.type === 'section') out.push(...coreBlocks(b.children))
    else if (b.type !== 'table' && b.type !== 'html') out.push(b)
  }
  return out
}

/** Every block in the design, depth first, including section children. */
export function flatten(blocks: AutoBlock[]): AutoBlock[] {
  const out: AutoBlock[] = []
  for (const b of blocks) {
    out.push(b)
    if (b.type === 'section') out.push(...b.children)
    if (b.type === 'columns2') out.push(...(b.left as ColumnBlock[]), ...(b.right as ColumnBlock[]))
  }
  return out
}

const textStyle = (brand: EmailBrand, extra = ''): string => `font-family:${fontCss(brand.fontStack)};font-size:16px;line-height:1.5;color:${brand.textColor};${extra}`

function renderTable(block: TableBlock, ctx: RenderContext): string {
  const b = block.borderColor
  const cell = (text: string, head: boolean) => {
    const style = `padding:8px 10px;border:1px solid ${b};${textStyle(ctx.brand, `font-size:14px;text-align:left;${head ? `font-weight:bold;background-color:${block.headerBackground};` : ''}`)}`
    const inner = text.split('\n').map((line) => inlineToHtml(line, ctx.vars, `color:${ctx.brand.accent};text-decoration:underline;`, 'font-weight:bold;')).join('<br />')
    return `<${head ? 'th' : 'td'} align="left" valign="top" style="${style}">${inner || '&#160;'}</${head ? 'th' : 'td'}>`
  }
  const rows = block.rows.map((r, i) => `<tr>${r.map((c) => cell(c, block.header && i === 0)).join('')}</tr>`).join('')
  return `<table width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;width:100%;border:1px solid ${b};">${rows}</table>`
}

const renderHtml = (block: HtmlBlock, ctx: RenderContext): string => fillCleanHtml(sanitizeEmailHtml(block.html).html, ctx.vars)

/** The inside of a block that can sit in a section. */
function childInner(block: SectionChild, ctx: RenderContext): string {
  switch (block.type) {
    case 'table':
      return renderTable(block, ctx)
    case 'html':
      return renderHtml(block, ctx)
    case 'spacer': {
      const h = clamp(block.height, 4, 200, 24)
      return `<div style="height:${h}px;line-height:${h}px;font-size:1px;">&#160;</div>`
    }
    case 'divider':
      return `<div style="height:1px;line-height:1px;font-size:1px;background-color:#dddddd;">&#160;</div>`
    default:
      return renderInner(block, ctx)
  }
}

/** One top-level block as table rows. */
export function renderAutoRows(block: AutoBlock, ctx: RenderContext): string {
  if (block.type === 'table' || block.type === 'html') {
    const inner = block.type === 'table' ? renderTable(block, ctx) : renderHtml(block, ctx)
    return `<tr><td class="pad" style="padding:0 24px 16px 24px;${textStyle(ctx.brand)}">${inner}</td></tr>`
  }
  if (block.type === 'section') {
    const bg = block.background ? `background-color:${block.background};` : ''
    const bgAttr = block.background ? ` bgcolor="${block.background}"` : ''
    const kids = block.children.map((c) => `<div style="padding:0 0 12px 0;${textStyle(ctx.brand)}${'align' in c && c.align ? `text-align:${c.align};` : ''}">${childInner(c, ctx)}</div>`).join('')
    return `<tr><td class="pad" style="padding:0 24px 16px 24px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td${bgAttr} style="${bg}padding:${block.padding}px;">${kids}</td></tr></table></td></tr>`
  }
  return renderRows(block, ctx)
}

/** Plain-text version of the blocks the standard text renderer does not know. */
export function autoBlockText(block: AutoBlock, vars: TemplateValues): string {
  if (block.type === 'table') return block.rows.map((r) => r.map((c) => fillPlain(c, vars)).join(' | ')).join('\n')
  if (block.type === 'html') return fillPlain(sanitizeEmailHtml(block.html).html.replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&#160;|&nbsp;/g, ' '), vars).replace(/\n{3,}/g, '\n\n').trim()
  if (block.type === 'section') return block.children.map((c) => autoBlockText(c, vars)).filter(Boolean).join('\n\n')
  return ''
}

/** What each top-level block of the design is called in lists. */
export const AUTO_LABELS: Record<string, string> = {
  heading: 'Heading', text: 'Paragraph', button: 'Button', image: 'Image', divider: 'Line', spacer: 'Space', columns2: 'Two columns', social: 'Social links', footerNote: 'Small print',
  section: 'Section', table: 'Table', html: 'Code',
}

/* ---------- tree editing (pure) ---------- */

/** [index] is a top-level block, [section, child] a block inside a section. */
export type Path = number[]

export const getAt = (blocks: AutoBlock[], path: Path): AutoBlock | undefined => {
  const top = blocks[path[0] ?? -1]
  if (!top) return undefined
  if (path.length === 1) return top
  return top.type === 'section' ? top.children[path[1] ?? -1] : undefined
}

const canHold = (container: number | null, block: AutoBlock): boolean => container === null || (block.type !== 'section' && block.type !== 'columns2')

export function insertBlock(blocks: AutoBlock[], container: number | null, index: number, block: AutoBlock): AutoBlock[] {
  if (!canHold(container, block)) return blocks
  const next = structuredClone(blocks)
  if (container === null) {
    next.splice(Math.max(0, Math.min(index, next.length)), 0, block)
    return next
  }
  const section = next[container]
  if (!section || section.type !== 'section') return blocks
  section.children.splice(Math.max(0, Math.min(index, section.children.length)), 0, block as SectionChild)
  return next
}

export function removeBlock(blocks: AutoBlock[], path: Path): AutoBlock[] {
  const next = structuredClone(blocks)
  if (path.length === 1) next.splice(path[0]!, 1)
  else {
    const s = next[path[0]!]
    if (s?.type === 'section') s.children.splice(path[1]!, 1)
  }
  return next
}

/** Moves a block to `index` inside `container` (null is the top level). `index` counts positions before the move. */
export function moveBlock(blocks: AutoBlock[], from: Path, container: number | null, index: number): AutoBlock[] {
  const block = getAt(blocks, from)
  if (!block || !canHold(container, block)) return blocks
  // A section cannot be dropped into itself.
  if (container !== null && from.length === 1 && from[0] === container) return blocks
  const sameList = (from.length === 1 && container === null) || (from.length === 2 && container === from[0])
  const fromIndex = from[from.length - 1]!
  let target = index
  if (sameList && fromIndex < index) target -= 1
  if (sameList && target === fromIndex) return blocks
  // Removing the dragged block can shift a section's position when it moves into another section.
  let toContainer = container
  if (container !== null && from.length === 1 && from[0]! < container) toContainer = container - 1
  const removed = removeBlock(blocks, from)
  return insertBlock(removed, toContainer, target, structuredClone(block))
}

export function updateBlock(blocks: AutoBlock[], path: Path, next: AutoBlock): AutoBlock[] {
  const copy = structuredClone(blocks)
  if (path.length === 1) copy[path[0]!] = next
  else {
    const s = copy[path[0]!]
    if (s?.type === 'section') s.children[path[1]!] = next as SectionChild
  }
  return copy
}

export function duplicateBlock(blocks: AutoBlock[], path: Path): AutoBlock[] {
  const block = getAt(blocks, path)
  if (!block) return blocks
  return insertBlock(blocks, path.length === 2 ? path[0]! : null, path[path.length - 1]! + 1, structuredClone(block))
}

/** Move one place up (-1) or down (+1) inside its list. */
export function nudgeBlock(blocks: AutoBlock[], path: Path, delta: -1 | 1): AutoBlock[] {
  const container = path.length === 2 ? path[0]! : null
  const i = path[path.length - 1]!
  return moveBlock(blocks, path, container, delta === -1 ? i - 1 : i + 2)
}

export const escapeForAttr = escapeHtml

/** The whole email for a builder design: the brand header and footer around the blocks. */
export function renderAutoEmail(blocks: AutoBlock[], brand: EmailBrand, options: RenderEmailOptions = {}): string {
  const ctx: RenderContext = { brand, vars: options.vars ?? {} }
  return renderEmailDocument(blocks.map((b) => renderAutoRows(b, ctx)).join(''), brand, options)
}
