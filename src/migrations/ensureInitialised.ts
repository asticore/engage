/**
 * First-run bootstrap: makes a freshly deployed instance (for example one
 * created with the README's "Deploy to Cloudflare" button) set itself up.
 *
 * The button's build only ships the Worker; it never runs the schema
 * migrations or the starter-content seed. Without this, a brand-new D1 database
 * is empty and every page 500s with "no such table". On the first request that
 * reaches `getEngine()` we look at `eg_migrations`; if the table is missing or
 * empty the database is fresh (a migrated database with no users is also re-seeded), so we run the same sequence `/api/internal-migrate`
 * and `/api/internal-seed` run (both idempotent), once per isolate.
 *
 * Already-migrated databases (production) cost one small read per cold isolate.
 * Upgrades to an existing database still go through `/api/internal-migrate`
 * (`pnpm run deploy:migrate`); this only covers the empty-database case.
 *
 * Skipped during `next build` and under vitest, where there is no real database
 * to initialise.
 */
import { resolveD1Binding } from '@/cms/db/connect'
import { consoleLogger } from '@/localapi/logger'
import pkg from '../../package.json'
import { setAppliedVersion } from '@/features/updates/state'
import { runInternalMigrate } from '@/migrations/runInternalMigrate'
import { seedHomeAndTemplates } from '@/seed/seedHomeAndTemplates'
import { seedDefaultAdmin } from '@/features/security/defaultAdmin'
import type { Engine } from '@/localapi/engine'

