import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

/** Task 32 (13a): dunning state on shop subscriptions. Four columns on `eg_product_subscriptions`, added only when missing. Down is a no-op. */
const COLUMNS: Array<[string, string]> = [
  ['dunning_started_at', 'text'],
  ['dunning_attempts', 'numeric DEFAULT 0'],
  ['dunning_next_at', 'text'],
  ['grace_ends_at', 'text'],
]

export async function up({ db }: MigrateUpArgs): Promise<void> {
  const have = new Set(((await db.all(sql.raw('PRAGMA table_info(`eg_product_subscriptions`)'))) as { name: string }[]).map((r) => r.name))
  if (have.size === 0) return
  for (const [column, ddl] of COLUMNS) {
    if (!have.has(column)) await db.run(sql.raw(`ALTER TABLE \`eg_product_subscriptions\` ADD COLUMN \`${column}\` ${ddl}`))
  }
}

export async function down(_args?: MigrateDownArgs): Promise<void> {
  // The columns stay on rollback.
}
