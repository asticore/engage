import { MigrateUpArgs, sql } from '@/engine/db'

/**
 * Rewards: `eg_rewards_events` holds one row per user, action, item and day (the unique key is the once-a-day rule),
 * `eg_rewards_totals` the points total cached per user. Read and written by src/features/rewards/store.ts.
 * Idempotent. Down is a no-op.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql.raw('CREATE TABLE IF NOT EXISTS `eg_rewards_events` (`id` integer PRIMARY KEY NOT NULL, `user_id` integer NOT NULL, `action` text NOT NULL, `item_id` text NOT NULL, `points` integer DEFAULT 0 NOT NULL, `day` text NOT NULL, `created_at` text NOT NULL)'))
  await db.run(sql.raw('CREATE UNIQUE INDEX IF NOT EXISTS `eg_rewards_events_once_a_day_idx` ON `eg_rewards_events` (`user_id`, `day`, `item_id`, `action`)'))
  await db.run(sql.raw('CREATE TABLE IF NOT EXISTS `eg_rewards_totals` (`user_id` integer PRIMARY KEY NOT NULL, `points` integer DEFAULT 0 NOT NULL, `updated_at` text NOT NULL)'))
}

export async function down(): Promise<void> {
  // Left in place.
}
