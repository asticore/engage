// @vitest-environment node
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'

import { formatMinutes, parseEstimates } from '@/features/timeSaved/model'
import { minutesSavedThisMonth, recordSaved, saveEstimates } from '@/features/timeSaved/store'

function database() {
  const db = new DatabaseSync(':memory:')
  db.exec('CREATE TABLE eg_engage_meta (key TEXT PRIMARY KEY, value TEXT)')
  return { prepare: (sql: string) => ({ bind: (...args: unknown[]) => ({ all: async <T>() => ({ results: db.prepare(sql).all(...(args as never[])) as T[] }) }) }) }
}

describe('time saved', () => {
  it('adds up this month only, and re-works it when an estimate changes', async () => {
    const d1 = database()
    const now = new Date('2026-12-10T12:00:00Z')
    await recordSaved(d1, 'email', 1, new Date('2026-11-30T12:00:00Z'))
    await recordSaved(d1, 'email', 1, now)
    await recordSaved(d1, 'email', 1, now)
    await recordSaved(d1, 'page', 3, now)
    expect(await minutesSavedThisMonth(d1, now)).toBe(34)
    await saveEstimates(d1, { email: 5, page: -1 })
    expect(await minutesSavedThisMonth(d1, now)).toBe(40)
  })
  it('keeps defaults for bad input and formats hours', () => {
    expect(parseEstimates({ email: 'x', alt_text: 700 })).toMatchObject({ email: 2, alt_text: 1 })
    expect(formatMinutes(400)).toBe('6 h 40 min')
    expect(formatMinutes(120)).toBe('2 h')
    expect(formatMinutes(0)).toBe('0 min')
  })
})
