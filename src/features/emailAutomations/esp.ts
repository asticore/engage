/**
 * Copying the finished HTML into an email service. Each service has its own merge-tag syntax and its own rules
 * about what it keeps, and our code blocks are already cleaned to the common rules (see sanitize.ts).
 * Pure.
 */

export type EspId = 'mailchimp' | 'campaign-monitor' | 'plain'

export type Esp = { id: EspId; label: string; notes: string[] }

export const ESPS: Esp[] = [
  { id: 'mailchimp', label: 'Mailchimp', notes: ['Mailchimp removes scripts, forms and embedded media, and adds its own tracking to links.', 'It needs *|UNSUB|* and *|LIST:ADDRESS|* in the footer. They are added for you here.'] },
  { id: 'campaign-monitor', label: 'Campaign Monitor', notes: ['Campaign Monitor removes scripts, forms and embedded media, and rewrites links for tracking.', 'It needs an <unsubscribe> link in the footer. It is added for you here.'] },
  { id: 'plain', label: 'Plain HTML', notes: ['Merge tags stay as {{tag}} for this site to fill in.'] },
]

/** Our merge tag to each service's tag. Tags with no match are left for you to map. */
const MAP: Record<'mailchimp' | 'campaign-monitor', Record<string, string>> = {
  mailchimp: { name: '*|FNAME|*', email: '*|EMAIL|*', siteName: '*|LIST:COMPANY|*' },
  'campaign-monitor': { name: '[firstname,fallback=there]', email: '[email]' },
}

export function toEsp(html: string, id: EspId): { html: string; unmapped: string[] } {
  if (id === 'plain') return { html, unmapped: [] }
  const unmapped = new Set<string>()
  let out = html.replace(/\{\{\s*(\w+)\s*\}\}/g, (whole, key: string) => {
    const mapped = MAP[id][key]
    if (mapped) return mapped
    unmapped.add(key)
    return whole
  })
  const unsub = id === 'mailchimp' ? '<p style="margin:0;font-size:12px;color:#666666;text-align:center;"><a href="*|UNSUB|*">Unsubscribe</a> &#183; *|LIST:ADDRESS|*</p>' : '<p style="margin:0;font-size:12px;color:#666666;text-align:center;"><unsubscribe>Unsubscribe</unsubscribe></p>'
  out = out.replace('</body>', `${unsub}\n</body>`)
  return { html: out, unmapped: [...unmapped] }
}
