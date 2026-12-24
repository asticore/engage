// @vitest-environment node
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'

import type { MigrateUpArgs } from '@/engine/db'
import { detectDoneIds } from '@/features/gettingStarted/detect'
import { seedSetupTasks, tickDoneSteps, visibleHomeTasks } from '@/features/gettingStarted/homeTasks'
import { GETTING_STARTED_ITEMS, PATH_STAGES } from '@/features/gettingStarted/items'
import { buildPath } from '@/features/gettingStarted/path'
import { runAction, type Actor, type Deps } from '@/features/taskboard/actions'
import { addHomeTask, closeHomeTasksByPrefix, ensureHomeBoard, getTaskByKey, readHomeCards, setTaskDone } from '@/features/taskboard/homeTasks'
import { canAccessBoard } from '@/features/taskboard/logic'
import * as store from '@/features/taskboard/store'
import { SQLiteSyncDialect } from 'drizzle-orm/sqlite-core'
import { up } from '@/migrations/20270416_100000_home_tasks'

const NOW = '2027-04-16T10:00:00.000Z'
const admin: Actor = { id: 1, isAdmin: true, label: 'Ada' }
const editor: Actor = { id: 2, isAdmin: false, label: 'Ed' }

async function setup() {
  const raw = new DatabaseSync(':memory:')
  raw.exec('CREATE TABLE eg_users (id integer primary key, email text, display_name text); CREATE TABLE eg_users_roles (id integer primary key, parent_id integer, value text);')
  raw.exec("INSERT INTO eg_users VALUES (1,'admin@x.test','Ada'),(2,'ed@x.test','Ed'),(3,'cust@x.test',NULL); INSERT INTO eg_users_roles VALUES (1,1,'admin'),(2,2,'editor'),(3,3,'customer');")
  const dialect = new SQLiteSyncDialect()
  const text = (query: unknown): string => dialect.sqlToQuery(query as never).sql
  const db = { run: async (q: unknown) => raw.exec(text(q)), all: async (q: unknown) => raw.prepare(text(q)).all() }
  // Twice: the migration has to be safe to repeat.
  await up({ db } as unknown as MigrateUpArgs)
  await up({ db } as unknown as MigrateUpArgs)
  const d1: store.D1 = {
    prepare: (query) => ({
      bind: (...args) => ({
        all: async <T,>() => ({ results: raw.prepare(query).all(...(args as never[])) as T[] }),
        run: async () => ({ meta: { last_row_id: Number(raw.prepare(query).run(...(args as never[])).lastInsertRowid) } }),
      }),
    }),
  }
  const sent: string[] = []
  const deps: Deps = { d1, nowIso: NOW, siteName: async () => 'Site', textToHtml: (t) => t, sendEmail: async (a) => { sent.push(a.to) } }
  const seed = async (flags: Record<string, boolean> = {}, done: string[] = []) =>
    seedSetupTasks(d1, { flags, existingKeys: new Set(((await readHomeCards(d1)) ?? []).map((c) => c.key ?? '')), doneIds: async () => new Set(done), nowIso: NOW })
  return { raw, d1, deps, sent, seed }
}

