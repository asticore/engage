/**
 * Reads and writes small site documents (named menus, extra logos) in table eg_site_lists. Server only.
 * Loading never throws: a missing table or bad JSON gives an empty list.
 */
import { sanitizeLogos, sanitizeMenus, type Logo, type Menu } from './sanitize'

type D1 = {
  prepare: (sql: string) => { bind: (...args: unknown[]) => { all: <T>() => Promise<{ results: T[] }>; run: () => Promise<unknown> } }
}

async function db(): Promise<D1> {
  const { rawD1 } = await import('@/features/ecommerce/server/db')
  return (await rawD1()) as unknown as D1
}

async function read(key: 'menus' | 'logos'): Promise<unknown> {
  try {
    const rows = (await (await db()).prepare('SELECT data FROM eg_site_lists WHERE key = ?1').bind(key).all<{ data: string }>()).results
    return typeof rows[0]?.data === 'string' ? JSON.parse(rows[0].data) : null
  } catch {
    return null
  }
}

async function write(key: 'menus' | 'logos', value: unknown): Promise<void> {
  const d1 = await db()
  await d1.prepare('CREATE TABLE IF NOT EXISTS eg_site_lists (key TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT)').bind().run()
  await d1
    .prepare('INSERT INTO eg_site_lists (key, data, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(key) DO UPDATE SET data = ?2, updated_at = ?3')
    .bind(key, JSON.stringify(value), new Date().toISOString())
    .run()
}

export const loadMenus = async (): Promise<Menu[]> => sanitizeMenus(await read('menus'))
export const loadLogos = async (): Promise<Logo[]> => sanitizeLogos(await read('logos'))

export async function saveMenus(input: unknown): Promise<Menu[]> {
  const menus = sanitizeMenus(input)
  await write('menus', { menus })
  return menus
}
export async function saveLogos(input: unknown): Promise<Logo[]> {
  const logos = sanitizeLogos(input)
  await write('logos', { logos })
  return logos
}
