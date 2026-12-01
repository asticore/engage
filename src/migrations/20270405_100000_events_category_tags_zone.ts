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
 * Task 15 (34c2): events get their own Category (select), Tags (array of names) and Time zone (select), the calendar
 * gets the websites allowed to frame its embed page (`calendar_embed_origins` on Site Settings), and booking people or
 * places can be shown on the public calendar (`is_public`). Idempotent. Down is a no-op.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await addColumn(db, 'eg_events', 'time_zone', 'text')
  await addColumn(db, 'eg_events', 'category', 'text')
  await addColumn(db, '_eg_events_v', 'version_time_zone', 'text')
  await addColumn(db, '_eg_events_v', 'version_category', 'text')

  if ((await columnsOf(db, 'eg_events')).size > 0) {
    await db.run(
      sql.raw(`CREATE TABLE IF NOT EXISTS \`eg_events_tags\` (
  \`_order\` integer NOT NULL,
  \`_parent_id\` integer NOT NULL,
  \`id\` text PRIMARY KEY NOT NULL,
  \`name\` text,
  FOREIGN KEY (\`_parent_id\`) REFERENCES \`eg_events\`(\`id\`) ON UPDATE no action ON DELETE cascade
)`),
    )
    await db.run(sql.raw('CREATE INDEX IF NOT EXISTS `eg_events_tags_order_idx` ON `eg_events_tags` (`_order`)'))
    await db.run(sql.raw('CREATE INDEX IF NOT EXISTS `eg_events_tags_parent_id_idx` ON `eg_events_tags` (`_parent_id`)'))
  }
  if ((await columnsOf(db, '_eg_events_v')).size > 0) {
    await db.run(
      sql.raw(`CREATE TABLE IF NOT EXISTS \`_eg_events_v_version_tags\` (
  \`_order\` integer NOT NULL,
  \`_parent_id\` integer NOT NULL,
  \`id\` integer PRIMARY KEY NOT NULL,
  \`name\` text,
  \`_uuid\` text,
  FOREIGN KEY (\`_parent_id\`) REFERENCES \`_eg_events_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
)`),
    )
    await db.run(sql.raw('CREATE INDEX IF NOT EXISTS `_eg_events_v_version_tags_order_idx` ON `_eg_events_v_version_tags` (`_order`)'))
    await db.run(sql.raw('CREATE INDEX IF NOT EXISTS `_eg_events_v_version_tags_parent_id_idx` ON `_eg_events_v_version_tags` (`_parent_id`)'))
  }

  await addColumn(db, 'eg_site_settings', 'calendar_embed_origins', 'text')
  // Created only when the Bookings section is on; skipped when the table is not there yet.
  await addColumn(db, 'eg_booking_resources', 'is_public', 'integer NOT NULL DEFAULT 0')
}

export async function down(): Promise<void> {
  // SQLite cannot drop columns cheaply; left in place.
}
