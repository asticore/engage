import { MigrateUpArgs, sql } from '@/engine/db'

/**
 * Members settings "Tiers that can submit events" and "Extra account menu links" (mirror: `submitEventsTiers` and
 * `accountMenuLinks` in src/globals/MemberSettings.ts). Both empty by default, so existing sites do not change. Idempotent. Down is a no-op.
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
  if (!have.has('submit_events_tiers')) await db.run(sql.raw('ALTER TABLE `eg_member_settings` ADD COLUMN `submit_events_tiers` text'))
  if (!have.has('account_menu_links')) await db.run(sql.raw('ALTER TABLE `eg_member_settings` ADD COLUMN `account_menu_links` text'))
}

export async function down(): Promise<void> {
  // Left in place.
}
