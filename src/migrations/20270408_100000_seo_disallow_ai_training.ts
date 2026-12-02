import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

/**
 * Task 56: "Ask AI companies not to train on this site" switch on SEO settings (group `indexing`). Idempotent. Down is a no-op.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  const tables = (await db.all(sql`SELECT name FROM sqlite_master WHERE type='table' AND name='eg_seo_settings'`)) as { name: string }[]
  if (tables.length === 0) return
  const existing = (await db.all(sql.raw('PRAGMA table_info(`eg_seo_settings`)'))) as { name: string }[]
  if (!existing.some((c) => c.name === 'indexing_disallow_ai_training')) {
    await db.run(sql.raw('ALTER TABLE `eg_seo_settings` ADD COLUMN `indexing_disallow_ai_training` integer DEFAULT false'))
  }
}

export async function down(_args?: MigrateDownArgs): Promise<void> {
  // The column stays on rollback.
}
