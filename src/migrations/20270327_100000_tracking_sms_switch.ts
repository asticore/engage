import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

/** Task 32 (13b): the switch for the out-for-delivery text on the Shop switches global. On by default, but nothing is sent unless the site has a Twilio connection. Idempotent. Down is a no-op. */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  const have = new Set(((await db.all(sql.raw('PRAGMA table_info(`eg_shop_extra_settings`)'))) as { name: string }[]).map((r) => r.name))
  if (have.size > 0 && !have.has('tracking_sms')) await db.run(sql.raw('ALTER TABLE `eg_shop_extra_settings` ADD COLUMN `tracking_sms` integer DEFAULT true'))
}

export async function down(_args?: MigrateDownArgs): Promise<void> {
  // The column stays on rollback.
}
