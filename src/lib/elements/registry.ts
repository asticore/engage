import { FORM_ELEMENTS } from '@/features/forms/elementDefs'

import type { EditorField } from './fieldTypes'
import { WAVE26_ELEMENTS } from './wave26Defs'
import { WAVE36_ELEMENTS } from './wave36Defs'
import { WAVE37_ELEMENTS } from './wave37Defs'
import { WAVE38_ELEMENTS } from './wave38Defs'
import { WAVE43_ELEMENTS } from './wave43Defs'
import { WAVE44_ELEMENTS } from './wave44Defs'
import { WAVE47_ELEMENTS } from './wave47Defs'
import { WAVE48_ELEMENTS } from './wave48Defs'
import { WAVE49_ELEMENTS } from './wave49Defs'
import { WAVE50_ELEMENTS } from './wave50Defs'
import { WAVE60_ELEMENTS } from './wave60Defs'
import { WAVE63_ELEMENTS } from './wave63Defs'
import { LOOP_GRID_ELEMENTS } from './loopDefs'
import { WAVE64_ELEMENTS } from './wave64Defs'
import { WAVE65_ELEMENTS } from './wave65Defs'
import { WAVE66_ELEMENTS } from './wave66Defs'
import { WAVE67_ELEMENTS } from './wave67Defs'
import { UTILITY_ELEMENTS } from './utilityDefs'
import { THREE_D_ELEMENTS } from './threeDDefs'
import { CALENDAR_ELEMENTS } from './calendarDefs'
import { WAVE68_ELEMENTS } from './wave68Defs'
import { WAVE69_ELEMENTS } from './wave69Defs'
import { WAVE71_ELEMENTS } from './wave71Defs'
import { WAVE72_ELEMENTS } from './wave72Defs'
import { WAVE73_ELEMENTS } from './wave73Defs'
import { WAVE74_ELEMENTS } from './wave74Defs'
import { WAVE70_CHAT_ELEMENTS, WAVE70_CLIENT_ELEMENTS, WAVE70_PRELOADER_ELEMENTS, WAVE70_SITEMAP_ELEMENTS, WAVE70_TITLE_ELEMENTS, WAVE70_WEATHER_ELEMENTS } from './wave70Defs'
import { AFFILIATE_ELEMENTS } from './affiliateDefs'
import { REQUEST_BUTTON_ELEMENTS } from './requestButtonDefs'
import { BOOKING_ELEMENTS } from './bookingDefs'
import { CUSTOM_ELEMENT_ELEMENTS } from './customElementDefs'
import { EMBED_CODE_ELEMENTS } from './embedCodeDefs'
import { DROPDOWN_PANEL_ELEMENTS } from './dropdownPanelDefs'
import { PORTAL_MENU_ELEMENTS } from './portalMenuDefs'
import { TEMPLATE_PART_ELEMENTS } from './templatePartDefs'
import { COMING_SOON_ELEMENTS } from './comingSoonDefs'
import { LEGACY_REPLACEMENT_ELEMENTS } from './legacyReplacementDefs'
import { SECTION_PARAM_ELEMENTS } from './sectionParamDefs'
import { SITE_CHROME_ELEMENTS } from './siteChromeDefs'

/**
 * The per-element-type catalogue that lives inside the `element` block
 * (src/blocks/Element.ts). This is what makes the ~40-element library
 * possible without a schema cost per element - see that file's comment for
 * why. Every entry here is a row value, not a database column.
 *
 * Grouping: NOT Elementor's Free/Pro split - every element here is available
 * regardless of category, so a tier-based grouping would be meaningless (and
 * was explicitly ruled out). Grouped instead by what the element actually
 * does. This is the proposed scheme for the full ~40-element pass (Phase 4) -
 * flag any element that reads better under a different category once more of
 * them exist.
 */
export type ElementCategory = 'text' | 'media' | 'interactive' | 'marketing' | 'layout' | 'commerce' | 'siteMeta' | 'formFields'

export const ELEMENT_CATEGORIES: { key: ElementCategory; label: string }[] = [
  { key: 'text', label: 'Text' },
  { key: 'media', label: 'Media' },
  { key: 'interactive', label: 'Interactive' },
  { key: 'marketing', label: 'Marketing' },
  { key: 'layout', label: 'Layout' },
  { key: 'commerce', label: 'Shop' },
  { key: 'siteMeta', label: 'Site' },
  { key: 'formFields', label: 'Form fields' },
]

