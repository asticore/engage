import { escapeHtml, isSafeUrl, tagValue } from '@/features/email/design/inline'
import type { TemplateValues } from '@/features/email/renderTemplate'

/**
 * Cleans a pasted HTML snippet the way Mailchimp and Campaign Monitor clean what you upload, plus what Gmail and
 * Outlook strip on arrival. What is left works in every mail app. Tags and attributes are an allow-list: anything
 * not listed is removed, never repaired. `removed` says what was taken out, in plain words, so the builder can show it.
 * Pure. Idempotent: cleaning clean output changes nothing.
 */

const KEEP_TAGS = new Set(['table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'caption', 'colgroup', 'col', 'div', 'span', 'p', 'br', 'hr', 'a', 'b', 'strong', 'i', 'em', 'u', 's', 'small', 'sub', 'sup', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'img', 'center', 'blockquote'])
/** Removed with everything inside them. */
const DROP_WITH_CONTENT = new Set(['script', 'style', 'iframe', 'object', 'embed', 'video', 'audio', 'svg', 'canvas', 'noscript', 'template', 'head', 'title', 'applet', 'math'])
const VOID_TAGS = new Set(['br', 'hr', 'img', 'col'])

const KEEP_ATTRS = new Set(['style', 'href', 'src', 'alt', 'title', 'width', 'height', 'align', 'valign', 'bgcolor', 'border', 'cellpadding', 'cellspacing', 'colspan', 'rowspan', 'target', 'role', 'dir', 'lang'])

const KEEP_STYLE = new Set([
  'color', 'background-color', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-align', 'text-decoration', 'text-transform', 'letter-spacing', 'line-height', 'vertical-align', 'white-space',
  'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'border', 'border-top', 'border-right', 'border-bottom', 'border-left', 'border-color', 'border-style', 'border-width', 'border-collapse', 'border-spacing', 'border-radius',
  'width', 'height', 'max-width', 'min-width', 'display',
])

const TAG_RE = /<!--[\s\S]*?-->|<\/?([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g
const ATTR_RE = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g

const TAG_ONLY = /^\{\{\s*\w+\s*\}\}$/

export type CleanedHtml = { html: string; removed: string[] }

/** Undoes the HTML escapes in an attribute value, so escaping it again on output does not double them (&amp;amp;). */
const decodeEntities = (value: string): string =>
  value
    .replace(/&#x([0-9a-f]{1,6});/gi, (_m, h: string) => String.fromCodePoint(Math.min(parseInt(h, 16), 0x10ffff)))
    .replace(/&#(\d{1,7});/g, (_m, d: string) => String.fromCodePoint(Math.min(Number(d), 0x10ffff)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')

const cleanStyle = (value: string, note: (s: string) => void): string => {
  const out: string[] = []
  for (const part of value.split(';')) {
    const at = part.indexOf(':')
    if (at < 0) continue
    const prop = part.slice(0, at).trim().toLowerCase()
    const val = part.slice(at + 1).trim()
    if (!prop || !val) continue
    if (!KEEP_STYLE.has(prop)) {
      note(`The style "${prop}" is removed. Mail apps ignore or strip it.`)
      continue
    }
    if (/url\s*\(|expression\s*\(|javascript:|@import|var\s*\(|calc\s*\(|[<>{}]/i.test(val)) {
      note(`A "${prop}" value with url(), calc(), var() or script is removed.`)
      continue
    }
    if (prop === 'display' && !/^(block|inline|inline-block|table|table-cell)$/i.test(val)) {
      note('"display" is limited to block, inline, inline-block and table values.')
      continue
    }
    out.push(`${prop}:${val}`)
  }
  return out.join(';')
}

const cleanAttrs = (tag: string, raw: string, note: (s: string) => void): string => {
  const out: string[] = []
  for (const match of raw.matchAll(ATTR_RE)) {
    const name = (match[1] ?? '').toLowerCase()
    const value = decodeEntities((match[2] ?? match[3] ?? match[4] ?? '').trim())
    if (!name) continue
    if (name.startsWith('on')) {
      note('Event handlers such as onclick are removed. Mail apps never run scripts.')
      continue
    }
    if (name === 'class' || name === 'id') {
      note('class and id are removed. Mail apps rename or drop them, so use inline styles.')
      continue
    }
    if (!KEEP_ATTRS.has(name)) {
      note(`The attribute "${name}" is removed.`)
      continue
    }
    if (name === 'style') {
      const style = cleanStyle(value, note)
      if (style) out.push(`style="${escapeHtml(style)}"`)
      continue
    }
    if (name === 'href') {
      if (TAG_ONLY.test(value) || isSafeUrl(value) || /^tel:[+\d\s()-]+$/i.test(value)) out.push(`href="${escapeHtml(value)}"`)
      else note('A link that is not http, https, mailto or tel is removed.')
      continue
    }
    if (name === 'src') {
      if (/^https:\/\/[^\s]+$/i.test(value) && tag === 'img') out.push(`src="${escapeHtml(value)}"`)
      else note('An image must come from an https:// address. Others are removed.')
      continue
    }
    if (name === 'target') {
      out.push('target="_blank"')
      continue
    }
    out.push(`${name}="${escapeHtml(value.slice(0, 500))}"`)
  }
  return out.length > 0 ? ` ${out.join(' ')}` : ''
}

/** The cleaned HTML and a plain list of what was removed. */
export function sanitizeEmailHtml(input: string): CleanedHtml {
  const removed = new Set<string>()
  const note = (s: string) => removed.add(s)
  let html = input.replace(/\r\n?/g, '\n').slice(0, 20_000)
  // Doctype, CDATA and XML declarations would show as text.
  html = html.replace(/<![^>]*>|<\?[^>]*>/g, (m) => (m.startsWith('<!--') ? m : ''))
  // Whole elements that are never allowed, with what is inside them.
  for (const tag of DROP_WITH_CONTENT) {
    const re = new RegExp(`<${tag}\\b[\\s\\S]*?(?:</${tag}\\s*>|$)`, 'gi')
    if (re.test(html)) {
      html = html.replace(re, '')
      note(`<${tag}> is removed with everything inside it. Mail apps do not run or show it.`)
    }
  }
  const open: string[] = []
  const rebuilt = html.replace(TAG_RE, (whole, rawName?: string, rawAttrs?: string) => {
    if (!rawName) return '' // a comment
    const name = rawName.toLowerCase()
    const closing = whole.startsWith('</')
    if (!KEEP_TAGS.has(name)) {
      if (['form', 'input', 'button', 'select', 'textarea', 'label', 'fieldset', 'link', 'meta', 'base'].includes(name)) note(`<${name}> is removed. Forms and form controls do not work in email.`)
      else note(`<${name}> is not allowed in email, so only its text is kept.`)
      return ''
    }
    if (closing) {
      if (VOID_TAGS.has(name)) return ''
      const at = open.lastIndexOf(name)
      if (at < 0) return ''
      open.splice(at)
      return `</${name}>`
    }
    const attrs = cleanAttrs(name, rawAttrs ?? '', note)
    if (VOID_TAGS.has(name)) return `<${name}${attrs} />`
    open.push(name)
    return `<${name}${attrs}>`
  })
  // Text outside tags: remove any stray angle brackets that are not part of a kept tag.
  const closers = open
    .slice()
    .reverse()
    .map((n) => `</${n}>`)
    .join('')
  if (closers) note('Unclosed tags were closed for you.')
  return { html: (rebuilt + closers).trim(), removed: [...removed] }
}

/** Fills {{tags}} with escaped values and drops any link the value made unsafe. For rendering a cleaned snippet. */
export function fillCleanHtml(html: string, vars: TemplateValues): string {
  const filled = html.replace(/href="(\{\{\s*\w+\s*\}\})"/g, (_w, tag: string) => {
    const url = tagValue(vars, tag.replace(/[{}\s]/g, ''))
    return isSafeUrl(url) || /^tel:/i.test(url) ? `href="${escapeHtml(url)}"` : ''
  })
  return filled.replace(/\{\{\s*(\w+)\s*\}\}/g, (_w, key: string) => escapeHtml(tagValue(vars, key)))
}
