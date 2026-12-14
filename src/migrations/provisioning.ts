/**
 * Creates a feature's database tables on demand.
 *
 * A fresh install leaves the tables of features that are off out of the
 * database (see schema/deferredTables.ts). Switching the feature on calls
 * `provisionFeature`, which replays the same migration sequence that built the
 * rest of the schema with a filter that lets only this feature's statements
 * through, then records the feature as provisioned. Everything is idempotent
 * (`CREATE ... IF NOT EXISTS`, duplicate-column tolerant), so a failed or
 * repeated call is safe. Switching a feature off later removes nothing.
 */

import { FEATURES, type FeatureKey } from '@/features/registry'
import { FEATURES_WITH_TABLES } from '@/features/featureTables'
import type { EngineLogger } from '@/localapi/logger'

import { applyFeatureBaseline } from './baseline/applyBaseline'
import { runInternalMigrate } from './runInternalMigrate'
import { readFeatureTableStates, setFeatureState } from './schema/featureTablesState'

export type ProvisionResult = { ok: boolean; alreadyProvisioned: boolean; errors: string[] }

/** True when the feature owns tables and they have not been created yet. */
export async function isFeatureDeferred(db: D1Database, key: FeatureKey): Promise<boolean> {
  if (!FEATURES_WITH_TABLES.includes(key)) return false
  const states = await readFeatureTableStates(db)
  return states[key] === 'deferred'
}

export type ProvisionOptions = {
  /** Replay the migrations only, without creating the tables from the baseline first (how the baseline itself is generated). */
  replayOnly?: boolean
}

/**
 * Events (the ticket product) and Forms (the paid-form product) keep a foreign key to products, so their tables cannot be
 * written while the product tables do not exist: every create fails with "no such table: main.eg_products". The shop tables
 * are created with them (tables only; the Shop section stays off).
 */
export const FEATURE_TABLE_DEPENDENCIES: Partial<Record<FeatureKey, FeatureKey[]>> = { events: ['ecommerce'], forms: ['ecommerce'] }

/**
 * Features whose tables other always-on tables point at. Page versions keep a foreign key to FAQs, so on a site where FAQs were
 * never switched on, permanently deleting a page fails with "no such table: main.eg_faqs".
 */
const ALWAYS_NEEDED: FeatureKey[] = ['faq']

/** Features whose tables are needed by tables that already exist but were never created. */
export async function missingDependencyFeatures(db: D1Database): Promise<FeatureKey[]> {
  const states = await readFeatureTableStates(db)
  const missing: FeatureKey[] = ALWAYS_NEEDED.filter((key) => states[key] === 'deferred')
  if ((states.events !== 'deferred' || states.forms !== 'deferred') && states.ecommerce === 'deferred') missing.push('ecommerce')
  return missing
}

/** True when Events or Forms tables exist but the product tables they point at were never created (or pages lack the FAQ table). */
export async function eventsMissingProductTables(db: D1Database): Promise<boolean> {
  return (await missingDependencyFeatures(db)).length > 0
}

/** Creates the tables that existing tables point at but that were never created. */
export async function healEventProductTables(db: D1Database, logger: EngineLogger): Promise<ProvisionResult> {
  const missing = await missingDependencyFeatures(db)
  if (missing.length === 0) return { ok: true, alreadyProvisioned: true, errors: [] }
  for (const key of missing) {
    const result = await provisionFeature(db, logger, key)
    if (!result.ok) return result
  }
  return { ok: true, alreadyProvisioned: false, errors: [] }
}

export async function provisionFeature(db: D1Database, logger: EngineLogger, key: FeatureKey, options: ProvisionOptions = {}): Promise<ProvisionResult> {
  if (!(await isFeatureDeferred(db, key))) return { ok: true, alreadyProvisioned: true, errors: [] }

  for (const dependency of FEATURE_TABLE_DEPENDENCIES[key] ?? []) {
    const result = await provisionFeature(db, logger, dependency, options)
    if (!result.ok) return result
  }

  let fromBaseline = false
  try {
    if (!options.replayOnly) fromBaseline = (await applyFeatureBaseline(db, key)) > 0
  } catch (error) {
    return { ok: false, alreadyProvisioned: false, errors: [`Creating the ${key} tables failed: ${error instanceof Error ? error.message : String(error)}`] }
  }
  const run = await runInternalMigrate(db, logger, { onlyFeature: key, tablesFromBaseline: fromBaseline })
  if (run.errorCount > 0) {
    return { ok: false, alreadyProvisioned: false, errors: [`Creating the ${key} tables failed (${run.errorCount} error(s)); nothing was switched on.`] }
  }

  // Prove it: at least one declared base table must exist now.
  const feature = FEATURES.find((entry) => entry.key === key)
  const names = (feature?.tables ?? []).flatMap((base) => [`eg_${base}`, base])
  const marks = names.map(() => '?').join(',')
  const found = await db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name IN (${marks})`).bind(...names).all()
  if ((found.results?.length ?? 0) === 0) {
    return { ok: false, alreadyProvisioned: false, errors: [`The ${key} tables were not created.`] }
  }

  await setFeatureState(db, key, 'provisioned')
  return { ok: true, alreadyProvisioned: false, errors: [] }
}
