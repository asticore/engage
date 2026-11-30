import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

/**
 * Task 31 (12b): a paid booking is an order. The booking keeps the id of the order made for it (order_id), so refunds and
 * the balance payment can update that order. Idempotent. Down is a no-op.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  const have = new Set(((await db.all(sql.raw('PRAGMA table_info(`eg_bookings`)'))) as { name: string }[]).map((r) => r.name))
  if (have.size === 0 || have.has('order_id')) return
  await db.run(sql.raw('ALTER TABLE `eg_bookings` ADD COLUMN `order_id` integer'))
}

export async function down(_args?: MigrateDownArgs): Promise<void> {
  // The column stays on rollback.
}
