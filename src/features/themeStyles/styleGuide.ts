/**
 * Style guide import: reads colours and fonts from an uploaded text, Markdown, CSS, JSON, PDF or image file.
 * Text and PDF are read by rules (labelled colours such as "Primary: #1a2b3c", hex codes, font names);
 * images need an AI vision key. Pure parsing here; the upload route does the size, type and rate checks and never stores the file.
 */
import { extractThemeFromText, type ClonedTheme } from './cloneSite'

const HEX6 = /#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi
const ROLES: ReadonlyArray<[RegExp, string]> = [
  [/\b(primary|brand)\b/i, 'primary'],
  [/\bsecondary\b/i, 'secondary'],
  [/\baccent|highlight\b/i, 'accent'],
  [/\b(background|page|canvas)\b/i, 'background'],
  [/\b(surface|card|panel)\b/i, 'surface'],
  [/\b(border|divider|line)\b/i, 'border'],
  [/\b(success|positive|green)\b/i, 'success'],
  [/\b(warning|caution|amber)\b/i, 'warning'],
  [/\b(error|danger|negative|red)\b/i, 'error'],
  [/\b(text|ink|body copy|foreground)\b/i, 'text'],
]
const LABELS: Record<string, string> = { primary: 'Primary', secondary: 'Secondary', accent: 'Accent', background: 'Background', surface: 'Surface', border: 'Border', success: 'Success', warning: 'Warning', error: 'Error', text: 'Text' }

const expand = (hex: string): string => {
  const h = hex.toLowerCase()
  return h.length === 4 ? `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}` : h
}

const FONT_LINE = /\b(heading|headline|display|title|body|text|paragraph|font|typeface)s?(?:\s+(?:font|typeface|family))?\s*[:=\-]\s*["']?([A-Z][A-Za-z0-9 ]{1,40}?)["']?(?:[,;.\n)]|$)/gi

function cleanFont(name: string): string {
  const n = name.trim().replace(/\s+(regular|bold|light|medium|semibold)$/i, '')
  return /^[A-Za-z][A-Za-z0-9 ]{1,40}$/.test(n) && !/^(none|n\/a|sans|serif|the|a|an|and)$/i.test(n) ? n : ''
}

/** Reads a style guide's text. Labelled colours win; unlabelled hex codes fill the rest like Clone a site does. */
export function parseStyleGuideText(text: string): ClonedTheme {
  const clipped = text.slice(0, 400_000)
  const labelled = new Map<string, string>()
  for (const line of clipped.split(/\r?\n/)) {
    const hex = line.match(HEX6)?.[0]
    if (!hex) continue
    const before = line.slice(0, line.indexOf(hex))
    const role = ROLES.find(([re]) => re.test(before) || re.test(line))?.[1]
    if (role && !labelled.has(role)) labelled.set(role, expand(hex))
  }
  const guessed = extractThemeFromText(clipped)
  const colours = [...labelled.entries()].map(([id, value]) => ({ id, label: LABELS[id], value, uses: 1 }))
  for (const g of guessed.colours) if (!labelled.has(g.id)) colours.push(g)
  let headingFont = ''
  let bodyFont = ''
  for (const m of clipped.matchAll(FONT_LINE)) {
    const font = cleanFont(m[2])
    if (!font) continue
    if (/heading|headline|display|title/i.test(m[1]) && !headingFont) headingFont = font
    else if (/body|text|paragraph/i.test(m[1]) && !bodyFont) bodyFont = font
    else if (!headingFont) headingFont = font
  }
  if (!bodyFont) bodyFont = guessed.bodyFont
  if (!headingFont) headingFont = guessed.headingFont
  const found = colours.length
  return {
    ...guessed,
    colours,
    headingFont,
    bodyFont,
    note: found === 0 ? 'No colour codes were found in that file.' : `Read ${found} colours from the file${labelled.size ? ` (${labelled.size} by name)` : ''}.`,
  }
}

/** Text from a PDF: inflates each content stream and collects the strings of its text operators. No outside library. */
export async function pdfToText(bytes: Uint8Array): Promise<string> {
  const latin = new TextDecoder('latin1')
  const raw = latin.decode(bytes)
  let out = ''
  const pieces: string[] = []
  const re = /stream\r?\n/g
  let m: RegExpExecArray | null
  let total = 0
  while ((m = re.exec(raw)) && pieces.length < 400 && total < 3_000_000) {
    const start = m.index + m[0].length
    const end = raw.indexOf('endstream', start)
    if (end < 0) break
    let stop = end
    while (stop > start && (bytes[stop - 1] === 10 || bytes[stop - 1] === 13)) stop -= 1
    const chunk = bytes.slice(start, stop)
    const piece = await inflate(chunk).catch((): string => latin.decode(chunk))
    total += piece.length
    pieces.push(piece)
    re.lastIndex = end
  }
  for (const piece of pieces) {
    for (const t of piece.matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj|\[((?:\\.|[^\]])*)\]\s*TJ/g)) {
      const src = t[1] ?? [...(t[2] ?? '').matchAll(/\(((?:\\.|[^\\)])*)\)/g)].map((x) => x[1]).join('')
      out += `${src.replace(/\\([()\\])/g, '$1').replace(/\\\d{3}/g, '')}\n`
    }
  }
  return `${out}\n${raw.match(HEX6)?.join('\n') ?? ''}`
}

/** Inflates a stream but stops after 1 MB, so a crafted file cannot expand without limit. */
async function inflate(chunk: Uint8Array): Promise<string> {
  const reader = new Blob([chunk as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate')).getReader()
  const parts: Uint8Array[] = []
  let size = 0
  while (size < 1_000_000) {
    const { done, value } = await reader.read()
    if (done) break
    parts.push(value)
    size += value.length
  }
  await reader.cancel().catch((): undefined => undefined)
  return new TextDecoder('latin1').decode(Uint8Array.from(parts.flatMap((p) => [...p]).slice(0, 1_000_000)))
}

/** The prompt for a vision or text model. The answer must be one JSON object. */
export const STYLE_GUIDE_PROMPT =
  'Read this brand style guide. Reply with ONLY a JSON object: {"colours":{"primary":"#rrggbb","secondary":"","accent":"","background":"","surface":"","text":"","border":"","success":"","warning":"","error":""},"headingFont":"font family name","bodyFont":"font family name"}. Use an empty string for anything not stated. Do not invent values.'

/** Turns the model's reply into a proposal. Only valid hex colours and plain font names survive. */
export function parseAiStyleGuide(raw: string): ClonedTheme | null {
  const json = /\{[\s\S]*\}/.exec(raw)?.[0]
  if (!json) return null
  let data: { colours?: Record<string, unknown>; headingFont?: unknown; bodyFont?: unknown }
  try {
    data = JSON.parse(json) as typeof data
  } catch {
    return null
  }
  const colours = Object.entries(data.colours ?? {})
    .filter(([id, v]) => id in LABELS && typeof v === 'string' && /^#(?:[0-9a-f]{6}|[0-9a-f]{3})$/i.test(v.trim()))
    .map(([id, v]) => ({ id, label: LABELS[id], value: expand((v as string).trim()), uses: 1 }))
  const font = (v: unknown) => (typeof v === 'string' ? cleanFont(v) : '')
  if (colours.length === 0 && !font(data.headingFont) && !font(data.bodyFont)) return null
  return { colours, headingFont: font(data.headingFont), bodyFont: font(data.bodyFont), radius: null, note: `Read ${colours.length} colours with AI.` }
}
