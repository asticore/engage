import { MigrateUpArgs, sql } from '@/engine/db'

type Runner = MigrateUpArgs['db']

const columnsOf = async (db: Runner, table: string): Promise<Set<string>> => {
  try {
    const rows = (await db.all(sql.raw(`PRAGMA table_info(\`${table}\`)`))) as { name: string }[]
    return new Set(rows.map((r) => r.name))
  } catch {
    return new Set()
  }
}

const addColumn = async (db: Runner, table: string, column: string, type: string): Promise<void> => {
  const have = await columnsOf(db, table)
  if (have.size === 0 || have.has(column)) return
  await db.run(sql.raw(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${type}`))
}

/**
 * Member portal round 2: `member_detail` on events (what a signed-in member sees of an event: full or limited; mirror:
 * `memberDetail` in src/collections/Events.ts) and the Members settings "Key documents" list (table
 * eg_member_settings_key_documents; mirror: `keyDocuments` in src/globals/MemberSettings.ts). Idempotent. Down is a no-op.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await addColumn(db, 'eg_events', 'member_detail', "text DEFAULT 'full'")
  await addColumn(db, '_eg_events_v', 'version_member_detail', "text DEFAULT 'full'")
  if ((await columnsOf(db, 'eg_member_settings')).size === 0) return
  await db.run(
    sql.raw(
      'CREATE TABLE IF NOT EXISTS `eg_member_settings_key_documents` ( `_order` integer NOT NULL, `_parent_id` integer NOT NULL, `id` text PRIMARY KEY NOT NULL, `title` text, `description` text, `file_id` integer, `url` text, FOREIGN KEY (`_parent_id`) REFERENCES `eg_member_settings`(`id`) ON UPDATE no action ON DELETE cascade, FOREIGN KEY (`file_id`) REFERENCES `eg_media`(`id`) ON UPDATE no action ON DELETE set null )',
    ),
  )
  await db.run(sql.raw('CREATE INDEX IF NOT EXISTS `eg_member_settings_key_documents_order_idx` ON `eg_member_settings_key_documents` (`_order`)'))
  await db.run(sql.raw('CREATE INDEX IF NOT EXISTS `eg_member_settings_key_documents_parent_id_idx` ON `eg_member_settings_key_documents` (`_parent_id`)'))
  await db.run(sql.raw('CREATE INDEX IF NOT EXISTS `eg_member_settings_key_documents_file_idx` ON `eg_member_settings_key_documents` (`file_id`)'))
}

export async function down(): Promise<void> {
  // Left in place.
}
