/**
 * How many users hold the admin role right now. `roles` is a hasMany select stored in its own table
 * (eg_users_roles), so a `where: { roles: ... }` on the users collection has no column to filter on and
 * throws "buildWhere: no column mapped for field". The Users guards count here instead.
 * Imported lazily from the Users hooks, because the database layer imports the Users config.
 */
export async function countAdmins(): Promise<number> {
  const [{ getDb }, { usersRoles }, { eq }] = await Promise.all([import('@/cms/db/connect'), import('@/cms/db/schema'), import('drizzle-orm')])
  const db = await getDb()
  const columns = usersRoles as unknown as Record<string, never>
  const rows = (await db.select().from(usersRoles).where(eq(columns.value, 'admin'))) as Array<{ parentId: number }>
  return new Set(rows.map((row) => row.parentId)).size
}
