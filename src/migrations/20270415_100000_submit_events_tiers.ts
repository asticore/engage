import { MigrateUpArgs, sql } from '@/engine/db'

/**
 * Members settings "Tiers that can submit events" (mirror: `submitEventsTiers` in src/globals/MemberSettings.ts). Empty
 * means every signed-in member, so existing sites do not change. Idempotent. Down is a no-op.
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
}

export async function down(): Promise<void> {
  // Left in place.
}
