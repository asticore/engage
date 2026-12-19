/**
 * Client store for the open/closed state of edit-screen option cards.
 *
 * One module-level store shared by every card on the page. State is the set of
 * OPENED card ids; every card is closed unless its id is in that set. So a
 * card that was never touched starts folded, on every edit screen (collections,
 * the page panel, globals, settings and the home page alike).
 *
 * The server snapshot is always the empty set, so the server render and the
 * first client render agree (all cards closed, no flash of open content). On
 * first subscribe the store fetches the user's saved opened set from
 * /api/admin-edit-prefs, and every change is saved back after a short debounce.
 *
 * Failure behaviour: if the GET fails, cards still toggle locally and nothing
 * is written back (so a transient failure cannot wipe the saved set). The GET
 * is retried on a later subscribe, replaying the changes made in the meantime.
 *
 * Only the pure helpers (sanitizeCardIds, applyCardOp) are exported for tests
 * besides the React hooks and actions.
 */

import { useEffect, useSyncExternalStore } from 'react'

export const CARD_PREFS_ENDPOINT = '/api/admin-edit-prefs'

const ID_PATTERN = /^[A-Za-z0-9_.:-]{1,60}$/
const MAX_IDS = 500
const SAVE_DELAY_MS = 400
const RETRY_AFTER_MS = 30_000

export type CardOp = { type: 'set'; ids: string[]; open: boolean } | { type: 'clear' }

/** Keeps the first MAX_IDS unique strings that match ID_PATTERN. */
export function sanitizeCardIds(input: unknown): string[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  for (const id of input.slice(0, MAX_IDS)) {
    if (typeof id === 'string' && ID_PATTERN.test(id)) seen.add(id)
  }
  return [...seen]
}

/**
 * What a save sends: the cards this tab opened and closed since the last save. The server applies them to
 * the stored set, so two tabs (or two devices) that change different cards keep both changes.
 */
export function cardDelta(open: ReadonlySet<string>, shut: ReadonlySet<string>): { set: string[]; unset: string[] } {
  return { set: sanitizeCardIds([...open]), unset: sanitizeCardIds([...shut]) }
}

/** Pure reducer over the opened-id set. `clear` closes every card. */
export function applyCardOp(opened: ReadonlySet<string>, op: CardOp): ReadonlySet<string> {
  if (op.type === 'clear') return new Set<string>()
  const next = new Set(opened)
  for (const id of op.ids) {
    if (op.open) next.add(id)
    else next.delete(id)
  }
  return next
}

const EMPTY: ReadonlySet<string> = new Set<string>()

let opened: ReadonlySet<string> = EMPTY
const knownIds = new Set<string>()
const listeners = new Set<() => void>()
/** Ops made before the server state arrived; replayed on top of it. */
let pendingOps: CardOp[] = []
/** Cards opened or closed by this tab since the last save; sent as a delta (see cardDelta). */
const changedOpen = new Set<string>()
const changedShut = new Set<string>()
let loadState: 'idle' | 'loading' | 'ready' | 'failed' = 'idle'
let failedAt = 0
let saveTimer: ReturnType<typeof setTimeout> | undefined
let saveChain: Promise<void> = Promise.resolve()
let lifecycleBound = false

function emit(): void {
  for (const listener of listeners) listener()
}

function commit(next: ReadonlySet<string>): void {
  opened = next
  emit()
}

/** Remembers one change so the next save sends it. A change to a card cancels the opposite change for it. */
function rememberChange(op: CardOp): void {
  if (op.type === 'clear') {
    for (const id of opened) {
      changedShut.add(id)
      changedOpen.delete(id)
    }
    return
  }
  for (const id of op.ids) {
    if (op.open) {
      changedOpen.add(id)
      changedShut.delete(id)
    } else {
      changedShut.add(id)
      changedOpen.delete(id)
    }
  }
}

async function sendSave(body: string, keepalive: boolean): Promise<void> {
  try {
    await fetch(CARD_PREFS_ENDPOINT, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive,
    })
  } catch {
    // Save failures are silent; the next change re-sends the whole set.
  }
}

/** Writes the current opened set now. Queued behind any save already in flight. */
function persistNow(keepalive: boolean): void {
  if (saveTimer !== undefined) {
    clearTimeout(saveTimer)
    saveTimer = undefined
  }
  if (loadState !== 'ready') return
  if (changedOpen.size === 0 && changedShut.size === 0) return
  const body = JSON.stringify(cardDelta(changedOpen, changedShut))
  changedOpen.clear()
  changedShut.clear()
  if (keepalive) {
    void sendSave(body, true)
    return
  }
  saveChain = saveChain.then(() => sendSave(body, false))
}

function scheduleSave(): void {
  if (loadState !== 'ready') return
  if (saveTimer !== undefined) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = undefined
    persistNow(false)
  }, SAVE_DELAY_MS)
}

function bindLifecycle(): void {
  if (lifecycleBound || typeof window === 'undefined') return
  lifecycleBound = true
  // Flush a pending save when the page is being left, so a quick edit is not lost.
  window.addEventListener('pagehide', () => persistNow(true))
}

