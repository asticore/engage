import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

/**
 * Task 16 (35c): owner-edited email wording per language. One JSON text column on `eg_email_templates`, named as
 * src/cms/db/schema/generate.ts names the `languageWording` field of src/globals/EmailTemplates.ts. Idempotent: the
 * column is only added when PRAGMA table_info says it is missing and the table is there. Down is a no-op.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  const have = new Set(((await db.all(sql.raw('PRAGMA table_info(`eg_email_templates`)'))) as { name: string }[]).map((r) => r.name))
  if (have.size === 0) return
  if (!have.has('language_wording')) await db.run(sql.raw('ALTER TABLE `eg_email_templates` ADD COLUMN `language_wording` text'))
}

export async function down(_args?: MigrateDownArgs): Promise<void> {
  // The column stays on rollback.
}
