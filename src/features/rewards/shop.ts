/** Buying and wearing in the rewards shop. The server holds the prices: the browser only sends an item id. */

import { PAUSE_ITEM, PAUSES_MAX, SHOP_ITEMS } from './catalogue'
import { changeInventory, type Inventory } from './inventory'
import { totalPoints, type RewardsD1 } from './store'

/** Null when the item is unknown, already owned, at its limit or costs more than is left to spend. */
export async function buyItem(db: D1Database, userId: number, itemId: string): Promise<Inventory | null> {
  const item = SHOP_ITEMS.find((i) => i.id === itemId)
  if (!item) return null
  const total = await totalPoints(db as unknown as RewardsD1, userId)
  return changeInventory(db, userId, (owned) => {
    if (total - owned.spent < item.price) return null
    const spent = owned.spent + item.price
    if (item.id === PAUSE_ITEM) return owned.pauses >= PAUSES_MAX ? null : { ...owned, spent, pauses: owned.pauses + 1 }
    return owned.unlocks.includes(item.id) ? null : { ...owned, spent, unlocks: [...owned.unlocks, item.id] }
  })
}

/** Puts on an owned theme or frame, or takes it off with an empty name. Null when it is not owned. */
export function wearItem(db: D1Database, userId: number, kind: 'theme' | 'frame', name: string): Promise<Inventory | null> {
  return changeInventory(db, userId, (owned) => (name === '' || owned.unlocks.includes(`${kind}:${name}`) ? { ...owned, [kind]: name } : null))
}
