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

type FieldLike = { type?: string; name?: string; defaultValue?: unknown; fields?: unknown }

/** A group's own `enabled` switch, looking through rows but not into nested groups. */
function enabledSwitch(fields: unknown): FieldLike | null {
  if (!Array.isArray(fields)) return null
  for (const field of fields as FieldLike[]) {
    if (field.type === 'checkbox' && field.name === 'enabled') return field
    if (field.type === 'row' || field.type === 'collapsible') {
      const found = enabledSwitch(field.fields)
      if (found) return found
    }
  }
  return null
}

/**
 * The chip for one group of a global shown as its own section: any group with an `enabled` switch says On or Off,
 * and a few groups have a clear state of their own. Null when the section is not a single group or has no such state.
 */
export function groupStatus(slug: string, onlyGroups: string[] | undefined, fields: readonly unknown[], doc: Doc): SectionStatus | null {
  if (onlyGroups?.length !== 1) return null
  const name = onlyGroups[0]
  const values = record(record(doc)[name])
  switch (`${slug}.${name}`) {
    case 'site-settings.features': {
      const count = Object.values(values).filter(isOn).length
      return count > 0 ? { label: `${count} on`, tone: 'on' } : { label: 'Off', tone: 'off' }
    }
    case 'seo-settings.indexing':
      return values.allowIndexing === false ? { label: 'Hidden from search engines', tone: 'off' } : { label: 'Open to search engines', tone: 'on' }
    case 'integrations.google': {
      const count = [values.ga4Enabled, values.gtmEnabled].filter(isOn).length
      return count > 0 ? { label: `${count} on`, tone: 'on' } : { label: 'Off', tone: 'off' }
    }
  }
  const group = (fields as FieldLike[]).find((field) => field.type === 'group' && field.name === name)
  const field = enabledSwitch(group?.fields)
  if (!field) return null
  // A switch that was never saved acts as its default.
  return onOff(isOn(values.enabled ?? field.defaultValue))
}

/** The chip for a link card, from the globals it relates to. `docs` holds the loaded globals by slug. */
export function linkStatus(label: string, docs: Record<string, Doc>): SectionStatus | null {
  switch (label) {
    case 'Cookie consent':
      return docs.integrations ? onOff(isOn(record(record(docs.integrations).consent).enabled)) : null
    case 'Tracking connections':
      return docs.integrations ? globalStatus('integrations', docs.integrations) : null
    case 'API keys':
      return docs['security-settings'] ? onOff(isOn(docs['security-settings'].apiKeysEnabled)) : null
    case 'Sign in as customer':
      return docs['security-settings'] ? onOff(isOn(docs['security-settings'].impersonationEnabled)) : null
    case 'Organizations':
      return docs['security-settings'] ? onOff(isOn(docs['security-settings'].organizationsEnabled)) : null
    case 'Password groups':
      return docs['security-settings'] ? onOff(isOn(docs['security-settings'].passwordGroupsEnabled)) : null
    case 'Abandoned cart emails':
      return docs['shop-settings'] ? onOff(isOn(record(docs['shop-settings'].abandonedCart).enabled)) : null
    default:
      return null
  }
}

/** Links whose chip needs a global that the page may not load otherwise. */
export const LINK_STATUS_GLOBALS: Record<string, string> = {
  'Cookie consent': 'integrations',
  'Tracking connections': 'integrations',
  'API keys': 'security-settings',
  'Sign in as customer': 'security-settings',
  'Organizations': 'security-settings',
  'Password groups': 'security-settings',
  'Abandoned cart emails': 'shop-settings',
}
