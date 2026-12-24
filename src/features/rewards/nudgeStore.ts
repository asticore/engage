/**
 * Each person's choice for the weekly note and the week it was last sent, in `eg_engage_meta`: `nudge_choice:<user id>`
 * and `nudge_sent:<user id>`. Both are deleted by a privacy erasure (features/privacy/erase.ts).
 */

import { getMeta, setMeta } from '@/features/updates/state'

import { NUDGE_CHOICES, type NudgeChoice } from './nudge'

const choiceKey = (userId: number): string => `nudge_choice:${userId}`
const sentKey = (userId: number): string => `nudge_sent:${userId}`

const cleanChoice = (value: unknown): NudgeChoice => NUDGE_CHOICES.find((choice) => choice === value) ?? 'email'

export const readNudgeChoice = async (db: D1Database, userId: number): Promise<NudgeChoice> => cleanChoice(await getMeta(db, choiceKey(userId)))
export const saveNudgeChoice = (db: D1Database, userId: number, choice: NudgeChoice): Promise<void> => setMeta(db, choiceKey(userId), choice)

export type NudgePerson = { id: number; choice: NudgeChoice }

/** People with one of these roles who want the note and have not had it in the week that starts on `week`. */
export async function peopleToNudge(db: D1Database, roles: string[], week: string, limit: number): Promise<NudgePerson[]> {
  const { results } = await db
    .prepare(
      `SELECT u.id AS id, c.value AS choice FROM eg_users u
       LEFT JOIN eg_engage_meta c ON c.key = 'nudge_choice:' || u.id
       LEFT JOIN eg_engage_meta s ON s.key = 'nudge_sent:' || u.id
       WHERE (EXISTS (SELECT 1 FROM eg_users_roles r WHERE r.parent_id = u.id AND r.value IN (SELECT value FROM json_each(?1)))
          OR EXISTS (SELECT 1 FROM eg_roles cr WHERE cr.id = u.custom_role_id AND cr.slug IN (SELECT value FROM json_each(?1))))
         AND COALESCE(c.value, 'email') <> 'off' AND COALESCE(s.value, '') < ?2
       ORDER BY u.id LIMIT ?3`,
    )
    .bind(JSON.stringify(roles), week, limit)
    .all<{ id: number; choice: string | null }>()
  return (results ?? []).map((row) => ({ id: Number(row.id), choice: cleanChoice(row.choice) }))
}

/**
 * Takes this week's one note for a person. False when it was already taken, so two runs at once cannot both send.
 * Taken before sending: a failed send is skipped, never repeated.
 */
export async function claimNudge(db: D1Database, userId: number, week: string): Promise<boolean> {
  const row = await db
    .prepare('INSERT INTO eg_engage_meta (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value WHERE value < excluded.value RETURNING key')
    .bind(sentKey(userId), week)
    .first()
  return row !== null
}

export async function hasPushDevice(db: D1Database, userId: number): Promise<boolean> {
  return (await db.prepare('SELECT 1 AS x FROM eg_push_subscriptions WHERE user_id = ?1 LIMIT 1').bind(userId).first().catch((): null => null)) !== null
}
