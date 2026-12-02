import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

/**
 * Task 50: `features_coedit` switch on Site Settings for the real-time co-editing section. Idempotent. Down is a no-op.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  const tables = (await db.all(sql`SELECT name FROM sqlite_master WHERE type='table' AND name='eg_site_settings'`)) as { name: string }[]
  if (tables.length === 0) return
  const existing = (await db.all(sql.raw('PRAGMA table_info(`eg_site_settings`)'))) as { name: string }[]
  if (!existing.some((c) => c.name === 'features_coedit')) {
    await db.run(sql.raw('ALTER TABLE `eg_site_settings` ADD COLUMN `features_coedit` integer DEFAULT false'))
  }
}

export async function down(_args?: MigrateDownArgs): Promise<void> {
  // The column stays on rollback.
}
