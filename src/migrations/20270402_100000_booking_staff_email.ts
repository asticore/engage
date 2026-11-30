import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

/**
 * Task 31 (12b phase 1): link a booking person or place to a staff login by email (staff_email). A signed-in staff member
 * with the bookings permission sees only the bookings of the resources linked to their email. Idempotent. Down is a no-op.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  const have = new Set(((await db.all(sql.raw('PRAGMA table_info(`eg_booking_resources`)'))) as { name: string }[]).map((r) => r.name))
  if (have.size === 0 || have.has('staff_email')) return
  await db.run(sql.raw("ALTER TABLE `eg_booking_resources` ADD COLUMN `staff_email` text NOT NULL DEFAULT ''"))
}

export async function down(_args?: MigrateDownArgs): Promise<void> {
  // The column stays on rollback.
}
