type UserLike = { displayName?: unknown; name?: unknown; email?: unknown } | null | undefined
const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

/** The name a person set for themselves, or ''. The users collection keeps it in `displayName`. */
export const userName = (user: UserLike): string => text(user?.displayName) || text(user?.name)

/** What to call someone in lists other staff see: their name, or the part of their email before the @ (never the whole address). */
export const userLabel = (user: UserLike): string => userName(user) || text(user?.email).split('@')[0]
