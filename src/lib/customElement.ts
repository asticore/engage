/**
 * Custom elements (34d2): elements an administrator builds from HTML, CSS and JavaScript. Pure, no I/O.
 *
 * DESIGN: the code runs exactly like the Embed code element (src/lib/embedCode.ts). The page never carries the
 * code. It carries a hash of the composed document; the frame route /embed-frame/<hash>?path= re-reads the
 * PUBLISHED page, finds the `custom-element` block, loads the saved element and serves the document inside a
 * sandbox with an opaque origin (no allow-same-origin). A draft page therefore never serves the custom JavaScript.
 */

export const CUSTOM_ELEMENT_TYPE = 'custom-element'
export const CUSTOM_ELEMENT_LIMITS = { name: 80, html: 50_000, css: 50_000, js: 50_000, props: 20, label: 80, key: 40, value: 500 } as const
export const CUSTOM_PROP_TYPES = ['text', 'number', 'checkbox', 'color'] as const
export type CustomPropType = (typeof CUSTOM_PROP_TYPES)[number]
export type CustomPropDef = { key: string; label: string; type: CustomPropType; default: string }
export type CustomElementRecord = { id: string; name: string; html: string; css: string; js: string; props: CustomPropDef[]; icon: string }

const isRecord = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v)
const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '')

/** A prop key is a plain identifier so it can be used as a JavaScript property and a CSS variable name. */
export const cleanPropKey = (v: unknown): string => text(v, CUSTOM_ELEMENT_LIMITS.key).trim().replace(/[^a-zA-Z0-9_]/g, '').replace(/^\d+/, '')

export function cleanProps(raw: unknown): CustomPropDef[] {
  let list: unknown = raw
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw)
    } catch {
      return []
    }
  }
  if (!Array.isArray(list)) return []
  const seen = new Set<string>()
  const out: CustomPropDef[] = []
  for (const item of list) {
    if (!isRecord(item) || out.length >= CUSTOM_ELEMENT_LIMITS.props) continue
    const key = cleanPropKey(item.key)
    if (!key || seen.has(key)) continue
    seen.add(key)
    const type = (CUSTOM_PROP_TYPES as readonly string[]).includes(String(item.type)) ? (item.type as CustomPropType) : 'text'
    out.push({ key, label: text(item.label, CUSTOM_ELEMENT_LIMITS.label).trim() || key, type, default: text(item.default, CUSTOM_ELEMENT_LIMITS.value) })
  }
  return out
}

/** Cleans a posted or imported element. Returns an error text when it cannot be saved. */
export function cleanCustomElement(input: unknown): { ok: true; value: Omit<CustomElementRecord, 'id'> } | { ok: false; error: string } {
  if (!isRecord(input)) return { ok: false, error: 'Send the element as an object.' }
  const name = text(input.name, CUSTOM_ELEMENT_LIMITS.name).trim()
  if (!name) return { ok: false, error: 'Give the element a name.' }
  for (const field of ['html', 'css', 'js'] as const) {
    if (typeof input[field] === 'string' && (input[field] as string).length > CUSTOM_ELEMENT_LIMITS[field]) return { ok: false, error: `The ${field.toUpperCase()} is too long.` }
  }
  return {
    ok: true,
    value: { name, html: text(input.html, CUSTOM_ELEMENT_LIMITS.html), css: text(input.css, CUSTOM_ELEMENT_LIMITS.css), js: text(input.js, CUSTOM_ELEMENT_LIMITS.js), props: cleanProps(input.props), icon: text(input.icon, 8).trim() },
  }
}

/** The export file: a plain JSON document with no id, so an import always creates a new element. */
export const exportCustomElement = (el: CustomElementRecord): string => JSON.stringify({ format: 'engage-custom-element', version: 1, name: el.name, html: el.html, css: el.css, js: el.js, props: el.props, icon: el.icon }, null, 2)

export function parseCustomElementImport(raw: unknown): { ok: true; value: Omit<CustomElementRecord, 'id'> } | { ok: false; error: string } {
  let data: unknown = raw
  if (typeof raw === 'string') {
    try {
      data = JSON.parse(raw)
    } catch {
      return { ok: false, error: 'That file is not valid JSON.' }
    }
  }
  if (!isRecord(data) || data.format !== 'engage-custom-element') return { ok: false, error: 'That file is not an exported custom element.' }
  return cleanCustomElement(data)
}

/** Values typed on the page element, one per line as `key = value`, limited to the element's own props. */
export function parsePropValues(defs: CustomPropDef[], raw: unknown): Record<string, string | number | boolean> {
  const typed = new Map<string, string>()
  if (typeof raw === 'string') {
    for (const line of raw.split('\n').slice(0, 100)) {
      const at = line.indexOf('=')
      if (at > 0) typed.set(cleanPropKey(line.slice(0, at)), line.slice(at + 1).trim().slice(0, CUSTOM_ELEMENT_LIMITS.value))
    }
  }
  const out: Record<string, string | number | boolean> = {}
  for (const def of defs) {
    const value = typed.get(def.key) ?? def.default
    if (def.type === 'number') out[def.key] = Number.isFinite(Number(value)) && value !== '' ? Number(value) : 0
    else if (def.type === 'checkbox') out[def.key] = /^(true|yes|on|1)$/i.test(value)
    else if (def.type === 'color') out[def.key] = /^#[0-9a-f]{3,8}$/i.test(value) ? value : ''
    else out[def.key] = value
  }
  return out
}

/** JSON that is safe inside a <script> element: "<" and the line separators cannot end the script early. */
export const safeJson = (value: unknown): string => JSON.stringify(value).replace(/</g, '\\u003c').replace(new RegExp("[\\u2028]", "g"), '\\u2028').replace(new RegExp("[\\u2029]", "g"), '\\u2029')

/** The snippet the frame serves: CSS, HTML, then the props (and the try-on slot listener) and the JavaScript. */
export function composeCustomElement(el: Pick<CustomElementRecord, 'html' | 'css' | 'js'>, props: Record<string, unknown>): string {
  const slot = `window.egSlot={selection:{},listeners:[],onChange:function(f){this.listeners.push(f);f(this.selection)}};addEventListener("message",function(e){var d=e.data;if(d&&d.type==="eg-configurator-selection"){egSlot.selection=d.selection||{};egSlot.listeners.forEach(function(f){f(egSlot.selection,d)})}});`
  return `<style>${el.css.replace(/<\/style/gi, '<\\/style')}</style>${el.html}<script>window.egProps=${safeJson(props)};${slot}</script>${el.js.trim() ? `<script>${el.js.replace(/<\/script/gi, '<\\/script')}</script>` : ''}`
}
