import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

/**
 * Task 30 (11a): carton and pallet packaging per variation. Columns for the fields added to the variation row in
 * src/features/ecommerce/collections/productFields.ts. The variation table and its version copy use the same column names.
 * Idempotent; a missing table is skipped (the columns arrive with it). Down is a no-op.
 */
const COLS: [string, string][] = [
  ['units_per_carton', 'numeric'],
  ['cartons_per_pallet', 'numeric'],
  ['sell_in_multiples_of', "text DEFAULT 'inherit'"],
  ['round_up', 'integer DEFAULT false'],
  ['min_cartons', 'numeric'],
]
const TABLES = ['eg_products_variations', '_eg_products_v_version_variations']

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const table of TABLES) {
    const have = new Set(((await db.all(sql.raw(`PRAGMA table_info(\`${table}\`)`))) as { name: string }[]).map((r) => r.name))
    if (have.size === 0) continue
    for (const [column, type] of COLS) {
      if (!have.has(column)) await db.run(sql.raw(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${type}`))
    }
  }
}

export async function down(_args?: MigrateDownArgs): Promise<void> {
  // The columns stay on rollback.
}
