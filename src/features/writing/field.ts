'use client'

/** Reading, measuring and editing the text box the person is in: inputs, textareas and contenteditable. */

export type Field = HTMLInputElement | HTMLTextAreaElement | HTMLElement

const SKIP = '[data-no-writing-check], [spellcheck="false"], [role="combobox"], .eg-writing, code, pre'
const SKIP_NAME = /password|email|e-mail|url|slug|token|key|secret|code|phone|search|colou?r|css|html|script|json|iban|vat|sku/i

// The builder canvas is an iframe with its own globals, so elements are told apart by tag, never `instanceof`.
const isArea = (el: Element): el is HTMLTextAreaElement => el.tagName === 'TEXTAREA'
const isInput = (el: Element): el is HTMLInputElement => el.tagName === 'INPUT'
const isBox = (el: Element): el is HTMLInputElement | HTMLTextAreaElement => isArea(el) || isInput(el)
const viewOf = (el: Element): Window & typeof globalThis => el.ownerDocument.defaultView ?? window

export function checkable(target: EventTarget | null): target is Field {
  const el = target as HTMLElement | null
  if (!el || el.nodeType !== 1 || el.closest(SKIP)) return false
  if (isArea(el)) return !el.readOnly && !el.disabled && !SKIP_NAME.test(`${el.name} ${el.id}`) && !/mono/i.test(viewOf(el).getComputedStyle(el).fontFamily)
  if (isInput(el)) return el.type === 'text' && !el.readOnly && !el.disabled && !SKIP_NAME.test(`${el.name} ${el.id} ${el.autocomplete}`)
  return el.isContentEditable
}

/** Where the element's own viewport sits in the admin page: zero, unless it is inside a (scaled) iframe. */
export function frameOffset(el: Element): { left: number; top: number; scale: number } {
  const frame = viewOf(el).frameElement as HTMLElement | null
  if (!frame) return { left: 0, top: 0, scale: 1 }
  const rect = frame.getBoundingClientRect()
  return { left: rect.left + frame.clientLeft, top: rect.top + frame.clientTop, scale: frame.offsetWidth ? rect.width / frame.offsetWidth : 1 }
}

type Piece = { node: Text; at: number }

/** The text of a contenteditable, with a newline between blocks, and where each text node starts in it. */
function flatten(root: HTMLElement): { text: string; pieces: Piece[] } {
  let text = ''
  const pieces: Piece[] = []
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      pieces.push({ node: node as Text, at: text.length })
      text += (node as Text).data
      return
    }
    const block = node !== root && /^(P|DIV|LI|H[1-6]|BLOCKQUOTE|BR)$/.test((node as Element).tagName ?? '')
    if (block && text && !text.endsWith('\n')) text += '\n'
    node.childNodes.forEach(walk)
  }
  walk(root)
  return { text, pieces }
}

export const textOf = (el: Field): string => (isBox(el) ? el.value : flatten(el).text)

function rangeIn(pieces: Piece[], start: number, end: number): Range | null {
  const find = (offset: number, isEnd: boolean) => pieces.find((p) => offset >= p.at && (isEnd ? offset <= p.at + p.node.length : offset < p.at + p.node.length))
  const a = find(start, false)
  const b = find(end, true)
  if (!a || !b) return null
  const range = a.node.ownerDocument.createRange()
  range.setStart(a.node, start - a.at)
  range.setEnd(b.node, end - b.at)
  return range
}

export function replaceRange(el: Field, start: number, end: number, value: string): void {
  el.focus()
  if (isBox(el)) {
    el.setSelectionRange(start, end)
  } else {
    const range = rangeIn(flatten(el).pieces, start, end)
    if (!range) return
    const selection = viewOf(el).getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
  }
  // insertText keeps the browser's undo history and fires the input event the editors listen for.
  if (el.ownerDocument.execCommand(value ? 'insertText' : 'delete', false, value)) return
  if (isBox(el)) {
    const proto = isArea(el) ? viewOf(el).HTMLTextAreaElement.prototype : viewOf(el).HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, el.value.slice(0, start) + value + el.value.slice(end))
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }
}

/** The selection, or with `caret` also the bare cursor position. */
export function selectionOf(el: Field, caret = false): { start: number; end: number } | null {
  if (isBox(el)) return el.selectionStart !== null && el.selectionEnd !== null && (caret || el.selectionEnd > el.selectionStart) ? { start: el.selectionStart, end: el.selectionEnd } : null
  const selection = viewOf(el).getSelection()
  if (!selection?.rangeCount || (selection.isCollapsed && !caret)) return null
  const range = selection.getRangeAt(0)
  const { pieces } = flatten(el)
  const at = (node: Node, offset: number) => {
    const piece = pieces.find((p) => p.node === node)
    return piece ? piece.at + offset : null
  }
  const start = at(range.startContainer, range.startOffset)
  const end = at(range.endContainer, range.endOffset)
  return start === null || end === null || (end <= start && !caret) ? null : { start, end }
}

const MIRRORED = ['boxSizing', 'width', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight', 'textTransform', 'textIndent', 'textAlign', 'direction', 'wordSpacing', 'tabSize'] as const

export type Box = { left: number; top: number; width: number; height: number; index: number }

/** Where to draw each underline, in the element's own viewport, clipped to the visible part of the field. */
function localBoxes(el: Field, spans: { start: number; end: number }[]): Box[] {
  const frame = el.getBoundingClientRect()
  const out: Box[] = []
  const push = (rects: DOMRectList, index: number, dx: number, dy: number) => {
    for (const r of rects) {
      const left = Math.max(r.left + dx, frame.left)
      const right = Math.min(r.right + dx, frame.right)
      const top = r.top + dy
      if (right > left && top + r.height > frame.top && top + r.height <= frame.bottom + 2) out.push({ left, top, width: right - left, height: r.height, index })
    }
  }
  if (!isBox(el)) {
    const { pieces } = flatten(el)
    spans.forEach((s, i) => {
      const range = rangeIn(pieces, s.start, s.end)
      if (range) push(range.getClientRects(), i, 0, 0)
    })
    return out
  }
  // Inputs expose no ranges, so lay the same text out in a hidden copy with the same box and font.
  const style = viewOf(el).getComputedStyle(el)
  const mirror = el.ownerDocument.createElement('div')
  for (const prop of MIRRORED) mirror.style[prop] = style[prop]
  const single = isInput(el)
  Object.assign(mirror.style, { position: 'fixed', left: `${frame.left}px`, top: `${frame.top}px`, visibility: 'hidden', whiteSpace: single ? 'pre' : 'pre-wrap', overflowWrap: 'break-word', overflow: 'hidden', borderStyle: 'solid' })
  if (single) mirror.style.lineHeight = `${el.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)}px`
  const node = el.ownerDocument.createTextNode(el.value)
  mirror.appendChild(node)
  el.ownerDocument.body.appendChild(mirror)
  spans.forEach((s, i) => {
    if (s.end > node.length) return
    const range = el.ownerDocument.createRange()
    range.setStart(node, s.start)
    range.setEnd(node, s.end)
    push(range.getClientRects(), i, -el.scrollLeft, -el.scrollTop)
  })
  mirror.remove()
  return out
}

/** Underline positions in the admin page's viewport. */
export function boxesFor(el: Field, spans: { start: number; end: number }[]): Box[] {
  const { left, top, scale } = frameOffset(el)
  return localBoxes(el, spans).map((b) => ({ index: b.index, left: left + b.left * scale, top: top + b.top * scale, width: b.width * scale, height: b.height * scale }))
}
