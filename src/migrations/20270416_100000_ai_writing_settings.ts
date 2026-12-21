import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

type Runner = MigrateUpArgs['db']

/**
 * AI writing quality settings on the Integrations global: one text column holding words to avoid, shipped words to
 * allow, extra house rules and real writing samples in sections. One column, because D1 allows 100 per table and
 * this table is nearly full. Idempotent.
 */

const hasColumn = async (db: Runner, table: string, column: string): Promise<boolean> => {
  const rows = (await db.all(sql.raw(`PRAGMA table_info(\`${table}\`)`))) as { name: string }[]
  return rows.some((r) => r.name === column)
}

const addColumn = async (db: Runner, table: string, column: string, type: string): Promise<void> => {
  if (await hasColumn(db, table, column)) return
  try {
    await db.run(sql.raw(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${type}`))
  } catch (error) {
    // Two runs can race. The column is there once the other one finishes, so only a missing column is an error.
    if (!(await hasColumn(db, table, column))) throw error
  }
}

const tableExists = async (db: Runner, table: string): Promise<boolean> => {
  const rows = (await db.all(sql`SELECT name FROM sqlite_master WHERE type='table' AND name=${table}`)) as { name: string }[]
  return rows.length > 0
}

export async function up({ db, engine }: MigrateUpArgs): Promise<void> {
  if (await tableExists(db, 'eg_integrations')) {
    await addColumn(db, 'eg_integrations', 'ai_writing_rules', 'text')
  }
  engine.logger.info('[migrate] AI writing settings column is present.')
}

export async function down({ engine }: MigrateDownArgs): Promise<void> {
  engine.logger.info('[migrate] Down is a no-op - AI writing settings columns are left in place.')
}
