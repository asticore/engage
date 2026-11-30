import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

/**
 * Task 31 (12a/12b): deposits on paid bookings. A booking type can ask for a percentage up front (deposit_percent, 0 is the whole price);
 * a booking records how much has been paid (paid_cents) and the online balance payment (balance_intent_id).
 * Bookings paid before this migration count as paid in full. Idempotent. Down is a no-op.
 */
const COLUMNS: Record<string, [string, string][]> = {
  eg_booking_types: [['deposit_percent', 'integer NOT NULL DEFAULT 0']],
  eg_bookings: [
    ['paid_cents', 'integer NOT NULL DEFAULT 0'],
    ['balance_intent_id', 'text'],
  ],
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const [table, cols] of Object.entries(COLUMNS)) {
    const have = new Set(((await db.all(sql.raw(`PRAGMA table_info(\`${table}\`)`))) as { name: string }[]).map((r) => r.name))
    if (have.size === 0) continue
    for (const [column, type] of cols) {
      if (have.has(column)) continue
      await db.run(sql.raw(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${type}`))
      if (table === 'eg_bookings' && column === 'paid_cents') await db.run(sql.raw('UPDATE `eg_bookings` SET `paid_cents` = `amount_cents` WHERE `payment_intent_id` IS NOT NULL'))
    }
  }
}

export async function down(_args?: MigrateDownArgs): Promise<void> {
  // The columns stay on rollback.
}
