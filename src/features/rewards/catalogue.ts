/** What the rewards shop sells and the reward chest can give. Pure data, safe for the browser. Mascot outfits are not built yet. */

export const ADMIN_THEMES = ['sunset', 'ocean', 'neon', 'forest'] as const
export type AdminTheme = (typeof ADMIN_THEMES)[number]

export const PROFILE_FRAMES = ['bronze', 'silver', 'gold'] as const
export type ProfileFrame = (typeof PROFILE_FRAMES)[number]

/** The id that buys or gives one extra streak pause week instead of an unlock. */
export const PAUSE_ITEM = 'pause'

export type ShopItem = { id: string; kind: 'theme' | 'frame' | 'pause'; name: string; price: number }

export const SHOP_ITEMS: readonly ShopItem[] = [
  ...ADMIN_THEMES.map((name): ShopItem => ({ id: `theme:${name}`, kind: 'theme', name, price: 300 })),
  ...PROFILE_FRAMES.map((name, i): ShopItem => ({ id: `frame:${name}`, kind: 'frame', name, price: [100, 250, 500][i] })),
  { id: PAUSE_ITEM, kind: 'pause', name: PAUSE_ITEM, price: 200 },
]

/** The most unused pause weeks a person can buy up to. The chest can go past it. */
export const PAUSES_MAX = 4
