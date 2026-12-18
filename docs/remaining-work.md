# Remaining work

**How to clear a task:** when a task is done, move it to "Done" with its PR numbers and delete it from the to-do list ("Open now" and "Tasks").

Finished tasks: `docs/remaining-work-done.md`. Process and lessons: `docs/process.md`. Older notes: `docs/history-notes.md`. Reference audits: `docs/reference/`.

## Open now
- PageSpeed leftovers (5 Dec 2026, moved here when Task 7 was removed 7 Dec 2026; re-measured by Process step 11 after each finished task) (home mobile, scores 95/96/92/100, FCP and LCP 1.8 s): render-blocking CSS 450 ms (only inlining CSS removes it, which broke the deploy in PR 545; `cssChunking: 'loose'` tried and removed, PR 837); 12 KiB legacy JavaScript (Array.prototype.at, flat, flatMap polyfills in one shared chunk, source dependency not traced); cache lifetimes 241 KiB are Google Maps tiles and script, not fixable (accept). Shine and Spark already pinned to exact tags (PR 835).
- Crypto audit leftovers (7 Dec 2026, SEC-062, report `engage/audit-5-crypto-secrets.md`): per-purpose keys with a versioned `enc:v2:` format and a minimum `ENGAGE_SECRET` length; device-code approval screen (show requester and scopes, read-only default, attempt limit); passkey challenge single use and atomic counter update; random placeholder password for social and SSO accounts; SAML transform allow-list and `Destination` check, separate OIDC and SAML state field; outbound webhook DNS pinning; PayPal webhook age limit; GitHub Actions pinned to commit SHAs; CI on `--frozen-lockfile` once every branch keeps the lockfile in step.
- Audit 4 leftovers (7 Dec 2026, SEC-061): staff booking status changes need transition and availability checks; booking cancel and refund race (claim the booking first, Stripe idempotency key); chatbot captcha fails open and runs after the rate limit; shared (`hitShared`) limits for shop-quote, stock-hold, order-bump, polls and comment reports; CSRF guard only covers `/api/admin-*`; separate `CRON_KEY`; per-customer coupon limit scan (200 orders); offline orders and coupon limit; gift card balance reserved at checkout; Stripe confirm-order not tied to the cart; Low items in `engage/audit-4-api-business-logic.md`. Not yet reviewed: API key scopes, RPC, MCP, SCIM, device flow, event capacity hook.
- Screens still coded, not template-only (Matt, 12 Dec 2026): FAQ and knowledge base, courses, booking, quotes and affiliates stay as they are for now because each has its own tables and is treated like a product; revisit if wanted. The server error page (`src/app/(frontend)/error.tsx`, a client component) is still coded and needs its own approach to become a template. Cart, checkout, wishlist, account, sign-in, search and the 404 page are template-based (PRs 930 and 931).
- Automated emails, sending (17 Dec 2026, Matt): the Marketing > Emails & SMS tab holds Automated emails (event, before or after time, email builder, text messages, previews per mail app) and a drag and drop email builder at `/email-builder` (nested sections and 2 to 6 columns, tables, cleaned HTML code blocks, HTML and design export and import, per-app mail window preview). Saved in `eg_kv` key `email-automations`. NOT built yet: the sender that fires a template when its event happens or when the before/after time is reached (checkout, order, booking, event, renewal), the real merge-tag values, text sending through Twilio, an unsubscribe link on marketing sends, and a send log. Build it as a cron job that works from `offsetMinutes` in `src/features/emailAutomations/model.ts`. Open for Matt: whether texts need consent (opt-in) before sending.
- Approval flows, leaver cover (17 Dec 2026, Matt): the Security > Approval flows tab shows a disabled "Cover when someone leaves - coming soon" button, set by the hosted service through `ENGAGE_SAAS_FEATURES` (`src/features/saas/availability.ts`). Not built: reassigning everything waiting on a person who leaves. Flows start only from sending a content type for review; starting on other actions (for example only when pushed live) and approvers chosen by a person's location are not built (location has no user field yet; section routes cover per-section approvers).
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
6 open. Finished tasks live in `remaining-work-done.md`.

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

