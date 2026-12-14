# Remaining work

**How to clear a task:** when a task is done, move it to "Done" with its PR numbers and delete it from the to-do list ("Open now" and "Tasks").

Finished tasks: `docs/remaining-work-done.md`. Process and lessons: `docs/process.md`. Older notes: `docs/history-notes.md`. Reference audits: `docs/reference/`.

## Open now
- PageSpeed leftovers (5 Dec 2026, moved here when Task 7 was removed 7 Dec 2026; re-measured by Process step 11 after each finished task) (home mobile, scores 95/96/92/100, FCP and LCP 1.8 s): render-blocking CSS 450 ms (only inlining CSS removes it, which broke the deploy in PR 545; `cssChunking: 'loose'` tried and removed, PR 837); 12 KiB legacy JavaScript (Array.prototype.at, flat, flatMap polyfills in one shared chunk, source dependency not traced); cache lifetimes 241 KiB are Google Maps tiles and script, not fixable (accept). Shine and Spark already pinned to exact tags (PR 835).
- Crypto audit leftovers (7 Dec 2026, SEC-062, report `engage/audit-5-crypto-secrets.md`): per-purpose keys with a versioned `enc:v2:` format and a minimum `ENGAGE_SECRET` length; device-code approval screen (show requester and scopes, read-only default, attempt limit); passkey challenge single use and atomic counter update; random placeholder password for social and SSO accounts; SAML transform allow-list and `Destination` check, separate OIDC and SAML state field; outbound webhook DNS pinning; PayPal webhook age limit; GitHub Actions pinned to commit SHAs; CI on `--frozen-lockfile` once every branch keeps the lockfile in step.
- Audit 4 leftovers (7 Dec 2026, SEC-061): staff booking status changes need transition and availability checks; booking cancel and refund race (claim the booking first, Stripe idempotency key); chatbot captcha fails open and runs after the rate limit; shared (`hitShared`) limits for shop-quote, stock-hold, order-bump, polls and comment reports; CSRF guard only covers `/api/admin-*`; separate `CRON_KEY`; per-customer coupon limit scan (200 orders); offline orders and coupon limit; gift card balance reserved at checkout; Stripe confirm-order not tied to the cart; Low items in `engage/audit-4-api-business-logic.md`. Not yet reviewed: API key scopes, RPC, MCP, SCIM, device flow, event capacity hook.
- Screens still coded, not template-only (Matt, 12 Dec 2026): FAQ and knowledge base, courses, booking, quotes and affiliates stay as they are for now because each has its own tables and is treated like a product; revisit if wanted. The server error page (`src/app/(frontend)/error.tsx`, a client component) is still coded and needs its own approach to become a template. Cart, checkout, wishlist, account, sign-in, search and the 404 page are template-based (PRs 930 and 931).
- Fresh-account deploy not verified: Deploy button on a second Cloudflare account (see detail below).
- Known limits (all "Permanent" or waiting on a live check): [docs/reference/known-limits.md](reference/known-limits.md).
- Later integrations (build on request, not a task): Google Calendar, Business Profile, Merchant Center, Drive and Sheets (read-only scopes today); newsletter and CRM list sync (Mailchimp, Klaviyo, HubSpot, Brevo lists). Each needs Matt to pick it first.

### Fresh-account deploy check (detail)
Deploy button on a fresh Cloudflare account, not verified. Covers migrations `20261003_100000_visibility_schedule_lock_events_seo`, `20261005_100000_redirects`, `20261005_110000_pages_sort_order`, `20261006_100000_roles`, `20261007_100000_users_authorship`, `20261008_100000_integrations_expand`, `20261009_100000_user_permission_overrides`, `20261010_100000_site_fonts`, `20261011_100000_site_files`, `20261011_110000_cookie_consent`, `20261011_120000_media_library`, `20261011_130000_content_approval`, `20261011_140000_custom_fields_v2`; the `images` binding in `wrangler.jsonc` (Cloudflare Images transformations must be on the account, otherwise upload optimisation is skipped with a message); the cron trigger (`triggers.crons` in `wrangler.jsonc`, entry `cloudflare-worker.ts`).


