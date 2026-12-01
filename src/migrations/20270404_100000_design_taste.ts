import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

// Design assistant taste (Templates > Find a design): what the owner likes, kept as one JSON document in row id 1 so
// later suggestions fit their style. Written and read with raw SQL (src/features/designAssist/store.ts), so the table is
// not in the drizzle schema. Idempotent: CREATE ... IF NOT EXISTS.

const TABLE = 'CREATE TABLE IF NOT EXISTS `eg_design_taste` (`id` integer PRIMARY KEY NOT NULL, `data` text NOT NULL, `updated_at` text)'

export async function up({ db, engine }: MigrateUpArgs): Promise<void> {
  await db.run(sql.raw(TABLE))
  engine.logger.info('[migrate] eg_design_taste is present.')
}

export async function down({ engine }: MigrateDownArgs): Promise<void> {
  engine.logger.info('[migrate] Down is a no-op - eg_design_taste is left in place.')
}
