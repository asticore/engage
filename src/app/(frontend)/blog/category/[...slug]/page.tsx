import { withArchiveFeed } from '@/features/blog/feedLink'
import { labelFor } from '@/features/multilingual/labelServer'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import React from 'react'
import type { Metadata } from 'next'

import { orderBlogPosts } from '@/features/editScreens/blogOrder'
import { readingTimeLabel } from '@/features/editScreens/readingTime'
import { ARCHIVE_PAGE_SIZE, categoryIndex, categoryPath, paginate, parsePage, postsInCategory, termSlug, archivePostFacets, filterArchivePosts } from '@/features/siteTemplates/archiveQueries'
import { BreadcrumbsElement } from '@/components/blocks/elements/Wave36Elements'
import { categoryCrumbs, subCategoryLinks } from '@/features/categories/frontend'
import { listCategoriesSafe } from '@/features/categories/store'
import { pathSlugs, resolvePath, subtreeNames } from '@/features/categories/tree'
import { renderWithTemplate } from '@/features/siteTemplates/render'
import { archiveQueryString, parseArchiveFilters } from '@/features/siteTemplates/archiveFilter'
import { archivePageHref } from '@/lib/templateWidgets'
import { slugify } from '@/utilities/formatSlug'
import { getEngine } from '@/lib/engine'
import { excludeProtected } from '@/features/visibility/excludeProtected'
import { setBlockContext, setRequestQuery } from '@/lib/blockContext'
import { postArchiveItems } from '@/lib/blockContextFrom'
import { getFeatureFlags } from '@/utilities/features'
import { currentRequestLocale, applyTranslations, applyTranslationsToDocs } from '@/features/multilingual/applyTranslations'
import { buildMetadata } from '@/utilities/seo'
import { blogPath } from '@/features/seo/permalinks'
import { readBlogBase } from '@/features/seo/permalinkStore'
import type { BlogSetting, Media, Post } from '@/engage-types'

export const dynamic = 'force-dynamic'