### Task 2d. Cut key and API use in the live checks (Matt, 18 Dec 2026)
Goal (Matt): avoid keys and paid API calls where possible. Test only on gracengatsby: client sites run the same code and only differ in saved settings and secrets (no site-specific branches in `src`), so a pass there covers clients. Never change a client site; reading it is fine. Plan for each Task 2c need, in order:
- Already no key: weather (Open-Meteo), Google maps (keyless embed), PageSpeed (works unkeyed at a low limit; a free key only raises it), Google sign-in and Search Console, Calendar, Analytics, Tag Manager and AdSense (the existing Connect with Google, scopes in `src/features/google/constants.ts`), bank transfer, bulk tags, bookings, quotes, affiliates and other checks that only need the Stripe-free parts of the shop. Run these first.
- Sign-in or dashboard instead of pasting a key: Matt is signed in to Cloudflare and GitHub in the browser, so Claude creates the scoped Cloudflare token and GitHub token there (Matt confirms each scope first).
- Test mode without a paid account: Stripe test keys and PayPal sandbox are free; Cloudflare Turnstile and Google reCAPTCHA publish always-pass and always-fail test keys, so no account is needed; SMTP with a mailbox Matt already owns can stand in for an email provider.
- Still needs a key (no sign-in route exists in the code): Claude, OpenAI and Gemini (`src/features/ai/keys.ts`, `gemini.ts`; keys only). Gemini has a free tier. Run the AI checks last, once, in one session, and keep the monthly cap (`aiMonthlyCapUsd`) low.
- Still needs the provider's own app or account: Meta, TikTok, Pinterest, X, LinkedIn, Slack, OIDC provider, Twilio, Akismet, carriers, R2 or B2. These are app credentials or accounts, not a sign-in; leave them until Matt creates them.
Next step: run the no-key group on gracengatsby and tick them off in `docs/live-checks.md` section 38 (move each into its section).

### Task 2e. Sign in instead of pasting keys: shared connect service (Matt, 18 Dec 2026; planned, not started)
Matt chose (18 Dec 2026): one shared connect service that he owns, so client sites press "Connect with X" and never paste a key. Start only when Matt says go. Until then Task 2d applies: for live checks, Claude makes test keys in Matt's signed-in browser.

**Why a shared service.** Each sign-in needs an app registered with the provider, and that app must list the exact return address. Client sites each have their own domain, and most providers do not accept wildcards. So all sign-ins return to one service. It swaps the provider's code for tokens using the app secret, which only the service holds. Then it hands the tokens to the client site that started the sign-in. If each site made its own app instead, clients would still paste credentials, which gains nothing.

**Before building (Matt):**
1. Pick the service address, for example `connect.<your domain>`. It runs as a Worker (`engage-connect`) on Matt's Cloudflare account. Every return address below is `https://<service>/cb/<provider>`.
2. Write a privacy policy page and a terms page on that domain. Google, Meta, TikTok, Pinterest and LinkedIn ask for them in app review.
3. Create the provider apps in the order of the phases below. Steps for each are under "Provider apps". Store each client ID and secret as a Worker secret on `engage-connect`. Never put them in the repo.

**Service design (`engage-connect` Worker, new repo or `workers/connect/` in this repo):**
- Site registration: an Engage site creates a key pair once and publishes the public key at `https://<site>/.well-known/engage-connect.json`. The service fetches that file to prove the site owns its domain. No shared secret is needed, and an attacker cannot register someone else's domain.
- Start: the admin presses Connect. The site server signs a start request (provider, scopes, site origin, nonce, expiry of 5 minutes) with its private key and sends the admin's browser to `https://<service>/start`. The service checks the signature against the published key and stores the state in KV for 10 minutes. It shows a short screen, "Connect <provider> to <site domain>", and then redirects to the provider. The screen stops a phishing link from silently connecting a victim's account to an attacker's site.
- Callback: the provider returns to `/cb/<provider>`. The service exchanges the code for tokens and encrypts them to the site's public key. It stores the sealed result in KV for 2 minutes under a one-time handoff id, then redirects to `https://<site>/api/connect/return?handoff=<id>`.
- Redeem: the site server fetches the sealed tokens once with a signed request and decrypts them. The service deletes the handoff. The service never keeps tokens.
- Refresh: providers whose refresh needs the app secret (Google, Cloudflare, LinkedIn, Pinterest, X, TikTok) refresh through `POST /refresh`, which is signed by the site. If the service is down, connections keep working until their access token expires. The admin then sees "Reconnect needed". Meta long-lived tokens (60 days) and Stripe and GitHub tokens need no refresh call.
- Limits: rate limit per site and per IP, and log the site, provider and time only, never token values. Rotate secrets with the two-secret slots where the provider offers them.

