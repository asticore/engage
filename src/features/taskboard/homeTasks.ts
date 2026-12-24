import { DEFAULT_COLUMNS, HOME_BOARD_KEY, type Card, type CardKind, type Priority } from './logic'
import { getCard, logActivity, toCard, type D1 } from './store'

/**
 * The homepage task list. It is one board (`eg_task_boards.system_key = 'home'`) in the same tables as the
 * Taskboard section, and it exists on every install whether that section is on or off. A task is open until it
 * is in the board's last column. Seeded and system tasks carry a unique `task_key`, so adding one twice is safe.
 */

type Row = Record<string, unknown>
const all = async (d1: D1, sql: string, ...args: unknown[]): Promise<Row[]> => (await d1.prepare(sql).bind(...args).all<Row>()).results
const run = (d1: D1, sql: string, ...args: unknown[]) => d1.prepare(sql).bind(...args).run()

export type HomeColumns = { first: number; done: number }

/** The board's first column (new tasks) and last column (finished tasks). Null when it has fewer than two. */
export async function homeColumns(d1: D1, boardId: number): Promise<HomeColumns | null> {
  const ids = (await all(d1, 'SELECT id FROM eg_task_columns WHERE board_id = ?1 ORDER BY position, id', boardId)).map((r) => Number(r.id))
  return ids.length < 2 ? null : { first: ids[0], done: ids[ids.length - 1] }
}

async function homeBoardId(d1: D1): Promise<number | null> {
  const rows = await all(d1, 'SELECT id FROM eg_task_boards WHERE system_key = ?1', HOME_BOARD_KEY)
  return rows[0] ? Number(rows[0].id) : null
}

/** Finds the homepage board, or makes it with the default columns. Safe to run twice at once. */
export async function ensureHomeBoard(d1: D1, nowIso: string): Promise<{ boardId: number; columns: HomeColumns }> {
  let boardId = await homeBoardId(d1)
  if (boardId === null) {
    await run(d1, "INSERT OR IGNORE INTO eg_task_boards (name, member_ids, system_key, updated_at, created_at) VALUES ('Site tasks', '[]', ?1, ?2, ?2)", HOME_BOARD_KEY, nowIso)
    boardId = await homeBoardId(d1)
  }
  if (boardId === null) throw new Error('The homepage taskboard could not be created.')
  let columns = await homeColumns(d1, boardId)
  if (!columns) {
    for (let i = 0; i < DEFAULT_COLUMNS.length; i += 1) {
      await run(d1, 'INSERT INTO eg_task_columns (board_id, name, position) SELECT ?1, ?2, ?3 WHERE NOT EXISTS (SELECT 1 FROM eg_task_columns WHERE board_id = ?1 AND position = ?3)', boardId, DEFAULT_COLUMNS[i], i)
    }
    columns = await homeColumns(d1, boardId)
  }
  if (!columns) throw new Error('The homepage taskboard has no columns.')
  return { boardId, columns }
}

export type HomeTaskInput = {
  /** Unique. Adding a task with a key that is already used changes nothing. */
  key: string
  kind: CardKind
  title: string
  description?: string
  /** Admin path, relative to the admin root. */
  href?: string | null
  assigneeId: number | null
  priority?: Priority
  dueDate?: string | null
  meta?: Record<string, unknown>
  /** Who started it, for the "Started by me" filter. */
  createdBy?: number | null
  /** Add it already finished (a setup step the site has done). */
  done?: boolean
}

