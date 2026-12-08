// Built-in theme fonts load only when the theme picks them (features/fonts/builtIn.ts). Fontsource is no longer
// imported here: its files are served from jsDelivr at the version pinned in builtIn.ts.
import { traceMark } from '@/features/speed/d1Timing'
import { requestDomain } from '@/features/domains/request'
import { domainBrand, domainSocials } from '@/features/domains/brand'
import React from 'react'
import { cookies, headers } from 'next/headers'

import { Footer } from '@/components/Footer'
import { BuiltWithEngage } from '@/components/BuiltWithEngage'
import { Header, type NavLink } from '@/components/Header'
import { Providers } from '@/components/Providers'
import { StoreTextsProvider } from '@/features/uiStrings/StoreTextsContext'
import { ShopBaseProvider } from '@/features/seo/ShopBaseContext'
import { readBlogBase, readShopBase } from '@/features/seo/permalinkStore'
import { blogPath, shopPath } from '@/features/seo/permalinks'
import { publicLocale } from '@/features/uiStrings/storeTextsServer'
import { storeTexts } from '@/features/uiStrings/storeTextsServer'
import { ShopCurrencyProvider } from '@/components/ShopCurrencyContext'
import { DisplayCurrencyProvider } from '@/components/DisplayCurrencyContext'
import { DISPLAY_CURRENCY_COOKIE } from '@/features/ecommerce/lib/displayCurrency'
import { loadDisplayState } from '@/features/ecommerce/server/displayState'
import { shopCurrency } from '@/features/ecommerce/server/pricing'
import { getAllResolvedPages, getAllResolvedPagesAnyDomain, type ResolvedPage } from '@/utilities/pagePaths'
import { requestHost } from '@/features/domains/request'
import { menuPageEntry, menuPageOtherDomain } from '@/features/domains/menu'
import type { Media } from '@/engage-types'

import { SeoBodyScripts, SeoJsonLd, SeoScripts } from '@/features/seo'
import { AdsRoot } from '@/features/ads/components/AdsRoot'
import { AdPlacements } from '@/features/ads/components/AdPlacements'
import { getAdsContext } from '@/features/ads/server'
import { SpeedHead } from '@/features/speed'
import { getSiteSnapshot } from '@/features/speed/siteSnapshot'
import { getSitePages, isSignedInAdmin } from '@/features/site/pages'
import { launchReached } from '@/features/site/pagesShape'
import { BYPASS_COOKIE, shouldShowMaintenance } from '@/features/site/maintenance'
import { MaintenanceScreen } from '@/features/site/MaintenanceScreen'
import { setScreenContext, withLaunchDate } from '@/features/site/screenContext'
import { renderWithTemplate } from '@/features/siteTemplates/render'
import { comingSoonSignupFor } from '@/features/forms/comingSoonSignup'
import { HIDDEN_NOINDEX, isSiteHidden } from '@/features/site/visibility'
import { buildFontCss, preloadLinks, remoteStylesheetUrls, resolveThemeFont } from '@/features/fonts/css'
import { buildBuiltInFontCss } from '@/features/fonts/builtIn'
import { readSelfHostBuiltInFonts } from '@/features/fonts/selfHost'
import { sanitizeInstalledFonts } from '@/features/fonts/installed'
import type { InstalledFont } from '@/features/fonts/types'
import { BODY_FONT_VARS, FONT_FACE_VARS, HEADING_FONT_VARS } from '@/features/fonts/siteFontVars'
import { buildThemeStylesCss } from '@/features/themeStyles/css'
import { sanitizeColourValue } from '@/features/themeStyles/sanitize'
import { loadDomainOverrides } from '@/features/themeStyles/domainStore'
import { applyThemeOverrides } from '@/features/themeStyles/inherit'
import { loadThemeStyles } from '@/features/themeStyles/store'
import { SiteEffects } from '@/components/site/SiteEffects'
import { SparkLoader } from '@/components/site/SparkLoader'
import { FrontendAssetsBody, FrontendAssetsHead, ShineLink } from '@/features/frontendAssets/FrontendAssetsHead'
import { siteEffectsFor } from '@/components/site/siteEffectsConfig'
import { renderChromeTemplates, renderSidebarTemplates, requestPathOf, type ChromeScope } from '@/features/siteTemplates/chrome'
import { SidebarLayout } from '@/features/siteTemplates/SidebarLayout'
import { AffiliateCapture } from '@/features/affiliates/components/AffiliateCapture.server'
import { SiteChatbot } from '@/features/chatbot/components/ChatWidget.server'
import { ImpersonationBanner } from '@/features/impersonation/components/ImpersonationBanner'
import { DemoBanner } from '@/features/demos/components/DemoBanner'
import { directionFor } from '@/features/multilingual/detect'
import { LOCALE_HEADER, requestLocale } from '@/features/multilingual/routing'
import { isPortalPath } from '@/features/multilingual/portal'
import { localizeForRequest, setRequestLinkLocale } from '@/features/multilingual/requestLinkLocale'
import { localeLinkPaths } from '@/features/multilingual/slugIndex'
import { currentPortalLocale } from '@/features/multilingual/portalLocaleServer'
import { readMultilingualSettingsFromD1 } from '@/features/multilingual/settings'
import { currentLabelDictionary } from '@/features/multilingual/labelServer'
import { LabelTextsProvider } from '@/features/multilingual/LabelTextsContext'
import { applyGlobalTranslations, currentRequestLocale } from '@/features/multilingual/applyTranslations'

