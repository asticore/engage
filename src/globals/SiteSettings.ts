import type { GlobalConfig } from '@/engine'

import { isAdmin } from '../access/ecommerceAccess'
import { featureToggleField } from '../features/featureToggleField'
import { provisionFeaturesBeforeChange } from '../features/provisionOnEnable'
import { DEFAULT_SITE_NAME } from '../features/brand/siteName'
import { sanitizeColourValue } from '../features/themeStyles/sanitize'

// Empty is allowed. Anything else must pass the same check the page's <style> output uses.
const validColour = (value: unknown) => !value || sanitizeColourValue(value) !== '' || 'Use a hex colour, rgb(), hsl() or transparent.'

/**
 * The sidebar and dashboard are server-rendered from these feature flags, so a
 * save has to drop whatever Next has cached for the admin route or the old menu
 * survives until the next hard navigation. Imported lazily and swallowed on
 * failure because the same hook runs from seeds and the CLI, where there is no
 * request scope for `revalidatePath` to act on.
 */
const revalidateAdmin = async (adminRoute: string): Promise<void> => {
  try {
    const { revalidatePath } = await import('next/cache')
    revalidatePath(adminRoute || '/admin', 'layout')
  } catch {
    // Not inside a request - nothing is cached to drop.
  }
}

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  dbName: 'eg_site_settings',
  label: 'General',
  hooks: {
    // A feature switched on for the first time gets its database tables before the save lands.
    beforeChange: [provisionFeaturesBeforeChange],
    afterChange: [
      async () => {
        const { invalidateHideSwitchCache } = await import('@/features/site/visibility')
        invalidateHideSwitchCache()
      },
      async ({ req }) => {
        await revalidateAdmin(req?.engine?.config?.routes?.admin ?? '/admin')
      },
      // Font files of fonts removed in this save are deleted from R2 once the save has committed.
      async ({ doc, previousDoc }) => {
        const before = (previousDoc as { theme?: { customFonts?: unknown } } | undefined)?.theme?.customFonts
        const after = (doc as { theme?: { customFonts?: unknown } } | undefined)?.theme?.customFonts
        const { removeDroppedFontFiles } = await import('@/features/fonts/cleanup')
        await removeDroppedFontFiles(before, after).catch((error: unknown) => console.error('Removing dropped font files failed.', error))
      },
    ],
  },
  admin: {
    group: 'Settings',
    description:
      'Site identity, theme, SEO defaults, and feature toggles. Header/menu and footer are their own sections below.',
  },
  access: {
    read: () => true,
    update: isAdmin,
  },
  fields: [
    {
      name: 'siteName',
      type: 'text',
      defaultValue: DEFAULT_SITE_NAME,
    },
    {
      name: 'tagline',
      type: 'text',
      defaultValue: 'A curated boutique for the modern romantic.',
    },
    {
      name: 'logo',
      type: 'upload',
      relationTo: 'media',
      admin: { description: 'Used in the header and footer (each can be toggled off independently).' },
    },
    {
      name: 'favicon',
      type: 'upload',
      relationTo: 'media',
    },
    {
      type: 'group',
      name: 'theme',
      label: 'Customise portal',
      admin: { description: 'Fonts you can use across the site, and the basic look. Once a theme is saved under Theming, colours come from there and the three old colours are not shown. The customer portal has its own look under Design, Customer portal.' },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'primaryColor',
              type: 'text',
              defaultValue: '#1f2230',
              validate: validColour,
              admin: {
                width: '33%',
                description: 'Ink / text color.',
                components: { Field: '@/admin/components/ColorPickerField#ColorPickerField' },
              },
            },
            {
              name: 'accentColor',
              type: 'text',
              defaultValue: '#2e3192',
              validate: validColour,
              admin: {
                width: '33%',
                description: 'Buttons, links, highlights.',
                components: { Field: '@/admin/components/ColorPickerField#ColorPickerField' },
              },
            },
            {
              name: 'backgroundColor',
              type: 'text',
              defaultValue: '#f5f3f5',
              validate: validColour,
              admin: {
                width: '33%',
                description: 'Page background.',
                components: { Field: '@/admin/components/ColorPickerField#ColorPickerField' },
              },
            },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              // Stores a built-in key (opensans, ...) or the id of a
              // font installed in customFonts below. FontPickerField lists both.
              name: 'headingFont',
              type: 'text',
              defaultValue: 'opensans',
              admin: {
                width: '50%',
                description: 'Built-in font or one installed below.',
                fontRole: 'heading',
                components: { Field: '@/admin/components/FontPickerField#FontPickerField' },
              },
            },
            {
              name: 'bodyFont',
              type: 'text',
              defaultValue: 'opensans',
              admin: {
                width: '50%',
                description: 'Built-in font or one installed below.',
                fontRole: 'body',
                components: { Field: '@/admin/components/FontPickerField#FontPickerField' },
              },
            },
          ],
        },
        {
          // Fonts added from the Fontsource/Google catalog or uploaded. The
          // FontsManagerField is the only UI for this value; it is a JSON array
          // of InstalledFont (see src/features/fonts/types.ts).
          name: 'customFonts',
          type: 'json',
          admin: {
            description: 'Install fonts from the Google Fonts or Fontsource catalog, or upload your own, then pick them above.',
            components: { Field: '@/admin/components/FontsManagerField#FontsManagerField' },
          },
        },
        {
          type: 'row',
          fields: [
            {
              name: 'buttonStyle',
              type: 'select',
              defaultValue: 'solid',
              admin: { width: '33%' },
              options: [
                { label: 'Solid', value: 'solid' },
                { label: 'Outline', value: 'outline' },
                { label: 'Pill', value: 'pill' },
              ],
            },
            {
              name: 'cornerStyle',
              type: 'select',
              defaultValue: 'soft',
              admin: { width: '33%' },
              options: [
                { label: 'Sharp corners', value: 'sharp' },
                { label: 'Soft corners', value: 'soft' },
                { label: 'Rounded', value: 'round' },
              ],
            },
            {
              name: 'hoverEffect',
              type: 'select',
              defaultValue: 'fade',
              admin: { width: '33%' },
              options: [
                { label: 'None', value: 'none' },
                { label: 'Fade', value: 'fade' },
                { label: 'Underline', value: 'underline' },
                { label: 'Color shift', value: 'color-shift' },
                { label: 'Lift', value: 'lift' },
              ],
            },
          ],
        },
      ],
    },
    {
      type: 'group',
      name: 'seo',
      label: 'SEO Defaults',
      admin: { description: 'Fallbacks used when a page/post/product does not set its own SEO fields.' },
      fields: [
        {
          name: 'titleTemplate',
          label: 'Page title pattern',
          type: 'text',
          defaultValue: `%s | ${DEFAULT_SITE_NAME}`,
          admin: { description: 'Use %s where the page title should go.' },
        },
        { name: 'defaultDescription', label: 'Default description', type: 'textarea', admin: { description: 'Used for search results and link previews when a page has no description of its own.' } },
        { name: 'defaultOgImage', label: 'Default share image', type: 'upload', relationTo: 'media', admin: { description: 'Shown when a page is shared on social media and has no image of its own.' } },
        { name: 'twitterHandle', label: 'X (Twitter) username', type: 'text', admin: { description: 'Your X / Twitter username, including the @.' } },
        { name: 'siteIndexable', type: 'checkbox', defaultValue: true, label: 'Site status', admin: { description: 'Shows Live or Staging. Turn on Hide from search engines to ask search engines not to index the whole site (useful during a relaunch).', components: { Field: '@/admin/components/SiteStatusField#SiteStatusField' } } },
      ],
    },
    {
      type: 'group',
      name: 'calendar',
      label: 'Calendar',
      admin: { description: 'The public events calendar. Allowed sites are managed from Events, Embed on another site.' },
      fields: [
        {
          name: 'embedOrigins',
          type: 'textarea',
          label: 'Websites allowed to show the calendar in a frame',
          admin: { description: 'One website address per line, for example https://example.com. Only these sites can frame /embed/calendar. Empty allows none.' },
        },
      ],
    },
    {
      type: 'group',
      name: 'pageEffects',
      label: 'Effects',
      admin: {
        description:
          'Site-wide cursor and scroll effects, so you do not need a Page effects element on every page. Off by default. Visitors who ask for reduced motion never see them.',
      },
      fields: [
        { name: 'enabled', type: 'checkbox', defaultValue: false, label: 'Turn on site-wide effects' },
        {
          name: 'cursor',
          type: 'select',
          defaultValue: 'none',
          label: 'Custom cursor',
          options: [
            { label: 'None', value: 'none' },
            { label: 'Ring', value: 'ring' },
            { label: 'Dot and ring', value: 'dot-ring' },
          ],
        },
        { name: 'scrollProgress', type: 'checkbox', defaultValue: false, label: 'Scroll progress bar' },
        { name: 'revealOnScroll', type: 'checkbox', defaultValue: false, label: 'Fade content in as it scrolls into view' },
        { name: 'preloader', type: 'checkbox', defaultValue: false, label: 'Loading screen until the page has loaded' },
        {
          name: 'preloaderSpinner',
          type: 'select',
          defaultValue: 'ring',
          label: 'Loading screen style',
          admin: { description: 'Shown only while the loading screen is on. Fades out after the page loads. Skipped for search engines.' },
          options: [
            { label: 'Ring', value: 'ring' }, { label: 'Dots', value: 'dots' }, { label: 'Bars', value: 'bars' },
            { label: 'Pulse', value: 'pulse' }, { label: 'Orbit', value: 'orbit' }, { label: 'Wave', value: 'wave' },
            { label: 'Square', value: 'square' },
          ],
        },
        {
          name: 'hideNativeCursor',
          type: 'checkbox',
          defaultValue: false,
          label: 'Hide the system pointer',
          admin: { description: 'Hides the normal pointer only when the custom cursor effect is on. Never applies on touch screens.' },
        },
      ],
    },
    {
      type: 'group',
      name: 'accountSettings',
      label: 'Customer accounts',
      admin: { description: 'Options for customer sign-in. Only used while the Customer accounts feature is on.' },
      fields: [
        {
          name: 'requireEmailVerification',
          type: 'checkbox',
          defaultValue: false,
          label: 'Require customers to verify their email before signing in',
          admin: { description: 'Off by default. Existing customers are not marked verified; with this on they confirm by email the next time they sign in.' },
        },
      ],
    },
    {
      // System record of the fresh-install questionnaire (see src/features/setup/questionnaire.ts).
      // Empty means the owner has not been asked yet. Hidden from the form; a save sends it back unchanged.
      name: 'setupQuestionnaire',
      type: 'json',
      admin: { hidden: true },
    },
    featureToggleField,
  ],
}