export type ElementDef = {
  type: string
  label: string
  /**
   * Plain-text icon glyph for now (matches every other icon in
   * blockSchemas.ts). Swap these for real FontAwesome icons in one pass once
   * the icon font is self-hosted under /public - not done yet, see the
   * Phase 1 note in the progress report.
   */
  icon: string
  category: ElementCategory
  description: string
  fields: EditorField[]
  defaultProps: () => Record<string, unknown>
  /** Hide from the element library/picker. The renderer stays so existing pages keep working. */
  hidden?: boolean
}

export const ELEMENTS: ElementDef[] = [
  {
    type: 'heading',
    label: 'Heading',
    icon: '🔠',
    category: 'text',
    description: 'A single heading line - pick its HTML tag independently of its visual size.',
    fields: [
      { name: 'text', label: 'Text', type: 'text', supportsMergeTags: true },
      {
        name: 'tag',
        label: 'HTML tag',
        type: 'select',
        width: 'half',
        options: [
          { label: 'H1', value: 'h1' },
          { label: 'H2', value: 'h2' },
          { label: 'H3', value: 'h3' },
          { label: 'H4', value: 'h4' },
          { label: 'H5', value: 'h5' },
          { label: 'H6', value: 'h6' },
          { label: 'Paragraph (p)', value: 'p' },
          { label: 'Div', value: 'div' },
          { label: 'Span', value: 'span' },
        ],
        helpText: 'Semantic level (for accessibility/SEO). Visual size is set on the Style tab.',
      },
      {
        name: 'align',
        label: 'Alignment',
        type: 'select',
        width: 'half',
        options: [
          { label: 'Left', value: 'left' },
          { label: 'Center', value: 'center' },
          { label: 'Right', value: 'right' },
        ],
      },
      { name: 'link', label: 'Link (optional)', type: 'link', helpText: 'Makes the whole heading clickable.' },
      {
        name: 'effect',
        label: 'Text effect',
        type: 'select',
        width: 'half',
        options: [
          { label: 'None', value: 'none' },
          { label: 'Two-tone', value: 'two-tone' },
          { label: 'Rotate words', value: 'rotate' },
          { label: 'Split reveal', value: 'split' },
          { label: 'Highlight', value: 'highlight' },
        ],
        helpText: 'How the words look. Each effect has its own fields below. Motion, hover and scroll effects are in Design > Effects.',
      },
      { name: 'secondText', label: 'Two-tone: second part', type: 'text', helpText: 'Shown after the text above, in the second colour.', showIf: { field: 'effect', equals: 'two-tone' } },
      { name: 'secondColour', label: 'Two-tone: second part colour', type: 'color', width: 'half', showIf: { field: 'effect', equals: 'two-tone' } },
      { name: 'words', label: 'Rotate: words', type: 'textarea', helpText: 'One word or phrase per line. The text above is shown before them.', showIf: { field: 'effect', equals: 'rotate' } },
      {
        name: 'speed',
        label: 'Rotate: speed',
        type: 'select',
        width: 'half',
        showIf: { field: 'effect', equals: 'rotate' },
        options: [
          { label: 'Slow', value: 'slow' },
          { label: 'Normal', value: 'normal' },
          { label: 'Fast', value: 'fast' },
        ],
      },
      {
        name: 'splitBy',
        label: 'Split: split by',
        type: 'select',
        width: 'half',
        showIf: { field: 'effect', equals: 'split' },
        options: [
          { label: 'Word', value: 'word' },
          { label: 'Letter', value: 'letter' },
        ],
      },
      {
        name: 'animation',
        label: 'Split: animation',
        type: 'select',
        width: 'half',
        showIf: { field: 'effect', equals: 'split' },
        options: [
          { label: 'Fade up', value: 'fade-up' },
          { label: 'Blur', value: 'blur' },
          { label: 'Slide', value: 'slide' },
        ],
      },
      { name: 'markerPhrase', label: 'Highlight: phrase to mark', type: 'text', helpText: 'Must appear in the text above.', showIf: { field: 'effect', equals: 'highlight' } },
      {
        name: 'markerStyle',
        label: 'Highlight: marker style',
        type: 'select',
        width: 'half',
        showIf: { field: 'effect', equals: 'highlight' },
        options: [
          { label: 'Underline', value: 'underline' },
          { label: 'Wavy underline', value: 'underline-wavy' },
          { label: 'Box', value: 'box' },
          { label: 'Circle', value: 'circle' },
        ],
      },
      { name: 'markerColour', label: 'Highlight: marker colour', type: 'color', width: 'half', showIf: { field: 'effect', equals: 'highlight' } },
    ],
    defaultProps: () => ({ text: 'New heading', tag: 'h2', align: 'left', effect: 'none' }),
  },
]

