/**
 * Customer feeds: one custom feed with an address per chosen customer, priced for that customer. The address
 * carries a signature made from the feed's secret token, so one customer cannot work out another's address.
 * Pure (Web Crypto only).
 */

import type { FeedChannel } from './feedRecords'
import type { FeedMapField } from './feedMapping'

export const CUSTOMER_VARIABLE = '{customername}'
export const MAX_FEED_CUSTOMERS = 200

/** What each optional column holds when its template is left blank. */
export const FEED_MAP_DEFAULTS: Record<FeedMapField, string> = {
  title: 'Default: the product title (with the variation options).',
  description: 'Default: the short description, else the description, else the title.',
  brand: 'Default: the feed brand in Shop settings, else your business name.',
  gtin: 'Default: the barcode (GTIN) on the variation or product.',
  mpn: 'Default: the SKU.',
  condition: 'Default: the feed condition in Shop settings, else new.',
  googleCategory: 'Default: the Google category in Shop settings, else empty.',
  productType: 'Default: the product category.',
  color: 'Default: the colour attribute of the variation.',
  size: 'Default: the size attribute of the variation.',
}

const slug = (text: string): string => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80)

/** The file name part of a customer's address: the pattern with `{customername}` filled in. */
export function addressSlug(pattern: string, customerName: string): string {
  const name = slug(customerName) || 'customer'
  const text = pattern.trim() || CUSTOMER_VARIABLE
  // A pattern without the variable still ends in the name, so two customers never share a file name by accident.
  return slug(text.includes(CUSTOMER_VARIABLE) ? text.split(CUSTOMER_VARIABLE).join(name) : `${text} ${name}`)
}

export async function customerSignature(token: string, customerId: number): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(token), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`customer:${customerId}`)))
  return Array.from(mac.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('')
}

export const feedExtension = (channel: FeedChannel): 'xml' | 'csv' => (channel === 'google' || channel === 'xml' ? 'xml' : 'csv')

export async function customerFeedPath(feed: { id: number; token: string; channel: FeedChannel }, customerId: number, fileSlug: string): Promise<string> {
  return `/feeds/customer/${feed.id}-${customerId}-${await customerSignature(feed.token, customerId)}/${fileSlug}.${feedExtension(feed.channel)}`
}

export function parseCustomerKey(key: string): { feedId: number; customerId: number; signature: string } | null {
  const m = /^(\d{1,9})-(\d{1,9})-([a-f0-9]{32})$/.exec(key)
  return m ? { feedId: Number(m[1]), customerId: Number(m[2]), signature: m[3] } : null
}

export type CustomerFeedSettings = { addressName: string; customerIds: number[] }

export function parseCustomerSettings(raw: unknown): CustomerFeedSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as { addressName?: unknown; customerIds?: unknown }
  const ids = Array.isArray(r.customerIds) ? r.customerIds.map(Number).filter((n) => Number.isInteger(n) && n > 0) : []
  return {
    addressName: (typeof r.addressName === 'string' && r.addressName.trim() ? r.addressName.trim() : CUSTOMER_VARIABLE).slice(0, 120),
    customerIds: [...new Set(ids)].slice(0, MAX_FEED_CUSTOMERS),
  }
}
