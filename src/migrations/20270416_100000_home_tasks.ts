import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

import { TASKBOARD_STATEMENTS } from './20270316_100000_taskboard'

/**
 * The homepage task list uses the taskboard tables, so they are core now: created on every install, whether the
 * Taskboard section is on or off. Adds `system_key` to boards (the homepage board is `home`) and `task_key`,
 * `kind`, `href` and `meta` to cards. The setup tasks are added by src/features/gettingStarted/homeTasks.ts, once
 * there is an admin to give them to. Idempotent. Down is a no-op.
 */
const COLUMNS: [table: string, column: string, definition: string][] = [
  ['eg_task_boards', 'system_key', 'text'],
  ['eg_task_cards', 'task_key', 'text'],
  ['eg_task_cards', 'kind', "text NOT NULL DEFAULT 'task'"],
  ['eg_task_cards', 'href', 'text'],
  ['eg_task_cards', 'meta', "text NOT NULL DEFAULT '{}'"],
]

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const statement of TASKBOARD_STATEMENTS) await db.run(sql.raw(statement))
  for (const [table, column, definition] of COLUMNS) {
    const existing = (await db.all(sql.raw(`PRAGMA table_info(\`${table}\`)`))) as { name: string }[]
    if (!existing.some((c) => c.name === column)) await db.run(sql.raw(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`))
  }
  // SQLite lets any number of rows have no key, so tasks people make are not limited.
  await db.run(sql.raw('CREATE UNIQUE INDEX IF NOT EXISTS `eg_task_boards_system_key_idx` ON `eg_task_boards` (`system_key`)'))
  await db.run(sql.raw('CREATE UNIQUE INDEX IF NOT EXISTS `eg_task_cards_task_key_idx` ON `eg_task_cards` (`task_key`)'))
}

export async function down(_args?: MigrateDownArgs): Promise<void> {
  // The columns stay on rollback.
}
