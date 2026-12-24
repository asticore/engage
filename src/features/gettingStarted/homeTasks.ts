import type { Engine, TypedUser } from '@/engine'
import { rawD1 } from '@/features/ecommerce/server/db'
import type { FeatureFlags } from '@/features/registry'
import { addHomeTask, ensureHomeBoard, firstAdminId, readHomeCards, setTaskDone, type HomeTask } from '@/features/taskboard/homeTasks'
import { initiatorId, type Person } from '@/features/taskboard/logic'
import { listPeople, type D1 } from '@/features/taskboard/store'

import { loadDoneIds } from './detect'
import { GETTING_STARTED_ITEMS, type GettingStartedItem } from './items'
import { buildPath, SETUP_KEY_PREFIX } from './path'
import { awardFinishedStages } from './stageAward'

export { SETUP_KEY_PREFIX }

const itemFor = (key: string | null): GettingStartedItem | undefined => GETTING_STARTED_ITEMS.find((item) => key === `${SETUP_KEY_PREFIX}${item.id}`)
const applies = (item: GettingStartedItem, flags: Partial<FeatureFlags>): boolean => !item.feature || Boolean(flags[item.feature])

/** Adds the setup tasks the list does not have yet, given to the site's first admin. Steps already finished are added as complete. */
export async function seedSetupTasks(d1: D1, args: { flags: Partial<FeatureFlags>; existingKeys: ReadonlySet<string>; doneIds: () => Promise<ReadonlySet<string>>; nowIso: string }): Promise<number> {
  const missing = GETTING_STARTED_ITEMS.filter((item) => applies(item, args.flags) && !args.existingKeys.has(`${SETUP_KEY_PREFIX}${item.id}`))
  if (missing.length === 0) return 0
  const [board, assigneeId, done] = await Promise.all([ensureHomeBoard(d1, args.nowIso), firstAdminId(d1), args.doneIds()])
  for (const item of missing) {
    await addHomeTask(d1, { key: `${SETUP_KEY_PREFIX}${item.id}`, kind: 'setup', title: item.title, description: item.help, href: item.href, assigneeId, done: done.has(item.id) }, args.nowIso, board)
  }
  return missing.length
}

/** The tasks one person sees on the homepage: an admin sees all of them, anyone else the ones given to them or started by them. */
export function visibleHomeTasks(cards: (HomeTask & { archived: boolean })[], viewer: { id: number; isAdmin: boolean }, flags: Partial<FeatureFlags>): HomeTask[] {
  return cards.flatMap(({ archived, ...task }) => {
    const item = itemFor(task.key)
    // A finished approval is history, not progress: it would bury the setup steps.
    if (archived || (task.kind === 'approval' && task.done) || (!viewer.isAdmin && task.assigneeId !== viewer.id && initiatorId(task) !== viewer.id) || (item && !applies(item, flags))) return []
    return [item ? { ...task, href: item.href } : task]
  })
}

/** Ticks the open setup steps the site has since finished. Returns how many it ticked. */
export async function tickDoneSteps(d1: D1, cards: (HomeTask & { archived: boolean })[], doneIds: () => Promise<ReadonlySet<string>>, nowIso: string): Promise<number> {
  const open = cards.filter((card) => !card.archived && !card.done && itemFor(card.key))
  if (open.length === 0) return 0
  const done = await doneIds()
  const finished = open.filter((card) => done.has(itemFor(card.key)!.id))
  for (const card of finished) await setTaskDone(d1, card.id, true, nowIso)
  return finished.length
}

export type HomeTasks = { tasks: HomeTask[]; people: Person[]; me: { id: number; isAdmin: boolean }; taskboardOn: boolean }

/** Everything the homepage task list shows. Null when there is nothing for this person, or the tables are not there yet (update not finished). */
export async function loadHomeTasks(args: { engine: Engine; user: TypedUser | null; isAdmin: boolean; flags: Partial<FeatureFlags> }): Promise<HomeTasks | null> {
  if (!args.user) return null
  const me = { id: Number((args.user as { id: number | string }).id), isAdmin: args.isAdmin }
  try {
    const d1 = (await rawD1()) as never as D1
    let cards = await readHomeCards(d1)
    if (me.isAdmin) {
      const existingKeys = new Set((cards ?? []).flatMap((card) => (card.key ? [card.key] : [])))
      const added = await seedSetupTasks(d1, { flags: args.flags, existingKeys, doneIds: () => loadDoneIds(args.engine, args.user, args.flags), nowIso: new Date().toISOString() })
      const ticked = added > 0 ? 0 : await tickDoneSteps(d1, cards ?? [], () => loadDoneIds(args.engine, args.user, args.flags), new Date().toISOString())
      if (added > 0 || ticked > 0) cards = await readHomeCards(d1)
      if (ticked > 0) awardFinishedStages(args.user, buildPath(visibleHomeTasks(cards ?? [], me, args.flags)))
    }
    const tasks = visibleHomeTasks(cards ?? [], me, args.flags)
    if (tasks.length === 0) return null
    return { tasks, people: await listPeople(d1), me, taskboardOn: Boolean(args.flags.taskboard) }
  } catch (error) {
    console.error('The homepage tasks could not be loaded:', error)
    return null
  }
}
