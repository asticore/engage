import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

/**
 * Task 32 (13b): the switch for the out-for-delivery text, on the Integrations row (communications > sms). Off by default.
 * Idempotent: the column is added only when PRAGMA table_info says it is missing and the table is there.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  const have = new Set(((await db.all(sql.raw('PRAGMA table_info(`eg_integrations`)'))) as { name: string }[]).map((r) => r.name))
  if (have.size === 0) return
  if (!have.has('communications_sms_out_for_delivery_text')) await db.run(sql.raw('ALTER TABLE `eg_integrations` ADD COLUMN `communications_sms_out_for_delivery_text` integer DEFAULT 0'))
}

export async function down(_args?: MigrateDownArgs): Promise<void> {
  // The column stays on rollback.
}
