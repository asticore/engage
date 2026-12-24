import { cleanColor, contrastRatio, isHexColor, type EmailBrand, fontCss } from '@/features/email/design/brand'
import { inlineToHtml } from '@/features/email/design/inline'
import { readableOn, renderInner, renderRows, type RenderContext } from '@/features/email/design/renderBlocks'
import type { EmailBlock } from '@/features/email/design/types'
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
export type CoreBlock = Exclude<EmailBlock, { type: 'columns2' }>
/** A coloured, padded box that holds other blocks. */
export type SectionBlock = { type: 'section'; background: string; padding: number; children: AutoBlock[] }
/** 2 to 6 columns side by side (stacked on phones). Each column holds any blocks. `widths` are percentages that add up to 100. */
export type ColumnsBlock = { type: 'columns'; widths: number[]; cells: AutoBlock[][] }
export type AutoBlock = CoreBlock | TableBlock | HtmlBlock | SectionBlock | ColumnsBlock

export const AUTO_LIMITS = { maxBlocks: 60, maxNodes: 250, maxDepth: 3, maxCols: 6, maxRows: 12, maxTableCols: 6, maxCell: 500, maxHtml: 20_000 } as const

export const blankTable = (): TableBlock => ({ type: 'table', header: true, borderColor: '#dddddd', headerBackground: '#f4f4f4', rows: [['Item', 'Details'], ['', ''], ['', '']] })
export const blankSection = (): SectionBlock => ({ type: 'section', background: '#f7f7f7', padding: 16, children: [] })
export const blankHtml = (): HtmlBlock => ({ type: 'html', html: '<p style="margin:0;">Paste HTML here.</p>' })

/** Width presets for a number of columns, as percentages. */
export const COLUMN_PRESETS: Record<number, number[][]> = {
  2: [[50, 50], [33, 67], [67, 33], [25, 75], [75, 25]],
  3: [[33, 34, 33], [25, 50, 25], [50, 25, 25], [25, 25, 50]],
  4: [[25, 25, 25, 25]],
  5: [[20, 20, 20, 20, 20]],
  6: [[17, 17, 17, 17, 16, 16]],
}
export const evenWidths = (n: number): number[] => COLUMN_PRESETS[n]?.[0] ?? Array.from({ length: n }, () => Math.floor(100 / n))
export const blankColumns = (n = 2): ColumnsBlock => ({ type: 'columns', widths: evenWidths(n), cells: Array.from({ length: n }, (): AutoBlock[] => []) })

const clamp = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback
}