**Site side (this repo):**
- New `src/features/connect/`: key pair (private key encrypted with `encryptSecret`), start signing, return route, token store, refresh helper and status. Store tokens in the key/value table (`eg_engage_meta`, like `gemini_api_key`), because `integrations` is at the D1 column limit.
- Admin: each group in Settings > System > Integrations (`src/globals/Integrations.ts`, page entry in `src/admin/settingsPages.ts`) gets a Connect with X button, the connected account name, Disconnect and Reconnect. The existing key fields move under "Use a key instead" and stay as the fallback. Each reader (for example `readAiKey`, `src/features/updates/connection.ts`, `src/features/email/connections.ts`, `src/features/ecommerce/payments/config.ts`) tries the connected token first, then the key.
- Hosted service off-switch: an env var `ENGAGE_CONNECT_URL`. When it is empty, the Connect buttons are hidden and keys work as now.
- Test on gracengatsby only. Client sites run the same code (Task 2d). Never change a client site.

**Phases and what each removes:**
1. Service and Cloudflare (no review; any account can make an OAuth app since June 2026). Cloudflare covers cache purge (`cloudflare` group: zone ID, account ID, token), Connect domain, Cloudflare Email (`communications.cloudflare`), Turnstile (the site creates its own widget through the API, so there are no Turnstile keys at all) and R2 backups (the site makes its own R2 credentials). Scope names equal API token permission names. Get the list from `GET https://api.cloudflare.com/client/v4/oauth/scopes`. Needed: Zone Read, Cache Purge, Workers Scripts Edit, Turnstile Sites Write, Email Sending Edit, Workers R2 Storage Edit. Check at build time whether refresh tokens are issued.
2. GitHub (no review). This covers the one-click update token (`UPDATE_GITHUB_TOKEN`, `src/features/updates/`) and private template libraries. Use a GitHub App with user tokens: they expire after 8 hours and refresh through the service. The admin installs the app only on their fork. Permissions: Contents read and write, Metadata read.
3. Google shared client. This replaces the client ID and secret each owner pastes today (`src/features/google/connectionSave.ts`). It adds Gemini (scope `generative-language`; check the exact scope name) and Machine translation (`cloud-translation`). `webmasters`, `calendar.events` and `adsense.readonly` are sensitive scopes, so Google verification is needed (privacy policy, homepage, demo video; it takes weeks). Until it passes, only up to 100 listed test users can connect, and their tokens expire after 7 days. Maps, Places and PageSpeed stay keyless or keyed: Google offers no sign-in for them.
4. Stripe Connect (free in test mode). The site gets a connected Standard account through OAuth, so there are no Stripe keys. Webhooks come to the service and are forwarded to the right site by account ID, or the site registers its own endpoint through the API. Check at build time that Stripe still offers OAuth for Standard accounts, or use Account Links.
5. Meta, TikTok, Pinterest, LinkedIn, X and Slack, after each app review passes. These cover social feeds (`socialAccounts`), tracking connections (Meta Conversions API, TikTok Events API, Pinterest), reviews (Facebook) and Slack notices.
6. PayPal, only after PayPal approves Matt as a partner ("Be an approved partner" is a prerequisite of Partner Referrals). Ask a PayPal account manager whether sandbox works before approval. Until then PayPal keeps its client ID and secret.
7. Optional: member social login (Sign in with Google, GitHub, Facebook and others in `src/features/socialLogin/`) through the shared apps. The con: the provider screen shows "Engage", not the client's brand. Keep the own-app option.

