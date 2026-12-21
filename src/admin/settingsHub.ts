/**
 * The settings screens that are not one of SETTINGS_PAGES, listed on the
 * Settings hub with a one-line description. `href` is relative to the admin
 * root. Globals with their own screen are listed by their /globals/<slug> route.
 *
 * Header and footer designs are templates (Templates hub). Their settings (logo, main menu, announcement bar, socials)
 * have their own screen, listed here; named menus are under Templates > Menus.
 */
export type HubScreen = {
  key: string
  label: string
  href: string
  description: string
}

export const HUB_SCREENS: HubScreen[] = [
  {
    key: 'header-footer',
    label: 'Header and footer',
    href: '/header-footer',
    description: 'Logo, main menu, announcement bar, socials and layout used by the header and footer.',
  },
]