describe('setup tasks on the homepage', () => {
  it('starts with the tasks given to the admin, and the privacy, header, footer and approval steps among them', async () => {
    const { d1, seed } = await setup()
    await seed()
    const cards = (await readHomeCards(d1))!
    expect(cards.every((c) => c.assigneeId === 1 && c.kind === 'setup' && !c.done && c.href)).toBe(true)
    expect(cards.map((c) => c.key)).toEqual(expect.arrayContaining(['setup:privacy-policy', 'setup:header', 'setup:footer', 'setup:first-approval']))
  })
  it('adds the shop tasks only once the shop is chosen, and never adds a task twice', async () => {
    const { d1, seed } = await setup()
    await seed()
    expect((await readHomeCards(d1))!.some((c) => c.key === 'setup:shop-details')).toBe(false)
    expect(await seed({ ecommerce: true })).toBe(GETTING_STARTED_ITEMS.filter((i) => i.feature === 'ecommerce').length)
    expect(await seed({ ecommerce: true })).toBe(0)
    // Two people opening the homepage at the same moment.
    await seedSetupTasks(d1, { flags: { ecommerce: true }, existingKeys: new Set(), doneIds: async () => new Set(), nowIso: NOW })
    const cards = (await readHomeCards(d1))!
    expect(cards).toHaveLength(GETTING_STARTED_ITEMS.filter((i) => !i.feature || i.feature === 'ecommerce').length)
    expect(visibleHomeTasks(cards, admin, {}).some((c) => c.key === 'setup:shop-details')).toBe(false)
  })
  it('adds a step the site has already done as complete', async () => {
    const { d1, seed } = await setup()
    await seed({}, ['seo-basics'])
    expect((await readHomeCards(d1))!.filter((c) => c.done).map((c) => c.key)).toEqual(['setup:seo-basics'])
  })
  it('does not bring back a setup task that was deleted on the board', async () => {
    const { d1, deps, seed } = await setup()
    await seed()
    const { boardId } = await ensureHomeBoard(d1, NOW)
    const card = (await getTaskByKey(d1, 'setup:redirects'))!
    expect((await runAction(deps, admin, { action: 'delete-card', boardId, cardId: card.id })).status).toBe(200)
    expect(await seed()).toBe(0)
    expect(visibleHomeTasks((await readHomeCards(d1))!, admin, {}).some((c) => c.id === card.id)).toBe(false)
  })
  it('reads finished steps from the settings, and does not count the templates every site starts with', () => {
    expect([...detectDoneIds({ siteName: 'Test' })]).toEqual([])
    expect([...detectDoneIds({ siteName: 'Test', logo: 4 })]).toEqual(['site-name-logo'])
    expect([...detectDoneIds({ headerSocials: [{ url: 'https://x.com' }], stripeEnabled: true, policyReviewed: true })].sort()).toEqual(['payments', 'privacy-policy', 'social-links'])
  })
})

describe('site path', () => {
  const all = { ecommerce: true, blog: true, forms: true, members: true, abTesting: true, backups: true }
  it('has five stages of 3 to 6 steps, listed in stage order', () => {
    const stages = GETTING_STARTED_ITEMS.map((i) => PATH_STAGES.indexOf(i.stage))
    expect(stages).toEqual([...stages].sort((a, b) => a - b))
    for (const key of PATH_STAGES) {
      const size = GETTING_STARTED_ITEMS.filter((i) => i.stage === key).length
      expect(size, key).toBeGreaterThanOrEqual(3)
      expect(size, key).toBeLessThanOrEqual(6)
    }
  })
  it('locks later stages until the earlier ones are finished, and keeps a finished stage open to see', async () => {
    const { d1, seed } = await setup()
    await seed(all)
    const state = async () => buildPath(visibleHomeTasks((await readHomeCards(d1))!, admin, all)).map((s) => [s.number, s.finished, s.locked])
    expect(await state()).toEqual([[1, false, false], [2, false, true], [3, false, true], [4, false, true], [5, false, true]])
    for (const item of GETTING_STARTED_ITEMS.filter((i) => i.stage === 'launch' || i.stage === 'sell')) await setTaskDone(d1, (await getTaskByKey(d1, `setup:${item.id}`))!.id, true, NOW)
    expect(await state()).toEqual([[1, true, false], [2, false, false], [3, true, false], [4, false, true], [5, false, true]])
  })
  it('ticks steps the site has since finished', async () => {
    const { d1, seed } = await setup()
    await seed()
    const facts = async () => detectDoneIds({ posts: 1, automationsOn: 3 })
    const cards = async () => (await readHomeCards(d1))!
    expect(await tickDoneSteps(d1, await cards(), facts, NOW)).toBe(1)
    expect((await getTaskByKey(d1, 'setup:automations'))).toBeTruthy()
    expect(await tickDoneSteps(d1, await cards(), facts, NOW)).toBe(0)
  })
})

