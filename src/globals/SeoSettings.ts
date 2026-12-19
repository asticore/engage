import type { GlobalConfig } from '@/engine'

import { isAdmin } from '../access/ecommerceAccess'
import { indexNowKeyBeforeChange } from '@/features/seo/indexNowKey'
import { validateBlogBaseField, validateShopBaseField } from '@/features/seo/permalinkValidate'

/**
 * Site-wide SEO and analytics defaults.
 *
 * These are FALLBACKS. A page, post or product that fills in its own SEO
 * fields always wins - nothing here overwrites a value someone typed on the
 * document itself.
 *
 * The verification and analytics IDs are public by design: they end up in the
 * page source of every visitor's browser anyway, so they are not treated as
 * secrets and are readable through the public API like the rest of this global.
 *
 * `customCode` is the one genuinely dangerous group here - see the warning on
 * it. It is kept in its own group so it is hard to paste into by accident.
 */
export const SeoSettings: GlobalConfig = {
  slug: 'seo-settings',
  label: 'SEO & Analytics',
  dbName: 'eg_seo_settings',
  hooks: {
    beforeChange: [indexNowKeyBeforeChange],
    afterChange: [
      // A saved blog address takes effect in this isolate at once (Task 16e).
      async () => {
        const { invalidateBlogBaseCache } = await import('@/features/seo/permalinkStore')
        invalidateBlogBaseCache()
      },
      // The header, blocked-path and llms.txt rules are held in memory for a minute on each isolate. Saving
      // them drops this isolate's copy at once (other isolates still wait out their minute).
      async () => {
        const { invalidateServerRulesCache } = await import('@/features/seo/serverRules')
        invalidateServerRulesCache()
      },
    ],
  },
  admin: {
    group: 'Settings',
    description:
      'Search engine and analytics defaults for the whole site. Individual pages can override the title and description on their own SEO tab.',
  },
  access: {
    read: () => true,
    update: isAdmin,
  },
  fields: [
    {
      type: 'group',
      name: 'defaults',
      label: 'Defaults and templates',
      admin: {
        description:
          'Used whenever a page has not set its own title, description or share image.',
      },
      fields: [
        {
          name: 'titleTemplate',
          label: 'Page title pattern',
          type: 'text',
          defaultValue: '%page% | %site%',
          admin: {
            description:
              'How browser tab titles are built. %page% is replaced with the page name and %site% with your site name.',
          },
        },
        {
          name: 'metaDescription',
          type: 'textarea',
          admin: {
            description:
              'The summary search engines show under your link. Aim for roughly 150 characters - longer gets cut off.',
          },
        },
        {
          type: 'row',
          fields: [
            {
              name: 'defaultOgImage',
              label: 'Default share image',
              type: 'upload',
              relationTo: 'media',
              admin: {
                width: '50%',
                description: 'The picture used when someone shares a link. 1200x630 pixels works best.',
              },
            },
            {
              name: 'twitterHandle',
              label: 'X (Twitter) username',
              type: 'text',
              admin: { width: '50%', description: 'Your X / Twitter username, including the @.' },
            },
          ],
        },
      ],
    },
    {
      type: 'group',
      name: 'templates',
      label: 'Templates by content type',
      admin: {
        description:
          'Titles and descriptions used for a page, post, product, event or course that has no SEO title or description of its own. Tokens you can use: %title% (the item name), %site% (your site name), %sep% (a separator, |), %excerpt% (short summary), %category% (first category), %price% (price), %date% (date). Unknown tokens are removed. Leave a box blank to keep the normal defaults.',
      },
      fields: [
        {
          name: 'pageTitleTemplate',
          type: 'text',
          admin: {
            description: 'Title for pages without their own SEO title. Example: %title% %sep% %site%',
          },
        },
        {
          name: 'pageDescriptionTemplate',
          type: 'textarea',
          admin: {
            description: 'Description for pages without their own SEO description. Trimmed to 160 characters.',
          },
        },
        {
          name: 'postTitleTemplate',
          type: 'text',
          admin: {
            description: 'Title for posts without their own SEO title. Example: %title% %sep% %category% %sep% %site%',
          },
        },
        {
          name: 'postDescriptionTemplate',
          type: 'textarea',
          admin: {
            description: 'Description for posts without their own SEO description. Example: %excerpt%',
          },
        },
        {
          name: 'productTitleTemplate',
          type: 'text',
          admin: {
            description: 'Title for products without their own SEO title. Example: %title% %sep% %price% %sep% %site%',
          },
        },
        {
          name: 'productDescriptionTemplate',
          type: 'textarea',
          admin: {
            description: 'Description for products without their own SEO description. Example: %excerpt%',
          },
        },
        {
          name: 'eventTitleTemplate',
          type: 'text',
          admin: {
            description: 'Title for events without their own SEO title. Example: %title% %sep% %date% %sep% %site%',
          },
        },
        {
          name: 'eventDescriptionTemplate',
          type: 'textarea',
          admin: {
            description: 'Description for events without their own SEO description. Example: %excerpt%',
          },
        },
        {
          name: 'courseTitleTemplate',
          type: 'text',
          admin: {
            description: 'Title for courses without their own SEO title. Example: %title% %sep% %site%',
          },
        },
        {
          name: 'courseDescriptionTemplate',
          type: 'textarea',
          admin: {
            description: 'Description for courses without their own SEO description. Example: %excerpt%',
          },
        },
      ],
    },
    {
      type: 'group',
      name: 'indexing',
      label: 'Indexing and sitemap',
      admin: {
        description:
          'Controls whether search engines are allowed to list your pages in their results.',
      },
      fields: [
        {
          name: 'allowIndexing',
          type: 'checkbox',
          defaultValue: true,
          admin: {
            description:
              'Turn this off to ask search engines to keep the entire site out of their results - handy before launch. Remember to turn it back on.',
          },
        },
        {
          name: 'noindexPaths',
          type: 'textarea',
          admin: {
            description:
              'Pages you want hidden from search results while the rest of the site stays visible. One address per line, for example /thank-you.',
          },
        },
        {
          name: 'customRobotsTxt',
          type: 'textarea',
          admin: {
            description:
              'Leave blank and a sensible robots.txt is generated for you. Anything typed here replaces it completely.',
          },
        },
        {
          name: 'disallowAiTraining',
          type: 'checkbox',
          defaultValue: false,
          label: 'Ask AI companies not to train on this site',
          admin: {
            description:
              'Adds rules to robots.txt asking AI training crawlers (GPTBot, ClaudeBot, Google-Extended, CCBot and others) to stay away. Search engines such as Google and Bing are not affected. This is a request, not a block: well-behaved crawlers follow it, others may not. Also added to a custom robots.txt.',
          },
        },
      ],
    },
    {
      type: 'group',
      name: 'sitemap',
      label: 'Sitemap',
      admin: {
        description: 'The index of your pages that search engines read to find everything.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'enabled', type: 'checkbox', defaultValue: true, admin: { width: '50%' } },
            {
              name: 'changeFrequency',
              type: 'select',
              defaultValue: 'weekly',
              admin: { width: '50%', description: 'A hint about how often your pages change. A rough guess is fine.' },
              options: [
                { label: 'Always', value: 'always' },
                { label: 'Hourly', value: 'hourly' },
                { label: 'Daily', value: 'daily' },
                { label: 'Weekly', value: 'weekly' },
                { label: 'Monthly', value: 'monthly' },
                { label: 'Yearly', value: 'yearly' },
                { label: 'Never', value: 'never' },
              ],
            },
          ],
        },
        {
          name: 'excludePaths',
          type: 'textarea',
          admin: { description: 'Addresses to leave out of the sitemap. One per line.' },
        },
      ],
    },
    {
      type: 'group',
      name: 'verification',
      label: 'Verification',
      admin: {
        description:
          'Codes each search engine gives you to prove you own this site. Paste in just the code, not the whole tag they show you.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'google',
              type: 'text',
              admin: {
                width: '33%',
                hidden: true,
                description: 'Moved to Site settings > Integrations > Google.',
              },
            },
            { name: 'bing', type: 'text', admin: { width: '33%', description: 'From Bing Webmaster Tools.' } },
            { name: 'pinterest', type: 'text', admin: { width: '33%', description: 'From Pinterest business settings.' } },
          ],
        },
      ],
    },
    {
      type: 'group',
      name: 'schema',
      label: 'Schema (organisation)',
      admin: {
        description:
          'Extra background detail search engines use to build your business panel in results.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'organisationName',
              type: 'text',
              admin: { width: '50%', description: 'The legal or trading name people search for.' },
            },
            {
              name: 'type',
              type: 'select',
              defaultValue: 'business',
              admin: { width: '50%', description: 'What this site represents.' },
              options: [
                { label: 'Local business', value: 'business' },
                { label: 'Organisation', value: 'organisation' },
                { label: 'Person', value: 'person' },
              ],
            },
          ],
        },
        {
          name: 'logo',
          type: 'upload',
          relationTo: 'media',
          admin: { description: 'A square logo on a plain background reads best in search results.' },
        },
        {
          name: 'sameAs',
          type: 'array',
          labels: { singular: 'Profile', plural: 'Profiles' },
          admin: {
            description:
              'Links to your profiles elsewhere - Instagram, Facebook, LinkedIn. This is how search engines connect them to you.',
          },
          fields: [{ name: 'url', type: 'text' }],
        },
      ],
    },
    {
      type: 'group',
      name: 'breadcrumbs',
      label: 'Breadcrumbs',
      admin: {
        description: 'How the automatic breadcrumb trail looks on every page, and whether pages describe it to search engines. These apply only while the SEO feature is on; otherwise the defaults are used. A Breadcrumbs element can override the separator and the Home label.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'separator',
              type: 'select',
              defaultValue: '/',
              options: [
                { label: '/', value: '/' },
                { label: '>', value: '>' },
                { label: '\u203a', value: '\u203a' },
                { label: '|', value: '|' },
                { label: '-', value: '-' },
                { label: '\u2022', value: '\u2022' },
              ],
              admin: { width: '33%', description: 'The character shown between the steps of the trail, for example Home / Shop / Item.' },
            },
            { name: 'homeLabel', type: 'text', defaultValue: 'Home', admin: { width: '33%', description: 'The first crumb, for example Home or Start.' } },
            { name: 'linkLast', type: 'checkbox', defaultValue: false, admin: { width: '33%', description: 'Make the current page a link too. Off is the usual choice.' } },
          ],
        },
        {
          name: 'structuredData',
          type: 'checkbox',
          defaultValue: true,
          admin: { description: 'Tell search engines about the trail (BreadcrumbList), so it can show in results.' },
        },
        {
          type: 'row',
          fields: [
            { name: 'textColor', type: 'text', admin: { width: '33%', description: 'Text colour of the automatic trail, like #555555. Empty keeps the theme colour. A Breadcrumbs element has its own design panel.' } },
            { name: 'linkColor', type: 'text', admin: { width: '33%', description: 'Link colour, like #0a58ca. Empty keeps the theme colour.' } },
            {
              name: 'fontSize',
              type: 'select',
              options: [
                { label: 'Theme size', value: '' },
                { label: 'Small', value: 'small' },
                { label: 'Large', value: 'large' },
              ],
              admin: { width: '33%', description: 'Size of the automatic trail.' },
            },
          ],
        },
      ],
    },
    {
      type: 'group',
      name: 'permalinks',
      label: 'Permalinks',
      admin: {
        description:
          'The first part of the blog address and of the shop address. Changing one moves the blog or the shop (product pages and product categories too) to the new address, and the old /blog or /shop addresses redirect to it.',
      },
      fields: [
        {
          name: 'blogBase',
          type: 'text',
          label: 'Blog address',
          defaultValue: 'blog',
          validate: validateBlogBaseField(),
          admin: {
            placeholder: 'blog',
            description:
              'One part of the address, such as news (lowercase letters, digits and hyphens, 3 to 40 characters). Leave as blog to keep /blog. The site words, the admin and sign-in addresses, and a page with the same address are refused. Sitemap and canonical tags use the new address at once.',
          },
        },
        {
          name: 'shopBase',
          type: 'text',
          label: 'Shop address',
          defaultValue: 'shop',
          validate: validateShopBaseField(),
          admin: {
            placeholder: 'shop',
            description:
              'One part of the address, such as store (lowercase letters, digits and hyphens, 3 to 40 characters). Leave as shop to keep /shop. Product pages and product categories move with it. The site words, the admin and sign-in addresses, the blog address, and a page with the same address are refused. Sitemap and canonical tags use the new address at once.',
          },
        },
      ],
    },
    {
      type: 'group',
      name: 'indexNow',
      label: 'IndexNow',
      admin: {
        description:
          'Tells Bing, Yandex and other IndexNow search engines right away when a page, post, product or event is published, changed or removed.',
      },
      fields: [
        {
          name: 'enabled',
          type: 'checkbox',
          defaultValue: false,
          admin: { description: 'Send URL updates to IndexNow. Off by default.' },
        },
        {
          name: 'key',
          type: 'text',
          admin: {
            readOnly: true,
            description: 'Created for you the first time IndexNow is turned on. Search engines read it to check the site is yours.',
          },
        },
      ],
    },
    {
      type: 'group',
      name: 'siteFiles',
      label: 'Site files',
      admin: {
        description:
          'Small plain-text files that search engines, AI tools and security researchers look for at fixed addresses. A file with nothing to say is not served.',
      },
      fields: [
        {
          name: 'overview',
          type: 'text',
          admin: {
            components: {
              Field: '@/features/seo/admin/SiteFilesField#SiteFilesField',
            },
          },
        },
        {
          type: 'row',
          fields: [
            {
              name: 'llmsEnabled',
              type: 'checkbox',
              defaultValue: true,
              admin: {
                width: '50%',
                description: 'Serve /llms.txt and /llms-full.txt, a plain-text guide to your site for AI tools.',
              },
            },
            {
              name: 'llmsIncludeCollections',
              type: 'select',
              hasMany: true,
              defaultValue: ['pages', 'posts'],
              options: [
                { label: 'Pages', value: 'pages' },
                { label: 'Posts', value: 'posts' },
                { label: 'Products', value: 'products' },
                { label: 'Events', value: 'events' },
              ],
              admin: {
                width: '50%',
                description: 'Which content goes into llms.txt. Leave every box empty to use Pages and Posts.',
              },
            },
          ],
        },
        {
          name: 'llmsTitle',
          type: 'text',
          admin: { description: 'The heading of llms.txt. Leave blank to use your site name.' },
        },
        {
          name: 'llmsSummary',
          type: 'textarea',
          admin: { description: 'A short paragraph describing the site, placed under the heading.' },
        },
        {
          name: 'llmsExcludePaths',
          type: 'textarea',
          admin: { description: 'Addresses to leave out of llms.txt and llms-full.txt. One per line.' },
        },
        {
          type: 'row',
          fields: [
            {
              name: 'securityTxtContact',
              type: 'text',
              admin: {
                width: '50%',
                description: 'Where to report security problems: an email address or a URL. Required for security.txt.',
              },
            },
            {
              name: 'securityTxtExpires',
              type: 'text',
              admin: {
                width: '50%',
                description: 'When this security.txt stops being valid, as a date such as 2027-12-31. Required; the file is not served once this date has passed.',
              },
            },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'securityTxtPolicy',
              type: 'text',
              admin: { width: '50%', description: 'Link to your vulnerability disclosure policy.' },
            },
            {
              name: 'securityTxtLanguages',
              type: 'text',
              admin: { width: '50%', description: 'Languages people can report in, such as en, fr.' },
            },
          ],
        },
        {
          name: 'securityTxtCustom',
          type: 'textarea',
          admin: {
            description:
              'Leave blank to build security.txt from the fields above. Anything typed here is served exactly as written instead.',
          },
        },
        {
          name: 'adsTxt',
          type: 'textarea',
          admin: { description: 'Contents of /ads.txt, the list of advertising sellers you authorise. Served exactly as written.' },
        },
        {
          name: 'appAdsTxt',
          type: 'textarea',
          admin: { description: 'Contents of /app-ads.txt, for mobile app advertising. Served exactly as written.' },
        },
        {
          name: 'humansTxt',
          type: 'textarea',
          admin: { description: 'Contents of /humans.txt, credits for the people who built the site. Served exactly as written.' },
        },
        {
          type: 'row',
          fields: [
            {
              name: 'manifestName',
              type: 'text',
              admin: { width: '50%', description: 'Full app name for the web app manifest. Leave blank to use your site name.' },
            },
            {
              name: 'manifestShortName',
              type: 'text',
              admin: { width: '50%', description: 'Short name shown under home-screen icons.' },
            },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'manifestThemeColor',
              type: 'text',
              admin: { width: '33%', description: 'Colour of the browser toolbar, e.g. #1f2230.' },
            },
            {
              name: 'manifestBackgroundColor',
              type: 'text',
              admin: { width: '33%', description: 'Colour shown while the app loads.' },
            },
            {
              name: 'manifestDisplay',
              type: 'select',
              defaultValue: 'standalone',
              options: [
                { label: 'Standalone (looks like an app)', value: 'standalone' },
                { label: 'Minimal UI', value: 'minimal-ui' },
                { label: 'Browser', value: 'browser' },
              ],
              admin: { width: '33%', description: 'The character shown between the steps of the trail, for example Home / Shop / Item.' },
            },
          ],
        },
        {
          name: 'serverResponseHeaders',
          type: 'textarea',
          admin: {
            description:
              'Extra HTTP headers added to every public page, one per line as "Name: value", for example "X-Robots-Tag: noarchive". Cookie, length and host headers cannot be set here.',
          },
        },
        {
          name: 'serverBlockedPaths',
          type: 'textarea',
          admin: {
            description:
              'Addresses that should answer 404 Not Found, one per line, for example /old-catalogue. The address and anything beneath it are blocked. The admin area is never blocked.',
          },
        },
      ],
    },
    {
      type: 'group',
      name: 'customCode',
      label: 'Custom code',
      admin: {
        description:
          'Warning: anything pasted here runs on every single page of your site, for every visitor. A broken snippet can take the whole site down, and a snippet from an untrusted source can read anything your visitors type. Only paste code you got from a service you trust.',
      },
      fields: [
        {
          name: 'headScripts',
          type: 'textarea',
          admin: {
            description: 'Added near the top of the page. Most verification and tracking snippets belong here.',
          },
        },
        {
          name: 'bodyEndScripts',
          type: 'textarea',
          admin: {
            description: 'Added at the very bottom. Use this for anything that should load after the page is drawn.',
          },
        },
      ],
    },
    {
      type: 'group',
      name: 'analytics',
      label: 'Analytics',
      admin: {
        description:
          'Visitor tracking. Paste the ID from each service you use and leave the rest blank.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'ga4MeasurementId',
              type: 'text',
              admin: {
                width: '33%',
                hidden: true,
                description: 'Moved to Site settings > Integrations > Google.',
              },
            },
            {
              name: 'gtmContainerId',
              type: 'text',
              admin: {
                width: '33%',
                hidden: true,
                description: 'Moved to Site settings > Integrations > Google.',
              },
            },
            {
              name: 'metaPixelId',
              type: 'text',
              admin: {
                width: '33%',
                hidden: true,
                description: 'Moved to Site settings > Integrations > Meta Pixel.',
              },
            },
          ],
        },
        {
          name: 'requireCookieConsent',
          type: 'checkbox',
          defaultValue: true,
          admin: {
            description:
              'Hold back tracking scripts until a visitor accepts cookies. Leaving this on is the safer choice in the UK, EU and Australia.',
          },
        },
        {
          name: 'sendUserId',
          type: 'checkbox',
          label: 'Send the signed-in customer ID to Google Analytics',
          defaultValue: false,
          admin: {
            description: 'Off by default. When a customer is signed in, Google Analytics 4 receives an ID (user_id) so one person is counted once across devices. It is only sent after the visitor accepts analytics cookies. Mention it in your privacy policy.',
          },
        },
        {
          name: 'hashUserId',
          type: 'checkbox',
          label: 'Send a hashed ID, not the account number',
          defaultValue: true,
          admin: {
            description: 'Recommended. Google receives a keyed hash that cannot be turned back into your customer number.',
            condition: (_data: unknown, siblingData: { sendUserId?: boolean }) => siblingData?.sendUserId === true,
          },
        },
      ],
    },
  ],
}
