/**
 * The settings screens that are not one of SETTINGS_PAGES, listed on the
 * Settings hub with a one-line description. `href` is relative to the admin
 * root. Globals with their own screen are listed by their /globals/<slug> route.
 *
 * Header and footer are left out on purpose: they are edited under Templates.
 */
export type HubScreen = {
  key: string
  label: string
  href: string
  description: string
}

export const HUB_SCREENS: HubScreen[] = [
  {
    key: 'translations',
    label: 'Translations',
    href: '/translations',
    description: 'Every translation in one table, across all languages.',
  },
  {
    key: 'email-designer',
    label: 'Email design',
    href: '/email-designer',
    description: 'Lay out the look of emails: logo, colours, buttons and content blocks.',
  },

]