describe('homepage task actions', () => {
  it('lets an admin give a task to staff, who then see it, finish it and open it again', async () => {
    const { d1, deps, sent, seed } = await setup()
    await seed()
    const id = (await getTaskByKey(d1, 'setup:header'))!.id
    expect((await runAction(deps, editor, { action: 'complete-task', cardId: id })).status).toBe(404)
    expect((await runAction(deps, admin, { action: 'assign-task', cardId: id, assigneeId: 3 })).status).toBe(400)
    expect((await runAction(deps, admin, { action: 'assign-task', cardId: id, assigneeId: '2' })).status).toBe(200)
    // Nothing changes until it is approved.
    expect((await getTaskByKey(d1, 'setup:header'))!.assigneeId).toBe(1)
    expect(sent).toEqual([])
    expect((await runAction(deps, editor, { action: 'approve-reassign', cardId: id })).status).toBe(404)
    expect((await runAction(deps, admin, { action: 'approve-reassign', cardId: id })).status).toBe(200)
    expect(sent).toEqual(['ed@x.test'])
    const mine = async () => visibleHomeTasks((await readHomeCards(d1))!, editor, {})
    expect((await mine()).map((c) => [c.key, c.done])).toEqual([['setup:header', false]])
    expect((await runAction(deps, editor, { action: 'complete-task', cardId: id })).status).toBe(200)
    expect((await mine())[0].done).toBe(true)
    expect((await runAction(deps, editor, { action: 'reopen-task', cardId: id })).status).toBe(200)
    expect((await mine())[0].done).toBe(false)
    expect((await runAction(deps, editor, { action: 'assign-task', cardId: id, assigneeId: 1 })).status).toBe(200)
    expect((await runAction(deps, editor, { action: 'approve-reassign', cardId: id })).status).toBe(403)
    expect((await runAction(deps, admin, { action: 'reject-reassign', cardId: id })).status).toBe(200)
    expect((await getTaskByKey(d1, 'setup:header'))!.assigneeId).toBe(2)
    expect((await runAction(deps, admin, { action: 'approve-reassign', cardId: id })).status).toBe(409)
  })
  it('keeps a task visible to whoever started it, and lets them approve a change of person', async () => {
    const { d1, deps } = await setup()
    const id = await addHomeTask(d1, { key: 'changes:x', kind: 'task', title: 'x', assigneeId: 1, createdBy: 2 }, NOW)
    expect(visibleHomeTasks((await readHomeCards(d1))!, editor, {}).map((c) => c.id)).toEqual([id])
    expect((await runAction(deps, editor, { action: 'complete-task', cardId: id })).status).toBe(403)
    expect((await runAction(deps, admin, { action: 'assign-task', cardId: id, assigneeId: 2 })).status).toBe(200)
    expect((await runAction(deps, editor, { action: 'approve-reassign', cardId: id })).status).toBe(200)
    expect((await store.getCard(d1, id))?.assigneeId).toBe(2)
  })
  it('only works on homepage tasks, not on cards of other boards', async () => {
    const { d1, deps } = await setup()
    const boardId = await store.createBoard(d1, 'Private', [1], 1, NOW)
    const [column] = (await store.boardData(d1, boardId)).columns
    const cardId = Number((await runAction(deps, admin, { action: 'save-card', boardId, columnId: column.id, card: { title: 'x' } })).body.id)
    expect((await runAction(deps, admin, { action: 'complete-task', cardId })).status).toBe(404)
  })
  it('refuses to tick off or hand over an approval, and closes every approver at once', async () => {
    const { d1, deps } = await setup()
    const ids = [1, 2].map((user) => addHomeTask(d1, { key: `approval:posts:7:a:${user}`, kind: 'approval', title: 'Approve', assigneeId: user, meta: { docId: 7 } }, NOW))
    const [first, second] = await Promise.all(ids)
    const { boardId, columns } = await ensureHomeBoard(d1, NOW)
    expect((await store.getCard(d1, first))?.meta).toEqual({ docId: 7 })
    expect((await runAction(deps, admin, { action: 'complete-task', cardId: first })).status).toBe(409)
    expect((await runAction(deps, admin, { action: 'assign-task', cardId: first, assigneeId: 2 })).status).toBe(409)
    expect((await runAction(deps, admin, { action: 'move-card', boardId, cardId: first, columnId: columns.done, index: 0 })).status).toBe(409)
    await closeHomeTasksByPrefix(d1, 'approval:posts:7:a:', NOW)
    expect((await readHomeCards(d1))!.filter((c) => c.done).map((c) => c.id).sort()).toEqual([first, second].sort())
    await setTaskDone(d1, first, false, NOW)
    expect((await getTaskByKey(d1, 'approval:posts:7:a:1'))?.columnId).toBe(columns.first)
  })
  it('keeps the homepage board: admin only on the Taskboard, not deletable, at least two columns', async () => {
    const { d1, deps } = await setup()
    const { boardId } = await ensureHomeBoard(d1, NOW)
    const board = (await store.getBoard(d1, boardId))!
    expect(canAccessBoard(board, { id: 2, isAdmin: false })).toBe(false)
    expect((await runAction(deps, admin, { action: 'delete-board', boardId })).status).toBe(409)
    expect((await runAction(deps, admin, { action: 'update-board', boardId, name: 'Site tasks', columns: [{ name: 'All' }] })).status).toBe(400)
  })
})
