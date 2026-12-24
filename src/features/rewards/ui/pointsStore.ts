import { useSyncExternalStore } from 'react'

export type PointsState = { total: number | null; bump: number }

const INITIAL: PointsState = { total: null, bump: 0 }

let state: PointsState = INITIAL
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Sets the points total. `bump` goes up only when a known total changes, so the first value does not pulse. */
export function setTotal(total: number): void {
  const changed = state.total !== null && state.total !== total
  state = { total, bump: changed ? state.bump + 1 : state.bump }
  for (const listener of listeners) listener()
}

const getSnapshot = (): PointsState => state
const getServerSnapshot = (): PointsState => INITIAL

export function usePointsState(): PointsState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

const EARNING_PATHS = /^\/api\/(pages|posts|products|product-reviews|media)(\/[^/]+)?$/
const ADMIN_EARNING_PATHS =
  /^\/api\/(admin-automations|admin-email-automations|admin-comments|admin-bulk|admin-bulk-create|admin-import-content|admin-seo-audit|admin-seo-crawl|admin-media-alt|admin-review)$/

/** True for a save (POST or PATCH) to a path that can earn points. Drafts and autosaves earn nothing. */
export function watchedSave(url: URL, method: string): boolean {
  const verb = method.toUpperCase()
  if (verb !== 'POST' && verb !== 'PATCH') return false
  if (url.searchParams.get('draft') === 'true' || url.searchParams.get('autosave') === 'true') return false
  return EARNING_PATHS.test(url.pathname) || ADMIN_EARNING_PATHS.test(url.pathname)
}
