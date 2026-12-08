import { NextResponse } from 'next/server'

import { filtersFromParams } from '@/features/dam/search'
import * as store from '@/features/dam/store'
import { rawD1 } from '@/features/ecommerce/server/db'
import { authorizeMedia } from '@/features/media/access'
import { deniedFolders } from '@/features/media/folderGuard'
import { pathOf } from '@/features/mediaTags/logic'
import * as tagStore from '@/features/mediaTags/store'
import { getFeatureFlags } from '@/utilities/features'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200): Response => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/**
 * Advanced media search that works without the Asset manager feature.
 * `?meta=1` lists the tags (when the tags feature is on); `?search=1` runs the filters.
 * Filters that need the rights table (status, licence, collection, custom details) are ignored here.
 */
export async function GET(request: Request): Promise<Response> {
  const auth = await authorizeMedia('read')
  if (!auth.context) return auth.response
  const d1 = (await rawD1()) as never as store.D1
  const flags = await getFeatureFlags()
  const url = new URL(request.url)
  if (url.searchParams.get('meta') === '1') {
    const tags = flags.mediatags ? await tagStore.listTags(d1 as never) : []
    return json({ tags: tags.map((t) => ({ id: t.id, label: pathOf(tags, t.id) })) })
  }
  const filters = filtersFromParams(url.searchParams)
  const page = Math.max(1, Number(url.searchParams.get('page')) || 1)
  const pageSize = Math.min(200, Math.max(1, Number(url.searchParams.get('pageSize')) || 48))
  const today = new Date().toISOString().slice(0, 10)
  const ctx = { todayIso: today, warnUntilIso: today, light: true, excludeFolders: await deniedFolders(d1 as never, auth.context.user, auth.context.isAdmin === true), tagIds: filters.tagId && flags.mediatags ? await store.tagWithChildren(d1, filters.tagId) : undefined }
  return json(await store.runSearch(d1, filters, ctx, page, pageSize))
}
