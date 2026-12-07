import { EMBED_FRAME_SOURCES } from '@/lib/embedHosts'
import { EMBED_CODE_CSP, isEmbedFramePath } from '@/lib/embedCode'
import { DEFAULT_SECURITY_SETTINGS, type SecuritySettings } from './settings'
import { mergeCustomPolicy } from './customPolicy'
import { builderHeaders, type CspBuilderConfig } from './cspBuilder'

/**
 * Turns the Headers section of the Security screen into the actual response
 * headers.
 *
 * Pure and synchronous so the middleware can call it on every response without
 * thinking about it, and so it can be unit-tested without a database.
 */

export type HeaderMap = Record<string, string>

/** Two years, the value browsers require before honouring a preload request. */
const HSTS_VALUE = 'max-age=63072000; includeSubDomains'

/**
 * The admin portal and the visual editor are the reason this policy is not
 * tighter.
 *
 * Both render inline `<style>` and inline `<script>` - the theme variables in
 * the site layout, the per-block design CSS, and the framework's own hydration
 * bootstrap - and the editor evaluates block schemas at runtime. A policy
 * without 'unsafe-inline' on styles and 'unsafe-inline' 'unsafe-eval' on
 * scripts turns the editor into a blank screen with errors only in the
 * console.
 *
 * So the honest tradeoff, stated plainly: this default stops mixed-content and
 * plugin/iframe injection and constrains where scripts may be LOADED from, but
 * it does NOT stop reflected or stored cross-site scripting, because
 * 'unsafe-inline' is exactly the thing that would. Tightening it means moving
 * to per-request nonces, which the engine's admin bundle does not currently
 * emit. The nonce policy now ships as Content-Security-Policy-Report-Only by default (cspBuilder.ts,
 * DEFAULT_CSP_BUILDER) and replaces this one when Mode is set to Enforce. Until then the defence against
 * injected script is output encoding, not this header.
 *
 * `frame-ancestors` is deliberately absent: X-Frame-Options already carries
 * that, from a setting the user controls, and having both disagree is worse
 * than having one.
 */
export const DEFAULT_CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  // cdn.jsdelivr.net serves Spark (reference/references.json). Analytics and consent tags: Google Tag Manager and GA4 (gtag.js), Microsoft
  // Clarity (its tag redirects to scripts.clarity.ms), Meta Pixel. Connect and
  // image requests from those tags are already covered by https: below.
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://www.clarity.ms https://scripts.clarity.ms https://connect.facebook.net https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net",
  "connect-src 'self' https:",
  "media-src 'self' https:",
  // The interactive map (MapLibre from jsDelivr) runs its tile decoder in a blob worker.
  "worker-src 'self' blob:",
  // The GTM noscript fallback is an iframe, plus the embed/video/map element hosts (src/lib/embedHosts.ts).
  ['frame-src', "'self'", 'https://www.googletagmanager.com', ...EMBED_FRAME_SOURCES].join(' '),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  'upgrade-insecure-requests',
].join('; ')

/** Sent when the Permissions-Policy setting is blank. Own pages keep every feature; embedded third-party frames get none of these. */
export const DEFAULT_PERMISSIONS_POLICY = 'camera=(self), microphone=(self), geolocation=(self), payment=(self), usb=(), interest-cohort=()'

/**
 * Routes where no default policy is applied at all.
 *
 * The portal is the one place where a silently broken page costs the most and
 * where the user cannot route around it, so a policy nobody asked for is not
 * imposed there. An explicit policy typed into the settings screen still
 * applies everywhere - if somebody has taken the trouble to write one, they
 * mean it.
 */
const POLICY_FREE_PREFIXES = ['/admin']

export const isPolicyFreePath = (pathname: string): boolean =>
  POLICY_FREE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))

/**
 * The one place a page may be framed by other sites: the shareable table and chart page
 * (src/app/(embed)/embed/data). Every other path keeps the configured X-Frame-Options.
 */
const FRAMEABLE_PREFIXES = ['/embed/data/']

export const isFrameablePath = (pathname: string): boolean => FRAMEABLE_PREFIXES.some((prefix) => pathname.startsWith(prefix))

/**
 * Framing is open on the embed page because public views are meant to be embedded anywhere. Private views
 * (shown only to a signed-in reader) are protected by the page itself, which blanks its content when it is
 * framed by another origin (see EmbedDataPage), since a header cannot depend on the view from here.
 */

/** Removes any frame-ancestors directive from a policy and adds the open one. */
function allowFraming(csp: string): string {
  const kept = csp
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part && !/^frame-ancestors\b/i.test(part))
  return [...kept, 'frame-ancestors *'].join('; ')
}

