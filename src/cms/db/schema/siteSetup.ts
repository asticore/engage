import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

/**
 * Drizzle mirror of `eg_site_setup` (hand-migrated: see src/migrations/20270325_100000_site_setup.ts).
 * Rows are read and written with bound statements by src/features/setup/wizardStore.ts.
 */
export const siteSetup = sqliteTable(
  'eg_site_setup',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    scope: text('scope').notNull(),
    status: text('status').notNull().default('open'),
    state: text('state'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    completedAt: text('completed_at'),
  },
  (table) => [uniqueIndex('eg_site_setup_scope_idx').on(table.scope)],
)
