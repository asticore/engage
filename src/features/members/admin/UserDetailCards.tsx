import Link from 'next/link'

import { adminCollectionPath } from '@/admin/adminPaths'
import { CollapsibleCard } from '@/admin/components/CollapsibleCard'
import { COURSES_SLUG, LESSONS_SLUG, ENROLMENTS_SLUG, LESSON_PROGRESS_SLUG } from '@/features/courses/types'
import { MEMBERSHIPS_SLUG } from '../slugs'
import { groupCourseProgress, type CourseProgress } from './userProgress'

type Engine = {
  find: (a: Record<string, unknown>) => Promise<{ docs: unknown[] }>
  count: (a: Record<string, unknown>) => Promise<{ totalDocs: number }>
}

const day = (iso: unknown): string => (typeof iso === 'string' && iso ? iso.slice(0, 10) : '-')

type Membership = { id: number | string; tier?: unknown; status?: unknown; startedAt?: unknown; renewsAt?: unknown }

/**
 * The membership and lesson progress cards on a user's own page (Users, then one user). Each card is returned only
 * when its feature is on and the viewer may read what it shows, so the page needs no other switch.
 */
export async function userDetailCards({
  engine,
  user,
  userId,
  isAdmin,
  canRead,
  features,
}: {
  engine: Engine
  user: unknown
  userId: number
  isAdmin: boolean
  canRead: (collection: string) => boolean
  features: { members: boolean; lms: boolean }
}) {
  const allowed = (slug: string): boolean => isAdmin || canRead(slug)
  const cards: React.ReactNode[] = []

  if (features.members && allowed(MEMBERSHIPS_SLUG)) {
    const found = await engine.find({ collection: MEMBERSHIPS_SLUG, where: { user: { equals: userId } }, sort: '-id', limit: 20, depth: 1, user }).catch(() => ({ docs: [] as unknown[] }))
    const rows = found.docs as Membership[]
    const base = adminCollectionPath(MEMBERSHIPS_SLUG)
    cards.push(
      <CollapsibleCard className="doc-group-card" id="user-membership" key="membership" title="Membership">
        {rows.length === 0 ? (
          <p className="doc-muted">No membership.</p>
        ) : (
          <table className="list-table">
            <thead>
              <tr>
                <th className="list-th" scope="col">Tier</th>
                <th className="list-th" scope="col">Status</th>
                <th className="list-th" scope="col">Started</th>
                <th className="list-th" scope="col">Renews</th>
                <th className="list-th" scope="col">Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr className="list-row" key={m.id}>
                  <td className="list-td">{m.tier && typeof m.tier === 'object' ? String((m.tier as { name?: unknown }).name ?? '') : ''}</td>
                  <td className="list-td">{String(m.status ?? '')}</td>
                  <td className="list-td">{day(m.startedAt)}</td>
                  <td className="list-td">{day(m.renewsAt)}</td>
                  <td className="list-td"><Link href={`${base}/${m.id}`}>Open</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CollapsibleCard>,
    )
  }

  if (features.lms && allowed(LESSON_PROGRESS_SLUG)) {
    const [progress, enrolments] = await Promise.all([
      engine.find({ collection: LESSON_PROGRESS_SLUG, where: { user: { equals: userId } }, limit: 1000, depth: 1, user }).catch(() => ({ docs: [] as unknown[] })),
      allowed(ENROLMENTS_SLUG)
        ? engine.find({ collection: ENROLMENTS_SLUG, where: { user: { equals: userId } }, limit: 200, depth: 1, user }).catch(() => ({ docs: [] as unknown[] }))
        : Promise.resolve({ docs: [] as unknown[] }),
    ])
    const totals = new Map<string, number>()
    const courseIds = new Set<string>()
    for (const doc of [...progress.docs, ...enrolments.docs] as Array<{ course?: unknown }>) {
      const c = doc.course && typeof doc.course === 'object' ? (doc.course as { id?: unknown }).id : doc.course
      if (typeof c === 'number' || typeof c === 'string') courseIds.add(String(c))
    }
    if (allowed(LESSONS_SLUG)) {
      await Promise.all(
        [...courseIds].map(async (courseId) => {
          const counted = await engine.count({ collection: LESSONS_SLUG, where: { course: { equals: Number(courseId) } }, user }).catch((): null => null)
          if (counted) totals.set(courseId, counted.totalDocs)
        }),
      )
    }
    const courses: CourseProgress[] = groupCourseProgress(progress.docs as never[], enrolments.docs as never[], totals)
    const courseBase = adminCollectionPath(COURSES_SLUG)
    cards.push(
      <CollapsibleCard className="doc-group-card" id="user-lesson-progress" key="lessons" title="Lesson progress">
        {courses.length === 0 ? (
          <p className="doc-muted">No courses or lessons yet.</p>
        ) : (
          <table className="list-table">
            <thead>
              <tr>
                <th className="list-th" scope="col">Course</th>
                <th className="list-th" scope="col">Enrolment</th>
                <th className="list-th" scope="col">Lessons done</th>
                <th className="list-th" scope="col">Last ticked</th>
              </tr>
            </thead>
            <tbody>
              {courses.map((c) => (
                <tr className="list-row" key={c.courseId}>
                  <td className="list-td">{canRead(COURSES_SLUG) || isAdmin ? <Link href={`${courseBase}/${c.courseId}`}>{c.title}</Link> : c.title}</td>
                  <td className="list-td">{c.enrolment || '-'}</td>
                  <td className="list-td">{c.total > 0 ? `${c.done} of ${c.total}` : String(c.done)}</td>
                  <td className="list-td">{day(c.lastAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CollapsibleCard>,
    )
  }

  return cards.length > 0 ? <>{cards}</> : null
}
