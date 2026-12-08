# Remaining work

**How to clear a task:** when a task is done, move it to "Done" with its PR numbers and delete it from the to-do list ("Open now" and "Tasks").

Finished tasks: `docs/remaining-work-done.md`. Process and lessons: `docs/process.md`. Older notes: `docs/history-notes.md`. Reference audits: `docs/reference/`.

## Open now
- PageSpeed leftovers (5 Dec 2026, moved here when Task 7 was removed 7 Dec 2026; re-measured by Process step 11 after each finished task) (home mobile, scores 95/96/92/100, FCP and LCP 1.8 s): render-blocking CSS 450 ms (only inlining CSS removes it, which broke the deploy in PR 545; `cssChunking: 'loose'` tried and removed, PR 837); 12 KiB legacy JavaScript (Array.prototype.at, flat, flatMap polyfills in one shared chunk, source dependency not traced); cache lifetimes 241 KiB are Google Maps tiles and script, not fixable (accept). Shine and Spark already pinned to exact tags (PR 835).
- Crypto audit leftovers (7 Dec 2026, SEC-062, report `engage/audit-5-crypto-secrets.md`): per-purpose keys with a versioned `enc:v2:` format and a minimum `ENGAGE_SECRET` length; device-code approval screen (show requester and scopes, read-only default, attempt limit); passkey challenge single use and atomic counter update; random placeholder password for social and SSO accounts; SAML transform allow-list and `Destination` check, separate OIDC and SAML state field; outbound webhook DNS pinning; PayPal webhook age limit; GitHub Actions pinned to commit SHAs; CI on `--frozen-lockfile` once every branch keeps the lockfile in step.
- Audit 4 leftovers (7 Dec 2026, SEC-061): staff booking status changes need transition and availability checks; booking cancel and refund race (claim the booking first, Stripe idempotency key); chatbot captcha fails open and runs after the rate limit; shared (`hitShared`) limits for shop-quote, stock-hold, order-bump, polls and comment reports; CSRF guard only covers `/api/admin-*`; separate `CRON_KEY`; per-customer coupon limit scan (200 orders); offline orders and coupon limit; gift card balance reserved at checkout; Stripe confirm-order not tied to the cart; Low items in `engage/audit-4-api-business-logic.md`. Not yet reviewed: API key scopes, RPC, MCP, SCIM, device flow, event capacity hook.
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
3 open. Finished tasks live in `remaining-work-done.md`.

