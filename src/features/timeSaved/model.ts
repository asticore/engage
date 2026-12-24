/**
 * Time saved: what Engage did for you, counted per month, times an estimate in minutes per kind that an admin can change.
 * Counts are stored, not minutes, so a changed estimate re-works the number. Pure: no database, no engine.
 */

export const SAVED_KINDS = [
  { key: 'email', label: 'Email sent by an automation', minutes: 2 },
  { key: 'alt_text', label: 'Picture description written', minutes: 1 },
  { key: 'page', label: 'Page, post or product created in bulk', minutes: 10 },
  { key: 'article', label: 'Blog article written by an automation', minutes: 60 },
  { key: 'task', label: 'Task created by an automation', minutes: 2 },
  { key: 'push', label: 'Push notification sent by an automation', minutes: 2 },
  { key: 'change', label: 'Content published, tagged or changed by an automation', minutes: 1 },
  { key: 'webhook', label: 'Webhook called by an automation', minutes: 2 },
  { key: 'check', label: 'Site check run by an automation', minutes: 5 },
] as const
export type SavedKind = (typeof SAVED_KINDS)[number]['key']
export type Estimates = Record<SavedKind, number>
export type Counts = Partial<Record<SavedKind, number>>

export const MAX_MINUTES = 600

/** Every kind, with its own saved value when that is a sensible number of minutes, else the default. */
export function parseEstimates(input: unknown): Estimates {
  const given = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  return Object.fromEntries(
    SAVED_KINDS.map((k) => {
      const n = given[k.key]
      return [k.key, typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= MAX_MINUTES ? Math.round(n) : k.minutes]
    }),
  ) as Estimates
}

export const minutesSaved = (counts: Counts, estimates: Estimates): number => SAVED_KINDS.reduce((sum, k) => sum + (counts[k.key] ?? 0) * estimates[k.key], 0)

export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60)
  const m = total % 60
  return h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`
}
