import { describe, expect, it } from 'vitest'

import { copyImages, extractImageUrls, rewriteImageUrls } from '@/features/importContent/mediaRewrite'
import { planRedirects } from '@/features/importContent/redirects'
import { runImport, type ImportEngine } from '@/features/importContent/run'
import { readSite, restBase, siteRoot } from '@/features/importContent/wordpressRest'
import { parseWxr } from '@/features/importContent/wxr'
import type { ImportItem } from '@/features/importContent/types'

const WXR = `<?xml version="1.0"?><rss xmlns:wp="w" xmlns:dc="d" xmlns:content="c" xmlns:excerpt="e"><channel>
<item><title>Hello</title><link>https://old.example/2020/05/hello/</link><dc:creator>Sam</dc:creator><content:encoded><![CDATA[<p><img src="https://old.example/a.jpg"></p>]]></content:encoded><excerpt:encoded></excerpt:encoded><wp:post_id>1</wp:post_id><wp:post_date_gmt>2020-05-01 10:00:00</wp:post_date_gmt><wp:post_name>hello</wp:post_name><wp:status>publish</wp:status><wp:post_parent>0</wp:post_parent><wp:post_type>post</wp:post_type><category domain="category"><![CDATA[News]]></category><category domain="post_tag"><![CDATA[Tip]]></category></item>
</channel></rss>`

function engineStub() {
  const created: Array<{ collection: string; data: Record<string, unknown> }> = []
  const engine: ImportEngine = {
    find: async () => ({ docs: [] }),
    create: async (args) => {
      created.push({ collection: String(args.collection), data: args.data as Record<string, unknown> })
      return { id: created.length }
    },
    update: async () => ({}),
  }
  return { engine, created }
}

describe('WordPress import extras', () => {
  it('reads tags, author and old path from WXR', () => {
    const [item] = parseWxr(WXR).items
    expect(item.tags).toEqual(['Tip'])
    expect(item.categories).toEqual(['News'])
    expect(item.authorName).toBe('Sam')
    expect(item.oldPath).toBe('/2020/05/hello')
  })

  it('finds and rewrites image addresses', () => {
    const html = '<p><img src="https://a.test/x.jpg"><img src=\'https://a.test/x.jpg\'><img src="/rel.png"></p>'
    expect(extractImageUrls(html)).toEqual(['https://a.test/x.jpg'])
    const out = rewriteImageUrls(html, new Map([['https://a.test/x.jpg', '/media/x.jpg']]))
    expect(out).not.toContain('https://a.test/x.jpg')
    expect(out).toContain('/rel.png')
  })

  it('copies each image once and reports failures', async () => {
    let calls = 0
    const { map, report } = await copyImages(['https://a/1.jpg', 'https://a/1.jpg', 'https://a/bad.jpg'], async (url) => {
      calls++
      if (url.endsWith('bad.jpg')) throw new Error('no')
      return '/media/1.jpg'
    })
    expect(calls).toBe(2)
    expect(map.get('https://a/1.jpg')).toBe('/media/1.jpg')
    expect(report).toMatchObject({ copied: 1, failed: 1 })
  })

  it('plans one redirect per created item, skipping taken and identical paths', () => {
    const items = parseWxr(WXR).items
    const rows = [{ ref: 'r', title: 'Hello', type: 'post' as const, slug: 'hello', status: 'draft' as const, action: 'create' as const, reason: '', conflict: false }]
    expect(planRedirects(items, rows, new Set())).toEqual([{ from: '/2020/05/hello', to: '/blog/hello', ref: items[0].ref }])
    expect(planRedirects(items, rows, new Set(['/2020/05/hello']))).toEqual([])
  })

  it('runImport copies media, rewrites bodies, saves tags and creates redirects', async () => {
    const { engine, created } = engineStub()
    const result = await runImport(engine, {}, parseWxr(WXR).items, { conflicts: 'skip', keepPublished: false, allowed: { page: true, post: true } }, { copyMedia: async () => '/media/a.jpg', createRedirects: true })
    expect(result.imagesCopied).toBe(1)
    expect(result.redirectsCreated).toBe(1)
    const post = created.find((c) => c.collection === 'posts')!
    expect(JSON.stringify(post.data.content)).toContain('/media/a.jpg')
    expect(post.data.tags).toEqual([{ name: 'Tip' }])
    expect(created.find((c) => c.collection === 'redirects')!.data).toMatchObject({ fromPath: '/2020/05/hello', toPath: '/blog/hello', redirectType: '301' })
  })

  it('connects by site address using REST payloads', async () => {
    expect(siteRoot('example.com/blog')).toBe('https://example.com')
    expect(siteRoot('http://example.com')).toBeNull()
    expect(restBase('https://x.wordpress.com')).toContain('public-api.wordpress.com')
    const post = { id: 7, slug: 'p', link: 'https://example.com/p/', status: 'publish', date_gmt: '2021-01-02T03:04:05', title: { rendered: 'P &amp; Q' }, content: { rendered: '<p>Hi</p>' }, excerpt: { rendered: '<p>Ex</p>' }, _embedded: { author: [{ name: 'Ann' }], 'wp:term': [[{ taxonomy: 'category', name: 'Cat' }], [{ taxonomy: 'post_tag', name: 'T1' }]] } }
    const urls: string[] = []
    const result = await readSite('https://example.com', async (url) => {
      urls.push(url)
      return url.includes('/posts') ? [post] : []
    })
    expect(result.items).toHaveLength(1)
    const item = result.items[0] as ImportItem
    expect(item).toMatchObject({ title: 'P & Q', categories: ['Cat'], tags: ['T1'], authorName: 'Ann', oldPath: '/p' })
    expect(urls[0]).toContain('/wp-json/wp/v2/posts')
  })
})
