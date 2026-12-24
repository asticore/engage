import type { HomeTask } from '@/features/taskboard/homeTasks'

import { GETTING_STARTED_ITEMS, PATH_STAGES, type PathStage } from './items'

export const SETUP_KEY_PREFIX = 'setup:'

const stageOfKey = new Map<string, PathStage>(GETTING_STARTED_ITEMS.map((item) => [`${SETUP_KEY_PREFIX}${item.id}`, item.stage]))
const order = new Map(GETTING_STARTED_ITEMS.map((item, index) => [`${SETUP_KEY_PREFIX}${item.id}`, index]))

export type Stage = { key: PathStage; number: number; steps: HomeTask[]; done: number; finished: boolean; locked: boolean }

/**
 * The setup tasks as stages. A stage opens once every stage before it is finished; a finished stage is never locked.
 * Stages with no steps for this site (their sections are off) are left out.
 */
export function buildPath(tasks: HomeTask[]): Stage[] {
  let blocked = false
  return PATH_STAGES.flatMap((key, index) => {
    const steps = tasks.filter((task) => task.key && stageOfKey.get(task.key) === key).sort((a, b) => order.get(a.key!)! - order.get(b.key!)!)
    if (steps.length === 0) return []
    const done = steps.filter((step) => step.done).length
    const finished = done === steps.length
    const locked = blocked && !finished
    if (!finished) blocked = true
    return [{ key, number: index + 1, steps, done, finished, locked }]
  })
}
