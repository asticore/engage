import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

/** Task 57: the sign-up-by-email-domain rules. One small table. Idempotent. Down is a no-op. */
export const DOMAIN_SIGNUP_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS \`eg_domain_signup\` (
  \`id\` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  \`domain\` text NOT NULL,
  \`allow_subdomains\` integer NOT NULL DEFAULT 0,
  \`role\` text NOT NULL DEFAULT 'customer',
  \`tier_slug\` text NOT NULL DEFAULT '',
  \`require_approval\` integer NOT NULL DEFAULT 0,
  \`allow_free_mail\` integer NOT NULL DEFAULT 0,
  \`enabled\` integer NOT NULL DEFAULT 1,
  \`created_at\` text
)`,
  'CREATE UNIQUE INDEX IF NOT EXISTS `eg_domain_signup_domain_idx` ON `eg_domain_signup` (`domain`)',
]

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const statement of DOMAIN_SIGNUP_STATEMENTS) await db.run(sql.raw(statement))
}

export async function down(_args?: MigrateDownArgs): Promise<void> {
  // The table stays on rollback.
}
