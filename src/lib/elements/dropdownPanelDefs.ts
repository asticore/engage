import type { ElementDef } from './registry'

/**
 * Dropdown or off-canvas panel: a button or link that opens a panel holding any site template (a loop, a popup, a
 * section you built). Use it for an account menu with a sign-out button, a mini cart, a language or currency
 * picker, a booking estimate and the like. Server rendered (SITE_ELEMENT_TYPES); renderer: DropdownPanelServer.tsx.
 */
export const DROPDOWN_PANEL_ELEMENTS: ElementDef[] = [
  {
    type: 'dropdown-panel',
    label: 'Dropdown or off-canvas panel',
    icon: String.fromCodePoint(0x25be),
    category: 'siteMeta',
    description: 'A button or link that opens a dropdown or a slide-in panel. Put any template inside: account links, a mini cart, a language picker, quick settings.',
    fields: [
      { name: 'label', label: 'Button text', type: 'text', helpText: 'Leave empty for an icon only button (set the accessible name below).' },
      {
        name: 'icon', label: 'Icon', type: 'select',
        options: [
          { label: 'None', value: 'none' },
          { label: 'Person', value: 'user' },
          { label: 'Cart', value: 'cart' },
          { label: 'Menu (three lines)', value: 'menu' },
          { label: 'Globe', value: 'globe' },
          { label: 'Settings', value: 'settings' },
          { label: 'Calendar', value: 'calendar' },
          { label: 'Chevron down', value: 'chevron' },
        ],
      },
      {
        name: 'badge', label: 'Live value on the button', type: 'select',
        options: [
          { label: 'None', value: 'none' },
          { label: 'Cart item count', value: 'cart-count' },
          { label: 'Cart total', value: 'cart-total' },
        ],
        helpText: 'Shown next to the text and updated as the cart changes.',
      },
      {
        name: 'mode', label: 'Opens as', type: 'select',
        options: [
          { label: 'Dropdown under the button', value: 'dropdown' },
          { label: 'Off-canvas panel from the right', value: 'offcanvas-right' },
          { label: 'Off-canvas panel from the left', value: 'offcanvas-left' },
          { label: 'Popup in the middle of the screen', value: 'modal' },
        ],
      },
      {
        name: 'openOn', label: 'Dropdown opens on', type: 'select',
        options: [{ label: 'Click', value: 'click' }, { label: 'Hover or click', value: 'hover' }],
        showIf: { field: 'mode', in: ['dropdown'] },
      },
      {
        name: 'align', label: 'Dropdown lines up with', type: 'select',
        options: [{ label: 'Left edge of the button', value: 'left' }, { label: 'Right edge of the button', value: 'right' }],
        showIf: { field: 'mode', in: ['dropdown'] },
      },
      { name: 'width', label: 'Panel width (px, 200-640)', type: 'range', min: 200, max: 640, step: 10 },
      {
        name: 'style', label: 'Button style', type: 'select',
        options: [
          { label: 'Plain link', value: 'link' },
          { label: 'Primary button', value: 'primary' },
          { label: 'Secondary button', value: 'secondary' },
        ],
      },
      { name: 'ariaLabel', label: 'Accessible name', type: 'text', helpText: 'Read out by screen readers, for example "Account menu".' },
      {
        name: 'templateId', label: 'Panel content', type: 'select', width: 'full',
        optionsUrl: '/api/admin-site-templates', options: [],
        helpText: 'Pick a template (Templates). A loop, popup or any section you built works. Turned-off templates show an empty panel.',
      },
    ],
    defaultProps: () => ({
      label: 'Account', icon: 'user', badge: 'none', mode: 'dropdown', openOn: 'click', align: 'right', width: 280,
      style: 'link', ariaLabel: 'Account menu', templateId: undefined,
    }),
  },
]