/** Adds a task to the homepage list and returns its id, or the id of the task that already has this key. */
export async function addHomeTask(d1: D1, task: HomeTaskInput, nowIso: string, board?: { boardId: number; columns: HomeColumns }): Promise<number> {
  const { boardId, columns } = board ?? (await ensureHomeBoard(d1, nowIso))
  const columnId = task.done ? columns.done : columns.first
  await run(
    d1,
    'INSERT OR IGNORE INTO eg_task_cards (board_id, column_id, title, description, assignee_id, due_date, priority, position, task_key, kind, href, meta, updated_at, created_at, created_by) VALUES (?1,?2,?3,?4,?5,?6,?7,(SELECT COALESCE(MAX(position), -1) + 1 FROM eg_task_cards WHERE column_id = ?2),?8,?9,?10,?11,?12,?12,?13)',
    boardId, columnId, task.title.slice(0, 200), (task.description ?? '').slice(0, 5000), task.assigneeId, task.dueDate ?? null, task.priority ?? 'normal', task.key, task.kind, task.href ?? null, JSON.stringify(task.meta ?? {}), nowIso, task.createdBy ?? null,
  )
  const card = await getTaskByKey(d1, task.key)
  if (!card) throw new Error('The task could not be added.')
  return card.id
}

export async function getTaskByKey(d1: D1, key: string): Promise<Card | null> {
  const rows = await all(d1, 'SELECT * FROM eg_task_cards WHERE task_key = ?1', key)
  return rows[0] ? toCard(rows[0]) : null
}

/** Finishes a homepage task or opens it again. Does not check who asks: the caller does. */
export async function setTaskDone(d1: D1, cardId: number, done: boolean, nowIso: string, userId: number | null = null): Promise<void> {
  const card = await getCard(d1, cardId)
  const columns = card ? await homeColumns(d1, card.boardId) : null
  if (!card || !columns || (card.columnId === columns.done) === done) return
  await run(d1, 'UPDATE eg_task_cards SET column_id = ?1, position = (SELECT COALESCE(MAX(position), -1) + 1 FROM eg_task_cards WHERE column_id = ?1), updated_at = ?2 WHERE id = ?3', done ? columns.done : columns.first, nowIso, cardId)
  await logActivity(d1, { boardId: card.boardId, cardId, userId, action: 'card.moved', detail: `${card.title}: ${done ? 'complete' : 'open again'}` }, nowIso)
}

/** Finishes every open task whose key starts with `keyPrefix`: one approval closes the card of each approver. */
export async function closeHomeTasksByPrefix(d1: D1, keyPrefix: string, nowIso: string, userId: number | null = null): Promise<void> {
  if (!keyPrefix) return
  const rows = await all(d1, 'SELECT id FROM eg_task_cards WHERE substr(task_key, 1, length(?1)) = ?1 AND archived_at IS NULL', keyPrefix)
  for (const row of rows) await setTaskDone(d1, Number(row.id), true, nowIso, userId)
}

export type HomeTask = Pick<Card, 'id' | 'title' | 'description' | 'assigneeId' | 'dueDate' | 'priority' | 'kind' | 'key' | 'href' | 'meta' | 'createdBy'> & { done: boolean }

/** Every task on the homepage board, put-away ones included so seeding knows about them. Null before the board exists. */
export async function readHomeCards(d1: D1): Promise<(HomeTask & { archived: boolean })[] | null> {
  const boardId = await homeBoardId(d1)
  if (boardId === null) return null
  const [columns, rows] = await Promise.all([homeColumns(d1, boardId), all(d1, 'SELECT * FROM eg_task_cards WHERE board_id = ?1 ORDER BY position, id', boardId)])
  return rows.map(toCard).map(({ id, title, description, assigneeId, dueDate, priority, kind, key, href, meta, createdBy, archived, columnId }) => ({ createdBy, id, title, description, assigneeId, dueDate, priority, kind, key, href, meta, archived, done: columnId === columns?.done }))
}

/** The admin the seeded tasks are given to: the first one the site had. */
export async function firstAdminId(d1: D1): Promise<number | null> {
  const rows = await all(d1, "SELECT MIN(parent_id) AS id FROM eg_users_roles WHERE value = 'admin'")
  return rows[0]?.id ? Number(rows[0].id) : null
}