const NOCACHE_PREFIXES = ['/admin']

const isNoCachePath = (pathname: string): boolean =>
  NOCACHE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))

/**
 * Builds the header set for one response.
 *
 * `pathname` only affects Content-Security-Policy, and only when the setting is
 * blank; every other header is path-independent.
 */
export function securityHeaders(
  settings: SecuritySettings = DEFAULT_SECURITY_SETTINGS,
  pathname = '/',
  builder: CspBuilderConfig | null = null,
  nonce = '',
): HeaderMap {
  const headers: HeaderMap = {}

  // Admin paths must not be cached
  if (isNoCachePath(pathname)) {
    headers['Cache-Control'] = 'no-store, private'
    // The admin panel is never framed by another site, even while the security feature is off.
    headers['X-Frame-Options'] = 'SAMEORIGIN'
  }

  // The embed page may show a private view to a signed-in reader; never let a shared cache keep it.
  if (isFrameablePath(pathname)) {
    headers['Cache-Control'] = 'private, no-store'
  }

  if (!settings.featureEnabled) return headers

  const config = settings.headers

  if (config.hsts) {
    headers['Strict-Transport-Security'] = HSTS_VALUE
  }

  headers['X-Frame-Options'] = config.xFrameOptions

  if (config.xContentTypeOptions) {
    headers['X-Content-Type-Options'] = 'nosniff'
  }

  // Keeps the page's window group private from other sites; popups (sign-in, payment) still work.
  headers['Cross-Origin-Opener-Policy'] = 'same-origin-allow-popups'

  if (config.referrerPolicy) {
    headers['Referrer-Policy'] = config.referrerPolicy
  }

  // A blank setting still gets a safe default: other sites' frames may not use the camera, microphone, location or payment.
  headers['Permissions-Policy'] = config.permissionsPolicy ? normalisePermissionsPolicy(config.permissionsPolicy) : DEFAULT_PERMISSIONS_POLICY

  // A custom policy is added to the default one (see customPolicy.ts), so it never drops the default's hosts.
  const csp = config.contentSecurityPolicy?.trim()
    ? mergeCustomPolicy(DEFAULT_CONTENT_SECURITY_POLICY, config.contentSecurityPolicy)
    : isPolicyFreePath(pathname)
      ? ''
      : DEFAULT_CONTENT_SECURITY_POLICY

  if (csp) {
    headers['Content-Security-Policy'] = csp
  }

  // The guided builder (Security > Content-Security-Policy builder) layers on top of the policy above, on public pages only:
  // the admin, the embed frame document and the shareable data page keep their own rules.
  if (builder && csp && !isPolicyFreePath(pathname) && !isEmbedFramePath(pathname) && !isFrameablePath(pathname)) {
    const built = builderHeaders(csp, builder, nonce)
    if (built.enforce) headers['Content-Security-Policy'] = built.enforce
    if (built.reportOnly) headers['Content-Security-Policy-Report-Only'] = built.reportOnly
    if (built.reportingEndpoints) headers['Reporting-Endpoints'] = built.reportingEndpoints
  }

  // The Embed code frame document (third-party snippet) has its own relaxed, sandboxed policy; the site policy is untouched.
  if (isEmbedFramePath(pathname)) {
    headers['Content-Security-Policy'] = EMBED_CODE_CSP
    headers['X-Frame-Options'] = 'SAMEORIGIN'
    headers['Cache-Control'] = 'private, no-store'
  }

  // Framing is allowed on the embed page only; the header and the policy must agree.
  if (isFrameablePath(pathname)) {
    delete headers['X-Frame-Options']
    if (headers['Content-Security-Policy']) headers['Content-Security-Policy'] = allowFraming(headers['Content-Security-Policy'])
    else headers['Content-Security-Policy'] = "frame-ancestors *"
  }

  return headers
}

/**
 * The settings field is a textarea, so the value arrives with whatever line
 * breaks the user typed. Header values cannot contain them - a raw newline
 * would either be rejected or, worse, split the header - so they collapse to
 * the comma the policy grammar uses between directives.
 */
function normalisePermissionsPolicy(value: string): string {
  return value
    .split(/[\r\n]+/)
    .map((line) => line.trim().replace(/,$/, ''))
    .filter(Boolean)
    .join(', ')
}

/**
 * Headers that name the software behind the site. Removing them is cosmetic -
 * the markup gives the same answer to anyone who looks - but it is what the
 * fingerprint toggle promises, so it does exactly that and no more.
 */
export const FINGERPRINT_HEADERS = ['x-powered-by', 'server', 'x-generator']
