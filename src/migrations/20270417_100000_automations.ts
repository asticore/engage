import { MigrateUpArgs, sql } from '@/engine/db'

/**
 * Automations (Settings > Automations): `eg_automations` holds each trigger and its steps, `eg_automation_runs` one row
 * per run. Read and written by src/features/automations/store.ts. Idempotent. Down is a no-op.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql.raw("CREATE TABLE IF NOT EXISTS `eg_automations` (`id` integer PRIMARY KEY NOT NULL, `name` text NOT NULL, `enabled` integer DEFAULT 1 NOT NULL, `trigger_json` text NOT NULL, `trigger_event` text, `steps_json` text NOT NULL, `next_run_at` text, `run_count` integer DEFAULT 0 NOT NULL, `failures` integer DEFAULT 0 NOT NULL, `created_by` integer, `updated_at` text NOT NULL, `created_at` text NOT NULL)"))
  await db.run(sql.raw('CREATE INDEX IF NOT EXISTS `eg_automations_next_run_idx` ON `eg_automations` (`next_run_at`)'))
  await db.run(sql.raw('CREATE INDEX IF NOT EXISTS `eg_automations_event_idx` ON `eg_automations` (`trigger_event`)'))
  await db.run(sql.raw("CREATE TABLE IF NOT EXISTS `eg_automation_runs` (`id` integer PRIMARY KEY NOT NULL, `automation_id` integer NOT NULL, `status` text DEFAULT 'queued' NOT NULL, `step` integer DEFAULT 0 NOT NULL, `context` text, `ref_key` text, `error` text, `attempts` integer DEFAULT 0 NOT NULL, `locked_until` text, `started_at` text NOT NULL, `updated_at` text NOT NULL, `finished_at` text)"))
  await db.run(sql.raw('CREATE INDEX IF NOT EXISTS `eg_automation_runs_status_idx` ON `eg_automation_runs` (`status`, `ref_key`)'))
  await db.run(sql.raw('CREATE INDEX IF NOT EXISTS `eg_automation_runs_automation_idx` ON `eg_automation_runs` (`automation_id`, `started_at`)'))
}

export async function down(): Promise<void> {
  // Left in place.
}
