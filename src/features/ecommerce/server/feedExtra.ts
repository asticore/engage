import { getMeta, setMeta } from '@/features/updates/state'

import { parseCustomerSettings, type CustomerFeedSettings } from '../lib/feedCustomers'

/** Customer feed settings live in one row of the small key/value table, keyed by feed id. Server only. */
const KEY = 'product_feed_customers'
type Db = Parameters<typeof getMeta>[0]
type All = Record<string, CustomerFeedSettings>

export async function readCustomerFeeds(db: Db): Promise<All> {
  try {
    const raw = JSON.parse((await getMeta(db, KEY)) || '{}') as Record<string, unknown>
    return Object.fromEntries(Object.entries(raw).map(([id, value]) => [id, parseCustomerSettings(value)]))
  } catch {
    return {}
  }
}

/** Saves one feed's customer settings, or removes them when null. */
export async function writeCustomerFeed(db: Db, feedId: number, settings: CustomerFeedSettings | null): Promise<void> {
  const all = await readCustomerFeeds(db)
  if (settings) all[String(feedId)] = settings
  else delete all[String(feedId)]
  await setMeta(db, KEY, JSON.stringify(all))
}

type Engine = { find: (a: unknown) => Promise<{ docs: Array<Record<string, unknown>> }> }
export type FeedCustomer = { id: number; name: string; roles: string[] }

const toCustomer = (u: Record<string, unknown>): FeedCustomer => ({
  id: Number(u.id),
  name: String(u.displayName || u.username || String(u.email ?? '').split('@')[0] || `customer ${u.id}`),
  roles: Array.isArray(u.roles) ? u.roles.map(String) : [],
})

export async function findCustomers(engine: unknown, where: Record<string, unknown>, limit: number): Promise<FeedCustomer[]> {
  const found = await (engine as Engine).find({ collection: 'users', where, limit, depth: 0, overrideAccess: true })
  return found.docs.map(toCustomer)
}
