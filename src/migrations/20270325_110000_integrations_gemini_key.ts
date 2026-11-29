import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

// Google (Gemini) AI key for the setup wizard: `gemini_api_key` text column on `eg_integrations`.
// Mirror: the geminiApiKey field in src/globals/Integrations.ts. Idempotent. Down is a no-op.

export async function up({ db, engine }: MigrateUpArgs): Promise<void> {
  const tables = (await db.all(sql`SELECT name FROM sqlite_master WHERE type='table' AND name='eg_integrations'`)) as unknown[]
  if (tables.length > 0) {
    const cols = ((await db.all(sql.raw('PRAGMA table_info(`eg_integrations`)'))) as { name: string }[]).map((c) => c.name)
    if (!cols.includes('gemini_api_key')) await db.run(sql.raw('ALTER TABLE `eg_integrations` ADD COLUMN `gemini_api_key` text'))
  }
  engine.logger.info('[migrate] Gemini API key column is in place.')
}

export async function down({ engine }: MigrateDownArgs): Promise<void> {
  engine.logger.info('[migrate] Down is a no-op - the column is left in place.')
}
