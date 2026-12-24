import type { DatabaseSync } from 'node:sqlite'

import { up as oldTables } from '@/migrations/20270418_100000_rewards_events'
import { up as move } from '@/migrations/20270419_100000_rewards_in_existing_tables'

/** What a migration needs from the engine, over an in-memory database. */
const runner = (raw: DatabaseSync) => {
  const text = (query: unknown): string => (query as { queryChunks: { value: string[] }[] }).queryChunks.map((c) => c.value.join('')).join('')
  return { db: { run: async (q: unknown) => raw.exec(text(q)), all: async (q: unknown) => raw.prepare(text(q)).all() } } as never
}

export const createOldRewardTables = (raw: DatabaseSync): Promise<void> => oldTables(runner(raw))
export const moveRewards = (raw: DatabaseSync): Promise<void> => move(runner(raw))

/** The audit log and a users table with `ids`, then the rewards columns, as the migrations leave them. */
export async function rewardsTables(raw: DatabaseSync, ids: number[] = [1, 2, 7]): Promise<void> {
  raw.exec(`CREATE TABLE eg_audit_log (id integer PRIMARY KEY NOT NULL, action text NOT NULL, actor_id numeric, actor_email text, collection_slug text, document_id text, ip text, user_agent text, detail text, updated_at text NOT NULL, created_at text NOT NULL)`)
  raw.exec('CREATE TABLE eg_users (id INTEGER PRIMARY KEY, email TEXT, display_name TEXT, custom_role_id INTEGER)')
  for (const id of ids) raw.prepare('INSERT INTO eg_users (id) VALUES (?)').run(id)
  await moveRewards(raw)
}
