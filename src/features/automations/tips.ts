/**
 * "Do this automatically?" (63o): counts a few jobs done by hand and, from the third time, offers the matching recipe.
 * Counts and dismissals live in `eg_engage_meta`, one row each per site, so there is no new table.
 */

import { RECIPES } from './recipes'
import { recipeStates } from './recipeState'
import { listAutomations, type D1 } from './store'

export const TIP_AFTER = 3

export const TIPS = {
  export: { recipe: 'content-report', text: 'You have exported data by hand a few times.' },
  shipped: { recipe: 'order-task', text: 'You have marked orders as shipped by hand a few times.' },
  resend: { recipe: 'order-thanks', text: 'You have sent the same kind of email by hand a few times.' },
} as const
export type TipKind = keyof typeof TIPS
export type Tip = { kind: TipKind; recipe: string; text: string; title: string }

const COUNT = 'tip_count:'
const OFF = 'tip_off:'

/** Counts one manual job. Never throws: a missed count is better than a failed export or save. */
export async function countManual(kind: TipKind, d1?: D1): Promise<void> {
  try {
    const db = d1 ?? ((await (await import('@/cms/db/connect')).resolveD1Binding()) as unknown as D1)
    await db.prepare('INSERT INTO eg_engage_meta (key, value) VALUES (?1, \'1\') ON CONFLICT (key) DO UPDATE SET value = CAST(value AS INTEGER) + 1').bind(COUNT + kind).run()
  } catch (error) {
    console.error('Could not count a manual job:', error)
  }
}

export async function dismissTip(d1: D1, kind: string): Promise<boolean> {
  if (!Object.hasOwn(TIPS, kind)) return false
  await d1.prepare("INSERT INTO eg_engage_meta (key, value) VALUES (?1, '1') ON CONFLICT (key) DO NOTHING").bind(OFF + kind).run()
  return true
}

/** At most one tip: the first kind done often enough, not dismissed, whose recipe is still off. */
export async function nextTip(engine: unknown, d1: D1): Promise<Tip | null> {
  const rows = (await d1.prepare('SELECT key, value FROM eg_engage_meta WHERE substr(key, 1, 4) = ?1').bind('tip_').all<{ key: string; value: string }>()).results
  const values = new Map(rows.map((r) => [r.key, Number(r.value)]))
  const due = (Object.keys(TIPS) as TipKind[]).filter((kind) => (values.get(COUNT + kind) ?? 0) >= TIP_AFTER && !values.has(OFF + kind))
  if (due.length === 0) return null
  const on = await recipeStates(engine, d1, await listAutomations(d1))
  const kind = due.find((k) => !on[TIPS[k].recipe])
  if (!kind) return null
  const { recipe, text } = TIPS[kind]
  return { kind, recipe, text, title: RECIPES.find((r) => r.key === recipe)?.title ?? recipe }
}