function ensureLoaded(): void {
  bindLifecycle()
  if (loadState === 'loading' || loadState === 'ready') return
  if (loadState === 'failed' && Date.now() - failedAt < RETRY_AFTER_MS) return

  loadState = 'loading'
  const markFailed = () => {
    loadState = 'failed'
    failedAt = Date.now()
  }

  try {
    fetch(CARD_PREFS_ENDPOINT, { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) throw new Error(`status ${response.status}`)
        const body = (await response.json()) as { open?: unknown }
        let next: ReadonlySet<string> = new Set(sanitizeCardIds(body.open))
        for (const op of pendingOps) next = applyCardOp(next, op)
        const hadOps = pendingOps.length > 0
        pendingOps = []
        // The saved set is the base; this tab's own changes are applied on top and sent with the next save.
        loadState = 'ready'
        commit(next)
        if (hadOps) scheduleSave()
      })
      .catch(markFailed)
  } catch {
    markFailed()
  }
}

function dispatch(op: CardOp): void {
  if (loadState !== 'ready') pendingOps.push(op)
  rememberChange(op)
  commit(applyCardOp(opened, op))
  scheduleSave()
}

/**
 * Cards that start OPEN (the main Content card). The store keeps sets of opened ids, so for these cards
 * it stores `<id>.shut` when the user closes them instead, and an untouched card reads as open.
 */
const openByDefault = new Set<string>()
const SHUT_SUFFIX = '.shut'

/** Marks a card as open until the user closes it. */
export function registerOpenByDefault(id: string): void {
  openByDefault.add(id)
}

/** Whether a card is open in the given opened-id set, honouring cards that start open. */
export function isCardOpen(set: ReadonlySet<string>, id: string): boolean {
  return openByDefault.has(id) ? !set.has(id + SHUT_SUFFIX) : set.has(id)
}

/** Sets several cards open or shut, splitting the ones that start open (stored inverted). */
function setMany(ids: string[], open: boolean): void {
  const plain = ids.filter((id) => !openByDefault.has(id))
  const inverted = ids.filter((id) => openByDefault.has(id)).map((id) => id + SHUT_SUFFIX)
  if (plain.length) dispatch({ type: 'set', ids: plain, open })
  if (inverted.length) dispatch({ type: 'set', ids: inverted, open: !open })
}

/** Registers a card id so collapseAll() / expandAll() with no arguments cover it. */
export function registerCardId(id: string): void {
  knownIds.add(id)
}

/**
 * Opens every card that holds a field with an error, so a validation error is never hidden in a folded
 * card. `path` is the field path the server reported (for example `seo.title` or `title`). A card is found
 * by a form control whose name or id ends with the last segment of that path, or that path itself.
 * Returns the ids it opened (at most the first matching card). Best effort: does nothing when no control matches.
 */
export function revealCardForField(path: string, root: ParentNode | null = typeof document === 'undefined' ? null : document): string[] {
  if (!root || !path) return []
  const leaf = path.split('.').pop() ?? path
  const quote = (text: string) => text.replace(/["\\]/g, '\\$&')
  const selector = `[name="${quote(path)}"], [name="${quote(leaf)}"], [id$="${quote(leaf)}"]`
  for (const control of Array.from(root.querySelectorAll(selector))) {
    const id = control.closest('[data-collapse-id]')?.getAttribute('data-collapse-id')
    if (!id) continue
    setCardOpen(id, true)
    return [id]
  }
  return []
}

/** Opens or closes one card. */
export function setCardOpen(id: string, open: boolean): void {
  if (isCardOpen(opened, id) === open) return
  setMany([id], open)
}

/** Snapshot of the opened ids (for tests and non-React callers). */
export function getOpenIds(): string[] {
  return [...opened]
}

/** Flips one card: opens it when it is shut, shuts it when it is open. */
export function toggleCard(id: string): void {
  setCardOpen(id, !isCardOpen(opened, id))
}

/** Closes the given cards, or every registered card when no ids are given. */
export function collapseAll(ids?: string[]): void {
  const targets = ids ?? [...knownIds]
  if (targets.length === 0) return
  setMany(targets, false)
}

/** Opens every registered card. Cards that were never registered keep their state. */
export function expandAll(): void {
  const targets = [...knownIds]
  if (targets.length === 0) return
  setMany(targets, true)
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  ensureLoaded()
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot(): ReadonlySet<string> {
  return opened
}

function getServerSnapshot(): ReadonlySet<string> {
  return EMPTY
}

/**
 * Open state for one card: `[open, toggle]`. Cards default to CLOSED (or OPEN with `defaultOpen`),
 * both on the server render and until the user's saved set has loaded.
 * The id is registered once mounted so collapseAll() / expandAll() cover it.
 */
export function useCardOpen(id: string, defaultOpen = false): [open: boolean, toggle: () => void] {
  if (defaultOpen) registerOpenByDefault(id)
  const openedSet = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  useEffect(() => {
    registerCardId(id)
  }, [id])
  const open = isCardOpen(openedSet, id)
  const toggle = () => toggleCard(id)
  return [open, toggle]
}
