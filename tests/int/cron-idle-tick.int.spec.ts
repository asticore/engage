// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { runIdleTick } from '@/features/cron/idleTick'
import { CRON_JOBS } from '@/features/cron/registry'

const FIVE = CRON_JOBS.filter((j) => j.source === 'cron' && j.schedule === 'every 5 minutes').map((j) => j.name)
const NOW = new Date('2026-12-05T12:30:00Z')
const HOURLY = new Date('2026-12-05T13:02:00Z')

type Opts = { work?: string; disabled?: string[]; noBatch?: boolean; batchThrows?: boolean }

/** Fake D1: gate queries return `work` (a row) only when the SQL mentions that table; the disabled list is served for the job-state query. */
function fakeD1(opts: Opts = {}) {
  const writes: unknown[][] = []
  const db = {
    prepare(sql: string) {
      return {
        bind(...values: unknown[]) {
          return {
            sql,
            values,
            async first() {
              return opts.work && sql.includes(opts.work) ? { x: 1 } : null
            },
            async all() {
              return { results: (opts.disabled ?? []).map((job) => ({ job })) }
            },
          }
        },
        async all() {
          return { results: (opts.disabled ?? []).map((job) => ({ job })) }
        },
      }
    },
    ...(opts.noBatch
      ? {}
      : {
          async batch(statements: { values: unknown[] }[]) {
            if (opts.batchThrows) throw new Error('boom')
            for (const st of statements) writes.push(st.values)
          },
        }),
  }
  return { db, writes }
}

describe('runIdleTick', () => {
  it('records one finished row per five-minute job and returns true when everything is idle', async () => {
    const { db, writes } = fakeD1()
    expect(await runIdleTick(db, NOW)).toBe(true)
    expect(writes.map((w) => w[0]).sort()).toEqual([...FIVE].sort())
    expect(writes[0][1]).toBe(NOW.toISOString())
  })
  it('skips switched-off jobs but always writes the heartbeat', async () => {
    const { db, writes } = fakeD1({ disabled: ['gift-cards', 'schedules'] })
    expect(await runIdleTick(db, NOW)).toBe(true)
    const names = writes.map((w) => w[0])
    expect(names).not.toContain('gift-cards')
    expect(names).toContain('schedules')
  })
  it('falls through to the route when any gate has work, on the hourly tick, or without batch', async () => {
    for (const table of ['eg_gift_cards', 'eg_error_log', 'eg_pagespeed_queue']) {
      const { db, writes } = fakeD1({ work: table })
      expect(await runIdleTick(db, NOW)).toBe(false)
      expect(writes).toHaveLength(0)
    }
    expect(await runIdleTick(fakeD1().db, HOURLY)).toBe(false)
    expect(await runIdleTick(fakeD1({ noBatch: true }).db, NOW)).toBe(false)
    expect(await runIdleTick(null, NOW)).toBe(false)
  })
  it('falls through when the write fails', async () => {
    expect(await runIdleTick(fakeD1({ batchThrows: true }).db, NOW)).toBe(false)
  })
})

describe('Worker entry import weight', () => {
  // wrangler bundles cloudflare-worker.ts itself, so these files must not reach the engine or Next.js
  // (the 1.5.15 build failed on "Could not resolve @opentelemetry/api" when one did).
  const ALLOWED = new Set(['@/features/gcalSync/map', '@/features/errors/alertWindow', './gate', './jobState', './model', './registry', './idleTick'])
  it.each(['gate.ts', 'idleTick.ts', 'jobState.ts', 'model.ts', 'registry.ts'])('%s imports only light modules', async (file) => {
    const { readFileSync } = await import('node:fs')
    const { join } = await import('node:path')
    const text = readFileSync(join(process.cwd(), 'src/features/cron', file), 'utf8')
    const imports = [...text.matchAll(/^import\s+(type\s+)?[^\n]*?from\s+'([^']+)'/gm)].filter((m) => !m[1]).map((m) => m[2])
    for (const spec of imports) expect(ALLOWED.has(spec), `${file} imports ${spec}`).toBe(true)
  })
})