### Task 2. Live checks (Matt, with his own accounts)
All live checks are kept whole in [docs/live-checks.md](live-checks.md) (627 unchecked items; 17 passed 8 Dec 2026 and moved to the done file). Add a new live check there. Sections:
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
- **Admin checkboxes wrap one word per line.** Seen on gracengatsby `/admin/settings/security` (50 checkboxes, most affected: "Require two-step sign-in or a passkey for the admin" is 173 px tall). - Cause: Shine's `.checkbox, .radio` rule (`src/styles/shine/shine.css:678`, width and height `1.125rem`, `flex: none`) also hits the wrapper `<div class="field-type checkbox">` that `src/admin/fields/CheckboxField.tsx:20` renders. The wrapper becomes 18 px wide, so the label text wraps at every word. Same wrapper in `CloudflarePurgeOnPublishField.tsx:24` and `SubscriptionPlanField.tsx:34`. - Fix (small): in `src/app/(engage)/custom.css` next to the `.field-type.checkbox label` rule add `.field-type.checkbox { width: auto; height: auto; flex: 1 1 auto; }`. Cleaner: scope Shine to `input.checkbox, input.radio`. - Check after: re-run the wrap scan (labels taller than 1.5 lines) on Security, General, Commerce, Communication, Speed, Data and System, and Features settings at 600 px and 1400 px wide.
- **Checkbox as button (option, needs Matt's pick).** For long yes/no lists make each checkbox a toggle button: a pill with the label, pressed state filled with the primary tone, `role="switch"` or `aria-pressed`, whole pill clickable, wraps as a flex row of pills. Options: (a) pill button per checkbox, (b) the existing Shine `.switch` toggle at the row end (already in `shine.css`), (c) keep checkbox, only fix item 1. Recommend (b) for settings pages (clear on/off), (a) for tag-style pick lists.
- **"Is Homepage" checkbox overlaps "Featured Image" (page create form).** Seen on `/admin/content/pages/create` and the visual editor Page Settings (`/admin/visual-editor/collection/pages/<id>`): the "Is Homepage" label wraps to two lines and overlaps the "Featured Image" label. Same cause as item 1 (wrapper shrinks to 18 px); the fix in item 1 should cover it. Re-check after.
- **Webhook problems (live checks 5.2, 5.4, 5.9, 8 Dec 2026).** - 5.2: re-sending the same `Idempotency-Key` returns `200 {"status":"duplicate"}` and makes no second page, but the request log shows no Duplicate row, only the Created one. Decide: log it, or update the check text. - 5.4 and 5.9: an outgoing webhook to `https://httpbin.org/post` stayed "Waiting" about 8 minutes, and Test says "Test not delivered: The address could not be checked. It will be tried again." Look at the address safety check (DNS-over-HTTPS lookup from the Worker?) and the job that sends queued deliveries.
- **Template libraries cannot reach GitHub (live check 12.2).** Settings > Template libraries (`/admin/settings/template-libraries`) shows "Could not reach GitHub. Try again." for "Engage templates" (`github.com/asticore/engage-templates`). Reference sources shows "GitHub could not be reached" for Shine and Spark and uses fallback text. Check whether the repository is private (needs a token) or the Worker fetch is blocked, then fix or document.
- **Blog post: publish error and trash (found during live check 12).** - Publishing a new blog post with no body fails with "content: This field is required" even though the editor does not mark the field as required. Decide: pre-fill or mark required. - "Move to trash" on a draft blog post did nothing (3 tries, confirm accepted, post still listed). Pages trash works. Look at the posts bulk or row delete action.
- **Settings search "cookie banner" lands on the wrong page (live check 24.1).** Searching "cookie banner" in Settings > All settings lists 7 hits. The General hit opens `/admin/settings/site#integrations`, where there is no "Banner title". The banner fields live on the Cookie consent page. Fix the search target or the section anchor.
- **`/fr/` page has no translated content (live check 15.1).** `/fr/` has lang=fr and canonical `/fr` but an English title, an empty h1 and hreflang lists only en-AU and x-default. Decide whether a language with no translated page should serve, list an alternate or redirect to the default.
- **`/api/health` returns 404 on production (live check 33.1).** The check expects 200 after the Next 16 deploy. Confirm whether the route exists in the build; if not, add it or drop it from the check.
- **Media page lacks tree and advanced search (live checks 14.52 and 14.60).** On gracengatsby `/admin/content/media` with Asset manager and Media tags on there is no folder tree, no "All files" or "New folder", and no "Advanced search" link (only Create new, Search, Filter, Columns). Check whether the deployed build is behind the docs, or whether these show only when a folder exists or a different setting is on.
- **Bookings absent on the deployed site (live checks 14.26 to 14.34).** `/book/haircut` and `/admin/settings/bookings` return Not found, while the booking tables exist in D1. Check whether the booking feature is switched off by default in Settings > Features (then the checks only need it switched on) or not deployed.
- **Admin tag delete uses a browser confirm.** Deleting a media tag at `/admin/media-tags` raises a browser confirm dialog that automation cannot answer. Consider the in-page confirm used elsewhere ("Remove this address?" pattern) so it can be tested.
- **Add-tag form has no visible labels (`/admin/media-tags`).** The "Inside" select and Name field are stacked without visible labels.
- **Admin user edit has no "Last sign-in" card (live check 14.105).** `/admin/other/users/1` shows no "Last sign-in" card and no "No sign-in recorded" text, although `eg_users.last_login_method` and `last_login_at` are filled. Check the card exists in this build.
- **Affiliate UTM columns stay empty (live check 14.136).** A visit to `/?ref=<code>&utm_source=x&utm_medium=y` is logged under Recent visits but the UTM columns are empty and cookie `eg_ref_utm` reads "||". Check if the UTM capture needs a consent category, or is broken.
- **Shop address change leaves `/shop` itself at 200 (live check 14.169).** With the shop address set to "store", `/shop/<slug>` redirects to `/store/<slug>` but the `/shop` index still returns 200. Check if intended.
- **Confirm dialogs and prompts that block automation.** Deleting an affiliate, a media tag or a product, and creating a taskboard ("New board") use native browser confirm or prompt dialogs. The test agents could not answer them. Use the in-page confirm.
- **Booking admin lives at `/admin/bookings`.** Correction to item 11: `/admin/settings/bookings` does not exist; the Bookings admin is at `/admin/bookings`, and `/book/haircut` is Not found only because no booking type exists yet. Booking and other features were already on (only Real-time co-editing was off; it is now on).
- **Editor crash on Loop element.** Adding a Loop element to a page crashed the visual editor ("number 3 is not iterable") on gracengatsby, 8 Dec 2026. Not isolated whether Loop alone causes it.
- **Form element with no form chosen.** Publish fails with "Save failed - retry" (400 `blocks.0.form: This field is required`) and the editor says nothing about why. Show the reason.
- **Wave 68 and 70 elements render empty on the live page.** World clock, progress tracker, dark mode toggle, chat button (WhatsApp, Telegram) and age gate leave an empty `data-eg-block` div, also after hydration. Server elements (sitemap, table, chart, categories) work. Check whether the live deploy is older than the repo or the client elements are not mounted.
- **Post tags not saved.** POST and PATCH on `/api/posts` with `tags:[{name}]` store null and `/blog/tag/<slug>` returns 404. Categories save fine.
- **Shop switch checks were run against the wrong settings.** The gift wrap, stock hold, cart action, recommendations and wholesale columns exist on production D1 table `eg_shop_extra_settings` (checked 8 Dec 2026, nothing to migrate). The first run posted to `/api/globals/shop-settings` and saw them dropped. Re-run those shop switch checks using the shop extra settings global.
- **Free shipping bar missing.** A zone with a free-over-500 method showed Shipping $0.00 on a $150 cart for country AU with no bar or message. Expected the flat 9 method.
- **Carton box does not round on blur.** Typing 5 with 12 per carton only rounds when added to the cart.
- **Forms admin has no External embeds tab.** `/admin/content/forms?tab=embeds` shows the same list. `eg_form_embeds` rows (Newsletter signup, Login) have empty allowed sites, so check whether legacy snippet sites were lost in the carry over.
- **No sending address set.** Every email is logged as skipped ("No sending address is set. Add one under Settings > Email."). Email checks need an email provider (see Task 2c).
- **Event "Move to trash" leaves the row.** Trashing an event in the admin left the row in D1.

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


## Reference
See [docs/reference/](reference/README.md): design-model, visual-builder-audit, visual-editor, catalogue-principle, regions-languages-domains-audit, notes-audit, authentication-audit, known-limits.

- [x] 45m (fixed 7 Dec 2026, round 5) Session token no longer in REST JSON: login, two-step login, reset-password, `/me` and refresh-token leave out `token`/`refreshedToken`; the HttpOnly `engage-token` cookie is the session. Non-browser clients that need it send header `X-Engage-Return-Token: 1`. Admin panel never read the body token. Code: `wantsTokenInBody` in `src/localapi/rest.ts`.
- [ ] 45n (auth audit 8 Dec 2026, fixes in SEC-059) Low items left: atomic lockout counter, REST 423 and login timing reveal real accounts, shared limiter for two-step management, TOTP and backup code replay race, email code as second step only when chosen, require `SITE_URL` for passkey origin. Still to audit: impersonation service, API keys, social and SAML flows.