**No sign-in exists, so keys stay** (show a "Get a key" link that opens the provider's key page): email services (Resend, SES, Mailgun, Postmark, SendGrid, Brevo, Mandrill; SMTP stays), Twilio, Akismet, reCAPTCHA, DeepL, Claude and OpenAI (no third-party sign-in), carriers (Sendle, Australia Post, DHL; UPS and FedEx already use client credentials in `src/features/ecommerce/shipping/oauth.ts`), weather providers, Yelp, Clarity (ID only), custom keys. Possible later: sending email through a Microsoft 365 or Gmail sign-in (Gmail `gmail.send` is a restricted scope and needs a paid security assessment), and OpenRouter's PKCE sign-in for AI (needs no app; check its terms).

**Provider apps (Matt creates each once; return address `https://<service>/cb/<provider>`; check each console at build time, because consoles change):**
- Cloudflare: dash.cloudflare.com > Manage Account > OAuth clients > Create. Type: server-side app (client secret). Add the return address and the scopes in phase 1. Making it public needs a DNS TXT check on the service domain, and public is permanent.
- GitHub: github.com > Settings > Developer settings > GitHub Apps > New. Callback URL is the return address. Tick "Expire user authorization tokens". Permissions: Contents read and write, Metadata read. Generate a client secret.
- Google: console.cloud.google.com > new project > APIs and services > OAuth consent screen (External). Add the scopes from `src/features/google/constants.ts`, plus Gemini and Translation. Credentials > OAuth client ID (Web), with the return address. Enable the Search Console, Analytics Admin, Tag Manager, AdSense, Calendar, Generative Language and Translation APIs. Submit for verification.
- Stripe: dashboard > Settings > Connect > get started (platform). Onboarding options > OAuth: turn on OAuth for Standard accounts and add the return address. Copy the test `ca_...` client ID and the test secret key.
- Meta: developers.facebook.com > My Apps > Create app (Business type). Add Facebook Login for Business with the return address as a Valid OAuth Redirect URI. Ask for `pages_read_engagement`, `instagram_basic`, `ads_management` and `business_management`. Do Business Verification and App Review before real clients can connect. Until then only app roles (admins, testers) can connect.
- TikTok: business-api.tiktok.com (TikTok for Business developers) > create an app for the Events API and ads scopes, with the return address. Social feeds need a second app on developers.tiktok.com (Login Kit, `user.info.basic`, `video.list`). Both need review.
- Pinterest: developers.pinterest.com > My apps > Connect app, with the return address. Scopes `ads:read`, `pins:read`, `boards:read` and `user_accounts:read`. Trial access first, then ask for Standard access.
- LinkedIn: developer.linkedin.com > Create app (linked to a LinkedIn company page you admin). Add the product "Sign In with LinkedIn using OpenID Connect" and the return address. Posting or reading company pages needs the Community Management API (review).
- X: developer.x.com > Projects and apps > app > User authentication settings: OAuth 2.0, Web App, with the return address. Note the API tier limits: the free tier allows very few reads.
- Slack: api.slack.com/apps > Create New App > OAuth and Permissions. Add the return address and the bot scopes `chat:write` and `channels:read`. Turn on public distribution under Manage Distribution.
- PayPal: developer.paypal.com > partner programme. Apply to become a partner, then create a REST app with the onboarding features ticked.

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


### Task 62. Platform and visual builder usability review (Matt, 18 Dec 2026; review each item before any work)
Deep review of the whole platform with the visual builder first, for function and ease of use. Nothing was changed. Sources: a live check on gracengatsby.com in Matt's signed-in Mac Chrome (1408 px wide window, nothing saved; one accidental hide was undone before any save), the code on main at `d06d8ad`, and Google's Modern Web Guidance (`developer.chrome.com/docs/modern-web-guidance`: HTML, accessibility, forms, performance, user experience, dialog, toolbar, tabs, drag and drop guides). Severity: High (wrong result or lost work), Medium (confusing or slow), Low (polish). Overlaps Task 3 (manual admin review); items found here can be ticked off there too.
- [ ] Matt: mark each item below Go, Change or Skip. Nothing is built until he does.
- [ ] Build the approved items, High first. Each one ends with the security and PageSpeed steps and a live check line.

**Visual builder: saving and safety**
- [ ] 62a (High) "Save draft" in the builder is not a draft for pages, posts and other collections with drafts. The builder PATCHes `/api/<collection>/<id>` with no `?draft=true` (`src/views/VisualEditor.tsx`, save code near the `apiUrl` PATCH), so on a published page the edit is written to the live row and `publishAfterChange` purges the public cache: visitors see it at once. The page edit screen's "Save draft" (`src/admin/views/useDocumentSave.ts`) does send `?draft=true`, so the same button means two things. The builder also loads the live row, not the latest draft, so a draft saved on the edit screen does not show in the builder. Found in code, not tried live (it would change a live page). Recommend: builder Save draft sends `?draft=true` with `_status: 'draft'`, loads with `?draft=true`, and the top bar says "Published, with unpublished changes" when the latest version is ahead of the live one. If saving straight to live is wanted, rename the button "Save" and say "Changes go live now".
- [ ] 62b (High) The editor jumps while you work. Seen live: the "Live editing restarted" banner pushed the whole editor 38 px down, and the next click landed on the Navigator "Hide on all devices" button and hid the section (Undo fixed it). The "Unsaved changes" chip pushes the language, Undo and device buttons sideways, and "Build with AI" appears only when the page is selected, which moves the panel tabs. Recommend: banners as an overlay or a reserved strip that never moves content (Modern Web Guidance: persistent toasts with `popover="manual"`; avoid layout shift), a fixed slot for the save chip, and "Build with AI" kept in one place.
- [ ] 62c (High) Live editing gives false alarms. "Live editing restarted. Save your work, then reload" showed with nobody else editing and no edits made. The co-editing room lives only in Durable Object memory (`src/features/coEditing/CoEditRoom.ts`); when Cloudflare evicts it the epoch changes and every editor is told to reload. "Also editing: matthewpeterman92@gmail.com" also showed Matt's own account (the page edit screen he came from had joined the room with its own client id), as an email, not a name. Recommend: rejoin silently when nothing is unsaved and nobody else is in the room, warn only when someone else pushed edits, show your own other tabs as "You (another tab)" or not at all, and show display names.
- [ ] 62d (Medium) Each open editor polls `/api/admin-co-edit` every 2.5 seconds (`POLL_MS` in `useCoEditing.ts`), even when the tab is hidden or the editor is alone: about 1,440 Worker and Durable Object requests per hour per open tab (the Free plan allows 100,000 Worker requests a day). Recommend: pause while `document.visibilityState` is hidden, poll every 15 to 30 seconds when alone, 2.5 seconds only while someone else is in the room (Modern Web Guidance: efficient background processing).
- [ ] 62e (Medium) Hide or show on all devices is one click on a small eye icon in each Navigator row, right next to the name, with no message after it. Recommend: move it into a row menu, or show a toast "Section hidden on all devices. Undo".
- [ ] 62f (Medium) The Navigator and the canvas show different levels. The Navigator shows Section > Heading (a single column is left out) while the canvas and breadcrumb show Section > Column 1 > Heading. Recommend: the same levels in both, or a "1 column" note on the section row.
- [ ] 62g (Low) Escape closes the editor menu and also clears the selected element. Recommend: Escape closes only the top layer (menu, then dialog, then selection).

**Visual builder: element settings**
- [ ] 62h (Medium) The Design tab has the same order for every element, with Background open first. For a heading, Typography is what people need; Shape dividers are offered on a heading. Recommend: order and default-open group per element type (text elements open Typography, sections open Background and Layout, images open Size), and hide groups that do nothing for that element (dividers only on sections).
- [ ] 62i (Medium) Three overlapping groups at the bottom of Design: "Advanced", "Visibility rules" and "Visibility & advanced" (`src/views/visualEditor/DesignPanel.tsx`), plus a "Hover & focus" group and a Normal/Hover switch inside Background. Recommend: one "Visibility" group (devices, rules, schedule) and one "Advanced" group (anchor, classes, custom CSS, interactions); one hover place.
- [ ] 62j (Medium) The Lock select sits at the top of every element's Settings for admins, above the content fields. Most edits never need it. Recommend: a lock icon in the panel header, or move it into Advanced.
- [ ] 62k (Low) "Effect" is a select in the Content tab and "Effects" is a group in Design: two places for effects. Recommend: one place, Design > Effects.
- [ ] 62l (Low) The "{ }" buttons beside Text and Link have no visible label (they insert dynamic data). Recommend: label them "Insert data" or show the label on hover and focus.
- [ ] 62m (Low) "Copy desktop to tablet" and "Copy desktop to mobile" buttons and the breakpoint note sit at the top of Design even while editing desktop; the note touches the left panel edge (no padding). Normal and Hover look like plain text, not a switch. Recommend: show the copy tools only in tablet and mobile preview (or in a small menu), fix the padding, style Normal/Hover as a segmented switch.

**Visual builder: adding elements and examples**
- [ ] 62n (Medium) The Blocks tab lists Recently used, Forms, Shop and Examples before Layout and the basic elements. Shop shows twice (pinned group and category), Forms has no entry in the category select, and "Basic (1)" holds one element while Heading sits in Text. Recommend: Layout, Basic (heading, text, image, button, spacer, divider), Media, Forms, Shop and the rest; drop the second Shop; keep examples only in the Examples tab.
- [ ] 62o (Medium) The Examples tab shows 4 scope tabs, 5 selects, a checkbox and a category select (638 examples) before the first card. Thumbnails are grey wireframes that look alike and are cut off on the left. Recommend: one search box with a "Filters" disclosure (`<details>`, Modern Web Guidance: content-first noise reduction), rendered previews or at least uncropped wider cards, industry and style as chips on the card.

**Visual builder: top bar**
- [ ] 62p (Low) Two back-looking controls side by side: the "Back" link and "«" (which collapses the panel). Recommend: a sidebar icon for collapse, placed on the panel edge.
- [ ] 62q (Low) A gear icon opens the editor menu (Preview page, Clear cache, Keyboard shortcuts, Import / Export, Save as example); a gear reads as settings. Recommend: a "More" (three dots) button; move Clear cache to System tools.
- [ ] 62r (Low) The language select is cut off ("English (Austral...") at 1408 px. Recommend: short labels (EN-AU) with the full name in the list.

**Visual builder: accessibility and modern web guidance**
- [ ] 62s (Medium) Small targets: canvas element toolbar buttons are 22 x 22 px, the panel close button 11 x 21 px, breadcrumb items 22 px high. Modern Web Guidance and WCAG 2.5.8 ask for at least 24 x 24, and 44 x 44 on touch (`pointer: coarse`). Recommend: 24 px minimum, 44 px on touch.
- [ ] 62t (Medium) Native browser pop-ups: about 49 `confirm()`, 3 `alert()` and 7 `prompt()` calls across the admin and builder (leave without saving, overwrite another person's save, new and rename media folder, copy media address, agent access limits). They block the page, cannot be styled or translated, and "leave without saving" offers only Leave or Cancel. No native `<dialog>` or `popover` is used today (19 hand-made `role="dialog"` panels). Recommend: one shared confirm and prompt built on `<dialog>` with `showModal()` (focus returns to the trigger, Escape closes), with a "Save and leave" choice; move menus and tooltips to `popover`.
- [ ] 62u (Medium) About 200 English strings in the builder skip translation (about 45 in `DesignPanel.tsx` alone), for example "Copy desktop to tablet", "Overrides", "Clear overrides for this device", "Hide on desktop", "Column 1", "Also editing", "Live editing restarted", "You have unsaved changes. Leave without saving?". Hebrew, French and Italian admins see English. Recommend: move them to i18n keys and add a lint check for literal JSX text under `src/views/visualEditor`.
- [ ] 62v (Low) Emoji are used as icons (tabs "⚙ Settings", "📄 Navigator", "🕒 History", "✨ Build with AI", and the Navigator eye, pencil and link buttons). They look different on each system and are read out oddly by screen readers. Recommend: one SVG icon set, hidden from screen readers next to a text label.
- [ ] 62w (Low) Dragging works by mouse or touch only: `CanvasFrame.tsx` uses only dnd-kit's `PointerSensor`, with its default English announcements. Move up and down buttons exist (good). Recommend: add the keyboard sensor with translated announcements, and list the move shortcuts in Keyboard shortcuts (Modern Web Guidance: never make drag the only way).
- [ ] 62x (Low, measure first) On long pages every edit runs a full-tree co-editing diff (`diffBlocks`) and re-renders the canvas. Recommend: measure typing delay (INP) on a long page; if over 200 ms, diff only the edited block and yield with `scheduler.yield()`.
- [ ] 62y (Low) Set a Baseline target for future work, for example "Baseline widely available", in `docs/agent-reference.md`, so new screens use `<dialog>`, `popover`, `:has()` and container queries instead of hand-made versions. The Modern Web Guidance install (`npx modern-web-guidance@latest install`) was not run here; the rules came from the published guides.

**Rest of the platform**
- [ ] 62z (Medium) Admin screens scroll sideways: a hidden tooltip bubble (`.admin-tip__bubble`) sits past the right edge (Forms: 1459 px of content in a 1408 px window; the scrollbar shows on Pages too). Recommend: position tips with `popover` and anchor positioning, or keep the hidden bubble inside the window; do not hide overflow on `body`.
- [ ] 62za (Medium) The sidebar is long and mixed. Shop has 25 flat items (Store credit balances, Add or deduct credit and Credit ledger are three items; Carts, Addresses, Transactions and Order refunds are raw tables). Tools mixes features (Bookings, Quotes, Affiliates) with media tools (Media tags, Asset manager, Media search). Other holds Email design and Template libraries. Some names use Title Case ("Membership Tiers", "Lesson Progress"). Recommend: sub-groups in Shop (Orders, Catalogue, Payments, Credit), media tools under Content > Media, Email design under Marketing, sentence case everywhere. Ties into Task 3 (44c, sidebar).
- [ ] 62zb (Low) The dashboard greets "Good evening, matthewpeterman92" (the email name) while the sidebar says "Matt". It also shows "17 active sessions right now" on a one-admin site. Recommend: the display name everywhere; check that ended sessions are cleared and link the number to the sessions list.
- [ ] 62zc (Low) Forms screen: no "New form" button and no hint that forms are made in the visual builder; "Where each form is used" is a small unstyled table above the list that repeats the same forms; two forms are both called "Newsletter signup". Recommend: a "New form" button that opens the builder in form mode, a "Used on" column in the list instead of the extra table, a warning on duplicate names.
- [ ] 62zd (Low) Settings shows an empty "Other settings screens" heading with nothing under it, and a large gap under "Settings pages". Recommend: hide the heading when empty, tighten the gap.
- [ ] 62ze (Low) Media has both "Create new" and "Upload files" for the same job; SM, MD and LG have no label. Recommend: one Upload button with the drop zone, label the size switch "Thumbnail size".
- [ ] 62zf (Low) The page edit screen opens with a blank strip at the top of the fields card and every group closed. Recommend: remove the empty strip and open "Content" by default.

### Task 60 leftovers: theme builder
- [ ] Email brand and Email design colours still hold their own colours; make them read the theme colours by default with an override (the portal colours already stop applying once Theming is saved).
- [ ] Live check fixes found in the Task 60 live check (see `live-checks.md`) go here.

### Task 61 leftovers: settings redesign
Built 14 and 15 Dec 2026 (PRs 952, 958 and the follow-up PR); details in `remaining-work-done.md` (ADM-051). Live checks are in `live-checks.md`.
- [ ] More status chips: plain on/off switches have one (backups, payments, tracking, email brand, cookie consent, languages, page caching); add others as sections get a clear state.
- [ ] Live check: Settings, System, Health, Site updates shows a Force update button that rebuilds the site on the current version (commits a `forcedAt` stamp to the install repository).
- [ ] Embed more full tools inside tabs (theme editor, email designer, roles already done; others still open as their own pages).
- [ ] Live check fixes found in the Task 61 live checks go here.

- [ ] Settings embed follow-ups (16 Dec 2026 review): put Settings screens (Theming, Roles, Interface languages) back into the Ctrl+K palette from SETTINGS_PAGES, make Interface languages and Suppression list search work when embedded (they are links for now), drop the duplicate Google connect UI, decide Design > Portal look vs Theme overlap (customFonts).
- [ ] Embed the last settings link screens (17 Dec 2026): make the search and paging screens (Translations, Options pages, Suppression list, Interface languages, Activity log, Security audit, More sign-in providers) keep their query inside a tab, then embed them; embed collection lists (Redirects, Tracking events, Email log, Users, Audit log, Error log) and the Shop switches and Ads settings globals.
