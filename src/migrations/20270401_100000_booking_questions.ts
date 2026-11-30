import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

/**
 * Task 31 (12b phase 1): questions asked when booking (questions, one per line) and privacy mode (private_details hides the
 * type's name in emails, calendar feeds and webhooks) on booking types. Idempotent. Down is a no-op.
 */
const COLUMNS: [string, string][] = [
  ['questions', "text NOT NULL DEFAULT ''"],
  ['private_details', 'integer NOT NULL DEFAULT 0'],
]

export async function up({ db }: MigrateUpArgs): Promise<void> {
  const have = new Set(((await db.all(sql.raw('PRAGMA table_info(`eg_booking_types`)'))) as { name: string }[]).map((r) => r.name))
  if (have.size === 0) return
  for (const [column, type] of COLUMNS) {
    if (!have.has(column)) await db.run(sql.raw(`ALTER TABLE \`eg_booking_types\` ADD COLUMN \`${column}\` ${type}`))
  }
}

export async function down(_args?: MigrateDownArgs): Promise<void> {
  // The columns stay on rollback.
}