type Result<T> = { ok: true; value: T } | { ok: false; error: string }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function cleanTable(raw: Record<string, unknown>): Result<TableBlock> {
  const rowsIn = Array.isArray(raw.rows) ? (raw.rows as unknown[]) : []
  if (rowsIn.length === 0 || rowsIn.length > AUTO_LIMITS.maxRows) return { ok: false, error: `A table needs 1 to ${AUTO_LIMITS.maxRows} rows.` }
  const rows = rowsIn.map((r) => (Array.isArray(r) ? (r as unknown[]).slice(0, AUTO_LIMITS.maxTableCols).map((c) => (typeof c === 'string' ? c.replace(/\r\n?/g, '\n').slice(0, AUTO_LIMITS.maxCell) : '')) : []))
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

/** Turns a width list into whole percentages that add up to 100. A bad list becomes equal columns. */
function cleanWidths(raw: unknown, n: number): number[] {
  const list = Array.isArray(raw) ? (raw as unknown[]).map((v) => clamp(v, 5, 95, 0)) : []
  if (list.length !== n || list.some((v) => v === 0)) return evenWidths(n)
  const sum = list.reduce((a, b) => a + b, 0)
  if (sum === 100) return list
  const scaled = list.map((v) => Math.max(5, Math.round((v / sum) * 100)))
  scaled[scaled.length - 1] = Math.max(5, scaled[scaled.length - 1]! + (100 - scaled.reduce((a, b) => a + b, 0)))
  return scaled
}

type Budget = { nodes: number }

function cleanBlock(raw: unknown, depth: number, budget: Budget): Result<AutoBlock> {
  if (!isObj(raw)) return { ok: false, error: 'A block in the design is not valid.' }
  budget.nodes += 1
  if (budget.nodes > AUTO_LIMITS.maxNodes) return { ok: false, error: `A design can hold at most ${AUTO_LIMITS.maxNodes} blocks in all.` }
  switch (raw.type) {
    case 'table':
      return cleanTable(raw)
    case 'html':
      return cleanHtml(raw)
    case 'section': {
      if (depth >= AUTO_LIMITS.maxDepth) return { ok: false, error: `Blocks can be nested ${AUTO_LIMITS.maxDepth} deep at most.` }
      const children = cleanList(raw.children, depth + 1, budget)
      return children.ok === false ? children : { ok: true, value: { type: 'section', background: isHexColor(raw.background) ? cleanColor(raw.background, '#f7f7f7') : '', padding: clamp(raw.padding, 0, 60, 16), children: children.value } }
    }
    case 'columns': {
      if (depth >= AUTO_LIMITS.maxDepth) return { ok: false, error: `Blocks can be nested ${AUTO_LIMITS.maxDepth} deep at most.` }
      const cellsIn = Array.isArray(raw.cells) ? (raw.cells as unknown[]) : []
      if (cellsIn.length < 2 || cellsIn.length > AUTO_LIMITS.maxCols) return { ok: false, error: `Columns need 2 to ${AUTO_LIMITS.maxCols} columns.` }
      const cells: AutoBlock[][] = []
      for (const c of cellsIn) {
        const list = cleanList(c, depth + 1, budget)
        if (list.ok === false) return list
        cells.push(list.value)
      }
      return { ok: true, value: { type: 'columns', widths: cleanWidths(raw.widths, cells.length), cells } }
    }
    case 'columns2': {
      // The older two-column block becomes a columns block.
      const side = (v: unknown) => (Array.isArray(v) ? v : [])
      return cleanBlock({ type: 'columns', widths: [50, 50], cells: [side(raw.left), side(raw.right)] }, depth, { nodes: budget.nodes - 1 })
    }
    default: {
      const checked = validateEmailBlocks([raw])
      return checked.ok === false ? { ok: false, error: checked.error } : { ok: true, value: checked.blocks[0] as CoreBlock }
    }
  }
}

function cleanList(raw: unknown, depth: number, budget: Budget): Result<AutoBlock[]> {
  if (!Array.isArray(raw)) return { ok: false, error: 'A list of blocks was expected.' }
  if (raw.length > AUTO_LIMITS.maxBlocks) return { ok: false, error: `A design can have at most ${AUTO_LIMITS.maxBlocks} blocks in one place.` }
  const out: AutoBlock[] = []
  for (const item of raw as unknown[]) {
    const c = cleanBlock(item, depth, budget)
    if (c.ok === false) return c
    out.push(c.value)
  }
  return { ok: true, value: out }
}

/** Checks a submitted design. Nothing sent is trusted. */
export function validateAutoBlocks(input: unknown): { ok: true; blocks: AutoBlock[]; error?: undefined } | { ok: false; error: string; blocks?: undefined } {
  if (!Array.isArray(input)) return { ok: false, error: 'The design must be a list of blocks.' }
  const list = cleanList(input, 0, { nodes: 0 })
  return list.ok === false ? { ok: false, error: list.error } : { ok: true, blocks: list.value }
}

/** The lists of blocks a block holds: a section has one, columns have one per column. */
export const childLists = (block: AutoBlock): AutoBlock[][] => (block.type === 'section' ? [block.children] : block.type === 'columns' ? block.cells : [])

/** The standard blocks inside a design, with containers opened up and tables and code blocks left out. For the standard checks. */
export function coreBlocks(blocks: AutoBlock[]): EmailBlock[] {
  const out: EmailBlock[] = []
  for (const b of blocks) {
    if (b.type === 'section' || b.type === 'columns') for (const list of childLists(b)) out.push(...coreBlocks(list))
    else if (b.type !== 'table' && b.type !== 'html') out.push(b)
  }
  return out
}

/** Every block in the design, depth first, including everything inside sections and columns. */
export function flatten(blocks: AutoBlock[]): AutoBlock[] {
  const out: AutoBlock[] = []
  for (const b of blocks) {
    out.push(b)
    for (const list of childLists(b)) out.push(...flatten(list))
  }
  return out
}

const textStyle = (brand: EmailBrand, extra = ''): string => `font-family:${fontCss(brand.fontStack)};font-size:16px;line-height:1.5;color:${brand.textColor};${extra}`

/** The brand for text on a coloured box. Theme text can be light, so it switches to dark or white when it would not be readable there. */
const onBox = (brand: EmailBrand, box: string): EmailBrand =>
  box && contrastRatio(brand.textColor, box) < 3 ? { ...brand, contentBackground: box, textColor: readableOn(box) } : { ...brand, contentBackground: box || brand.contentBackground }

function renderTable(block: TableBlock, ctx: RenderContext): string {
  const b = block.borderColor
  const cell = (text: string, head: boolean) => {
    const style = `padding:8px 10px;border:1px solid ${b};${textStyle(head ? onBox(ctx.brand, block.headerBackground) : ctx.brand, `font-size:14px;text-align:left;${head ? `font-weight:bold;background-color:${block.headerBackground};` : ''}`)}`
    const inner = text.split('\n').map((line) => inlineToHtml(line, ctx.vars, `color:${ctx.brand.accent};text-decoration:underline;`, 'font-weight:bold;')).join('<br />')
    return `<${head ? 'th' : 'td'} align="left" valign="top" style="${style}">${inner || '&#160;'}</${head ? 'th' : 'td'}>`
  }
  const rows = block.rows.map((r, i) => `<tr>${r.map((c) => cell(c, block.header && i === 0)).join('')}</tr>`).join('')
  return `<table width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;width:100%;border:1px solid ${b};">${rows}</table>`
}

const renderHtml = (block: HtmlBlock, ctx: RenderContext): string => fillCleanHtml(sanitizeEmailHtml(block.html).html, ctx.vars)

/** A list of blocks stacked inside a section or a column. */
const renderStack = (list: AutoBlock[], ctx: RenderContext): string =>
  list.map((c) => `<div style="padding:0 0 12px 0;${textStyle(ctx.brand)}${'align' in c && c.align ? `text-align:${c.align};` : ''}">${renderInnerAuto(c, ctx)}</div>`).join('')

/** The inside of any block, without its table row. */
export function renderInnerAuto(block: AutoBlock, ctx: RenderContext): string {
  switch (block.type) {
    case 'table':
      return renderTable(block, ctx)
    case 'html':
      return renderHtml(block, ctx)
    case 'spacer': {
      const h = clamp(block.height, 4, 200, 24)
      return `<div style="height:${h}px;line-height:${h}px;font-size:1px;mso-line-height-rule:exactly;">&#160;</div>`
    }
    case 'divider':
      return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td style="border-top:1px solid #dddddd;font-size:0;line-height:0;mso-line-height-rule:exactly;">&#160;</td></tr></table>`
    case 'section': {
      const bg = block.background ? `background-color:${block.background};` : ''
      const bgAttr = block.background ? ` bgcolor="${block.background}"` : ''
      return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td${bgAttr} style="${bg}padding:${block.padding}px;">${renderStack(block.children, { ...ctx, brand: onBox(ctx.brand, block.background) })}</td></tr></table>`
    }
    case 'columns': {
      const n = block.cells.length
      const tds = block.cells
        .map((cell, i) => `<td class="stack" width="${block.widths[i]}%" valign="top" style="width:${block.widths[i]}%;padding:0 ${i === n - 1 ? 0 : 12}px 0 ${i === 0 ? 0 : 12}px;">${renderStack(cell, ctx)}</td>`)
        .join('')
      return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>${tds}</tr></table>`
    }
    default:
      return renderInner(block, ctx)
  }
}

/** One top-level block as table rows. */
export function renderAutoRows(block: AutoBlock, ctx: RenderContext): string {
  if (block.type === 'table' || block.type === 'html' || block.type === 'section' || block.type === 'columns') {
    return `<tr><td class="pad" style="padding:0 24px 16px 24px;${textStyle(ctx.brand)}">${renderInnerAuto(block, ctx)}</td></tr>`
  }
  return renderRows(block, ctx)
}

/** Plain-text version of a block, for the text alternative. */
export function autoBlockText(block: AutoBlock, vars: TemplateValues): string {
  if (block.type === 'table') return block.rows.map((r) => r.map((c) => fillPlain(c, vars)).join(' | ')).join('\n')
  if (block.type === 'html') return fillPlain(sanitizeEmailHtml(block.html).html.replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&#160;|&nbsp;/g, ' '), vars).replace(/\n{3,}/g, '\n\n').trim()
  if (block.type === 'section' || block.type === 'columns') return childLists(block).flat().map((c) => autoBlockText(c, vars)).filter(Boolean).join('\n\n')
  return ''
}

/** What each block is called in lists. */
export const AUTO_LABELS: Record<string, string> = {
  heading: 'Heading', text: 'Paragraph', button: 'Button', image: 'Image', divider: 'Line', spacer: 'Space', columns2: 'Two columns', social: 'Social links', footerNote: 'Small print',
  section: 'Section', table: 'Table', html: 'Code', columns: 'Columns',
}

/* ---------- tree editing (pure) ---------- */

/**
 * A path names one block: `[3]` is the fourth block at the top; `[1, 0, 2]` is the third block in the first list
 * (a section's children, or the first column) of the second top-level block. After the first number, paths come in
 * pairs: which list inside the block, then the position in it.
 */
export type Path = number[]

/** A place a block can be dropped: a list inside a block (`owner`), or the top level when `owner` is null. */
export type Slot = { owner: Path | null; slot: number }

export const getAt = (blocks: AutoBlock[], path: Path): AutoBlock | undefined => {
  let list: AutoBlock[] = blocks
  let block: AutoBlock | undefined
  for (let i = 0; i < path.length; i += 2) {
    block = list[path[i] ?? -1]
    if (!block) return undefined
    if (i + 2 < path.length) {
      const next = childLists(block)[path[i + 1] ?? -1]
      if (!next) return undefined
      list = next
    }
  }
  return block
}

const listAt = (blocks: AutoBlock[], where: Slot): AutoBlock[] | undefined => {
  if (where.owner === null) return blocks
  const owner = getAt(blocks, where.owner)
  return owner ? childLists(owner)[where.slot] : undefined
}

/** How deep a slot sits: the top level is 0. */
const slotDepth = (where: Slot): number => (where.owner === null ? 0 : (where.owner.length + 1) / 2)
const heightOf = (block: AutoBlock): number => {
  const lists = childLists(block)
  return lists.length === 0 ? 0 : 1 + Math.max(0, ...lists.flat().map(heightOf))
}

const startsWith = (path: Path, prefix: Path): boolean => prefix.length <= path.length && prefix.every((n, i) => n === path[i])

export const sameSlot = (a: Slot, b: Slot): boolean => a.slot === b.slot && (a.owner === null ? b.owner === null : b.owner !== null && a.owner.length === b.owner.length && a.owner.every((n, i) => n === b.owner![i]))

/** Whether this block may be dropped in this slot (not too deep, and not inside itself). */
export function canDrop(blocks: AutoBlock[], block: AutoBlock, where: Slot, from?: Path): boolean {
  if (slotDepth(where) + heightOf(block) >= AUTO_LIMITS.maxDepth) return false
  if (from && where.owner && startsWith(where.owner, from)) return false
  return Boolean(listAt(blocks, where))
}

export function insertBlock(blocks: AutoBlock[], where: Slot, index: number, block: AutoBlock): AutoBlock[] {
  if (!canDrop(blocks, block, where)) return blocks
  const next = structuredClone(blocks)
  const list = listAt(next, where)
  if (!list) return blocks
  list.splice(Math.max(0, Math.min(index, list.length)), 0, block)
  return next
}

export function removeBlock(blocks: AutoBlock[], path: Path): AutoBlock[] {
  const next = structuredClone(blocks)
  const parent: Slot = path.length === 1 ? { owner: null, slot: 0 } : { owner: path.slice(0, -2), slot: path[path.length - 2]! }
  const list = listAt(next, parent)
  if (!list) return blocks
  list.splice(path[path.length - 1]!, 1)
  return next
}

/** Moves a block to `index` in `where`. `index` counts positions before the move, as a drop zone shows them. */
export function moveBlock(blocks: AutoBlock[], from: Path, where: Slot, index: number): AutoBlock[] {
  const block = getAt(blocks, from)
  if (!block || !canDrop(blocks, block, where, from)) return blocks
  const parent: Slot = from.length === 1 ? { owner: null, slot: 0 } : { owner: from.slice(0, -2), slot: from[from.length - 2]! }
  const fromIndex = from[from.length - 1]!
  if (sameSlot(parent, where) && (index === fromIndex || index === fromIndex + 1)) return blocks
  // Leave a marker where the block was, insert at the target (positions are unchanged), then remove the marker.
  const next = structuredClone(blocks)
  const marker = { type: 'divider' } as AutoBlock
  const source = listAt(next, parent)!
  source[fromIndex] = marker
  const target = listAt(next, where)
  if (!target) return blocks
  target.splice(Math.max(0, Math.min(index, target.length)), 0, structuredClone(block))
  const holder = findList(next, marker)
  if (!holder) return blocks
  holder.splice(holder.indexOf(marker), 1)
  return next
}

function findList(blocks: AutoBlock[], marker: AutoBlock): AutoBlock[] | undefined {
  if (blocks.includes(marker)) return blocks
  for (const b of blocks) for (const l of childLists(b)) { const f = findList(l, marker); if (f) return f }
  return undefined
}

export function updateBlock(blocks: AutoBlock[], path: Path, next: AutoBlock): AutoBlock[] {
  const copy = structuredClone(blocks)
  const parent: Slot = path.length === 1 ? { owner: null, slot: 0 } : { owner: path.slice(0, -2), slot: path[path.length - 2]! }
  const list = listAt(copy, parent)
  if (!list) return blocks
  list[path[path.length - 1]!] = next
  return copy
}

export const slotOf = (path: Path): Slot => (path.length === 1 ? { owner: null, slot: 0 } : { owner: path.slice(0, -2), slot: path[path.length - 2]! })

export function duplicateBlock(blocks: AutoBlock[], path: Path): AutoBlock[] {
  const block = getAt(blocks, path)
  if (!block) return blocks
  return insertBlock(blocks, slotOf(path), path[path.length - 1]! + 1, structuredClone(block))
}

/** Move one place up (-1) or down (+1) inside its list. */
export function nudgeBlock(blocks: AutoBlock[], path: Path, delta: -1 | 1): AutoBlock[] {
  const i = path[path.length - 1]!
  return moveBlock(blocks, path, slotOf(path), delta === -1 ? i - 1 : i + 2)
}

/** Changes the number of columns. Blocks from a removed column move to the end of the last remaining one. */
export function resizeColumns(block: ColumnsBlock, n: number): ColumnsBlock {
  const count = Math.min(AUTO_LIMITS.maxCols, Math.max(2, n))
  const cells = block.cells.slice(0, count).map((c) => [...c])
  for (const extra of block.cells.slice(count)) cells[count - 1]!.push(...extra)
  while (cells.length < count) cells.push([])
  return { type: 'columns', widths: evenWidths(count), cells }
}

/** The whole email for a builder design: the brand header and footer around the blocks. */
export function renderAutoEmail(blocks: AutoBlock[], brand: EmailBrand, options: RenderEmailOptions = {}): string {
  const ctx: RenderContext = { brand, vars: options.vars ?? {} }
  return renderEmailDocument(blocks.map((b) => renderAutoRows(b, ctx)).join(''), brand, options)
}
