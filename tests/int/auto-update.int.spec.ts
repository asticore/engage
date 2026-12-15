import { describe, expect, it, vi } from 'vitest'

import { decideAutoUpdate, DEFAULT_AUTO, parseAutoSettings, runAutoUpdate, type Latest } from '@/features/updates/autoUpdate'

const now = new Date('2026-12-15T12:00:00Z')
const latest = (over: Partial<Latest> = {}): Latest => ({ version: '1.6.0', tag: 'v1.6.0', publishedAt: '2026-12-01T00:00:00Z', destructive: false, requiresMigration: false, ...over })
const base = { settings: DEFAULT_AUTO, lean: true, current: '1.5.12', pinned: null as string | null, latest: latest(), now }

describe('parseAutoSettings', () => {
  it('is on, 3 days, small only by default', () => {
    expect(parseAutoSettings({})).toEqual({ enabled: true, delayDays: 3, onlySmall: true })
  })
  it('reads saved values and ignores nonsense', () => {
    expect(parseAutoSettings({ enabled: 'off', delay: '7', small: 'off' })).toEqual({ enabled: false, delayDays: 7, onlySmall: false })
    expect(parseAutoSettings({ delay: '999' }).delayDays).toBe(3)
    expect(parseAutoSettings({ delay: 'abc' }).delayDays).toBe(3)
  })
})

describe('decideAutoUpdate', () => {
  it('applies an old enough published release', () => {
    expect(decideAutoUpdate(base)).toEqual({ apply: true, version: '1.6.0' })
  })
  it('never touches forks', () => {
    expect(decideAutoUpdate({ ...base, lean: false })).toEqual({ apply: false, reason: 'not-lean' })
  })
  it('respects the switch', () => {
    expect(decideAutoUpdate({ ...base, settings: { ...DEFAULT_AUTO, enabled: false } })).toEqual({ apply: false, reason: 'off' })
  })
  it('waits the delay days', () => {
    expect(decideAutoUpdate({ ...base, latest: latest({ publishedAt: '2026-12-14T00:00:00Z' }) })).toEqual({ apply: false, reason: 'waiting' })
    expect(decideAutoUpdate({ ...base, settings: { ...DEFAULT_AUTO, delayDays: 0 }, latest: latest({ publishedAt: '2026-12-14T00:00:00Z' }) })).toEqual({ apply: true, version: '1.6.0' })
  })
  it('skips unknown dates, current, and already pinned', () => {
    expect(decideAutoUpdate({ ...base, latest: latest({ publishedAt: null }) })).toEqual({ apply: false, reason: 'unknown-date' })
    expect(decideAutoUpdate({ ...base, current: '1.6.0' })).toEqual({ apply: false, reason: 'current' })
    expect(decideAutoUpdate({ ...base, pinned: '1.6.0' })).toEqual({ apply: false, reason: 'already-pinned' })
  })
  it('skips a major jump only when small updates only is on', () => {
    expect(decideAutoUpdate({ ...base, latest: latest({ version: '2.0.0' }) })).toEqual({ apply: false, reason: 'big-update' })
    expect(decideAutoUpdate({ ...base, settings: { ...DEFAULT_AUTO, onlySmall: false }, latest: latest({ version: '2.0.0' }) })).toEqual({ apply: true, version: '2.0.0' })
  })
  it('leaves data and table changes to a person', () => {
    expect(decideAutoUpdate({ ...base, latest: latest({ destructive: true }) })).toEqual({ apply: false, reason: 'destructive' })
    expect(decideAutoUpdate({ ...base, latest: latest({ requiresMigration: true }) })).toEqual({ apply: false, reason: 'needs-migration' })
  })
  it('does nothing without a release', () => {
    expect(decideAutoUpdate({ ...base, latest: null })).toEqual({ apply: false, reason: 'no-release' })
  })
})

function fakeDb(): D1Database {
  const store = new Map<string, string>()
  return {
    exec: async () => ({}),
    prepare: (sql: string) => ({
      bind: (...args: string[]) => ({
        first: async () => (sql.startsWith('SELECT') ? (store.has(args[0]) ? { value: store.get(args[0]) } : null) : null),
        run: async () => {
          store.set(args[0], args[1])
          return {}
        },
      }),
    }),
  } as unknown as D1Database
}

describe('runAutoUpdate', () => {
  const deps = (over: Record<string, unknown> = {}) => ({
    db: fakeDb(),
    lean: true,
    current: '1.5.12',
    source: 'asticore/engage',
    now,
    latest: async () => latest(),
    backup: vi.fn(async (): Promise<string | null> => null),
    pin: vi.fn(async () => ({ ok: true, message: 'ok' })),
    notify: vi.fn(async () => undefined),
    ...over,
  })

  it('backs up, pins, records and emails once', async () => {
    const d = deps()
    const run = await runAutoUpdate(d)
    expect(run.result?.status).toBe('updated')
    expect(d.backup).toHaveBeenCalledOnce()
    expect(d.pin).toHaveBeenCalledWith('1.6.0')
    expect(d.notify).toHaveBeenCalledOnce()
    // the next hour sees it already pinned
    const again = await runAutoUpdate({ ...d })
    expect(again.decision).toEqual({ apply: false, reason: 'already-pinned' })
    expect(d.pin).toHaveBeenCalledOnce()
  })
  it('changes nothing when the backup fails', async () => {
    const d = deps({ backup: vi.fn(async () => 'bucket full') })
    const run = await runAutoUpdate(d)
    expect(run.result?.status).toBe('failed')
    expect(d.pin).not.toHaveBeenCalled()
    expect(d.notify).not.toHaveBeenCalled()
  })
  it('tells admins once about a release that needs them', async () => {
    const d = deps({ latest: async () => latest({ requiresMigration: true }) })
    await runAutoUpdate(d)
    await runAutoUpdate(d)
    expect(d.pin).not.toHaveBeenCalled()
    expect(d.notify).toHaveBeenCalledOnce()
  })
  it('does nothing on a fork', async () => {
    const d = deps({ lean: false })
    const run = await runAutoUpdate(d)
    expect(run.decision).toEqual({ apply: false, reason: 'not-lean' })
    expect(d.pin).not.toHaveBeenCalled()
  })
})
