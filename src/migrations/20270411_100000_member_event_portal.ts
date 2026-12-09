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

const EVENT_COLUMNS: Array<[string, string]> = [
  ['submission_status', 'text'],
  ['show_in_account', 'integer DEFAULT 1'],
  ['public_detail', "text DEFAULT 'full'"],
  ['submitted_by_id', 'numeric'],
  ['submitter_name', 'text'],
  ['contact_email', 'text'],
  ['contact_phone', 'text'],
]

/**
 * Member event portal: member-submitted events (columns on eg_events and its versions table, mirror: the
 * submission fields in src/collections/Events.ts) and the Members setting `account_events_only` that hides every
 * account page except Events (mirror: `accountEventsOnly` in src/globals/MemberSettings.ts (the Security table is at the 100 column limit)). Idempotent. Down is a no-op.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const [column, type] of EVENT_COLUMNS) {
    await addColumn(db, 'eg_events', column, type)
    await addColumn(db, '_eg_events_v', `version_${column}`, type)
  }
  await addColumn(db, 'eg_member_settings', 'account_events_only', 'integer DEFAULT 0')
}

export async function down(): Promise<void> {
  // SQLite cannot drop columns cheaply; left in place.
}
