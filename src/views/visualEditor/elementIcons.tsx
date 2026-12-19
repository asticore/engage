import React from 'react'

/**
 * SVG icons for the element library tiles, quick insert and finder (Task 62zr). Emoji looked different on every
 * system and clashed with the SVG dock and Navigator icons. Each element is matched by words in its slug; anything
 * unmatched falls back to an icon for its category, so a new element never shows an emoji.
 */
type Shape = React.ReactNode

const SHAPES: Record<string, Shape> = {
  section: <rect x="3" y="5" width="18" height="14" rx="2" />,
  columns: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M12 5v14" /></>,
  heading: <path d="M6 4v16M18 4v16M6 12h12" />,
  text: <path d="M4 6h16M4 12h16M4 18h10" />,
  quote: <path d="M7 7h4v6H7zM7 13c0 2-1 4-3 4M15 7h4v6h-4zM15 13c0 2-1 4-3 4" />,
  list: <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />,
  button: <><rect x="3" y="8" width="18" height="8" rx="4" /><path d="M9 12h6" /></>,
  image: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></>,
  gallery: <><rect x="3" y="3" width="8" height="8" rx="1" /><rect x="13" y="3" width="8" height="8" rx="1" /><rect x="3" y="13" width="8" height="8" rx="1" /><rect x="13" y="13" width="8" height="8" rx="1" /></>,
  video: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m10 9 5 3-5 3z" /></>,
  audio: <path d="M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />,
  star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z" />,
  divider: <path d="M3 12h18M8 7h8M8 17h8" />,
  anchor: <><circle cx="12" cy="5" r="2" /><path d="M12 7v14M5 13a7 7 0 0 0 14 0M9 11h6" /></>,
  code: <path d="m8 7-5 5 5 5M16 7l5 5-5 5" />,
  map: <><path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>,
  table: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M3 15h18M9 4v16" /></>,
  timeline: <path d="M12 3v18M12 7h6M12 12H6M12 17h6" />,
  accordion: <><rect x="3" y="4" width="18" height="5" rx="1" /><rect x="3" y="11" width="18" height="9" rx="1" /></>,
  tabs: <><path d="M3 9h18v11H3z" /><path d="M3 9V5h7v4M10 5h6v4" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  progress: <><rect x="3" y="9" width="18" height="6" rx="3" /><path d="M6 12h7" /></>,
  alert: <><path d="M12 3 2 20h20z" /><path d="M12 10v4M12 17h.01" /></>,
  share: <><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></>,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></>,
  chat: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  cart: <><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.6L22 7H6" /></>,
  tag: <><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" /><circle cx="7.5" cy="7.5" r="1.5" /></>,
  card: <><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  lock: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  form: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
  input: <><rect x="3" y="7" width="18" height="10" rx="2" /><path d="M7 10v4" /></>,
  checkbox: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="m8 12 3 3 5-6" /></>,
  radio: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3.5" /></>,
  select: <><rect x="3" y="7" width="18" height="10" rx="2" /><path d="m14 11 2 2 2-2" /></>,
  upload: <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />,
  pen: <path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z" />,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
  loop: <path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3" />,
  puzzle: <path d="M10 3h4v3a2 2 0 1 0 4 0V3h3v7h-3a2 2 0 1 0 0 4h3v7h-7v-3a2 2 0 1 0-4 0v3H3v-7h3a2 2 0 1 0 0-4H3V3z" />,
  sparkle: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />,
  qr: <><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><path d="M14 14h3v3M21 14v7h-4M14 21h.01" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5" /></>,
  box: <><path d="M21 8 12 3 3 8v8l9 5 9-5z" /><path d="m3 8 9 5 9-5M12 13v8" /></>,
  file: <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6" /></>,
  layers: <><path d="M12 2 2 7l10 5 10-5-10-5z" /><path d="m2 17 10 5 10-5M2 12l10 5 10-5" /></>,
  pointer: <path d="m4 4 7 17 2.5-7.5L21 11z" />,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />,
  hash: <path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18" />,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
}