async function tableExists(db: D1Database, name: string): Promise<boolean> {
  const table = await db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name=?`).bind(name).all()
  return table.results.length > 0
}

async function count(db: D1Database, table: string): Promise<number> {
  const row = await db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<{ n: number }>()
  return row?.n ?? 0
}

/**
 * One statement for the "is this site set up" check. Warm sites answer it in one round trip instead of six, which
 * matters on a cold instance where D1 is slow and other requests are waiting on it. Throws when a table is missing
 * (fresh database); callers then fall back to the step-by-step checks.
 */
async function setupCounts(db: D1Database): Promise<{ migrations: number; users: number; pages: number }> {
  const row = await db
    .prepare('SELECT (SELECT COUNT(*) FROM eg_migrations) AS migrations, (SELECT COUNT(*) FROM eg_users) AS users, (SELECT COUNT(*) FROM eg_pages) AS pages')
    .first<{ migrations: number; users: number; pages: number }>()
  return { migrations: row?.migrations ?? 0, users: row?.users ?? 0, pages: row?.pages ?? 0 }
}

/**
 * Reports a seed failure to the Error log (Worker logs are off on lean installs). Raw SQL, because the normal
 * logger goes through getEngine(), which waits on this very initialisation. Never throws.
 */
async function reportSeedError(db: D1Database, step: string, error: unknown): Promise<void> {
  try {
    if (!(await tableExists(db, 'eg_error_log'))) return
    const message = `${step} failed: ${error instanceof Error ? error.message : String(error)}`.slice(0, 2000)
    const stack = (error instanceof Error ? (error.stack ?? '') : '').slice(0, 4000)
    const now = new Date().toISOString()
    await db
      .prepare(`INSERT INTO eg_error_log (source, message, stack, path, user_agent, count, first_seen, last_seen, fingerprint, status) VALUES (?, ?, ?, '', '', 1, ?, ?, ?, 'open')`)
      .bind('first-run-seed', message, stack, now, now, `first-run-seed:${step}`)
      .run()
  } catch {
    // the console line from the caller is all we can do
  }
}

/**
 * A site needs seeding when it has no users or no pages at all: covers a fresh database and one whose first-run seed
 * died part way. The admin is seeded before the Home page, so a first request killed by the Worker's CPU or time limit
 * between the two leaves a user but no page; checking users alone then never finished the seed.
 */
async function needsSeed(db: D1Database): Promise<boolean> {
  if (!(await tableExists(db, 'eg_users'))) return true
  if ((await count(db, 'eg_users')) === 0) return true
  return (await tableExists(db, 'eg_pages')) && (await count(db, 'eg_pages')) === 0
}

/** The message and stack of any thrown value, for logs that show what failed (Worker logs may hold only a bare stack otherwise). */
const describe = (error: unknown): string => (error instanceof Error ? `${error.message}\n${(error.stack ?? '').slice(0, 1500)}` : String(error))

/** Runs work after the response is sent when the platform allows it, otherwise lets it run on its own. Never throws. */
async function inBackground(work: Promise<void>): Promise<void> {
  const guarded = work.catch((error: unknown) => consoleLogger.error(`Background first-run seed failed: ${describe(error)}`))
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    const { ctx } = await getCloudflareContext({ async: true })
    ctx.waitUntil(guarded)
  } catch {
    // Not inside a Worker request (tests, scripts): the promise already runs.
  }
}

async function seedAdmin(db: D1Database, engine: Engine): Promise<unknown> {
  try {
    await seedDefaultAdmin(engine)
    return null
  } catch (error) {
    consoleLogger.error(`First-run admin seed failed: ${describe(error)}`)
    await reportSeedError(db, 'seedDefaultAdmin', error)
    return error
  }
}

async function seedStarterContent(db: D1Database, engine: Engine): Promise<unknown> {
  try {
    await seedHomeAndTemplates(engine)
    return null
  } catch (error) {
    consoleLogger.error(`First-run starter content seed failed: ${describe(error)}`)
    await reportSeedError(db, 'seedHomeAndTemplates', error)
    return error
  }
}

/** The starter content seed retried in the background; at most one at a time and a few times per isolate, never holding a request. */
let backgroundSeeds = 0
let backgroundSeeding = false
const MAX_BACKGROUND_SEEDS = 3

/** Resolves true when the site is fully set up, false while the starter content is still being retried in the background. */
export async function initialise(engine: Engine): Promise<boolean> {
  const db = await resolveD1Binding()
  try {
    const counts = await setupCounts(db)
    if (counts.migrations > 0 && counts.users > 0 && counts.pages > 0) return true
  } catch {
    // A table is missing: fall through to the step-by-step checks below.
  }
  const migrated = (await tableExists(db, 'eg_migrations')) && (await count(db, 'eg_migrations')) > 0
  if (migrated && !(await needsSeed(db))) return true
  if (!migrated) {
    consoleLogger.info('Fresh database detected - running first-run migrations and seed.')
    const { errorCount } = await runInternalMigrate(db, consoleLogger)
    if (errorCount > 0) throw new Error(`First-run migration finished with ${errorCount} error(s).`)
    await setAppliedVersion(db, pkg.version)
  } else {
    consoleLogger.info('Migrated database has no users or pages - retrying first-run seed.')
  }
  // Admin first so sign-in works even if the heavier starter content fails. Both steps are idempotent.
  let failed = await seedAdmin(db, engine)
  if (migrated) {
    // A retry never holds the request: the page renders its blank fallback Home while the content seed runs after the response.
    if (!backgroundSeeding && backgroundSeeds < MAX_BACKGROUND_SEEDS) {
      backgroundSeeding = true
      backgroundSeeds += 1
      await inBackground(
        seedStarterContent(db, engine)
          .then((error) => {
            if (error) consoleLogger.error(`Background starter content seed failed: ${describe(error)}`)
          })
          .finally(() => {
            backgroundSeeding = false
          }),
      )
    }
  } else {
    failed ??= await seedStarterContent(db, engine)
  }
  if (failed) throw failed instanceof Error ? failed : new Error(String(failed))
  return !migrated
}

let inFlight = false
let ready = false

/** How long a request waits for another request's first-run setup to show up in the database. */
const WAIT_STEP_MS = 400
const WAIT_STEPS = 25

/**
 * Waits for the setup another request is doing by reading the database, never by awaiting that request's promise: a
 * promise created in one request and awaited in another is cross-request I/O, which the Workers runtime cancels as hung.
 */
async function waitForOtherSetup(): Promise<void> {
  const db = await resolveD1Binding()
  for (let step = 0; step < WAIT_STEPS; step++) {
    try {
      const counts = await setupCounts(db)
      if (counts.migrations > 0 && counts.users > 0) return
    } catch {
      // A table may not exist yet (or eg_pages is absent): use the step-by-step check, and keep waiting if it fails too.
      try {
        if ((await tableExists(db, 'eg_migrations')) && (await count(db, 'eg_migrations')) > 0 && (await tableExists(db, 'eg_users')) && (await count(db, 'eg_users')) > 0) return
      } catch {
        // keep waiting
      }
    }
    await new Promise((resolve) => setTimeout(resolve, WAIT_STEP_MS))
  }
}

export async function ensureInitialised(engine: Engine): Promise<void> {
  if (process.env.VITEST || process.env.NEXT_PHASE === 'phase-production-build') return
  if (ready) return
  if (inFlight) {
    await waitForOtherSetup()
    return
  }
  inFlight = true
  try {
    ready = await initialise(engine)
  } catch (error) {
    // Setup must never stop a page: the next request tries again.
    consoleLogger.error(`First-run initialisation failed: ${describe(error)}`)
  } finally {
    inFlight = false
  }
}
