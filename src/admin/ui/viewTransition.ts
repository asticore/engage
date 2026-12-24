import { flushSync } from 'react-dom'

/**
 * Runs a client-side tab switch inside a same-document view transition, so the old and new panels cross-fade.
 * Browsers without the API, and people who ask for reduced motion, get the plain update.
 */
export function withViewTransition(update: () => void): void {
  if (typeof document.startViewTransition !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update()
    return
  }
  document.startViewTransition(() => flushSync(update))
}