## Future ideas (parked, not tasks)
Full text: [docs/future-ideas.md](future-ideas.md). Rule: ask Matt before building any of them.
- **Speed leftovers (closed 5 Dec 2026).**
- **Page snapshot leftovers (Task 2 closed 5 Dec 2026, parked 7 Dec 2026).**
- **Multi domain leftovers (Task 17, parked 1 Dec 2026).**
- **Chatbot and live chat leftovers (Task 42, parked 1 Dec 2026).**
- **Post-purchase one-click upsell (11h, parked 30 Nov 2026).**
- **Enterprise sign-in and AI agent access extras (Task 38, closed 1 Dec 2026).**
- **Selling modes leftovers (Task 31, parked 1 Dec 2026).**
- **Security leftovers (Task 37 closed 1 Dec 2026, parked, not wanted now).**
- **Carrier rates and labels: StarTrack, Couriers Please, Shippit (Task 32 13c, parked 1 Dec 2026).**
- **Remove or shrink the cold Next start on Workers Free (idea, Matt 7 Dec 2026).**

## Tasks
5 open. Finished tasks live in `remaining-work-done.md`.

### Task 2. Live checks (Matt, with his own accounts)
All live checks are kept whole in [docs/live-checks.md](live-checks.md) (625 unchecked items; 19 passed 8 Dec 2026 and moved to the done file). Add a new live check there. Sections:
Numbered sections (same numbers as the headers in `docs/live-checks.md`; run in batches by number):
- 1. Open task checks (newest first)
- 2. Shine, reference file, tickets, pricing, badges and categories (9 Nov 2026 PR)
- 3. Repo rename follow-ups (9 Nov 2026, Matt)
- 4. Visual editor, walkthrough and setup (PR #226, 8 Nov 2026)
- 5. Webhooks (PR #214): needs a live site, a receiver you control and the admin
- 6. Accounts, sign-in and security (site: magic link, email code and passkeys ON since 25 Oct; "test 2" is "Visible to signed-in accounts"; anonymous visitors see the sign-in gate, verified 25 Oct)
- 7. Portal review and passkey setting (PR #216)
- 8. Operations (PR #199)
- 9. Privacy (#160, #164)
- 10. Design (#165, #166, #168, #177)
- 11. Forms (#167, #170, #175, #176, #213)
- 12. Templates and pages (#153, #159, #169, #179)
- 13. Visual editor, embeds and AI (#154, #155, #158, #178, #182)
- 14. Admin text and accessibility (#134, #181)
- 15. Languages and tracking (#54, #134, #135 to #145, #151)
- 16. Portal search (#152)
- 17. Commerce and API (#147 to #150)
- 18. Admin hardening and domains (closed Task 1)
- 19. Fresh install and deploy (Open now item 1)
- 20. Closed Task 9c settings checks (PR #198)
- 21. Closed Task 9a settings safety (PR #197)
- 22. Closed Task 7 integrations (PR #193, PR #195)
- 23. Closed Task 8 shop (PR #194)
- 24. Settings UX (PR #196)
- 25. Closed Task 10 API (categories, keys and feeds) (PR pending)
- 26. Closed Task 10 SEO (PR #200)
- 27. Known limits sweep (PR #205)
- 28. Known limits sweep: media, import, fonts (PR #207)
- 29. Media formats, video links and admin progress bar (PR #202)
- 30. Speed (closed Task 12, PR #201)
- 31. Editing, approval and locks (PR #206)
- 32. Media SVG, Openverse hosts and RSVP guest details (PR #210)
- 33. Next 16 (closed Task 4, PR #220)
- 34. Architecture (closed Task 4, PR #215)
- 35. Activity log (closed Task 18, PR pending)
- 36. Next.js 16.4.6 patch (closed security upgrade)
- 37. Fresh-account deploy and setup script (last live check)
- 38. Needs an API or key (moved 8 Dec 2026)
- 39. Only Matt can do these (moved 8 Dec 2026)

### Task 2c. Live checks that need an API or key (Matt, later)
Matt (8 Dec 2026): set these up when ready, then Claude runs the checks that depend on them. The checks themselves are in section 38 of [docs/live-checks.md](live-checks.md). Needs: an email provider; an AI key (Claude, OpenAI or Gemini); Stripe test keys and a test clock; PayPal sandbox keys; Turnstile or reCAPTCHA keys; an Akismet key; Google OAuth (Search Console, Business Profile, Places, Calendar); Meta, TikTok, Pinterest, X, LinkedIn, Slack and an OIDC test provider; Twilio; maps, weather and PageSpeed keys; carrier accounts (Sendle, Australia Post, DHL, UPS, FedEx); a GitHub token, a Cloudflare token and R2 or B2 keys; a webhook receiver URL. Section 39 holds the checks only Matt can do (inbox, phone, passkey, second account, Safari, dashboards).

### Task 2b. Live check page fixes (found 8 Dec 2026)
Fixes the live checks showed are needed. Not built yet. Checkbox decision pending with Matt: fix the wrapping only, or also make checkboxes toggle or pill buttons (recommend the Shine `.switch` toggle on settings pages).
- **Webhook duplicate log row (live check 5.2).** Re-sending the same `Idempotency-Key` answers `200 {"status":"duplicate"}` and makes no second page, but the receipt log has one row per key by design, so no Duplicate row appears. Update check 5.2 text (live-checks thread owns that file). The outgoing delivery stuck on Waiting (5.4, 5.9) was the `redirect: "error"` bug, fixed; re-run 5.4 and 5.9 after deploy.
- **`/fr/` page has no translated content (live check 15.1).** `/fr/` has lang=fr and canonical `/fr` but an English title, an empty h1 and hreflang lists only en-AU and x-default. Decide whether a language with no translated page should serve, list an alternate or redirect to the default.
- **Media page lacks tree and advanced search (live checks 14.52 and 14.60).** On gracengatsby `/admin/content/media` with Asset manager and Media tags on there is no folder tree, no "All files" or "New folder", and no "Advanced search" link (only Create new, Search, Filter, Columns). Check whether the deployed build is behind the docs, or whether these show only when a folder exists or a different setting is on.
- **Bookings absent on the deployed site (live checks 14.26 to 14.34).** `/book/haircut` and `/admin/settings/bookings` return Not found, while the booking tables exist in D1. Check whether the booking feature is switched off by default in Settings > Features (then the checks only need it switched on) or not deployed.
- **Admin user edit has no "Last sign-in" card (live check 14.105).** `/admin/other/users/1` shows no "Last sign-in" card and no "No sign-in recorded" text, although `eg_users.last_login_method` and `last_login_at` are filled. Check the card exists in this build. The card exists in `src/admin/views/EditView.tsx` (users only); not reproduced in code. Re-check after deploy.
- **Shop address change leaves `/shop` itself at 200 (live check 14.169).** With the shop address set to "store", `/shop/<slug>` redirects to `/store/<slug>` but the `/shop` index still returns 200. Check if intended.
- **Confirm dialogs and prompts that block automation.** Affiliates, media tags and taskboards now use `src/admin/ui/inPageDialog.ts`. About 55 other `window.confirm` or `window.prompt` calls remain (product delete, refunds, themes, webhooks and more); convert as they are touched.
- **Wave 68 and 70 elements render empty on the live page.** World clock, progress tracker, dark mode toggle, chat button (WhatsApp, Telegram) and age gate leave an empty `data-eg-block` div, also after hydration. Server elements (sitemap, table, chart, categories) work. Check whether the live deploy is older than the repo or the client elements are not mounted. Checked 8 Dec 2026 in the repo: with default props the world clock, progress tracker and dark mode toggle render server side, so the live deploy is probably older than main. Chat button needs a contact and hours; age gate skips bot user agents. Re-check after the next deploy with the default props.
- **Shop switch checks were run against the wrong settings.** The gift wrap, stock hold, cart action, recommendations and wholesale columns exist on production D1 table `eg_shop_extra_settings` (checked 8 Dec 2026, nothing to migrate). The first run posted to `/api/globals/shop-settings` and saw them dropped. Re-run those shop switch checks using the shop extra settings global.
- **Free shipping bar missing.** A zone with a free-over-500 method showed Shipping $0.00 on a $150 cart for country AU with no bar or message. Expected the flat 9 method. Code check 8 Dec 2026: the bar and `quoteShipping` logic are correct (the free-over method is only offered at or above the threshold, "Shipping $0.00" shows before an address is chosen). Re-check after deploy with the zone created in Settings > Shipping, and look at `/api/shop-free-shipping?country=AU`.
- **Form fields panel in the page editor cannot load the form (live check 11.2).** `FormBlockFieldsPanel.tsx` fetches `GET /api/forms/<id>?depth=0` with the admin cookie, but `src/app/(engage)/api/forms/[id]/route.ts` GET only accepts an API key (`authoriseKey`), so it answers 401 and the panel shows "The form could not be loaded". The 401 also trips the session-expired redirect and the editor jumps to /admin a few seconds after selecting a Form block. Fix: let GET accept an admin session as well as a key, or read the form through the catch-all route.
- **Forms admin has no External embeds tab.** `/admin/content/forms?tab=embeds` shows the same list. `eg_form_embeds` rows (Newsletter signup, Login) have empty allowed sites, so check whether legacy snippet sites were lost in the carry over.
- **No sending address set.** Every email is logged as skipped ("No sending address is set. Add one under Settings > Email."). Email checks need an email provider (see Task 2c).
- **(fixed, PR 912 merged 8 Dec 2026) Form delete 405, draft pages shown as published in forms list, template-built page save blocked by empty title, column duplicate kept Anchor IDs.** Re-run live check section 12 after deploy.
- **Duplicate block keeps its Anchor ID, then save fails (editor).** Duplicating a block that has an Anchor ID keeps the same ID (should add "-2"). After that Publish and Save draft fail with "Save failed - retry" (PATCH `/api/pages/4` returns 400) every time, a native alert froze the tab once, and after repeated failed saves the saved page came back missing a block (restored through Revisions). Undoing the duplicate makes the save work.
- **Editor lock panel stale.** After saving, the Lock panel still says "Save the page once before locking this block" until the editor is reloaded. Also check whether a Fully locked block should refuse paste style and Delete for admins (it does not now).
- **Promo badge "Chosen products" has no product picker.** Shop settings > Storefront layout shows a plain textarea "Product Slugs" instead of a picker.
- **Small editor text issues.** "New formDesign the fields" has no space in the Form block panel; a stale red "400" stays at the top of the canvas after a failed save; Template libraries still describes "Engage Templates (Shine + Effix)" after the Spark rename.
- **Promo box example inserts an unknown element (live check 12, 8 Dec 2026).** The "Promo box" example in `src/views/visualEditor/libraryExamplePresets.ts` builds `el('text', ...)` but no element type `text` is registered, so the canvas shows "Unknown element type \"text\"" and exporting then importing the template fails with 400 "Unknown element type: text". Use the real paragraph or rich text element type and add a test that every preset element type exists in the registry.
- **Reference sources cannot reach GitHub.** `/admin/references` shows "GitHub could not be reached" for Shine, Spark and Engage templates, and Template libraries shows the same for the template list. Check whether this is a server egress limit or a bug.
- **New site template will not save (blocks section 12 live checks).** Settings > Templates > New site template (Right sidebar, Starter Blank, Create and open in visual builder) opens the builder, but after adding a heading Publish, Save draft and Ctrl+S all show "Save failed - retry" and no PATCH or POST is sent (only `/api/admin-co-edit` calls). The template name typed in the create form is ignored (named "Right sidebar (draft)"). The "Preview as" and "Audience" fields overlap the title in the template builder.
- **Deleting a form does nothing.** `/admin/content/forms/<id>` Delete then "Yes, delete this form" leaves the form; `DELETE /api/forms/<id>` returns 405 (pages delete fine).
- **Forms "Where each form is used" shows a draft page as "(published)".** A page that is only a draft and returns 404 live is labelled published.
- **Duplicated blocks still share one Anchor ID.** After the 8 Dec fix the save works, but the copy keeps the same Anchor ID and the live HTML has two `id="zz-anchor"` elements; it should add "-2".
- **Template editor Preview as is not kept.** In a site template editor the "Preview as" sample item and Audience reset to "No sample" and "Any visitor" after Ctrl+S and a reload.
- **Right sidebar template shows on /blog and /maintenance.** With the sidebar template on it also appeared on the blog archive and the maintenance page; check the "not on maintenance or portal pages" rule.
- **Product page shows both "OUT OF STOCK" and "In stock".** Seen on a stock 5 product after a test add to cart; check the stock label logic.
- **Update setup guided (9 Dec 2026, thread "Make update setup easy in portal"):** the installer now sets `UPDATE_REPO` from the build environment or git remote; the popup merges repo and token from settings and database, names what is missing, links to GitHub token creation, refuses a read-only token, and Settings, General has a Site updates link (`?engage-update=1`). Left: live check on a fresh install that the build exposes its repository (Workers Builds may not), else type it in the popup.

### Task 45. Fix failing int specs on main (found 8 Dec 2026 by the access control audit, PR 899)
`tests/int/shop-review-fixes.int.spec.ts` fails on main with 2 of 20 tests (confirmed 8 Dec 2026), not caused by PR 899.
- [ ] 45a `5 coupons` test: `couponUsesBy(engine, code, email)` returns 0, expected 2 (paid use plus recent pending checkout by the same normalised gmail address). Line 265. Find whether the code or the test is wrong, then fix.
- [ ] 45b `12 reviews` test: `isVerifiedOwner(engine, 'paid<tag>+z@gmail.com', ...)` returns false, expected true (a completed order from `p.aid<tag>@gmail.com` must match after email normalisation). Line 279. Check `normalizeEmail` against `isVerifiedOwner` in `src/features/ecommerce/reviewEndpoint.ts`.
- [ ] 45c Recheck `preferences-access` (failed on main in one run, unconfirmed) and `cloudflare-worker` (needs a build first); fix or drop.
- [ ] Add a live check if behaviour changes.

### Task 3. Manual review of every admin page, element by element
Matt: before the live checks, go through every admin page by hand and review each element on it (not an automated crawl) to find issues. Example he gave: the left sidebar does not work the way he wants. Walk the pages in the sidebar order, in light and dark, at desktop, tablet and phone widths, as an admin and as a restricted role.
- [ ] 44a Make the list: one row per admin page, with its elements (sidebar and navigation, header, tabs, filters, tables, bulk actions, forms and fields, buttons, dialogs, empty and error states, help text, toasts, loading states).
- [ ] 44b Review each element for: does it work as expected, wording and translations, layout and spacing, Shine style and consistency, contrast and size (closed Task 34), keyboard use and focus, mobile behaviour, permission handling, speed.
- [ ] 44c Start with the left sidebar (Matt: it does not function the way he wants): ask Matt how it should behave (open and close, groups, collapsing, search, pinning, active item, mobile drawer, remembering state) and write that down here before changing it.
- [ ] 44d Record every issue found with page, element, what is wrong and a severity; fix the quick ones in the same pass and turn the rest into tasks here. Keep the finished review list in the done file.
- [ ] Add a live check when done.


### Task 60. Theme builder coverage: calendar, form fields, charts and other components (found 13 Dec 2026)
Matt (13 Dec 2026): check whether Theming (`/admin/theme-styles`) lets admins style the calendar, form text boxes, charts and other components, and close the gaps. Investigated 13 Dec 2026. **Built 14 Dec 2026 (PR 952):** the six pages with tabs, collapsible section cards, `#tab/section` deep links, old address redirects, settings search box on each page, sticky Save bar in open sections, unsaved dot on tabs, personal security links moved to My preferences. **Still open (leftovers):** (a) feature work screens and bulk tools (bookings, quotes, live chat, chatbot, taskboard, franchising, site planner and so on) still sit in System > Features and tools; move them to main-menu groups shown only when the feature is on (needs a per-screen feature flag check in `resolveEntities.ts`); (b) status chips (On, Off, Needs key) on section headers; (c) full tools (roles matrix, theme editor, CSP builder, email designer) still open as their own pages, not inside the tab panel; (d) merge Shop settings card with the Shop global, and move the Customise portal colours out of General; (e) translate the six page names again (the old `settings.page.*` strings were removed); (f) Features tab on Site (one list of every feature switch). Original notes below. Theme data: `src/features/themeStyles/types.ts`; CSS output: `src/features/themeStyles/css.ts`; editor tabs: Colours, Typography, Buttons, Tables, Layout and forms, Style classes, Presets, Domains, Clone a site.

**Customisable today (and actually used on the site):**
- Colours (10 system plus custom, light and dark values), text styles (h1 to h6, body, small, caption, link, responsive sizes), buttons (colours, border, radius, shadow, padding, hover), tables (header, rows, stripes, borders, padding, mobile scroll or stack).
- Form fields under "Layout and forms": field background, text, border colour and width, radius, padding, font size, focus colour, label colour, size and weight, placeholder and error colour. Applied to `.engage-form` and to every input, select and textarea inside any `<form>` (`css.ts` line 250).
- Links, images (radius, shadow, border), containers and section padding, radius and spacing scales, breakpoints, custom CSS, style classes.
- Charts: 6 series colours, grid colour, tooltip colours, radius. Only Tables and charts (data views, `dataViews.css`) read them.
- Map popup colours (`--eg-map-popup-*`, used in `styles.css`), map style and marker defaults, effect speed and reduced motion.

**Hardcoded or not linked to Theming (gaps):**
- **Calendar element** (`calendar.css`, `CalendarClient.tsx`): uses only per-block `--cal-*` variables with a hardcoded fallback accent `#2e3192`, `#111`, `#fff` and grey `rgba(127,127,127,…)` lines. No `--eg-*` variable, so it ignores theme colours, fonts, radius and dark mode. Fix: default `--cal-accent`, `--cal-bg`, `--cal-text`, borders and font to theme variables; add a "Calendar" group (header, today, selected day, event chip, border, radius).
- **Bar and pie chart elements** (`Wave36Elements.tsx` line ~351): hardcoded `PALETTE` (`#2e3192`, `#00a9ff`, …); they never read the theme chart series. `ShopReportsChart`, the admin dashboard charts and PageSpeed cards are admin-only and fine to leave. Fix: fall back to `--eg-chart-1..6`, grid and tooltip variables.
- **Inputs outside a `<form>`**: search boxes, quantity steppers, coupon fields, filter selects not wrapped in a form miss the field styles. Fix: add the element classes (search, coupon, filters, cart quantity) to the field selector, or give them `.engage-form`.
- **Checkboxes, radios, toggles, file inputs, date pickers**: excluded from the field selector; no accent, size or shape setting. Add `accent-color` from the focus colour plus a "Choice controls" group.
- **Interactive blocks with hex colours and no theme variables**: tabs, accordion, carousel, modal and sticky steps (`tabs.css`, 15 hex), collapse and dividers (`effects.css`), elements in `wave43.css`, `wave64.css` (code tokens), `wave65.css`, `wave70.css`, progress and coupon (`wave37.css`), cookie banner (`consent.css`, has its own colour settings), password gate (`password-gate.css`). Fix: swap hex values for `--eg-c-*`, `--eg-radius-*`, `--eg-line` with the current values as fallbacks.
- **Map marker colour** (`--eg-map-marker`) is emitted but no CSS reads it; check the map scripts read `maps.markerColour` and drop the variable if not.
- **Badges, alerts and notices, pagination, breadcrumbs, tooltips, cards**: no theme group. Cards only through Style classes.
- **Duplicates outside Theming**: Settings > General "Customise portal" has its own primary colour, ink colour, fonts, button style, corners and hover (`SiteSettings.ts` lines 86 to 205); the `theming` global (`src/globals/Theming.ts`, "Color tokens") is a second token list; Email brand and Email design hold email colours. Decide one source: portal and email read theme colours by default with an override.

**Builder experience goal (Matt, 13 Dec 2026):** work like the builder in the Shine repo and https://bootstrap.build/app: controls on one side, a large live "kitchen sink" preview on the other, every tweak shown at once, fully customisable (fonts and everything), and a way to start from a website or an uploaded style guide.
- **Have now:** the editor already shows controls beside a live preview (`ThemeStylesPreview.tsx`). The preview shows h1 and h3 headings, colour swatches, buttons, a table, a form, a link, a card, a product card, an image and a section. "Clone a site" (`cloneSite.ts`, `readSite.ts`) reads a website's CSS and proposes colours, heading and body fonts and a corner radius; each value is confirmed before it applies. Design assist (`/api/admin-design-assist`) can read a site with AI when a key is set.
- **Missing from the preview:** the full heading scale h1 to h6 with body, small and caption text; every button style with hover, focus and disabled states; charts (bar, line and pie using the series colours); the calendar; checkboxes, radios, toggles, select and date fields with error and focus states; alerts and badges; tabs and accordion; navigation and breadcrumbs; pagination; modal; dark-mode toggle; and desktop, tablet and mobile width switches. Fix: rebuild the preview as a scrolling kitchen-sink page with these sections, and a jump list. Clicking a preview element opens its control group.
- **Easier tweaks:** a simple mode (brand colour, accent, heading font, body font, roundness, density) that fills in the detailed values, and an advanced mode with today's full tabs. Add a font picker with live samples, sliders with number boxes, undo and redo, before-and-after compare, and contrast warnings (WCAG AA) next to each text-on-colour pair.
- **Start from a website:** extend Clone a site to also propose the type scale, button shape and padding, link colour, form field look and chart colours. Show the proposal in the preview before applying, with a tick box for each group.
- **Start from an uploaded style guide:** new. Accept a PDF, image (PNG, JPG) or text or Markdown file. Read colours and fonts from it: with AI when a key is set (vision for images and PDFs), otherwise pull hex codes and font names from the text. Same review screen as Clone a site. Files are size-limited, never stored after reading, and the upload is admin-only and rate limited.
- **Import and export:** keep JSON import and export; add export as CSS variables and as a Shine or Bootstrap variables file, so the theme can be used outside Engage.
- **Shine builder reference (https://asticore.github.io/shine/docs/#builder, read 14 Dec 2026), copy this shape:**
  - Controls panel beside a live preview of a mock app: nav bar with brand and Sign in; a heading with Primary, Secondary, Accent, Outline, Soft and Ghost buttons plus Success, Warning, Danger, Info and Disabled; three stat cards; a "Create project" form (text field, select, email with a validation message, a switch, Create and Cancel); four alerts; an invoices table with Paid, Pending and Overdue status badges; and badges.
  - Presets at the top: Default, Ocean, Forest, Sunset, Mono, Rounded, Pill, Sharp. Light, dark or auto theme.
  - Control groups: Brand colours (Primary, Secondary, Accent, Success, Warning, Danger, Info, with "Auto on-colours" that picks black or white text by contrast); Shape and depth (corner level 0 to 5 for Button, Card and Input separately, elevation, density compact, default or comfortable, spacing unit); Typography (font family, base size); Advanced surfaces (Page, Surface, Surface 2, Text, Muted, Border, separately for light and dark); Reset all.
  - Output: copy the changed tokens only as CSS, download `theme.css`; settings saved in the browser and in the link, so a link can be shared.
  - Matt (14 Dec 2026): not a copy of Shine. Take the best parts of Shine, bootstrap.build and the current editor.
- **Two preview views, switchable:** *Example page* (a full mock site or app showing everything together) and *Elements* (one element group at a time, such as buttons with every state, forms, charts or the calendar). Adjustments stay on the left in both views. Clicking an element in either view opens its controls.
- **Quick theme generator (first screen of the builder):** a short wizard. Its output can then be refined in the full editor.
  - Start from: blank, a preset, a website address (clone) or an uploaded style guide.
  - Pick: corner style (square, slightly rounded, rounded, pill); heading and body font (curated pairs, plus any installed font); colour scheme (pick a brand colour and get a matching palette, or a "Generate" button for a random harmonious palette, with a lock on each colour to keep while regenerating); light, dark or both; density (compact, default, comfortable); shadows (flat, soft, bold); button style (solid, outline, soft); font size (small, default, large); mood shortcuts (calm, bold, playful, corporate) that set several options at once.
  - Shows 3 or 4 variations side by side; pick one, then "Open in full editor".
  - Contrast check on every generated palette, with auto-fixing to AA.
- **Saved themes library:** save any number of named themes with a thumbnail; apply, duplicate, rename, delete; compare two side by side; show which theme is live. Builds on today's Presets tab (limit 12, raise it).
- **Export and import:** a theme as JSON (full Engage theme), CSS variables (`theme.css`), and Shine or Bootstrap variables; import the same JSON back on this or another site, with a preview before applying. Keep the shareable link idea from Shine for drafts.
  - Engage version: same simple groups as the "simple mode" above, presets as one-click starting points, the Shine preview extended with charts, calendar, tabs and accordion, headings h1 to h6, and the desktop, tablet and mobile switch (Shine's builder has none). Shine has no import; Engage adds website and style guide import as above.

**Plan:** 1) calendar and chart elements on theme variables; 2) new Theming groups for Calendar and Choice controls, plus a Components group (tabs and accordion, badges and alerts, pagination); 3) swap hex in the listed block CSS; 4) merge or retire the duplicate colour settings; 5) kitchen-sink preview and simple mode; 6) richer Clone a site and the style guide upload. Ends with the security and PageSpeed checks.

### Task 61. Settings redesign: few pages, tabs and expandable sections (found 13 Dec 2026)
Matt (13 Dec 2026): make settings easy to understand, well structured and formatted, modern but still themed, and stop jumping from page to page. Preferred shape: a few settings pages, each with tabs, each tab with expandable sections. Investigated 13 Dec 2026; nothing built yet. Sources: `src/admin/settingsPages.ts`, `src/admin/settingsHub.ts`, `src/admin/views/SettingsPageView.tsx`, `src/components/admin/nav/navStructure.ts`, `src/globals/*`.

**What is wrong today:**
- 9 settings pages plus an "All settings" hub plus 13 hub-only screens. A page shows its globals as tabs, then a grid of link cards that leave the page. About 90 link cards in total: Data and System has 35, Security 22.
- Data and System mixes real settings (backups) with feature screens (bookings, quotes, affiliates, live chat, chatbot, taskboard, franchising, site planner), tools (find and replace, bulk create, import) and logs. Most cards say "Switch the feature on in Site Settings", which is another page.
- The same thing lives in two or three places: Integrations is a tab on General and on Tracking; Tracking connections is a card on General, Tracking and the hub; Cookie consent on General and the hub; Shop settings is both a card (`/shop-settings`) and a global on Commerce; Theming is a card on General, the hub and Customise portal duplicates its colours and fonts; Email design card plus Email brand global.
- Page names do not match content: General holds integrations, maps, translations, site updates; Speed holds custom elements, product templates and front-end files; Content holds design locks and options pages.
- Personal items sit in site settings: Two-step sign-in, Signed-in devices, Passkeys, Connected accounts (these belong in My preferences).
- Payload globals render as one long form; groups are not collapsible; no save bar that follows the scroll; no search across settings.

**Target structure (6 pages, tabs across the top, collapsible sections inside, one sticky Save bar, a settings search box in the page header that jumps to a tab and opens the section):**
1. **Site** — tabs: *Identity* (name, logo, favicon, site details, site status) · *Pages and URLs* (site pages, domains, redirects) · *Languages* (language settings, interface languages, translations table inline) · *Features* (every feature switch in one list, grouped Shop, Content, People, Tools, with a "Configure" link that opens the right tab).
2. **Design** — tabs: *Theme* (today's Theming editor with preview) · *Customer portal* (portal look, reading theme values) · *Email look* (email designer plus email brand merged) · *Cookie banner* · *Effects* · *Design locks*. Removes the Customise portal colours from General.
3. **Content and commerce** — tabs: *Content* (blog, FAQ, forms, media, comments, options pages, categories) · *Shop* (shop settings and shop switches merged into sections: units, checkout, invoices, gift cards, pre-orders and subscriptions, wholesale) · *Payments* · *Shipping* · *Pricing* (display currencies, price tiers, pricing preview, product feeds) · *Members* (member settings, bulk members, past due).
4. **Marketing and messages** — tabs: *SEO* · *Tracking* (connections, integrations IDs, tracking events, the tags card) · *Ads* · *Email and text* (provider connection, email settings, templates, schedule, abandoned cart, notifications) · *Delivery* (email testing, suppression list, email log).
5. **Security and access** — tabs: *Sign-in* (authentication overview, social login, more providers, SSO, passkey policy, sign-up by domain) · *People and roles* (users, roles matrix, organizations, banned accounts, impersonation) · *Protection* (rate rules, IP lists, CSP, password groups) · *API and integrations* (API keys, API builder, webhooks, external embeds, AI agent access) · *Privacy and logs* (privacy requests, activity log, security audit, audit log).
6. **System** — tabs: *Speed* (speed settings, cache tools, front-end files) · *Advanced* (custom elements, product templates, custom CSS link) · *Backups and transfer* (backups, export and import) · *Health* (site health, scheduled tasks, error log, database, unused tables, reference sources, site updates).

**Moved out of settings:** feature work screens (bookings, quotes, affiliates, live chat, chatbot, taskboard, my tasks, franchising, demos, client reports, site planner, media tags, asset manager, media search, legacy blocks, find and replace, bulk create, import) go to their own main-menu groups, shown only when the feature is on. Personal security (two-step, devices, passkeys, connected accounts) goes to My preferences.

**Page layout rules:**
- Tab in the URL hash (`resolveActiveTab` already exists) and open sections in the URL, so a link lands on the exact setting; old `/settings/*` and `/globals/*` addresses redirect there.
- Each section: title, one-line plain-English description, a status chip (On, Off, Needs key), collapsed by default except the first; "Expand all".
- Two-column fields on wide screens, one on mobile; help text under the field, not in long paragraphs; toggles for on and off (Shine `.switch`, matches Task 2b's checkbox decision).
- Screens that are full tools (roles matrix, theme editor, CSP builder, email designer) open inside the tab panel, not on a new page.
- Styling from admin theme variables only, so light, dark and site theming keep working; cards with soft radius and borders, sticky page header with search and Save, unsaved-changes dot on the tab.
- Keep the hub `/settings` as the landing page: six cards, each with its tabs listed as chips.

**Plan:** 1) a shared `SettingsShell` (tabs, collapsible section, sticky save, search index from labels and descriptions); 2) collapsible groups for Payload globals in that shell; 3) move pages one at a time (Site, Design, Content and commerce, Marketing, Security, System) with redirects; 4) nav and command palette updated; 5) remove duplicates found in Task 60. Ends with the security check; PageSpeed skipped (admin-only).

## Reference
See [docs/reference/](reference/README.md): design-model, visual-builder-audit, visual-editor, catalogue-principle, regions-languages-domains-audit, notes-audit, authentication-audit, known-limits.

- [x] 45m (fixed 7 Dec 2026, round 5) Session token no longer in REST JSON: login, two-step login, reset-password, `/me` and refresh-token leave out `token`/`refreshedToken`; the HttpOnly `engage-token` cookie is the session. Non-browser clients that need it send header `X-Engage-Return-Token: 1`. Admin panel never read the body token. Code: `wantsTokenInBody` in `src/localapi/rest.ts`.
- [ ] 45n (auth audit 8 Dec 2026, fixes in SEC-059) Low items left: atomic lockout counter, REST 423 and login timing reveal real accounts, shared limiter for two-step management, TOTP and backup code replay race, email code as second step only when chosen, require `SITE_URL` for passkey origin. Still to audit: impersonation service, API keys, social and SAML flows.