/** Words in a slug, checked in order; the first match wins. */
const RULES: [RegExp, string][] = [
  [/ff-text/, 'input'],
  [/^element:card$/, 'section'],
  [/qr/, 'qr'],
  [/coupon/, 'tag'],
  [/^section$|section-instance|section-params/, 'section'],
  [/inner-section|bento|content-slot|columns/, 'columns'],
  [/reusable|template-part|custom-element/, 'puzzle'],
  [/^loop$|loop|archive-grid|post-list|product-grid|event-grid/, 'loop'],
  [/heading|title|site-title|archive-title/, 'heading'],
  [/quote|testimonial/, 'quote'],
  [/definition-list|taxonomy|^element:list$|faq/, 'list'],
  [/toc|breadcrumb|sitemap|pagination|post-navigation|nav-menu|portal-menu|dropdown/, 'menu'],
  [/text|excerpt|description|ticker|dynamic-text|ff-html|meta$/, 'text'],
  [/button|cta|floating-action|request/, 'button'],
  [/gallery|product-images|image-accordion/, 'gallery'],
  [/logo|featured-image|image|before-after|comparison|hotspot/, 'image'],
  [/video|lottie|model-viewer/, 'video'],
  [/audio|playlist/, 'audio'],
  [/star|rating|reviews|ff-nps/, 'star'],
  [/divider|draw-line/, 'divider'],
  [/anchor/, 'anchor'],
  [/html|code|embed/, 'code'],
  [/map/, 'map'],
  [/table|matrix/, 'table'],
  [/timeline/, 'timeline'],
  [/accordion|popup|tooltip|content-switcher|age-gate/, 'accordion'],
  [/tabs|slides/, 'tabs'],
  [/countdown|clock|business-hours|ff-time|preloader/, 'clock'],
  [/calendar|booking|appointment|ff-date/, 'calendar'],
  [/chart|counter|data-view/, 'chart'],
  [/progress|ff-step/, 'progress'],
  [/alert/, 'alert'],
  [/social|share/, 'share'],
  [/search|archive-filter/, 'search'],
  [/chat|comments|poll/, 'chat'],
  [/coupon|price|billing|affiliate|tag/, 'tag'],
  [/cart|checkout|add-to-cart/, 'cart'],
  [/pay|ff-payment/, 'card'],
  [/card|author|my-account|registration/, 'user'],
  [/login|password|lock/, 'lock'],
  [/ff-email|signup|coming-soon/, 'mail'],
  [/ff-phone/, 'phone'],
  [/ff-number|ff-calculation/, 'hash'],
  [/ff-checkbox|ff-consent/, 'checkbox'],
  [/ff-radio/, 'radio'],
  [/ff-select/, 'select'],
  [/ff-file|pdf/, 'upload'],
  [/ff-signature/, 'pen'],
  [/ff-hidden/, 'eye'],
  [/ff-|search-box/, 'input'],
  [/form/, 'form'],
  [/language|world/, 'globe'],
  [/weather|dark-mode/, 'sun'],
  [/product|stock|configurator/, 'box'],
  [/page-effects|icon/, 'sparkle'],
  [/ad$|element:ad/, 'pointer'],
]

const CATEGORY_SHAPE: Record<string, string> = {
  layout: 'section',
  'el:layout': 'columns',
  'el:text': 'text',
  media: 'image',
  'el:media': 'image',
  'el:interactive': 'pointer',
  basic: 'layers',
  'el:marketing': 'sparkle',
  'el:commerce': 'cart',
  'el:siteMeta': 'globe',
  dynamic: 'loop',
  formFields: 'input',
}

/** The icon name for a slug, falling back to its category. Exported for tests. */
export function elementIconName(slug: string, category?: string): string {
  for (const [pattern, name] of RULES) if (pattern.test(slug)) return name
  return (category && CATEGORY_SHAPE[category]) || 'layers'
}

export function ElementIcon({ slug, category, size = 20, name }: { slug?: string; category?: string; size?: number; name?: string }) {
  const shape = SHAPES[name ?? elementIconName(slug ?? '', category)] ?? SHAPES.layers
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flex: 'none' }}
    >
      {shape}
    </svg>
  )
}
