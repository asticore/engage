import { describe, expect, it } from 'vitest'

import { RECIPES } from '@/features/automations/recipes'
import { countManual, dismissTip, nextTip, TIPS } from '@/features/automations/tips'
import type { D1 } from '@/features/automations/store'

/** The few statements the tips use, over a Map. */
function fake(): D1 {
  const meta = new Map<string, string>()
  return {
    prepare: (sql: string) => ({
      bind: (...args: unknown[]) => ({
        all: async <T>() => ({ results: (sql.includes('FROM eg_engage_meta') ? [...meta].filter(([k]) => k.startsWith(String(args.at(-1)))).map(([key, value]) => ({ key, value })) : []) as T[] }),
        run: async () => {
          const key = String(args[0])
          if (sql.includes('DO UPDATE SET value = CAST')) meta.set(key, String(Number(meta.get(key) ?? 0) + 1))
          else if (!meta.has(key)) meta.set(key, '1')
          return {}
        },
      }),
    }),
  }
}
const engine = { findGlobal: async () => ({ features: {} }) }

describe('automation tips', () => {
  it('names real recipes', () => {
    for (const tip of Object.values(TIPS)) expect(RECIPES.some((r) => r.key === tip.recipe)).toBe(true)
  })

  it('shows from the third time, one at a time, until dismissed', async () => {
    const d1 = fake()
    await countManual('export', d1)
    await countManual('export', d1)
    expect(await nextTip(engine, d1)).toBeNull()
    await countManual('export', d1)
    for (let i = 0; i < 3; i += 1) await countManual('resend', d1)
    expect((await nextTip(engine, d1))?.kind).toBe('export')
    expect(await dismissTip(d1, 'export')).toBe(true)
    expect((await nextTip(engine, d1))?.kind).toBe('resend')
    expect(await dismissTip(d1, 'nope')).toBe(false)
  })
})
