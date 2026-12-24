'use client'

/** Reading, measuring and editing the text box the person is in: inputs, textareas and contenteditable. */

export type Field = HTMLInputElement | HTMLTextAreaElement | HTMLElement

const SKIP = '[data-no-writing-check], [spellcheck="false"], [role="combobox"], .eg-writing, code, pre'
const SKIP_NAME = /password|email|e-mail|url|slug|token|key|secret|code|phone|search|colou?r|css|html|script|json|iban|vat|sku/i

export function checkable(el: EventTarget | null): el is Field {
  if (!(el instanceof HTMLElement) || el.closest(SKIP)) return false
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled && !SKIP_NAME.test(`${el.name} ${el.id}`) && !/mono/i.test(getComputedStyle(el).fontFamily)
  if (el instanceof HTMLInputElement) return el.type === 'text' && !el.readOnly && !el.disabled && !SKIP_NAME.test(`${el.name} ${el.id} ${el.autocomplete}`)
  return el.isContentEditable
}

const isBox = (el: Field): el is HTMLInputElement | HTMLTextAreaElement => el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement

type Piece = { node: Text; at: number }

/** The text of a contenteditable, with a newline between blocks, and where each text node starts in it. */
function flatten(root: HTMLElement): { text: string; pieces: Piece[] } {
  let text = ''
  const pieces: Piece[] = []
  const walk = (node: Node) => {
    if (node instanceof Text) {
      pieces.push({ node, at: text.length })
      text += node.data
      return
    }
    const block = node !== root && node instanceof HTMLElement && /^(P|DIV|LI|H[1-6]|BLOCKQUOTE|BR)$/.test(node.tagName)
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
  const range = document.createRange()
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
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
  }
  // insertText keeps the browser's undo history and fires the input event the editors listen for.
  if (document.execCommand(value ? 'insertText' : 'delete', false, value)) return
  if (isBox(el)) {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, el.value.slice(0, start) + value + el.value.slice(end))
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }
}

/** The selection, or with `caret` also the bare cursor position. */
export function selectionOf(el: Field, caret = false): { start: number; end: number } | null {
  if (isBox(el)) return el.selectionStart !== null && el.selectionEnd !== null && (caret || el.selectionEnd > el.selectionStart) ? { start: el.selectionStart, end: el.selectionEnd } : null
  const selection = window.getSelection()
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

/** Where to draw each underline, in viewport coordinates, clipped to the visible part of the field. */
export function boxesFor(el: Field, spans: { start: number; end: number }[]): Box[] {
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
  const style = getComputedStyle(el)
  const mirror = document.createElement('div')
  for (const prop of MIRRORED) mirror.style[prop] = style[prop]
  const single = el instanceof HTMLInputElement
  Object.assign(mirror.style, { position: 'fixed', left: `${frame.left}px`, top: `${frame.top}px`, visibility: 'hidden', whiteSpace: single ? 'pre' : 'pre-wrap', overflowWrap: 'break-word', overflow: 'hidden', borderStyle: 'solid' })
  if (single) mirror.style.lineHeight = `${el.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)}px`
  const node = document.createTextNode(el.value)
  mirror.appendChild(node)
  document.body.appendChild(mirror)
  spans.forEach((s, i) => {
    if (s.end > node.length) return
    const range = document.createRange()
    range.setStart(node, s.start)
    range.setEnd(node, s.end)
    push(range.getClientRects(), i, -el.scrollLeft, -el.scrollTop)
  })
  mirror.remove()
  return out
}
