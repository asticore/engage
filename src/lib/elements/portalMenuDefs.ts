import type { ElementDef } from './registry'

/**
 * Portal menu: the links of the member area, as tabs across the page, a side list or a dropdown. The links are the
 * ones you list here, so any page you build can be added. Client rendered; renderer: PortalMenuElement.tsx.
 */
export const PORTAL_MENU_ELEMENTS: ElementDef[] = [
  {
    type: 'portal-menu',
    label: 'Member menu',
    icon: String.fromCodePoint(0x2630),
    category: 'siteMeta',
    description: 'The menu for your members: tabs, a side list or a dropdown. Add the account screens and any page you built. The page the visitor is on is highlighted.',
    fields: [
      {
        name: 'layout', label: 'Layout', type: 'select',
        options: [
          { label: 'Horizontal tabs', value: 'horizontal' },
          { label: 'Vertical list', value: 'vertical' },
          { label: 'Dropdown', value: 'dropdown' },
        ],
      },
      {
        name: 'style', label: 'Look', type: 'select',
        options: [{ label: 'Pills', value: 'pills' }, { label: 'Underline', value: 'underline' }, { label: 'Plain links', value: 'plain' }],
        showIf: { field: 'layout', in: ['horizontal', 'vertical'] },
      },
      { name: 'dropdownLabel', label: 'Dropdown button text', type: 'text', showIf: { field: 'layout', equals: 'dropdown' } },
      {
        name: 'items', label: 'Links', type: 'repeater',
        repeater: {
          fields: [
            { name: 'label', label: 'Text', type: 'text' },
            { name: 'href', label: 'Page address', type: 'text', helpText: 'For example /account/events or /member-resources.' },
          ],
        },
      },
      { name: 'showSignOut', label: 'Show a sign out button', type: 'checkbox' },
      { name: 'ariaLabel', label: 'Accessible name', type: 'text' },
    ],
    defaultProps: () => ({
      layout: 'horizontal', style: 'pills', dropdownLabel: 'Menu', showSignOut: true, ariaLabel: 'Member menu',
      items: [
        { label: 'Overview', href: '/account' },
        { label: 'Events', href: '/account/events' },
        { label: 'Helpful documents', href: '/account/documents' },
        { label: 'Newsletters', href: '/account/newsletters' },
        { label: 'Community businesses', href: '/account/businesses' },
        { label: 'Profile', href: '/account/profile' },
      ],
    }),
  },
]
