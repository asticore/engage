import { MigrateUpArgs, sql } from '@/engine/db'

/**
 * Rewards without tables of their own. An award is a row in the audit log (`eg_audit_log`, action `reward.<action>`) with
 * `reward_day` and `reward_points` filled in; the partial unique index is the once-a-day rule. The cached total is
 * `eg_users.reward_points`. A site that already ran 20270418_100000_rewards_events has its awards, totals and the
 * "already celebrated" and goal marks moved over, and then the two tables go. Read and written by src/features/rewards/store.ts.
 * Idempotent. Down is a no-op.
 */
const COLUMNS: [table: string, column: string, definition: string][] = [
  ['eg_audit_log', 'reward_day', 'text'],
  ['eg_audit_log', 'reward_points', 'integer'],
  ['eg_users', 'reward_points', 'integer DEFAULT 0 NOT NULL'],
]

export async function up({ db }: MigrateUpArgs): Promise<void> {
  const exists = async (table: string): Promise<boolean> =>
    ((await db.all(sql.raw(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = '${table}'`))) as unknown[]).length > 0

  for (const [table, column, definition] of COLUMNS) {
    const existing = (await db.all(sql.raw(`PRAGMA table_info(\`${table}\`)`))) as { name: string }[]
    if (!existing.some((c) => c.name === column)) await db.run(sql.raw(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`))
  }
  await db.run(
    sql.raw('CREATE UNIQUE INDEX IF NOT EXISTS `eg_audit_log_reward_once_idx` ON `eg_audit_log` (`actor_id`, `reward_day`, `document_id`, `action`) WHERE `reward_points` IS NOT NULL'),
  )

  if (await exists('eg_rewards_events')) {
    await db.run(
      sql.raw(`INSERT OR IGNORE INTO eg_audit_log (action, actor_id, document_id, reward_day, reward_points, created_at, updated_at)
        SELECT 'reward.' || action, user_id, item_id, day, points, created_at, created_at FROM eg_rewards_events ORDER BY id`),
    )
    await db.run(
      sql.raw(`UPDATE eg_users SET reward_points = (SELECT COALESCE(SUM(a.reward_points), 0) FROM eg_audit_log a WHERE a.actor_id = eg_users.id AND a.reward_points IS NOT NULL)
        WHERE id IN (SELECT user_id FROM eg_rewards_events)`),
    )
    if (await exists('eg_engage_meta')) {
      // Both marks hold the id of an award, and ids are new in the audit log: the newest award celebrated, and the newest one before this week's goals.
      const moved = (userId: string, oldId: string): string => `(SELECT COALESCE(MAX(a.id), 0) FROM eg_rewards_events e
        JOIN eg_audit_log a ON a.actor_id = e.user_id AND a.reward_day = e.day AND a.document_id = e.item_id AND a.action = 'reward.' || e.action AND a.reward_points IS NOT NULL
        WHERE e.user_id = ${userId} AND e.id <= ${oldId})`
      await db.run(sql.raw(`UPDATE eg_engage_meta SET value = CAST(${moved('CAST(substr(eg_engage_meta.key, 14) AS INTEGER)', 'CAST(eg_engage_meta.value AS INTEGER)')} AS TEXT) WHERE key GLOB 'rewards_seen:*'`))
      await db.run(
        sql.raw(`UPDATE eg_engage_meta SET value = json_set(value, '$.after', ${moved('CAST(substr(eg_engage_meta.key, 15) AS INTEGER)', "json_extract(eg_engage_meta.value, '$.after')")})
          WHERE key GLOB 'rewards_goals:*' AND json_valid(value)`),
      )
    }
    await db.run(sql.raw('DROP TABLE eg_rewards_events'))
  }
  await db.run(sql.raw('DROP TABLE IF EXISTS eg_rewards_totals'))
}

export async function down(): Promise<void> {
  // Left in place.
}
