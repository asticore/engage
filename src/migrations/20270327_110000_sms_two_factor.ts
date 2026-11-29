import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

type Runner = MigrateUpArgs['db']

/**
 * Task 36 (18f): SMS codes as a second step. A users column for the verified mobile number, and three
 * Members settings (smsCodes group; Integrations is near the D1 column cap) limits: a daily send cap, a per-number hourly limit and an optional
 * country allow list. The Twilio connection itself is the switch: with no connection, SMS stays off.
 *
 * Idempotent: a column is added only when PRAGMA table_info says it is missing, and a missing table is skipped.
 */

const columnNames = async (db: Runner, table: string): Promise<Set<string>> => {
  const rows = (await db.all(sql.raw(`PRAGMA table_info(\`${table}\`)`))) as { name: string }[]
  return new Set(rows.map((row) => row.name))
}

const tableExists = async (db: Runner, table: string): Promise<boolean> =>
  ((await db.all(sql`SELECT name FROM sqlite_master WHERE type='table' AND name=${table}`)) as unknown[]).length > 0

export const SMS_TWO_FACTOR_COLUMNS: Array<[table: string, column: string, type: string]> = [
  ['eg_users', 'two_factor_phone', 'text'],
  ['eg_member_settings', 'sms_codes_daily_cap', 'integer DEFAULT 200'],
  ['eg_member_settings', 'sms_codes_per_number_limit', 'integer DEFAULT 5'],
  ['eg_member_settings', 'sms_codes_allowed_countries', 'text'],
]

export async function up({ db, engine }: MigrateUpArgs): Promise<void> {
  for (const [table, column, type] of SMS_TWO_FACTOR_COLUMNS) {
    if (!(await tableExists(db, table))) continue
    if ((await columnNames(db, table)).has(column)) continue
    await db.run(sql.raw(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${type}`))
  }
  engine.logger.info('[migrate] SMS two-step columns are in place.')
}

export async function down({ engine }: MigrateDownArgs): Promise<void> {
  engine.logger.info('[migrate] Down is a no-op - the SMS columns are left in place.')
}
