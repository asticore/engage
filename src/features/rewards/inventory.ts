/**
 * What a person owns and wears from the rewards shop and the reward chest, in `eg_engage_meta` under
 * `rewards_inventory:<user id>`. Points never go down: what was spent is counted here, and the balance is total minus spent.
 */

import { getMeta } from '@/features/updates/state'

import { PAUSE_ITEM } from './catalogue'

export const inventoryKey = (userId: number): string => `rewards_inventory:${userId}`

export type Inventory = {
  /** Item ids from catalogue.ts, and the chest's own ids such as `sticker:<name>` or `layout:<name>`. */
  unlocks: string[]
  /** Extra streak pause weeks not yet used. */
  pauses: number
  /** Weeks a bought pause has covered, newest last. */
  covered: string[]
  spent: number
  theme: string
  frame: string
}

export function parseInventory(value: string | null): Inventory {
  let v: Partial<Inventory> = {}
  try {
    v = (JSON.parse(value ?? '{}') ?? {}) as Partial<Inventory>
  } catch {
    // A damaged record reads as empty.
  }
  return {
    unlocks: Array.isArray(v.unlocks) ? v.unlocks.filter((i): i is string => typeof i === 'string') : [],
    pauses: Number(v.pauses) || 0,
    covered: Array.isArray(v.covered) ? v.covered.filter((w): w is string => typeof w === 'string') : [],
    spent: Number(v.spent) || 0,
    theme: typeof v.theme === 'string' ? v.theme : '',
    frame: typeof v.frame === 'string' ? v.frame : '',
  }
}

export const readInventory = async (db: D1Database, userId: number): Promise<Inventory> => parseInventory(await getMeta(db, inventoryKey(userId)))

/**
 * Changes the record, and tries again when another request wrote it in between. `change` returns null to leave it as it
 * is, which makes the result null.
 */
export async function changeInventory(db: D1Database, userId: number, change: (inventory: Inventory) => Inventory | null): Promise<Inventory | null> {
  const key = inventoryKey(userId)
  for (let attempt = 0; attempt < 5; attempt++) {
    const before = await getMeta(db, key)
    const next = change(parseInventory(before))
    if (!next) return null
    const after = JSON.stringify(next)
    const statement =
      before === null
        ? db.prepare('INSERT INTO eg_engage_meta (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO NOTHING').bind(key, after)
        : db.prepare('UPDATE eg_engage_meta SET value = ?2 WHERE key = ?1 AND value = ?3').bind(key, after, before)
    if ((await statement.run()).meta.changes) return next
  }
  throw new Error('The rewards record kept changing. Try again.')
}

/** Gives one unlock for free. False when it is already owned. */
export async function grantUnlock(db: D1Database, userId: number, id: string): Promise<boolean> {
  if (id === PAUSE_ITEM) throw new Error('Use addPause for a pause week.')
  return (await changeInventory(db, userId, (owned) => (owned.unlocks.includes(id) ? null : { ...owned, unlocks: [...owned.unlocks, id] }))) !== null
}

export async function addPause(db: D1Database, userId: number, n = 1): Promise<void> {
  await changeInventory(db, userId, (owned) => ({ ...owned, pauses: owned.pauses + n }))
}

/** Takes one bought pause week for each missed week. A week already covered is not taken twice. */
export async function spendPauses(db: D1Database, userId: number, weeks: string[]): Promise<void> {
  await changeInventory(db, userId, (owned) => {
    const fresh = weeks.filter((week) => !owned.covered.includes(week))
    return fresh.length ? { ...owned, pauses: Math.max(0, owned.pauses - fresh.length), covered: [...owned.covered, ...fresh].slice(-20) } : null
  })
}
