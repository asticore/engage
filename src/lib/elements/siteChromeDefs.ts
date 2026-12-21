import type { ElementDef } from './registry'

/**
 * Header and footer pieces, for the Header and Footer templates (the site has no built-in header or footer).
 * `announcement-bar`: a message strip with an optional link and a close button.
 * `header-behavior`: drop it in a header template to make the header stick, float over the page and turn transparent
 * until the visitor scrolls, then change (background, shadow, shrink or hide on scroll down).
 * `site-copyright`: the copyright line with the year filled in.
 * `built-with`: the small "Built with Engage" credit.
 * Server rendered (SITE_ELEMENT_TYPES); renderers: src/components/blocks/elements/SiteChromeElements.tsx.
 */
const check = (name: string, label: string, extra: Record<string, unknown> = {}) => ({ name, label, type: 'checkbox' as const, ...extra })

export const SITE_CHROME_ELEMENTS: ElementDef[] = [
  {
    type: 'announcement-bar',
    label: 'Announcement bar',
    icon: '\u{1F4E2}',
    category: 'siteMeta',
    description: 'A message strip for the top of the page, with an optional link and a close button. Put it above the logo and menu in a header template.',
    fields: [
      { name: 'text', label: 'Message', type: 'text' },
      { name: 'linkUrl', label: 'Link (optional)', type: 'text', helpText: 'A site path like /sale or a full https address.' },
      check('dismissible', 'Visitors can close it'),
      { name: 'background', label: 'Background', type: 'color', width: 'half' },
      { name: 'textColor', label: 'Text colour', type: 'color', width: 'half' },
    ],
    defaultProps: () => ({ text: 'Free shipping on orders over $50', linkUrl: '', dismissible: true, background: '#111827', textColor: '#ffffff' }),
  },
  {
    type: 'header-behavior',
    label: 'Header behaviour',
    icon: '\u{1F4CC}',
    category: 'siteMeta',
    description: 'Put this in a header template. It can make the header stick to the top, float over the page and be transparent until the visitor scrolls, then change (background, shadow, shrink, or hide while scrolling down). It draws nothing itself.',
    fields: [
      check('sticky', 'Stick to the top while scrolling'),
      check('transparentAtTop', 'Transparent at the top, floating over the page'),
      { name: 'threshold', label: 'Change after scrolling (px)', type: 'range', width: 'half', min: 10, max: 600, step: 10 },
      { name: 'scrolledBackground', label: 'Background after scrolling', type: 'color', width: 'half' },
      check('shadow', 'Shadow after scrolling'),
      check('shrink', 'Shrink after scrolling'),
      check('hideOnScrollDown', 'Hide while scrolling down, show when scrolling up'),
    ],
    defaultProps: () => ({ sticky: true, transparentAtTop: false, threshold: 80, scrolledBackground: '#ffffff', shadow: true, shrink: false, hideOnScrollDown: false }),
  },
  {
    type: 'site-copyright',
    label: 'Copyright line',
    icon: '\u00A9',
    category: 'siteMeta',
    description: 'The copyright line with the current year. Use {year} for the year and {site} for the site name.',
    fields: [{ name: 'text', label: 'Text', type: 'text' }],
    defaultProps: () => ({ text: '\u00A9 {year} {site}. All rights reserved.' }),
  },
  {
    type: 'built-with',
    label: 'Built with Engage',
    icon: '\u{1F517}',
    category: 'siteMeta',
    description: 'The small "Built with Engage" credit. Remove the element to hide it.',
    fields: [],
    defaultProps: () => ({}),
  },
]