ELEMENTS.push({
  type: 'ad',
  label: 'Ad',
  icon: '📢',
  category: 'marketing',
  description: 'An ad slot. Shows a labelled placeholder here; real ads load on the live site after marketing consent.',
  fields: [
    { name: 'placement', label: 'Placement', type: 'select', optionsUrl: '/api/admin-ad-options?kind=placement', options: [], helpText: 'A placement from Ads > Placements.' },
    { name: 'unit', label: 'Or ad unit', type: 'select', optionsUrl: '/api/admin-ad-options?kind=unit', options: [], helpText: 'Pick a unit directly if you have no placement. The unit says whether Ad Manager, AdSense or header bidding fills it.' },
  ],
  defaultProps: () => ({ placement: '' }),
})

ELEMENTS.push({
  type: 'data-view',
  label: 'Table or chart',
  icon: '📊',
  category: 'interactive',
  description: 'A saved table or chart from Content > Tables and charts. It shows the live data on the page and a preview here.',
  fields: [{ name: 'view', label: 'Table or chart', type: 'relationship', relationTo: 'data-views', helpText: 'Pick one you built under Content > Tables and charts.' }],
  defaultProps: () => ({ view: undefined }),
})
ELEMENTS.push({
  type: 'content-slot',
  label: 'Template content',
  icon: '📄',
  category: 'layout',
  description: 'In a site template: the place where the page, post, product or event itself appears. A template without one shows its sections first and the content after them.',
  fields: [],
  defaultProps: () => ({}),
})
// Form-builder elements (form fields, steps, the Form placement, Button). Kept in the forms feature so
// this file only gains one registration.
ELEMENTS.push(...FORM_ELEMENTS)
ELEMENTS.push(...WAVE26_ELEMENTS)
ELEMENTS.push(...WAVE36_ELEMENTS)
ELEMENTS.push(...WAVE37_ELEMENTS)
ELEMENTS.push(...WAVE38_ELEMENTS)
ELEMENTS.push(...WAVE43_ELEMENTS)
ELEMENTS.push(...WAVE44_ELEMENTS)
ELEMENTS.push(...WAVE47_ELEMENTS)
ELEMENTS.push(...WAVE48_ELEMENTS)
ELEMENTS.push(...WAVE49_ELEMENTS)
ELEMENTS.push(...WAVE50_ELEMENTS)
ELEMENTS.push(...WAVE60_ELEMENTS)
ELEMENTS.push(...WAVE63_ELEMENTS)
ELEMENTS.push(...LOOP_GRID_ELEMENTS)
ELEMENTS.push(...WAVE64_ELEMENTS)
ELEMENTS.push(...WAVE65_ELEMENTS)
ELEMENTS.push(...WAVE66_ELEMENTS)
ELEMENTS.push(...WAVE67_ELEMENTS, ...CALENDAR_ELEMENTS)
ELEMENTS.push(...WAVE68_ELEMENTS)
ELEMENTS.push(...WAVE69_ELEMENTS)
ELEMENTS.push(...WAVE71_ELEMENTS)
ELEMENTS.push(...WAVE72_ELEMENTS)
ELEMENTS.push(...WAVE73_ELEMENTS)
ELEMENTS.push(...WAVE74_ELEMENTS)
ELEMENTS.push(...WAVE70_SITEMAP_ELEMENTS, ...WAVE70_CLIENT_ELEMENTS, ...WAVE70_CHAT_ELEMENTS, ...WAVE70_TITLE_ELEMENTS, ...WAVE70_PRELOADER_ELEMENTS, ...WAVE70_WEATHER_ELEMENTS)
ELEMENTS.push(...AFFILIATE_ELEMENTS)
ELEMENTS.push(...REQUEST_BUTTON_ELEMENTS)
ELEMENTS.push(...BOOKING_ELEMENTS)
ELEMENTS.push(...EMBED_CODE_ELEMENTS)
ELEMENTS.push(...CUSTOM_ELEMENT_ELEMENTS)
ELEMENTS.push(...TEMPLATE_PART_ELEMENTS)
ELEMENTS.push(...DROPDOWN_PANEL_ELEMENTS)
ELEMENTS.push(...PORTAL_MENU_ELEMENTS)
ELEMENTS.push(...UTILITY_ELEMENTS)
ELEMENTS.push(...THREE_D_ELEMENTS)
ELEMENTS.push(...COMING_SOON_ELEMENTS)
ELEMENTS.push(...LEGACY_REPLACEMENT_ELEMENTS)
ELEMENTS.push(...SECTION_PARAM_ELEMENTS)
ELEMENTS.push(...SITE_CHROME_ELEMENTS)

export function getElementDef(type: string): ElementDef | undefined {
  return ELEMENTS.find((e) => e.type === type)
}
