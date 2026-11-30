import { describe, expect, it } from 'vitest'
import { addBatch, BULK_HISTORY_MAX, markBatchUndone, parseHistory, type BulkBatch } from '@/features/bulkCreate/history'
import { isUntouched } from '@/features/bulkCreate/run'

const batch = (id: string, n = 1): BulkBatch => ({ id, at: '2026-01-01T00:00:00Z', collection: 'posts', by: 'a', items: Array.from({ length: n }, (_, i) => ({ id: i + 1, title: 't', slug: 's' })) })

describe('bulk create history', () => {
  it('puts the newest first and caps the list', () => {
    let h: BulkBatch[] = []
    for (let i = 0; i < BULK_HISTORY_MAX + 5; i++) h = addBatch(h, batch(`b${i}`))
    expect(h).toHaveLength(BULK_HISTORY_MAX)
    expect(h[0]?.id).toBe(`b${BULK_HISTORY_MAX + 4}`)
  })
  it('skips empty batches', () => {
    expect(addBatch([batch('a')], batch('b', 0)).map((b) => b.id)).toEqual(['a'])
  })
  it('marks a batch undone', () => {
    expect(markBatchUndone([batch('a'), batch('b')], 'b', 'now').map((b) => b.undoneAt)).toEqual([undefined, 'now'])
  })
  it('drops malformed stored data', () => {
    expect(parseHistory('nope')).toEqual([])
    expect(parseHistory([{ id: 1 }, null, batch('ok')]).map((b) => b.id)).toEqual(['ok'])
    expect(parseHistory(JSON.stringify([batch('x')]))).toHaveLength(1)
  })
  it('knows an untouched draft', () => {
    expect(isUntouched({ createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:01Z' })).toBe(true)
    expect(isUntouched({ createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-02T00:00:00Z' })).toBe(false)
    expect(isUntouched({})).toBe(false)
  })
})
