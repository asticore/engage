import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

// One-time setup wizard (see src/features/setup/wizard.ts). One row per setup run:
//   scope 'install' = the first-install wizard (locked once complete),
//   scope = a site host = the add-another-website flow.
// `state` holds the answers as JSON, `status` is 'open' or 'complete'.
// Mirror: src/cms/db/schema/siteSetup.ts. Idempotent. Down is a no-op.
// An install that already exists is never sent through the wizard: a 'complete' install row with
// reason existing-install is written when Site Settings already has a row.

export const SITE_SETUP_TABLE = `CREATE TABLE IF NOT EXISTS \`eg_site_setup\` (
  \`id\` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  \`scope\` text NOT NULL,
  \`status\` text DEFAULT 'open' NOT NULL,
  \`state\` text,
  \`created_at\` text NOT NULL,
  \`updated_at\` text NOT NULL,
  \`completed_at\` text
)`

export async function up({ db, engine }: MigrateUpArgs): Promise<void> {
  await db.run(sql.raw(SITE_SETUP_TABLE))
  await db.run(sql.raw('CREATE UNIQUE INDEX IF NOT EXISTS `eg_site_setup_scope_idx` ON `eg_site_setup` (`scope`)'))
  const settings = (await db.all(
    sql`SELECT name FROM sqlite_master WHERE type='table' AND name='eg_site_settings'`,
  )) as unknown[]
  if (settings.length > 0) {
    const rows = (await db.all(sql`SELECT 1 AS x FROM \`eg_site_settings\` LIMIT 1`)) as unknown[]
    if (rows.length > 0) {
      const now = new Date().toISOString()
      const state = JSON.stringify({ reason: 'existing-install' })
      await db.run(
        sql`INSERT OR IGNORE INTO \`eg_site_setup\` (scope, status, state, created_at, updated_at, completed_at) VALUES ('install', 'complete', ${state}, ${now}, ${now}, ${now})`,
      )
    }
  }
  engine.logger.info('[migrate] Site setup table is in place (existing sites skip the wizard).')
}

export async function down({ engine }: MigrateDownArgs): Promise<void> {
  engine.logger.info('[migrate] Down is a no-op - the table is left in place.')
}
