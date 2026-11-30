import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

/**
 * Task 30 (11i): a donation product can point at a monthly (subscription) donation product. One column for the
 * donationMonthlyProduct field in productFields.ts (donationFields); the version table gets it with a `version_`
 * prefix. Idempotent. Down is a no-op.
 */
const COLUMNS: Record<string, string> = {
  eg_products: 'donation_monthly_product_id',
  _eg_products_v: 'version_donation_monthly_product_id',
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const [table, column] of Object.entries(COLUMNS)) {
    const have = new Set(((await db.all(sql.raw(`PRAGMA table_info(\`${table}\`)`))) as { name: string }[]).map((r) => r.name))
    if (have.size === 0 || have.has(column)) continue
    await db.run(sql.raw(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` integer REFERENCES \`eg_products\`(\`id\`) ON DELETE set null`))
  }
}

export async function down(_args?: MigrateDownArgs): Promise<void> {
  // The columns stay on rollback.
}
