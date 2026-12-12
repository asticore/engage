import { MigrateUpArgs, sql } from '@/engine/db'

/**
 * Members settings "Allow registration" and "Allow password reset" (mirror: `allowRegistration` and
 * `allowPasswordReset` in src/globals/MemberSettings.ts). Both default to on, so existing sites do not change.
 * Idempotent. Down is a no-op.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  let have = new Set<string>()
  try {
    const rows = (await db.all(sql.raw('PRAGMA table_info(`eg_member_settings`)'))) as { name: string }[]
    have = new Set(rows.map((r) => r.name))
  } catch {
    return
  }
  if (have.size === 0) return
  for (const column of ['allow_registration', 'allow_password_reset']) {
    if (!have.has(column)) await db.run(sql.raw(`ALTER TABLE \`eg_member_settings\` ADD COLUMN \`${column}\` integer DEFAULT 1`))
  }
}

export async function down(): Promise<void> {
  // Left in place.
}
