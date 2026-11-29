import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

/**
 * Task 32 (13b): the three tracking emails (out for delivery, delivered, delivery problem) become editable in Email templates
 * and the email designer. Wording and design columns on `eg_email_templates`, named as src/cms/db/schema/generate.ts names the
 * groups in src/globals/EmailTemplates.ts. Idempotent. Down is a no-op.
 */
export const TRACKING_EMAIL_KEYS = ['tracking_out_for_delivery', 'tracking_delivered', 'tracking_exception'] as const

export const TRACKING_EMAIL_COLUMNS: string[] = [...TRACKING_EMAIL_KEYS.flatMap((key) => [`${key}_subject`, `${key}_body`]), ...TRACKING_EMAIL_KEYS.map((key) => `${key}_design`)]

export async function up({ db }: MigrateUpArgs): Promise<void> {
  const have = new Set(((await db.all(sql.raw('PRAGMA table_info(`eg_email_templates`)'))) as { name: string }[]).map((r) => r.name))
  if (have.size === 0) return
  for (const column of TRACKING_EMAIL_COLUMNS) {
    if (!have.has(column)) await db.run(sql.raw(`ALTER TABLE \`eg_email_templates\` ADD COLUMN \`${column}\` text`))
  }
}

export async function down(_args?: MigrateDownArgs): Promise<void> {
  // The columns stay on rollback.
}