import { RpcProvider } from '@/features/rpc/RpcProvider'
import './styles.css'
import '@/styles/public-components.css'
import '@/styles/product-badges.css'

// Static font-family CSS vars (used to be generated by next/font's
// `.variable` helper - the faces themselves are loaded per theme, see features/fonts/builtIn.ts).
const RADIUS_VALUES: Record<string, string> = {
  sharp: '0px',
  soft: '10px',
  round: '999px',
}

// Titles, descriptions, canonicals, Open Graph and the rest now come from the
// SEO settings rather than being fixed here - see features/seo.
export { generateSeoMetadata as generateMetadata } from '@/features/seo'

// The root layout reads Header/Footer/Site Settings from the DB on every
// request (so menu/theme edits show up immediately, no rebuild). That means
// the whole app is request-rendered, not statically generated - force it
// explicitly so Next never tries to prerender any route at build time (which
// would fail on the Cloudflare build machine, which has no real DB/secret
// access).
export const dynamic = 'force-dynamic'

type LinkSource = { label?: string | null; linkType?: string | null; page?: unknown; customUrl?: string | null; openInNewTab?: boolean | null }

/** Mark a promise as handled now so an early failure waits for its own `await` instead of raising a warning. */
function early<T>(promise: Promise<T>): Promise<T> {
  promise.catch((): void => undefined)
  return promise
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props
  await traceMark('layout start')
  const [shopBase, blogBase] = await Promise.all([readShopBase(), readBlogBase()])
  // Cloudflare's two-letter country for the visitor; drives the cookie banner's opt-in rule.
  const country = (await headers()).get('cf-ipcountry')
  // Every read below is independent, so start them together instead of one after another: each is a D1 round
  // trip, and the layout used to spend most of its time waiting for them in a chain.
  const pagesRead = early(getAllResolvedPages().catch((): ResolvedPage[] => []))
  const anyDomainPagesRead = early(getAllResolvedPagesAnyDomain().catch((): ResolvedPage[] => []))
  const domainRead = early(requestDomain())
  const selfHostRead = early(readSelfHostBuiltInFonts())
  const themeStylesRead = early(loadThemeStyles())
  const sitePagesRead = early(getSitePages())
  const multilingualRead = early(readMultilingualSettingsFromD1())
  const storeTextsRead = early(storeTexts())
  const adsRead = early(getAdsContext())
  // Site settings, header, footer and shop settings: one read each per request (see features/speed/siteSnapshot.ts).
  const snapshot = await getSiteSnapshot()
  await traceMark('layout snapshot')
  const storeCurrency = shopCurrency({ settings: (snapshot.shopSettings ?? {}) as Record<string, unknown> })
  // Extra display currencies (display only). Empty unless some are set up, so the shop looks the same as before.
  const displayState = await loadDisplayState(storeCurrency, (await cookies()).get(DISPLAY_CURRENCY_COOKIE)?.value, (await domainRead)?.currencyHint)

  // Site name, tagline, menu and footer text in the visitor's language (features/multilingual/globalText.ts). Identity on a single-language site.
  const textLocale = await currentRequestLocale()
  const [settings, header, footer] = await Promise.all([
    applyGlobalTranslations(snapshot.settings, 'site-settings', textLocale),
    applyGlobalTranslations(snapshot.header, 'header', textLocale),
    applyGlobalTranslations(snapshot.footer, 'footer', textLocale),
  ])
  await traceMark('layout pages')
  const resolvedPages = await pagesRead

  // Menu links store a page id; see features/domains/menu.ts for a page scoped to another domain.
  const host = await requestHost()
  const anyDomainPages = await anyDomainPagesRead

  const resolveHref = (item: LinkSource): string | null => {
    if (item.linkType === 'page') {
      const pageId = item.page && typeof item.page === 'object' ? (item.page as { id?: unknown }).id : item.page
      if (!pageId) return null
      const entry = menuPageEntry(pageId as number | string, host, resolvedPages, anyDomainPages)
      if (!entry) {
        // Scoped only to another domain: link to its address there (absolute), instead of dropping the link.
        const other = menuPageOtherDomain(pageId as number | string, host, anyDomainPages)
        return other ? `https://${other.host}${other.path}` : null
      }
      return entry.page.isHomepage ? '/' : `/${entry.path.join('/')}`
    }
    return item.customUrl || null
  }

  const features = settings?.features
  const disabledPrefixes = [
    features?.ecommerce === false ? shopPath(shopBase) : null,
    features?.ecommerce === false ? '/cart' : null,
    features?.events === false ? '/events' : null,
    features?.blog === false ? blogPath(blogBase) : null,
    features?.faq === false ? '/faq' : null,
  ].filter((v): v is string => Boolean(v))

  const isAllowed = (href: string) => !disabledPrefixes.some((prefix) => href === prefix || href.startsWith(`${prefix}/`))

  const buildLinks = (items: LinkSource[] | null | undefined): NavLink[] =>
    (items || [])
      .map((item): NavLink | null => {
        const href = resolveHref(item)
        if (!href || !item.label || !isAllowed(href)) return null
        const children = buildLinks((item as { children?: LinkSource[] }).children)
        return { href, label: item.label, newTab: Boolean(item.openInNewTab), children: children.length ? children : undefined }
      })
      .filter((link): link is NavLink => Boolean(link))

  const navLinks = buildLinks(header?.menu)


  // The account area adds one header link of its own, only while it is on.

  if (features?.accounts) navLinks.push({ href: '/account', label: 'Account' })
  const footerColumns = (footer?.columns || []).map((column) => ({
    title: column.title,
    links: buildLinks(column.links).map((l) => ({ href: l.href, label: l.label })),
  }))
  // Menus are built from stored hrefs; on a locale page their internal links get the locale prefix.
  const localNav = (links: NavLink[]): NavLink[] =>
    links.map((link) => ({ ...link, href: localizeForRequest(link.href), children: link.children && localNav(link.children) }))

  // The domain this request arrived on can override the name, logo, contact and social links (features/domains).
  const domain = await domainRead
  const brand = domainBrand(settings, domain)
  const logo = brand?.logo && typeof brand.logo === 'object' ? (brand.logo as Media) : null
  const theme = settings?.theme

  // Only the installed fonts actually picked for heading or body get CSS,
  // links and preloads; the built-in faces are added below from features/fonts/builtIn.ts.
  const customFonts = sanitizeInstalledFonts((theme as { customFonts?: unknown } | null | undefined)?.customFonts)
  const heading = resolveThemeFont(theme?.headingFont, HEADING_FONT_VARS, 'opensans', customFonts)
  const body = resolveThemeFont(theme?.bodyFont, BODY_FONT_VARS, 'opensans', customFonts)
  const fontsInUse = [heading.installed, body.installed]
    .filter((font): font is InstalledFont => font !== null)
    .filter((font, index, all) => all.findIndex((other) => other.id === font.id) === index)
  // A built-in face is loaded only when the theme uses it (a value that is not a known face falls back, as resolveThemeFont does).
  const builtInHeading = Object.hasOwn(HEADING_FONT_VARS, theme?.headingFont || '') ? theme?.headingFont : 'opensans'
  const builtInBody = Object.hasOwn(BODY_FONT_VARS, theme?.bodyFont || '') ? theme?.bodyFont : 'opensans'
  const builtInFontsCss = buildBuiltInFontCss([heading.installed ? null : builtInHeading, body.installed ? null : builtInBody], { selfHost: await selfHostRead })
  const fontCss = [builtInFontsCss, buildFontCss(fontsInUse)].filter(Boolean).join('\n')
  const googleStylesheets = remoteStylesheetUrls(fontsInUse)
  const fontPreloads = preloadLinks(fontsInUse, fontsInUse.map((font) => font.family))
  const usesFontsource = builtInFontsCss !== '' || fontsInUse.some((font) => font.source === 'fontsource' && !font.local)

  // Legacy colours go into a <style> tag: only values the sanitiser accepts pass through (anything else is dropped).
  const inkColour = sanitizeColourValue(theme?.primaryColor)
  const goldColour = sanitizeColourValue(theme?.accentColor)
  const creamColour = sanitizeColourValue(theme?.backgroundColor)
  const themeVars = [
    inkColour ? `--color-ink: ${inkColour};` : '',
    goldColour ? `--color-gold: ${goldColour};` : '',
    creamColour ? `--color-cream: ${creamColour};` : '',
    `--font-display: ${heading.stack};`,
    `--font-body: ${body.stack};`,
    `--radius: ${RADIUS_VALUES[theme?.cornerStyle || 'soft']};`,
  ].join(' ')

  // Global theme styles (colours, text, buttons, tables). A failure here must never break the page.
  let themeStylesCss = ''
  try {
    const { styles: masterStyles, saved } = await themeStylesRead
    // A registered domain other than the primary inherits the master theme and overrides only the tokens chosen for it.
    let styles = masterStyles
    const onDomain = await domainRead
    if (onDomain && !onDomain.isPrimary) styles = applyThemeOverrides(masterStyles, await loadDomainOverrides(onDomain.host))
    themeStylesCss = buildThemeStylesCss(styles, {
      saved,
      legacy: {
        primaryColor: theme?.primaryColor || undefined,
        accentColor: theme?.accentColor || undefined,
        backgroundColor: theme?.backgroundColor || undefined,
      },
    }, { fonts: customFonts })
  } catch {
    themeStylesCss = ''
  }

  // Maintenance mode: while it is on, visitors get the maintenance screen in place of the page. Read only
  // when it is on, so the normal path costs nothing extra. Admin API routes, webhooks and feeds never reach
  // this layout (they are route handlers or live outside the (frontend) group).
  const sitePages = await sitePagesRead
  const maintenance = sitePages.maintenance
  const showMaintenance = maintenance.enabled && !launchReached(maintenance.mode, maintenance.launchAt, new Date())
    ? shouldShowMaintenance({
        enabled: true,
        path: (await headers()).get('next-url') ?? '/',
        cookie: (await cookies()).get(BYPASS_COOKIE)?.value ?? null,
        token: maintenance.bypassToken,
        isAdmin: maintenance.allowAdmins ? await isSignedInAdmin() : false,
        allowAdmins: maintenance.allowAdmins,
      })
    : false

  // Language for this request (null while multilingual is off: the document keeps its single-language markup).
  const multilingual = await multilingualRead
  // The logged-in portal takes its language from the visitor (profile, cookie, browser), never from a URL.
  const portal = isPortalPath(requestPathOf(await headers()), multilingual.activeLocales)
  const locale = portal
    ? await currentPortalLocale()
    : requestLocale((await headers()).get(LOCALE_HEADER), multilingual)
  // Internal links on this page (blocks, menus, cards) carry the locale prefix. The portal never does.
  // Internal links point at a translated slug where the page has one (localizedSlugs.ts).
  setRequestLinkLocale(portal ? null : locale, multilingual, portal ? null : await localeLinkPaths(locale))
  // The email signup on the coming soon screen, read only while that screen is up.
  const comingSoonSignup = showMaintenance && maintenance.mode === 'comingSoon' ? await comingSoonSignupFor(locale) : null

  // The maintenance or coming soon screen: the built-in one, or the matching screen template with the built-in one in its content slot.
  let screen: React.ReactNode = null
  if (showMaintenance) {
    const isComingSoon = maintenance.mode === 'comingSoon'
    const launchAt = isComingSoon ? maintenance.launchAt : null
    setScreenContext({ launchAt, signup: comingSoonSignup })
    screen = await renderWithTemplate({
      kind: isComingSoon ? 'coming-soon' : 'maintenance',
      ctx: {},
      content: <MaintenanceScreen headline={maintenance.headline} message={maintenance.message} launchAt={launchAt} signup={comingSoonSignup} />,
      transformBlocks: withLaunchDate(launchAt),
      replaceContent: true,
    })
  }

  // Header / footer templates (Site templates). Null for each when none matches, and the built-in ones draw.
  // Conditions can scope a template by host and language too: the host without its port, and the page's language (the default one when the site is not multilingual).
  const hostName = ((await headers()).get('host') ?? '').split(':')[0].toLowerCase() || null
  const chromeScope: ChromeScope = { domain: hostName, language: locale ?? multilingual.defaultLocale ?? null }
  const chrome = await renderChromeTemplates(requestPathOf(await headers()), chromeScope)
  // Sidebars are for the public site: not the maintenance screen and not the customer portal.
  const sidebars = showMaintenance || portal ? { left: null, right: null } : await renderSidebarTemplates(requestPathOf(await headers()), chromeScope)
  // Sidebar ad slots (Ads > Placements, mode Sidebar) sit under the right sidebar; with no sidebar template they make the column alone.
  const adsState = showMaintenance || portal ? null : await adsRead
  const hasSidebarAds = Boolean(adsState?.config && adsState.placements.some((p) => p.enabled && p.mode === 'sidebar'))
  const sidebarAds = hasSidebarAds ? <AdPlacements position="sidebar" /> : null
  const rightSidebar = sidebars.right ? (
    <>
      {sidebars.right}
      {sidebarAds}
    </>
  ) : (
    sidebarAds
  )
  const siteHidden = await isSiteHidden()
  const siteEffects = siteEffectsFor(settings, requestPathOf(await headers()))

  const storeDict = await storeTextsRead
  await traceMark('layout built')
  return (
    <html
      lang={locale ?? 'en'}
      dir={locale ? directionFor(locale) : undefined}
      data-btn={theme?.buttonStyle || 'solid'}
      data-hover={theme?.hoverEffect || 'fade'}
    >
      <head>
        <SpeedHead />
        <ShineLink />
        <FrontendAssetsHead portal={portal} />
        {(showMaintenance || siteHidden) && <meta name="robots" content={siteHidden ? HIDDEN_NOINDEX : 'noindex'} />}
        {googleStylesheets.length > 0 && <link rel="preconnect" href="https://fonts.googleapis.com" />}
        {googleStylesheets.length > 0 && <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />}
        {usesFontsource && <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />}
        {googleStylesheets.map((href) => (
          <link key={href} rel="stylesheet" href={href} />
        ))}
        {fontPreloads.map((preload) => (
          <link key={preload.href} rel="preload" as="font" type={preload.type} href={preload.href} crossOrigin="anonymous" />
        ))}
        {fontCss && <style dangerouslySetInnerHTML={{ __html: fontCss }} />}
      </head>
      <body>
        <ImpersonationBanner />
        <DemoBanner />
        <AffiliateCapture />
        <SiteChatbot />
        <SeoScripts country={country} />
        <SeoJsonLd />
        <AdsRoot />
        <style dangerouslySetInnerHTML={{ __html: `:root { ${FONT_FACE_VARS} }` }} />
        <style dangerouslySetInnerHTML={{ __html: `:root { ${themeVars} }` }} />
        {themeStylesCss && <style id="eg-theme-styles" dangerouslySetInnerHTML={{ __html: themeStylesCss }} />}
        <ShopCurrencyProvider currency={storeCurrency}>
        <DisplayCurrencyProvider state={displayState}>
        <Providers>
        <ShopBaseProvider base={shopBase}>
        <StoreTextsProvider value={storeDict} locale={await publicLocale()}>
        <LabelTextsProvider value={await currentLabelDictionary()}>
          {chrome.header ? (
            <header>{chrome.header}</header>
          ) : (
          <Header
            siteName={brand?.siteName || undefined}
            logoUrl={logo?.url || undefined}
            logoWidth={logo?.width || undefined}
            logoHeight={logo?.height || undefined}
            showLogo={header?.showLogo !== false}
            navLinks={localNav(navLinks)}
            sticky={header?.sticky !== false}
            desktopLayout={(header?.desktopLayout as 'logo-left' | 'logo-center' | 'logo-right') || 'logo-left'}
            mobileLayout={(header?.mobileLayout as 'slide-in' | 'fullscreen') || 'slide-in'}
            showCart={features?.ecommerce !== false && header?.showCart !== false}
            shopEnabled={features?.ecommerce === true}
            eventsEnabled={features?.events === true}
            announcementBar={header?.announcementBar}
            socials={domainSocials(header?.socials, domain)}
            homeHref={localizeForRequest('/')}
            cartHref={localizeForRequest('/cart')}
          />
          )}
          <AdPlacements position="header" />
          <RpcProvider />
          <main>
            {showMaintenance ? screen : <SidebarLayout left={sidebars.left} right={rightSidebar}>{children}</SidebarLayout>}
          </main>
          <AdPlacements position="footer" />
          {chrome.footer ? (
            <footer>{chrome.footer}</footer>
          ) : (
          <Footer
            siteName={brand?.siteName || undefined}
            logoUrl={logo?.url || undefined}
            logoWidth={logo?.width || undefined}
            logoHeight={logo?.height || undefined}
            showLogo={footer?.showLogo !== false}
            bottomText={footer?.bottomText || undefined}
            columns={footerColumns.map((column) => ({ ...column, links: column.links.map((l) => ({ ...l, href: localizeForRequest(l.href) })) }))}
            contactEmail={domain?.overrides.contactEmail || footer?.contact?.email}
            contactPhone={domain?.overrides.contactPhone || footer?.contact?.phone}
            address={footer?.contact?.address || undefined}
            socials={domainSocials(footer?.socials, domain)}
            layout={(footer?.layout as 'columns-3' | 'columns-4' | 'stacked') || 'columns-3'}
            copyrightText={footer?.copyrightText}
          />
          )}
          {footer?.showBuiltWith !== false ? <BuiltWithEngage /> : null}
        </LabelTextsProvider>
        </StoreTextsProvider>
        </ShopBaseProvider>
        </Providers>
        </DisplayCurrencyProvider>
        </ShopCurrencyProvider>
        {siteEffects && <SiteEffects config={siteEffects} />}
        <SparkLoader />
        <FrontendAssetsBody portal={portal} />
        <SeoBodyScripts />
      </body>
    </html>
  )
}