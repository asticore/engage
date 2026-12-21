import type { EditorField } from './fieldTypes'
import type { ElementDef } from './registry'
import { WAVE63_ELEMENTS } from './wave63Defs'
import { LOOP_GRID_ELEMENTS } from './loopDefs'
import { WAVE65_SERVER_TYPES } from './wave65Defs'
import { WAVE66_ELEMENTS } from './wave66Defs'
import { WAVE69_ELEMENTS } from './wave69Defs'
import { WAVE70_SITEMAP_ELEMENTS, WAVE70_TITLE_ELEMENTS, WAVE70_WEATHER_ELEMENTS } from './wave70Defs'
import { WAVE67_ELEMENTS } from './wave67Defs'
import { CALENDAR_ELEMENTS } from './calendarDefs'
import { AFFILIATE_ELEMENTS } from './affiliateDefs'
import { REQUEST_BUTTON_ELEMENTS } from './requestButtonDefs'
import { BOOKING_ELEMENTS } from './bookingDefs'
import { CUSTOM_ELEMENT_ELEMENTS } from './customElementDefs'
import { EMBED_CODE_ELEMENTS } from './embedCodeDefs'
import { DROPDOWN_PANEL_ELEMENTS } from './dropdownPanelDefs'
import { TEMPLATE_PART_ELEMENTS } from './templatePartDefs'
import { COMING_SOON_ELEMENTS } from './comingSoonDefs'
import { SITE_CHROME_ELEMENTS } from './siteChromeDefs'
import { LEGACY_REPLACEMENT_ELEMENTS } from './legacyReplacementDefs'
import { SECTION_PARAM_ELEMENTS } from './sectionParamDefs'

/**
 * Wave 38: site elements. Each one reads live site data on the server (site settings, the Header menu, the blog)
 * and renders plain HTML with no client JS. Renderers live in src/components/blocks/elements/Wave38Elements.tsx and
 * are async server components, so they must never render in the editor canvas: CanvasBlockPreview shows a static
 * placeholder for every type in SITE_ELEMENT_TYPES instead.
 *
 * Icons are String.fromCodePoint escapes so this file stays ASCII.
 */

const opts = (...values: string[]) => values.map((v) => ({ label: v.charAt(0).toUpperCase() + v.slice(1).replace(/-/g, ' '), value: v }))
const text = (name: string, label: string, extra: Partial<EditorField> = {}): EditorField => ({ name, label, type: 'text', ...extra })
const select = (name: string, label: string, options: { label: string; value: string }[], extra: Partial<EditorField> = {}): EditorField => ({ name, label, type: 'select', width: 'half', options, ...extra })
const check = (name: string, label: string): EditorField => ({ name, label, type: 'checkbox' })
/** Range slider for a numeric prop. Stores a plain number. min/max mirror the renderer's clamp. */
const slider = (name: string, label: string, min: number, max: number, step = 1): EditorField => ({ name, label, type: 'range', width: 'half', min, max, step })

