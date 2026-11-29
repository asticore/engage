import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

/**
 * Task 39 (comments): new settings and per-comment fields. Report count and edited time on each comment; on the settings row
 * the moderator email switch, Gravatar, sort order, paging, author emails, own edit and delete, a ban list and the items
 * with comments closed. The comment tables exist only once the Comments section has been switched on, so each step is
 * skipped when its table is not there yet. Idempotent. Down is a no-op.
 */
const COLUMNS: { table: string; name: string; ddl: string }[] = [
  { table: 'eg_comments', name: 'reported', ddl: 'integer NOT NULL DEFAULT 0' },
  { table: 'eg_comments', name: 'edited_at', ddl: 'text' },
  { table: 'eg_comments', name: 'page_path', ddl: "text NOT NULL DEFAULT ''" },
  { table: 'eg_comment_settings', name: 'moderator_email', ddl: 'integer NOT NULL DEFAULT 1' },
  { table: 'eg_comment_settings', name: 'gravatar', ddl: 'integer NOT NULL DEFAULT 0' },
  { table: 'eg_comment_settings', name: 'newest_first', ddl: 'integer NOT NULL DEFAULT 0' },
  { table: 'eg_comment_settings', name: 'per_page', ddl: 'integer NOT NULL DEFAULT 0' },
  { table: 'eg_comment_settings', name: 'notify_authors', ddl: 'integer NOT NULL DEFAULT 1' },
  { table: 'eg_comment_settings', name: 'allow_own_edit', ddl: 'integer NOT NULL DEFAULT 0' },
  { table: 'eg_comment_settings', name: 'banned', ddl: "text NOT NULL DEFAULT ''" },
  { table: 'eg_comment_settings', name: 'closed_items', ddl: "text NOT NULL DEFAULT ''" },
]

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const table of ['eg_comments', 'eg_comment_settings']) {
    const found = (await db.all(sql.raw(`SELECT name FROM sqlite_master WHERE type='table' AND name='${table}'`))) as { name: string }[]
    if (found.length === 0) continue
    const have = new Set(((await db.all(sql.raw(`PRAGMA table_info(\`${table}\`)`))) as { name: string }[]).map((c) => c.name))
    for (const col of COLUMNS.filter((c) => c.table === table && !have.has(c.name))) {
      await db.run(sql.raw(`ALTER TABLE \`${table}\` ADD COLUMN \`${col.name}\` ${col.ddl}`))
    }
  }
}

export async function down(_args?: MigrateDownArgs): Promise<void> {
  // The columns stay on rollback.
}
