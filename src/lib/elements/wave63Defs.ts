import type { ElementDef } from './registry'

/**
 * Wave 63: template widgets. Server-rendered from the per-request block context (src/lib/blockContext.ts), so they
 * fill in on single post, product and page templates. Renderers: src/components/blocks/elements/Wave63Server.tsx.
 * Related items: use the Loop element with "Related" ticked instead.
 */

const labelled = (pairs: [string, string][]) => pairs.map(([value, label]) => ({ label, value }))

export const WAVE63_ELEMENTS: ElementDef[] = [
  {
    type: 'post-comments', label: 'Post comments', icon: String.fromCodePoint(0x1f4ac), category: 'siteMeta',
    description: 'The comments and the comment form for the post, page or product being viewed. Shows nothing while the Comments section is off. Moderation, closing and spam rules come from Comments in the admin.',
    fields: [],
    defaultProps: () => ({}),
  },
  {
    type: 'post-title', label: 'Post title', icon: String.fromCodePoint(0x1f4dd), category: 'siteMeta',
    description: 'The title of the post, product or page being viewed.',
    fields: [{ name: 'level', label: 'Heading level', type: 'select', width: 'half', options: labelled([['h1', 'Heading 1'], ['h2', 'Heading 2'], ['h3', 'Heading 3'], ['h4', 'Heading 4'], ['h5', 'Heading 5'], ['h6', 'Heading 6']]) }],
    defaultProps: () => ({ level: 'h1' }),
  },
  {
    type: 'post-featured-image', label: 'Post featured image', icon: String.fromCodePoint(0x1f5bc), category: 'siteMeta',
    description: 'The featured picture of the post being viewed.',
    fields: [],
    defaultProps: () => ({}),
  },
  {
    type: 'post-excerpt', label: 'Post excerpt', icon: String.fromCodePoint(0x1f4c4), category: 'siteMeta',
    description: 'The short summary of the post being viewed.',
    fields: [],
    defaultProps: () => ({}),
  },
  {
    type: 'post-meta', label: 'Post meta', icon: String.fromCodePoint(0x1f3f7), category: 'siteMeta',
    description: 'Author, date and categories of the post being viewed.',
    fields: [
      { name: 'showAuthor', label: 'Show author', type: 'checkbox' },
      { name: 'showDate', label: 'Show date', type: 'checkbox' },
      { name: 'showCategories', label: 'Show categories', type: 'checkbox' },
      { name: 'format', label: 'Date style', type: 'select', width: 'half', options: labelled([['short', 'Short (20/10/2026)'], ['long', 'Long (20 October 2026)']]) },
    ],
    defaultProps: () => ({ showAuthor: true, showDate: true, showCategories: true, format: 'long' }),
  },
  {
    type: 'product-price', label: 'Product price', icon: String.fromCodePoint(0x1f4b2), category: 'siteMeta',
    description: 'The price of the product being viewed.',
    fields: [],
    defaultProps: () => ({}),
  },
  {
    type: 'archive-grid', label: 'Archive grid', icon: String.fromCodePoint(0x1f5c2), category: 'siteMeta',
    description: 'The items of the archive being viewed (blog posts or products), in a grid with Newer and Older links when there is more than one page.',
    fields: [
      { name: 'columns', label: 'Columns', type: 'select', width: 'half', options: labelled([['2', '2'], ['3', '3'], ['4', '4']]) },
      { name: 'showImage', label: 'Show the picture', type: 'checkbox' },
      { name: 'showExcerpt', label: 'Show the excerpt', type: 'checkbox' },
      { name: 'showDate', label: 'Show the date', type: 'checkbox' },
    ],
    defaultProps: () => ({ columns: '3', showImage: true, showExcerpt: true, showDate: true }),
  },
  {
    type: 'auto-breadcrumbs', label: 'Auto breadcrumbs', icon: String.fromCodePoint(0x1f9ed), category: 'siteMeta',
    description: 'Home > section > current page trail, built from the page address. Separator, Home label, whether the last crumb is a link and structured data are set sitewide in SEO settings, Breadcrumbs; the two fields here override them for this trail.',
    fields: [
      { name: 'homeLabel', label: 'Home label', type: 'text', width: 'half', helpText: 'Leave empty to use the sitewide label.' },
      { name: 'separator', label: 'Separator', type: 'select', width: 'half', options: [{ label: 'Sitewide setting', value: '' }, { label: '/', value: '/' }, { label: '>', value: '>' }, { label: '\u203a', value: '\u203a' }, { label: '|', value: '|' }, { label: '-', value: '-' }, { label: '\u2022', value: '\u2022' }] },
    ],
    defaultProps: () => ({ homeLabel: '', separator: '' }),
  },
]
