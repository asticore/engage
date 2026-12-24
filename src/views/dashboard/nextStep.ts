import { SETUP_KEY_PREFIX } from '@/features/gettingStarted/homeTasks'
import { GETTING_STARTED_ITEMS } from '@/features/gettingStarted/items'
import type { HomeTask } from '@/features/taskboard/homeTasks'
import { isOverdue } from '@/features/taskboard/logic'

export type NextStep = { title: string; description: string; href: string }

const setupOrder = new Map(GETTING_STARTED_ITEMS.map((item, index) => [`${SETUP_KEY_PREFIX}${item.id}`, index]))

/**
 * The one task Home puts forward: an approval someone is waiting on, then anything overdue, then the setup steps in
 * their own order, then the rest. Only tasks this person can do and that open a screen count. A task with no owner is
 * offered to admins.
 */
export function pickNextStep(tasks: HomeTask[], me: { id: number; isAdmin: boolean }, today: string): NextStep | null {
  const rank = (task: HomeTask): number => {
    if (task.kind === 'approval') return 0
    if (isOverdue(task, today)) return 1
    const step = task.key ? setupOrder.get(task.key) : undefined
    return step === undefined ? 2 + setupOrder.size : 2 + step
  }
  const best = tasks
    .filter((task) => !task.done && task.href && (task.assigneeId === me.id || (task.assigneeId === null && me.isAdmin)))
    .sort((a, b) => rank(a) - rank(b))[0]
  return best?.href ? { title: best.title, description: best.description ?? '', href: best.href } : null
}
