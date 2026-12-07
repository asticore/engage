import type { Engine } from '@/localapi/engine'

/**
 * The start login a brand-new install ships with, so the owner can sign in straight away instead of
 * hunting for a "create account" screen. It is only created on a fresh database (no users at all), and
 * the admin sends whoever signs in with it to their own profile until the email is changed.
 *
 * The password is no longer a public value. The installer build makes a random `START_ADMIN_PASSWORD`
 * secret and prints it once in the Cloudflare build log; the owner reads it there. When that secret is
 * missing the password is random and nobody knows it: use `scripts/reset-admin.mjs` to set one.
 */
export const DEFAULT_ADMIN_EMAIL = 'example@example.com'
/** The retired public start password. Never used to seed; kept so it can still be refused as a new password. */
export const DEFAULT_ADMIN_PASSWORD = 'admin'

export const isDefaultAdminEmail = (email: unknown): boolean => typeof email === 'string' && email.trim().toLowerCase() === DEFAULT_ADMIN_EMAIL

const randomPassword = (): string => {
  const bytes = new Uint8Array(24)
  globalThis.crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** The configured start password, or a fresh random one nobody knows. Never the public default. */
export const startAdminPassword = (): { password: string; configured: boolean } => {
  const configured = (process.env.START_ADMIN_PASSWORD || '').trim()
  if (configured.length >= 12 && configured !== DEFAULT_ADMIN_PASSWORD) return { password: configured, configured: true }
  return { password: randomPassword(), configured: false }
}

export async function seedDefaultAdmin(engine: Engine): Promise<void> {
  const { totalDocs } = await engine.find({ collection: 'users', overrideAccess: true, limit: 1, depth: 0 })
  if (totalDocs > 0) return
  const { password, configured } = startAdminPassword()
  await engine.create({
    collection: 'users',
    overrideAccess: true,
    data: { email: DEFAULT_ADMIN_EMAIL, password, roles: ['admin'] } as never,
  })
  engine.logger.info('[seed] Created the start admin login.')
  if (!configured) {
    engine.logger.warn('[seed] START_ADMIN_PASSWORD is not set, so the start login has a random password. Set one with scripts/reset-admin.mjs.')
  }
}
