import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

/**
 * Task 31 (12b): a booking type can hold an unpaid booking for longer than the 30 minute default (hold_minutes, 30 to 1440).
 * Idempotent. Down is a no-op.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  const have = new Set(((await db.all(sql.raw('PRAGMA table_info(`eg_booking_types`)'))) as { name: string }[]).map((r) => r.name))
  if (have.size === 0 || have.has('hold_minutes')) return
  await db.run(sql.raw('ALTER TABLE `eg_booking_types` ADD COLUMN `hold_minutes` integer NOT NULL DEFAULT 30'))
}

export async function down(_args?: MigrateDownArgs): Promise<void> {
  // The column stays on rollback.
}
