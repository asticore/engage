/**
 * The settings screens that are not one of SETTINGS_PAGES, listed on the
 * Settings hub with a one-line description. `href` is relative to the admin
 * root. Globals with their own screen are listed by their /globals/<slug> route.
 *
 * Header and footer are templates (Templates hub); menus are under Templates > Menus.
 */
export type HubScreen = {
  key: string
  label: string
  href: string
  description: string
}

export const HUB_SCREENS: HubScreen[] = [
]
