/** One course on a user's page: how many of its lessons they have ticked off. */
export type CourseProgress = { courseId: number | string; title: string; done: number; total: number; enrolment: string; lastAt: string | null }

type ProgressDoc = { course?: unknown; completed?: unknown; completedAt?: unknown }
type EnrolmentDoc = { course?: unknown; status?: unknown }

const idOf = (value: unknown): number | string | null => {
  if (value && typeof value === 'object') return idOf((value as { id?: unknown }).id)
  return typeof value === 'number' || typeof value === 'string' ? value : null
}
const titleOf = (value: unknown, id: number | string): string =>
  value && typeof value === 'object' && typeof (value as { title?: unknown }).title === 'string' ? (value as { title: string }).title : `Course #${id}`

/**
 * Groups a user's lesson ticks by course, with their enrolment status. `totals` maps a course id to its lesson count
 * (a course missing from it shows only the ticked count). Courses with an enrolment or a tick are listed, A to Z.
 */
export function groupCourseProgress(progress: ProgressDoc[], enrolments: EnrolmentDoc[], totals: Map<string, number>): CourseProgress[] {
  const byCourse = new Map<string, CourseProgress>()
  const entry = (courseValue: unknown): CourseProgress | null => {
    const id = idOf(courseValue)
    if (id === null) return null
    const key = String(id)
    let row = byCourse.get(key)
    if (!row) {
      row = { courseId: id, title: titleOf(courseValue, id), done: 0, total: totals.get(key) ?? 0, enrolment: '', lastAt: null }
      byCourse.set(key, row)
    }
    return row
  }
  for (const e of enrolments) {
    const row = entry(e.course)
    if (row) row.enrolment = typeof e.status === 'string' ? e.status : ''
  }
  for (const p of progress) {
    if (p.completed === false) continue
    const row = entry(p.course)
    if (!row) continue
    row.done += 1
    if (typeof p.completedAt === 'string' && (!row.lastAt || p.completedAt > row.lastAt)) row.lastAt = p.completedAt
  }
  return [...byCourse.values()].sort((a, b) => a.title.localeCompare(b.title))
}