export const WAVE38_ELEMENTS: ElementDef[] = [
  {
    type: 'site-logo', label: 'Site logo', icon: String.fromCodePoint(0x25c9), category: 'siteMeta',
    description: 'The logo from Settings > General, linked to the home page. Shows the site name instead when no logo is set.',
    fields: [
      { name: 'logoId', label: 'Logo', type: 'select', optionsUrl: '/api/site-logos?options=1', options: [], helpText: 'Add more logos under Theme styles > Logos.' },
      slider('width', 'Width (px)', 40, 400),
      text('alt', 'Alt text', { helpText: 'Leave empty to use the site name.' }),
    ],
    defaultProps: () => ({ logoId: '', width: 160, alt: '' }),
  },
  {
    type: 'site-title', label: 'Site title', icon: String.fromCodePoint(0x2261), category: 'siteMeta',
    description: 'The site name and tagline from Settings > General. Pick the heading level that suits the page (only one h1 per page).',
    fields: [
      select('tag', 'HTML tag', opts('p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6')),
      check('showTagline', 'Show the tagline under the name'),
    ],
    defaultProps: () => ({ tag: 'p', showTagline: true }),
  },
  {
    type: 'nav-menu', label: 'Menu', icon: String.fromCodePoint(0x25be), category: 'siteMeta',
    description: 'A menu from Templates > Menus, with its dropdown items. Dropdowns open on hover or keyboard focus.',
    fields: [
      { name: 'menuId', label: 'Menu', type: 'select', optionsUrl: '/api/site-menus?options=1', options: [], helpText: 'Make menus under Templates > Menus.' },
      select('layout', 'Layout', [{ label: 'Horizontal', value: 'horizontal' }, { label: 'Vertical', value: 'vertical' }]),
      text('label', 'Accessible name', { helpText: 'Read out by screen readers, for example "Main menu".' }),
      select('mobileBreakpoint', 'Collapse to a menu button below', [
        { label: 'Never (always show the links)', value: 'never' },
        { label: '768px wide', value: '768' },
        { label: '1024px wide', value: '1024' },
      ], { helpText: 'Below this width the links hide behind a Menu button.' }),
      select('mobileStyle', 'Menu button style', [
        { label: 'Dropdown under the button', value: 'hamburger-dropdown' },
        { label: 'Off-canvas panel from the right', value: 'offcanvas' },
      ]),
      select('submenuStyle', 'Sub-menu style', [
        { label: 'Dropdown list', value: 'dropdown' },
        { label: 'Mega panel (columns, horizontal menus)', value: 'mega' },
      ]),
      check('sticky', 'Stick to the top of the page while scrolling'),
      check('onePage', 'One-page mode (smooth scroll to #anchor links)'),
    ],
    defaultProps: () => ({
      menuId: '',
      layout: 'horizontal',
      label: 'Main menu',
      mobileBreakpoint: 'never',
      mobileStyle: 'hamburger-dropdown',
      submenuStyle: 'dropdown',
      sticky: false,
      onePage: false,
    }),
  },
  {
    type: 'search-box', label: 'Search box', icon: String.fromCodePoint(0x2315), category: 'siteMeta',
    description: 'A search field that sends the visitor to the search results page at /search?q=.',
    fields: [
      text('placeholder', 'Placeholder'),
      text('buttonLabel', 'Button label'),
      check('liveResults', 'Show live suggestions while typing'),
      slider('maxResults', 'Suggestions to show (3-6)', 3, 6),
      check('showType', 'Show the result type (Page, Post...)'),
    ],
    defaultProps: () => ({ placeholder: 'Search', buttonLabel: 'Search', liveResults: true, maxResults: 6, showType: true }),
  },
  {
    type: 'chatbot', label: 'Chatbot', icon: String.fromCodePoint(0x1f4ac), category: 'siteMeta',
    description: 'A chat box that answers visitors from the FAQ, pages, posts and products, with links. Set it up under Chatbot in the admin. Shows nothing while the Chatbot feature is off.',
    fields: [],
    defaultProps: () => ({}),
  },
  {
    type: 'post-list', label: 'Latest posts', icon: String.fromCodePoint(0x25a6), category: 'siteMeta',
    description: 'The latest published blog posts, newest first (sticky posts first). Shows nothing when the blog is off or there are no posts.',
    fields: [
      slider('count', 'Number of posts (1-12)', 1, 12),
      text('category', 'Category (optional)', { helpText: 'Only posts in this category. Matches the category name, not case sensitive.' }),
      select('layout', 'Layout', opts('grid', 'list')),
      select('headingTag', 'Title heading level', opts('h2', 'h3', 'h4')),
      check('showImage', 'Show the featured image'),
      check('showExcerpt', 'Show the excerpt'),
      check('showDate', 'Show the date'),
    ],
    defaultProps: () => ({ count: 3, category: '', layout: 'grid', headingTag: 'h3', showImage: true, showExcerpt: true, showDate: true }),
  },
]

/** Element types that read live site data on the server. The editor canvas shows a placeholder for these. */
export const SITE_ELEMENT_TYPES: ReadonlySet<string> = new Set([...WAVE38_ELEMENTS.map((e) => e.type), 'loop', 'dynamic-text', ...WAVE63_ELEMENTS.map((e) => e.type), ...LOOP_GRID_ELEMENTS.map((e) => e.type), ...WAVE65_SERVER_TYPES, ...WAVE66_ELEMENTS.map((e) => e.type), ...WAVE69_ELEMENTS.map((e) => e.type), ...WAVE70_SITEMAP_ELEMENTS.map((e) => e.type), ...WAVE70_TITLE_ELEMENTS.map((e) => e.type), ...WAVE70_WEATHER_ELEMENTS.map((e) => e.type), ...WAVE67_ELEMENTS.map((e) => e.type), ...CALENDAR_ELEMENTS.map((e) => e.type), ...AFFILIATE_ELEMENTS.map((e) => e.type), ...REQUEST_BUTTON_ELEMENTS.map((e) => e.type), ...BOOKING_ELEMENTS.map((e) => e.type), ...EMBED_CODE_ELEMENTS.map((e) => e.type), ...CUSTOM_ELEMENT_ELEMENTS.map((e) => e.type), ...TEMPLATE_PART_ELEMENTS.map((e) => e.type), ...DROPDOWN_PANEL_ELEMENTS.map((e) => e.type), ...COMING_SOON_ELEMENTS.map((e) => e.type), ...SITE_CHROME_ELEMENTS.map((e) => e.type), ...LEGACY_REPLACEMENT_ELEMENTS.map((e) => e.type), ...SECTION_PARAM_ELEMENTS.map((e) => e.type)])
