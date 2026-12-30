/**
 * The admin's own model and address for compatible providers. `client.ts` is also reachable from browser bundles, so it
 * cannot import the database: the server's key reader registers where to look.
 */

export type AiOverrides = { models: Record<string, string>; urls: Record<string, string> }

let source: (() => Promise<AiOverrides>) | null = null

export const setAiOverrideSource = (read: () => Promise<AiOverrides>): void => {
  source = read
}

export const readAiOverrides = async (): Promise<AiOverrides | null> => (source ? source().catch((): null => null) : null)
