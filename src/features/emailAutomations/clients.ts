import { flatten, type AutoBlock } from './blocks'

/**
 * How an email behaves in each mail app and device. This is the builder's rulebook: each platform lists
 * what it does NOT support, and `clientReport` says which parts of a design hit those limits.
 * The preview applies the same limits to the real HTML (`clientPreviewHtml`), so what you see is the
 * design with that app's gaps, as an approximation. Nothing here runs a real mail app.
 * Pure: no I/O.
 */

export type ClientId = 'gmail' | 'outlook-windows' | 'outlook-web' | 'apple-mail' | 'yahoo' | 'ios-mail' | 'android-gmail'

export type Client = {
  id: ClientId
  label: string
  device: 'desktop' | 'phone'
  /** Preview width in pixels. */
  width: number
  /** What this app does not support, in plain words. */
  gaps: string[]
}

export const CLIENTS: Client[] = [
  { id: 'gmail', label: 'Gmail (web)', device: 'desktop', width: 680, gaps: ['Cuts off emails over about 100 KB behind a "View entire message" link.'] },
  { id: 'outlook-windows', label: 'Outlook (Windows desktop)', device: 'desktop', width: 640, gaps: ['Ignores rounded corners, so buttons and images show square.', 'Ignores max-width, so wide images can overflow.', 'Ignores background images and media queries, so columns do not stack.', 'Cannot show a dark theme the way other apps do.'] },
  { id: 'outlook-web', label: 'Outlook.com and Mac', device: 'desktop', width: 680, gaps: ['Changes some colours in dark mode.'] },
  { id: 'apple-mail', label: 'Apple Mail', device: 'desktop', width: 700, gaps: [] },
  { id: 'yahoo', label: 'Yahoo Mail', device: 'desktop', width: 640, gaps: ['Drops some style rules for long class names.', 'Changes colours in dark mode.'] },
  { id: 'ios-mail', label: 'iPhone Mail', device: 'phone', width: 375, gaps: [] },
  { id: 'android-gmail', label: 'Gmail (Android)', device: 'phone', width: 360, gaps: ['Does not show images until the reader allows them, so write an image description.'] },
]

export const clientById = (id: string): Client => CLIENTS.find((client) => client.id === id) ?? CLIENTS[0]!

export type ClientIssue = { clientId: ClientId; level: 'info' | 'warn'; message: string }

/** The size in KB of the finished HTML. */
export const htmlKb = (html: string): number => Math.round(new TextEncoder().encode(html).length / 102.4) / 10

/** What each mail app will do to this design. `html` is the rendered email. */
export function clientReport(blocks: AutoBlock[], html: string): ClientIssue[] {
  const all = flatten(blocks)
  const issues: ClientIssue[] = []
  const has = (type: AutoBlock['type']) => all.some((block) => block.type === type)

  if (htmlKb(html) > 100) issues.push({ clientId: 'gmail', level: 'warn', message: `This email is about ${Math.round(htmlKb(html))} KB. Gmail cuts it off at about 100 KB and hides the end, including the footer and the unsubscribe link.` })
  if (has('button')) issues.push({ clientId: 'outlook-windows', level: 'info', message: 'Buttons show with square corners.' })
  if (has('columns')) issues.push({ clientId: 'outlook-windows', level: 'warn', message: 'Columns stay side by side here and do not stack. Keep each column short, and use no more than 3.' })
  if (has('image')) {
    issues.push({ clientId: 'outlook-windows', level: 'info', message: 'Images are shown at their set width, never scaled down. Keep images 600 pixels wide or less.' })
    issues.push({ clientId: 'android-gmail', level: 'info', message: 'Images stay hidden until the reader allows them, so the description shows first.' })
    if (all.some((block) => block.type === 'image' && block.alt.trim() === '')) issues.push({ clientId: 'android-gmail', level: 'warn', message: 'An image has no description, so the reader sees a blank space until images load.' })
  }
  if (has('social')) issues.push({ clientId: 'outlook-windows', level: 'info', message: 'Social links show as text links.' })
  if (has('spacer')) issues.push({ clientId: 'yahoo', level: 'info', message: 'Very small spaces can collapse. Keep spaces 10 pixels or more.' })
  if (has('table')) issues.push({ clientId: 'outlook-windows', level: 'info', message: 'Tables show well here. Keep each table under 600 pixels wide.' })
  if (has('section')) issues.push({ clientId: 'outlook-windows', level: 'info', message: 'A section shows its background colour but not rounded corners.' })
  if (has('html')) {
    issues.push({ clientId: 'gmail', level: 'info', message: 'Code blocks are cleaned like Mailchimp and Campaign Monitor do: scripts, forms, classes and unsafe styles are removed. Only inline styles are kept.' })
    issues.push({ clientId: 'outlook-windows', level: 'warn', message: 'Margins on div and p tags are ignored. Use tables and padding in your code block.' })
  }
  issues.push({ clientId: 'outlook-web', level: 'info', message: 'In dark mode this app may change your text and background colours. Check the Dark preview.' })
  return issues
}

