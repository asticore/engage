/** Which recipes are on. A flow recipe remembers its automation in `eg_engage_meta`; shop recipes are shop settings. */

import { RECIPES } from './recipes'
import { getAutomation, type Automation, type D1 } from './store'

const MARK = 'automation_recipe:'

type Engine = {
  findGlobal: (args: Record<string, unknown>) => Promise<Record<string, unknown>>
  updateGlobal: (args: Record<string, unknown>) => Promise<unknown>
}
const record = (value: unknown): Record<string, unknown> => (value && typeof value === 'object' ? (value as Record<string, unknown>) : {})
/** The settings group and switch behind each shop recipe. */
const SHOP: Record<string, [string, string]> = { 'abandoned-cart': ['abandonedCart', 'enabled'], 'back-in-stock': ['storefront', 'backInStock'] }

const metaValues = async (d1: D1): Promise<Map<string, number>> =>
  new Map((await d1.prepare('SELECT key, value FROM eg_engage_meta WHERE substr(key, 1, ?1) = ?2').bind(MARK.length, MARK).all<{ key: string; value: string }>()).results.map((r) => [r.key.slice(MARK.length), Number(r.value)]))

export async function recipeAutomation(d1: D1, key: string): Promise<Automation | null> {
  const id = (await metaValues(d1)).get(key)
  return id ? getAutomation(d1, id) : null
}

export async function markRecipe(d1: D1, key: string, id: number): Promise<void> {
  await d1.prepare('INSERT INTO eg_engage_meta (key, value) VALUES (?1, ?2) ON CONFLICT (key) DO UPDATE SET value = excluded.value').bind(MARK + key, String(id)).run()
}

const shopOn = (site: Record<string, unknown>): boolean => record(site.features).ecommerce === true

export async function recipeStates(engine: unknown, d1: D1, automations: readonly Automation[]): Promise<Record<string, boolean>> {
  const { findGlobal } = engine as Engine
  const marks = await metaValues(d1).catch((): Map<string, number> => new Map())
  const site = await findGlobal.call(engine, { slug: 'site-settings', depth: 0, overrideAccess: true })
  const shop = shopOn(site) ? await findGlobal.call(engine, { slug: 'shop-settings', depth: 0, overrideAccess: true }).catch((): Record<string, unknown> => ({})) : {}
  return Object.fromEntries(
    RECIPES.map((r) => {
      if (r.kind === 'flow') return [r.key, automations.some((a) => a.id === marks.get(r.key) && a.enabled)]
      const [group, field] = SHOP[r.key]
      return [r.key, record(shop[group])[field] === true]
    }),
  )
}

export async function setShopRecipe(engine: unknown, user: unknown, key: string, on: boolean): Promise<void> {
  const api = engine as Engine
  if (!shopOn(await api.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true }))) throw new Error('Turn on the shop first, under Settings > Features.')
  const [group, field] = SHOP[key]
  const current = await api.findGlobal({ slug: 'shop-settings', depth: 0, overrideAccess: true })
  await api.updateGlobal({ slug: 'shop-settings', data: { [group]: { ...record(current[group]), [field]: on } }, user })
}