type Params = { params: Promise<{ slug: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> }
type Row = Post & { sticky?: boolean | null; readingTime?: number | null }

async function load(segments: string[]) {
  const parts = segments.map(termSlug)
  const slug = parts[parts.length - 1]
  if (!slug || parts.some((part) => !part)) return null
  const engine = await getEngine()
  const { docs: allDocs } = (await engine.find({
    collection: 'posts',
    where: { _status: { equals: 'published' } },
    sort: '-publishedDate',
    limit: 0,
    depth: 1,
  })) as unknown as { docs: Row[] }
  const docs = await applyTranslationsToDocs(await excludeProtected('posts', allDocs), 'posts', await currentRequestLocale())
  // A category in the nested tree also lists the posts of its sub categories. A name with no tree row stays flat.
  const tree = await listCategoriesSafe('blog')
  // The category named by the path: the last segment names it and earlier segments must be its parents (a bare slug still works).
  const node = resolvePath(tree, parts)
  if (node) {
    const names = new Set(subtreeNames(tree, node.id).map((n) => slugify(n)))
    const posts = docs.filter((p) => (p.categories ?? []).some((c) => names.has(slugify((c?.name ?? '').trim()))))
    return { slug: pathSlugs(tree, node.id).join('/'), name: node.name, posts: orderBlogPosts(posts) as Row[], tree, nodeId: node.id }
  }
  // A name with no tree row is flat: one segment only.
  if (parts.length > 1) return null
  const name = categoryIndex(docs).get(slug)
  if (!name) return null
  return { slug, name, posts: orderBlogPosts(postsInCategory(docs, slug)) as Row[], tree: [] as Awaited<ReturnType<typeof listCategoriesSafe>>, nodeId: null as number | null }
}

export async function generateMetadata({ params, searchParams }: Params): Promise<Metadata> {
  const { slug } = await params
  const page = parsePage((await searchParams).page)
  const term = await load(slug).catch((): null => null)
  if (!term) return { title: 'Not found', robots: { index: false, follow: false } }
  const meta = await buildMetadata({ title: await labelFor('blog-category', term.name), path: categoryPath(term.slug, page, await readBlogBase()) })
  // Paged archives past page 1 stay out of the index; the canonical points at the page itself.
  const withFeed = await withArchiveFeed(meta, 'category', term.slug)
  return page > 1 ? { ...withFeed, robots: { index: false, follow: true } } : withFeed
}

export default async function CategoryArchivePage({ params, searchParams }: Params) {
  const flags = await getFeatureFlags()
  if (!flags.blog) notFound()
  const { slug } = await params
  const term = await load(slug)
  if (!term) notFound()

  const engine = await getEngine()
  const settings = (await engine.findGlobal({ slug: 'blog-settings' }).catch((): null => null)) as BlogSetting | null
  const perPage = settings?.postsPerPage || ARCHIVE_PAGE_SIZE
  const query = await searchParams
  // Filter params (?category=&tag=&q=&sort=) narrow the posts before paging. With none, the list and pages are unchanged.
  const filters = parseArchiveFilters(query)
  const paged = paginate(filterArchivePosts(term.posts, filters), parsePage(query.page), perPage)
  const blogBase = await readBlogBase()
  const path = blogPath(blogBase, `/category/${term.slug}`)
  const basePath = `${path}${archiveQueryString(filters)}`
  setRequestQuery(query)
  setBlockContext({
    page: { title: term.name },
    path,
    archive: { basePath, page: paged.page, pages: paged.pages, items: postArchiveItems(paged.items, term.tree, blogBase), kind: 'posts', filters, facets: archivePostFacets(term.posts) },
  })

  const body = (
    <div className="page-shell">
      {term.nodeId !== null && <BreadcrumbsElement items={categoryCrumbs('blog', term.tree, term.nodeId, blogBase)} separator=">" />}
      <div className="section-heading">
        <h1>{await labelFor('blog-category', term.name)}</h1>
      </div>
      {term.nodeId !== null && subCategoryLinks('blog', term.tree, term.nodeId, blogBase).length > 0 && (
        <nav aria-label="Sub categories" className="mb-6 flex flex-wrap gap-4">
          {subCategoryLinks('blog', term.tree, term.nodeId, blogBase).map((s) => <Link key={s.href} href={s.href}>{s.name}</Link>)}
        </nav>
      )}
      <div className={`blog-archive__${settings?.archiveLayout || 'grid'}`}>
        {paged.items.map((post) => {
          const image = post.featuredImage && typeof post.featuredImage === 'object' ? (post.featuredImage as Media) : null
          const readTime = readingTimeLabel(post.readingTime)
          return (
            <Link key={post.id} href={blogPath(blogBase, `/${post.slug}`)} className="blog-card block">
              {image?.url && (
                <div className="blog-card__image mb-4 overflow-hidden">
                  <Image src={image.url} alt={post.title} width={640} height={420} style={{ width: '100%', height: 'auto', objectFit: 'cover' }} />
                </div>
              )}
              <div>
                <h2>{post.title}</h2>
                {post.excerpt && <p>{post.excerpt}</p>}
                {settings?.showDate !== false && post.publishedDate && (
                  <time dateTime={post.publishedDate} className="mt-2 block text-[0.75rem] opacity-60">
                    {new Date(post.publishedDate).toLocaleDateString()}
                  </time>
                )}
                {readTime && <span className="mt-1 block text-[0.75rem] opacity-60">{readTime}</span>}
              </div>
            </Link>
          )
        })}
      </div>
      {paged.pages > 1 && (
        <nav className="mt-8 flex items-center justify-between" aria-label="Pagination">
          {paged.page > 1 ? <Link href={archivePageHref(basePath, paged.page - 1)} rel="prev">Newer posts</Link> : <span />}
          <span className="opacity-60">Page {paged.page} of {paged.pages}</span>
          {paged.page < paged.pages ? <Link href={archivePageHref(basePath, paged.page + 1)} rel="next">Older posts</Link> : <span />}
        </nav>
      )}
    </div>
  )
  return renderWithTemplate({ kind: 'archive-category', ctx: { path, postCategories: [term.name] }, content: body })
}
