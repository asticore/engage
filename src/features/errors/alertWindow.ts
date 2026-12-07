/**
 * The error-alert window, kept in a file with no imports. The cron gates run in the Worker entry, which wrangler
 * bundles on its own, so they must not import anything that pulls in the engine or Next.js.
 */
export const ERROR_ALERT_WINDOW_MS = 15 * 60 * 1000
