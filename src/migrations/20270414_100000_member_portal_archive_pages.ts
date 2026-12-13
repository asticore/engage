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

/**
 * Member portal round 3: a Group (`category`) on each Key document, plus the Old newsletters and Community businesses lists
 * on the Members settings (tables eg_member_settings_newsletters and eg_member_settings_businesses; mirror: `newsletters` and
 * `businesses` in src/globals/MemberSettings.ts). Idempotent. Down is a no-op.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  if ((await columnsOf(db, 'eg_member_settings')).size === 0) return
  const docs = await columnsOf(db, 'eg_member_settings_key_documents')
  if (docs.size > 0 && !docs.has('category')) await db.run(sql.raw('ALTER TABLE `eg_member_settings_key_documents` ADD COLUMN `category` text'))
  await db.run(
    sql.raw(
      'CREATE TABLE IF NOT EXISTS `eg_member_settings_newsletters` ( `_order` integer NOT NULL, `_parent_id` integer NOT NULL, `id` text PRIMARY KEY NOT NULL, `title` text, `issue_date` text, `description` text, `file_id` integer, `url` text, FOREIGN KEY (`_parent_id`) REFERENCES `eg_member_settings`(`id`) ON UPDATE no action ON DELETE cascade, FOREIGN KEY (`file_id`) REFERENCES `eg_media`(`id`) ON UPDATE no action ON DELETE set null )',
    ),
  )
  await db.run(sql.raw('CREATE INDEX IF NOT EXISTS `eg_member_settings_newsletters_order_idx` ON `eg_member_settings_newsletters` (`_order`)'))
  await db.run(sql.raw('CREATE INDEX IF NOT EXISTS `eg_member_settings_newsletters_parent_id_idx` ON `eg_member_settings_newsletters` (`_parent_id`)'))
  await db.run(sql.raw('CREATE INDEX IF NOT EXISTS `eg_member_settings_newsletters_file_idx` ON `eg_member_settings_newsletters` (`file_id`)'))
  await db.run(
    sql.raw(
      'CREATE TABLE IF NOT EXISTS `eg_member_settings_businesses` ( `_order` integer NOT NULL, `_parent_id` integer NOT NULL, `id` text PRIMARY KEY NOT NULL, `name` text, `category` text, `description` text, `website` text, `phone` text, `email` text, `address` text, FOREIGN KEY (`_parent_id`) REFERENCES `eg_member_settings`(`id`) ON UPDATE no action ON DELETE cascade )',
    ),
  )
  await db.run(sql.raw('CREATE INDEX IF NOT EXISTS `eg_member_settings_businesses_order_idx` ON `eg_member_settings_businesses` (`_order`)'))
  await db.run(sql.raw('CREATE INDEX IF NOT EXISTS `eg_member_settings_businesses_parent_id_idx` ON `eg_member_settings_businesses` (`_parent_id`)'))
}

export async function down(): Promise<void> {
  // Left in place.
}