/** What `clientPreviewHtml` removes for each app, so the preview matches the gaps listed above. */
const stripRounding = (html: string): string => html.replace(/border-radius\s*:[^;"']*;?/gi, '')
const stripMaxWidth = (html: string): string => html.replace(/max-width\s*:[^;"']*;?/gi, '')
const stripStyleBlock = (html: string): string => html.replace(/<style[\s\S]*?<\/style>/gi, '')

/** The email as a given app would show it: an approximation, built from the same HTML by removing what the app cannot do. */
export function clientPreviewHtml(html: string, id: ClientId, dark: boolean): string {
  let out = html
  if (id === 'outlook-windows') out = stripStyleBlock(stripMaxWidth(stripRounding(out)))
  if (id === 'yahoo') out = out.replace(/\sclass="[^"]*"/gi, '')
  if (dark && id !== 'outlook-windows') {
    const page = id === 'apple-mail' || id === 'ios-mail' ? '#000000' : '#1d1d1f'
    out = out.replace('</head>', `<style>body{background:${page} !important;}</style></head>`)
  }
  return out
}

/** Text shown in a phone's message list and lock screen: the first part of a text message. */
export const smsPreviewLines = (text: string, width = 32): string[] => {
  const lines: string[] = []
  for (const paragraph of text.split(/\r?\n/)) {
    let line = ''
    for (const word of paragraph.split(/\s+/)) {
      if (line && (line + ' ' + word).length > width) {
        lines.push(line)
        line = word
      } else line = line ? `${line} ${word}` : word
    }
    lines.push(line)
  }
  return lines
}

/** Fills {{tag}} with sample values for the preview. A tag with no sample shows its name in brackets. */
export function fillSample(text: string, samples: Record<string, string>): string {
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_all, tag: string) => samples[tag] ?? `[${tag}]`)
}

export const SAMPLE_VALUES: Record<string, string> = {
  name: 'Sam', email: 'sam@example.com', siteName: 'Your site', orderNumber: '#1042', orderTotal: '£48.00', orderLink: 'https://example.com/account/orders/1042',
  items: '2 x Linen shirt', trackingLink: 'https://example.com/track/1042', carrier: 'Royal Mail', cartLink: 'https://example.com/cart', bookingTitle: 'Studio session',
  bookingDate: 'Saturday 14 November, 7pm', bookingLink: 'https://example.com/account/bookings/7', eventTitle: 'Summer Supper Club', eventDate: 'Saturday 14 November, 7pm',
  eventLink: 'https://example.com/events/supper', guestCount: '2', formName: 'Contact form', signInLink: 'https://example.com/sign-in', tier: 'Gold', renewsAt: '1 November 2027',
  courseTitle: 'Bread basics', courseLink: 'https://example.com/courses/bread',
}
