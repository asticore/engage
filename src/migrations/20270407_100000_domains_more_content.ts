import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

// "Available on domains" (src/features/domains/field.ts) on events, FAQs, reusable sections and forms: one text column
// each, `available_domains`, and `version_available_domains` on the versioned copy of events. Idempotent: a column is
// added only when PRAGMA table_info says it is missing, and a table that is not there yet is skipped (its own migration
// creates it with the column already in the schema).

type Runner = MigrateUpArgs['db']

const TABLES: { table: string; column: string }[] = [
  { table: 'eg_events', column: 'available_domains' },
  { table: '_eg_events_v', column: 'version_available_domains' },
  { table: 'eg_faqs', column: 'available_domains' },
  { table: 'eg_reusable_sections', column: 'available_domains' },
  { table: 'eg_forms', column: 'available_domains' },
]

const columnsOf = async (db: Runner, table: string): Promise<Set<string>> =>
  new Set(((await db.all(sql.raw(`PRAGMA table_info(\`${table}\`)`))) as { name: string }[]).map((r) => r.name))

export async function up({ db, engine }: MigrateUpArgs): Promise<void> {
  // Per-domain email sender and reply-to on the domain registry rows (text, NULL = site wide).
  const domainColumns = await columnsOf(db, 'eg_domain_settings_domains')
  if (domainColumns.size > 0) {
    for (const column of ['sender_email', 'reply_to_email']) {
      if (!domainColumns.has(column)) await db.run(sql.raw(`ALTER TABLE \`eg_domain_settings_domains\` ADD COLUMN \`${column}\` text`))
    }
  }
  for (const { table, column } of TABLES) {
    const existing = await columnsOf(db, table)
    if (existing.size > 0 && !existing.has(column)) {
      await db.run(sql.raw(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` text`))
    }
  }
  engine.logger.info('[migrate] Domain availability columns for events, FAQs, reusable sections and forms are present.')
}

export async function down({ engine }: MigrateDownArgs): Promise<void> {
  engine.logger.info('[migrate] Down is a no-op - the available_domains columns are left in place.')
}
