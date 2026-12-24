/** When an automation needs a person (63q). Pure, so the screen and the server share it. */

/** An automation that fails this many times in a row is switched off, and its owner is told. */
export const PAUSE_AFTER = 10

/** Its last run failed while it is on, or it was switched off for failing. */
export const isFailing = (a: { enabled: boolean; failures: number }): boolean => a.failures > 0 && (a.enabled || a.failures >= PAUSE_AFTER)
