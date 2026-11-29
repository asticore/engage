/**
 * Service products: a simple or variable product that is sold without shipping and can state how long it takes.
 * It keeps every simple and variable product feature (price, options, tiers, add-ons, subscriptions). Pure.
 */
import type { UiStringKey } from '@/features/uiStrings/keys'

export type ServiceFields = { isService?: boolean | null; isVirtual?: boolean | null; virtual?: boolean | null; serviceDuration?: number | null; serviceStaff?: string | null }

export const isService = (p: ServiceFields | null | undefined): boolean => p?.isService === true

/** True when nothing is shipped for this product: a service, or a product marked as virtual. */
export const isNonShipping = (p: ServiceFields | null | undefined): boolean => isService(p) || p?.isVirtual === true || p?.virtual === true

/** "1 hour 30 minutes" from minutes, or '' when there is no usable duration. */
export type ServiceT = (key: UiStringKey, vars?: Record<string, string | number>) => string

export function durationText(minutes: unknown, t?: ServiceT): string {
  const n = typeof minutes === 'number' && Number.isFinite(minutes) ? Math.round(minutes) : 0
  if (n <= 0) return ''
  const h = Math.floor(n / 60)
  const m = n % 60
  const parts: string[] = []
  if (h > 0) parts.push(t ? t(h === 1 ? 'store.duration.hour' : 'store.duration.hours', { n: h }) : `${h} ${h === 1 ? 'hour' : 'hours'}`)
  if (m > 0) parts.push(t ? t(m === 1 ? 'store.duration.minute' : 'store.duration.minutes', { n: m }) : `${m} ${m === 1 ? 'minute' : 'minutes'}`)
  return parts.join(' ')
}

/** The extra detail row shown on a service's product page, or null. */
export function serviceDetail(p: ServiceFields | null | undefined): { name: string; values: string[] } | null {
  if (!isService(p)) return null
  const text = durationText(p?.serviceDuration)
  return text ? { name: 'Duration', values: [text] } : null
}

/** Every extra detail row for a service's product page: how long it takes and who does it. */
export function serviceDetails(p: ServiceFields | null | undefined, t?: ServiceT): { name: string; values: string[] }[] {
  if (!isService(p)) return []
  const rows: { name: string; values: string[] }[] = []
  const duration = durationText(p?.serviceDuration, t)
  if (duration) rows.push({ name: t ? t('store.service.duration') : 'Duration', values: [duration] })
  const staff = typeof p?.serviceStaff === 'string' ? p.serviceStaff.trim() : ''
  if (staff) rows.push({ name: t ? t('store.service.with') : 'With', values: [staff] })
  return rows
}

/** The small label on a service's product card, for example "Service · 1 hour", or '' for a product. */
export function serviceBadge(p: ServiceFields | null | undefined, t?: ServiceT): string {
  if (!isService(p)) return ''
  const duration = durationText(p?.serviceDuration, t)
  if (t) return duration ? t('store.service.badgeWithDuration', { duration }) : t('store.service.badge')
  return duration ? `Service · ${duration}` : 'Service'
}
