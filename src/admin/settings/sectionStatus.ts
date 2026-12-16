/**
 * Status chips for settings sections: a small "On", "Off" or "2 on" label on a section header, worked out
 * from the saved values on the server. Only plain on/off switches are read. Keys and secrets are never looked at,
 * so a chip never says whether a key is filled in.
 */
export type SectionStatus = { label: string; tone: 'on' | 'off' }

type Doc = Record<string, unknown> | null | undefined

const record = (value: unknown): Record<string, unknown> => (value && typeof value === 'object' ? (value as Record<string, unknown>) : {})
const isOn = (value: unknown): boolean => value === true

const onOff = (on: boolean): SectionStatus => (on ? { label: 'On', tone: 'on' } : { label: 'Off', tone: 'off' })

/** How many tracking switches are on in the Integrations global (GA4, Tag Manager, Meta pixel, TikTok pixel). */
export function trackingOnCount(doc: Doc): number {
  const google = record(record(doc).google)
  return [google.ga4Enabled, google.gtmEnabled, record(record(doc).metaPixel).enabled, record(record(doc).tiktokPixel).enabled].filter(isOn).length
}

/** The chip for a global's section, or null when the global has no plain on/off state. */
export function globalStatus(slug: string, doc: Doc): SectionStatus | null {
  const d = record(doc)
  switch (slug) {
    case 'backup-settings':
      return onOff(isOn(record(d.schedule).enabled))
    case 'email-brand':
      return onOff(isOn(d.enabled))
    case 'payment-settings': {
      const offline = record(d.offline)
      const any = isOn(record(d.stripe).enabled) || isOn(record(d.paypal).enabled) || isOn(record(d.afterpay).enabled) || isOn(record(d.klarna).enabled) || isOn(offline.bankTransferEnabled) || isOn(offline.chequeEnabled) || isOn(offline.codEnabled)
      return onOff(any)
    }
    case 'language-settings':
      return onOff(isOn(record(d.multilingual).enabled))
    case 'speed-settings':
      return onOff(isOn(record(d.caching).pageCache))
    case 'integrations': {
      const count = trackingOnCount(doc)
      return count > 0 ? { label: `${count} tracking on`, tone: 'on' } : { label: 'Tracking off', tone: 'off' }
    }
    default:
      return null
  }
}

/** The chip for a link card, from the globals it relates to. `docs` holds the loaded globals by slug. */
export function linkStatus(label: string, docs: Record<string, Doc>): SectionStatus | null {
  switch (label) {
    case 'Cookie consent':
      return docs.integrations ? onOff(isOn(record(record(docs.integrations).consent).enabled)) : null
    case 'Tracking connections':
      return docs.integrations ? globalStatus('integrations', docs.integrations) : null
    default:
      return null
  }
}

/** Links whose chip needs a global that the page may not load otherwise. */
export const LINK_STATUS_GLOBALS: Record<string, string> = {
  'Cookie consent': 'integrations',
  'Tracking connections': 'integrations',
}
