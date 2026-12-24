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
- AI writing quality leftovers (21 Dec 2026, built: `src/features/ai/writing/`, wired into the blog builder, visitor chatbot, page builder, assistant and site planner; editable on Settings > System > AI writing tab (`/ai-writing`, saved in `eg_engage_meta` key `ai_writing_rules`, sections [avoid] [allow] [rules] [samples]): apply the review pass to machine translation and any future scheduled AI job; a friendlier editor than one sectioned textarea. Live check: page, save and clear passed on gracengatsby (batch 11 in `live-checks.md`); the end to end AI check waits for an AI key on gracengatsby.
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
All live checks are kept whole in [docs/live-checks.md](live-checks.md) (626 unchecked items; 19 passed 8 Dec 2026 and moved to the done file). Add a new live check there. Sections:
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

### Task 2e. Finish live checks once keys and accounts exist (Matt, 21 Dec 2026)
Everything Claude can do alone on gracengatsby has been run (batches 5 to 8 in `docs/live-checks.md`, section 1). What is left waits on Matt: keys or provider sign-in (Task 2c and 2d), a second member account and a non-admin staff user (member portal, non-admin settings view, non-English admin), and phone, inbox, passkey, Safari or screen reader checks (section 39). When Matt connects one of these, tell a new thread to run the matching checks from sections 1, 38 and 39, on gracengatsby only (client site read-only). Member event portal round 2 passes in part: `/events` shows the calendar, Subscribe to this calendar and the upcoming list with Register and Get tickets.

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


### Task 3. Manual review of every admin page, element by element
Matt: before the live checks, go through every admin page by hand and review each element on it (not an automated crawl) to find issues. Example he gave: the left sidebar does not work the way he wants. Walk the pages in the sidebar order, in light and dark, at desktop, tablet and phone widths, as an admin and as a restricted role.
- [ ] 44a Make the list: one row per admin page, with its elements (sidebar and navigation, header, tabs, filters, tables, bulk actions, forms and fields, buttons, dialogs, empty and error states, help text, toasts, loading states).
- [ ] 44b Review each element for: does it work as expected, wording and translations, layout and spacing, Shine style and consistency, contrast and size (closed Task 34), keyboard use and focus, mobile behaviour, permission handling, speed.
- [ ] 44c Start with the left sidebar (Matt: it does not function the way he wants): ask Matt how it should behave (open and close, groups, collapsing, search, pinning, active item, mobile drawer, remembering state) and write that down here before changing it.
- [ ] 44d Record every issue found with page, element, what is wrong and a severity; fix the quick ones in the same pass and turn the rest into tasks here. Keep the finished review list in the done file.
- [ ] Add a live check when done.


### Task 62 leftovers: usability review
Finished 24 Dec 2026; details in `remaining-work-done.md` (BLD-101, ADM-053, BLD-103).
- [ ] Builder text that still shows in English: names in the undo history, block and element names and their field labels (`blockSchemas.ts`, element registry, `surfaces.ts`), and messages from helper files (`designWarnings.ts`, `editorClipboard.ts`, `aiBuilderState.ts`, `mediaPickerUpload.ts`, `translateApi.ts`). The lint check covers text written in the screens, not these files.

### Task 63. Admin portal: colour, gamification, automation and fewer pages (Matt, 21 Dec 2026; review each item before any work)
Full review of the admin portal outside the visual builder (Task 62, done, covered the builder). Goal from Matt: bold, engaging colours, points, rewards and memes, gamify the portal, consolidate pages, and give people a reason to pick Engage over WordPress, Webflow, Wix, Squarespace and Shopify by pushing automation and steady creation, using Duolingo as the guide. Nothing was changed. Sources: code on main at `8670732` (`src/components/admin/nav/navStructure.ts`, `src/admin/adminViewRegistry.ts`, `src/views/dashboard/Dashboard.tsx`, `src/features/gettingStarted/`, `src/admin/ui/AdminTour.tsx`, `src/app/(engage)/custom.css`); Google's Modern Web Guidance index (`developer.chrome.com/docs/modern-web-guidance/guides.md.txt`: Color, Dark mode, Motion, Dialog, Popover, View transitions, Skeleton loading, Toasts, Responsive table, Defer rendering heavy content); Duolingo write-ups (Lenny's Newsletter "Behind the product: Duolingo streaks"; Deconstructor of Fun, 14 Apr 2025); Shopify's App Home setup guide pattern (`shopify.dev/docs/api/app-home/patterns/compositions/setup-guide`); a counterpoint on where gamification backfires (dev.to, "Why Duolingo's gamification works and when it doesn't"). Not checked live in the browser. Overlaps Task 3 (manual admin review) and Task 61 leftovers (settings).

**What was found (summary)**
- The sidebar holds 78 entries in 8 groups (`NAV_STRUCTURE`), plus about 97 custom admin screens in `adminViewRegistry.ts`, many reachable only from Settings hubs. Shop alone has 23 entries. Content mixes pages, forms, A/B tests, tracking events, field groups, data views, the review queue, the calendar and four media screens.
- Automation already exists but is scattered over at least nine places that never mention each other: Notifications (`/notifications`), Webhooks (`/webhooks`), Scheduled tasks (`/scheduled-tasks`), Email automations (email builder area), Approval flows (`/security/approval-flows`, under security), Client reports (scheduled emails), Bulk create (`/bulk-create`), Site planner (`/site-planner`) and the AI builder and AI writing screens. Nobody will find these, so they cannot be the reason to switch.
- The palette is one accent (`--ac-gold`, which is navy `#2e3192` in light and cyan `#00a9ff` in dark, so the name is wrong) on a neutral grey ramp. Stat tiles, cards and charts are all grey boxes with 4 px corners. There are no category colours, no illustration, and no colour that says "you did well".
- The dashboard (`Dashboard.tsx`) is a greeting, "Here is what is happening across your site.", a task list (setup steps, a plain progress bar), five "New ..." buttons, grey stat tiles, two 30-day bar charts and recent activity. It reports; it never asks for the next action or celebrates one.
- The homepage task list (was the Getting started card) has no reward at the end and no next stage after 100%. The admin tour (`AdminTour.tsx`) is a one-off walkthrough.
- The dashboard uses Tailwind arbitrary-value classes (`rounded-[4px]`, `text-[calc(var(--base)*0.8)]`), against the "Shine, not Tailwind" decision (agent-reference section 5).

**A. Consolidate pages (fewer places, one obvious path)**
- [ ] 63a (High) Cut the sidebar to 7 top-level areas: Home, Create (pages, posts, events, courses, forms, media), Shop, People (users, memberships, comments, live chat, chatbot), Grow (SEO, Google, ads, affiliates, A/B tests, reports), Automate (see 63k), Settings. Each area opens a hub page with tabs, not a long list in the sidebar. Target: no group shows more than 7 items; everything else is a tab on its hub. Keep `HIDDEN_FROM_NAV` and the "Other" fallback so nothing goes missing. Admin URLs may change with no redirects (Matt, 19 Dec 2026).
- [ ] 63b (High) Shop hub with 5 tabs instead of 23 sidebar rows: Orders (orders, refunds, transactions, carts, shipping manifests), Products (products, attributes, tags, brands, reviews, stock and product subscriptions), Promotions (coupons, gift cards, store credit and the credit ledger in one screen with an "Add or deduct" button instead of a separate screen), Shipping and tax (zones, classes, tax rates), Reports (shop reports, outbound clicks). Addresses move into the customer's user page.
- [ ] 63c (Medium) Media: merge Media, Media tags, Asset manager and Media search into one Media library with a search bar, a tag filter and a "Collections" tab. Four entries become one.
- [ ] 63d (Medium) Forms: forms, submissions (already a tab), tracking events and A/B tests sit together under Grow or Create, not loose in Content. Field groups and data views move to Settings > Content model (builder-type tools, rarely used).
- [ ] 63e (Medium) Security: 20+ `/security/*` screens become one Security hub with 4 tabs (Sign-in: methods, providers, social, SSO, passkeys, two-factor; Access: roles, API keys, agent access, impersonation, organisations, password groups; Protection: IP lists, rate rules, bans, CSP, domain sign-up; Activity: sessions, audit, activity log). Approval flows leave security and go to Automate.
- [ ] 63f (Medium) Tools group goes away. Bookings, quotes, purchase limits and courses go to Create or Shop by what they sell; taskboard and my tasks go to Home ("My work"); agency demos, client reports and franchising go to an "Agency" tab under Settings that shows only when those features are on.
- [ ] 63g (Medium) One search to reach anything: the command palette (`CommandPalette.tsx`) opens from a visible search box at the top of the sidebar (not only a shortcut), lists recent screens first, and matches old names ("store credit" finds Promotions). Show the shortcut in the box.
- [ ] 63h (Low) Pin and recent: users can pin up to 5 screens to the top of the sidebar; the sidebar remembers open groups per user (ties into 44c, ask Matt how the sidebar should behave first).
- [ ] 63i (Low) Empty-feature hiding: when a feature is off, its hub tab is not shown at all (today most entries check `feature`; collections in Shop and Courses do not).

**B. Make automation the reason to switch**
- [ ] 63k (High, partly built 23 Dec 2026: Settings > Automations holds the automations, approvals, alerts, webhooks and scheduled tasks as tabs. Left: one shared list of every kind with last run and failures.) One "Automate" area. Every automation in one list, each shown as a sentence card: "When an order is paid, email the customer and post to Slack", "Every Monday at 9:00, email the client report", "When a page is submitted, ask an editor to approve". Kinds: Notifications, Email automations, Webhooks (in and out), Scheduled tasks, Approval flows, Client reports, Product feeds. Each card shows on or off, last run, runs this week, and failures. The existing screens become the edit page of each kind; no engine change is needed for a first version.
- [ ] 63l (High, partly built 23 Dec 2026: schedule, nine events or by hand; write an article, ask for approval, create a task, send an email, publish. Left: conditions, and the push, webhook, tag and change-status steps.) A "When ... then ..." builder for new automations: pick a trigger (order paid, form sent, booking made, member joined, post published, schedule), optional conditions, then one or more actions (email, push, webhook, add tag, create task, change status, AI draft). Start by wrapping what Notifications and Webhooks can already do; add actions one at a time.
- [ ] 63m (High, partly built 23 Dec 2026: four recipes on the Automations screen, in `RECIPES` in `src/features/automations/model.ts`. Left: the rest of the 20 and the goal groups.) Recipes gallery: 20 ready automations with one "Turn on" button each, grouped by goal (Sell more: abandoned cart email, back-in-stock email, review request 7 days after delivery; Save time: weekly content report, auto alt text, auto SEO title; Stay safe: backup check, failed sign-in alert, broken link report; Grow: welcome series for new members, post-to-social on publish). This is the strongest "why Engage" point: WordPress needs plugins for each, Webflow and Squarespace have little of this, Shopify Flow covers only the shop.
- [ ] 63n (Medium) Time saved counter: every automation run adds an estimate (an email sent by a rule = 2 minutes, an alt text = 1 minute, a bulk-created page = 10 minutes). Show "Engage saved you 6 h 40 min this month" on Home and in the weekly email. Make the estimates visible and editable so the number is honest.
- [ ] 63o (Medium) Suggest automations from behaviour: after the third manual export, the third manual "mark as shipped", or the third repeat email, show a one-line tip "Do this automatically?" with the matching recipe. One tip at a time, dismissible forever.
- [ ] 63p (Medium) AI as a teammate, not a screen: put "Draft with AI" next to every empty text field that writes copy (posts, product descriptions, emails, SEO), through `src/features/ai/writing/` (AI copy rule, 21 Dec 2026). Site planner, bulk create and the AI builder appear on Home as "Make a whole section" actions.
- [ ] 63q (Low) Automation health: a failed run shows a red badge on Automate and on Home, with "Retry" and "Turn off". Ten failures in a row pauses the rule and says so.

**C. Gamify creation (Duolingo, adapted for site owners)**
Rules taken from the sources: keep the daily goal small and simple (Duolingo found "one lesson a day" beat XP-based streaks); the first 7 days decide retention; reward real outcomes, not clicks (speed-running easy tasks is the known failure); always give a way out (streak freeze, opt-out); celebrate often but briefly; gamification amplifies a good product but cannot replace it. **Guard rails for every item below: agent-reference section 7.**
- [ ] 63t (High) Site path (Duolingo's journey map) replaces the flat setup steps in the homepage task list. Stages with a clear end: 1 Launch (name, logo, home page, domain, header and footer), 2 Get found (SEO basics, Google connection, sitemap, first post), 3 Sell or sign up (payments or a form, first product or membership, test order), 4 Run itself (three automations on, backups, security), 5 Grow (A/B test, campaign, review requests). Each stage has 3 to 6 short steps of under 5 minutes, one step open at a time (Shopify setup-guide pattern: a step shows a description, one primary action and an optional secondary one). Finishing a stage gives a badge and unlocks the next stage. Ties to the setup tasks in `src/features/gettingStarted/items.ts` and their detection in `detect.ts`.
- [ ] 63u (High) Site score (the XP that means something): one 0 to 100 "Site health" number built from facts the platform already checks: SEO audit, broken links, PageSpeed, security audit, site health, missing alt text, content freshness (pages not updated in 6 months), automations on. Each point lost lists the fix and a button. Raising the score is the main loop; it rewards real outcomes, so it avoids the speed-running problem.
- [ ] 63v (Medium) Weekly goals ("quests"): 3 small goals each Monday picked from the site's gaps (for example "Add alt text to 5 images", "Publish 1 post", "Turn on the abandoned cart recipe"). Finishing all 3 fills a weekly ring. Goals come from 63u, so they always improve the site.
- [ ] 63w (Medium) Celebrations: a short, skippable moment when a page is first published, the first order arrives, a stage finishes, a streak passes 4, 12, 26 and 52 weeks, or the site score passes 80 and 90. Use a toast with a small burst of the accent colours (`popover="manual"`, transform and opacity only, removed under `prefers-reduced-motion`), never a blocking dialog. A setting turns them off.
- [ ] 63x (Medium) Badges and milestones on the profile and Home: first page, 10 posts, first sale, 100 orders, 1,000 visitors, 5 automations, a perfect SEO audit, a full year streak. Shown as a small grid, earned ones in colour, the next one greyed with a progress line ("7 of 10 posts").
- [ ] 63y (Medium) Team board for sites with several editors: a weekly "who published or improved the most" list, only for teams that turn it on (leagues are the most likely feature to feel like pressure at work). No board for a single-user site.
- [ ] 63z (Medium) Nudges that respect the user: one weekly email or push "Your site this week" with the streak, score change, time saved, and one suggested next step. Copy test ideas from Duolingo ("Commit to my goal" beat "Continue"). Never more than one nudge a week; one click to stop.
- [ ] 63aa (Low) Agency and franchise view: the site score and streak across all client sites on one page (Client reports and Franchising already list the sites), so agencies can show clients progress.

**D. Colours and visual design** (Matt, 21 Dec 2026: today's colours are plain and boring; go bold and playful, Duolingo-level colour, not grey boxes with one accent)
- [ ] 63al (High) Colour where it counts: each hub gets a solid colour header band in its area colour with a large icon and the hub's one key number ("Shop: 12 orders today"); the sidebar shows a coloured icon chip per area and a coloured pill for the active item instead of a grey highlight; primary buttons are big, rounded (12 px), full colour with the darker bottom edge and a press-down effect on click; progress bars and rings are thick (8 to 10 px) and use Leaf, with Sun sparkles at 100%. Gradients only in two places: the Home top band and celebration moments, so they stay special.
- [ ] 63ae leftovers (High; Home itself is built, ADM-064): fill the empty places in `src/views/dashboard/homeSlots.tsx` when their items land: site score ring (63u), time saved (63n), weekly goals (63v). Take "Your next step" (`nextStep.ts`) from the site path once 63t exists; today it picks from the homepage tasks.
- [ ] 63af (Medium) Friendly empty states with a small illustration in the area colour and one action: "No products yet. Add your first product or import a CSV." Every list and hub (today many are blank tables).
- [ ] 63ag (Medium) Rounder, warmer cards: move the 4 px corners to `--style-radius-m` (8 px) or `--style-radius-l`, soft shadow on hover only, more white space between sections. Area icon on each hub title.
- [ ] 63ah (Medium) Motion with purpose: view transitions between hub tabs (same-document transitions), skeleton loading for stat tiles and lists so the layout does not jump, progress rings that fill when the page opens. All of it compositor-only and off under `prefers-reduced-motion` (Modern Web Guidance: Motion, Skeleton loading).
- [ ] 63ai (Medium, the dashboard is done with 63ae) Move the new hub screens off Tailwind arbitrary classes onto Shine classes and tokens (design decision in agent-reference section 5).
- [ ] 63aj (Low) Charts: use the area colours for series, label values directly, and keep the light and dark checks from the dataviz rules.
- [ ] 63ak (Low) Owner can pick the admin accent from their brand colour (Settings > Design already holds brand colours), with a contrast check that falls back to navy when the pick fails.

**E. Platform hygiene found along the way (Modern Web Guidance)**
- [ ] 63am (Medium) Toasts for every save, publish and automation result through one `popover="manual"` stack (Toasts guide), not inline status lines that push content (the two-factor notice in `RootPage.tsx` is an inline bordered box above the page).
- [ ] 63an (Medium) Defer heavy Home parts (charts, sign-in stats, review queue) with `content-visibility: auto` or streaming, so Home paints fast even on big sites (Defer rendering heavy content guide; Home runs many reads in `Dashboard.tsx`).
- [ ] 63ao (Low) Tables on hubs use the Responsive table pattern (header semantics, card layout on phones) and sort as progressive enhancement.

**F. Points, rewards and memes (Matt, 21 Dec 2026: people should feel they are getting things done)**
Pattern sources: Asana's celebration creatures (a unicorn, narwhal, yeti, phoenix or otter flies across the screen on task completion, only some of the time, a variable reward; a Display setting "Show occasional celebrations" turns it off); Duolingo's XP, gems, chests and quests (rewards given at random after lessons; a daily chest that must be claimed later brings people back). Earlier rule still holds: reward real outcomes only (agent-reference section 7).
- [ ] 63ap (High) Points ("Bolts", name to decide): every real action from 63s earns points with a visible table, for example publish a page 20, publish a post 15, add a product 10, fix an SEO or site-score item 5 to 25 by size, turn on an automation 30, an automation run that saved time 1 per run (capped per day), reply to a review or comment 5, first sale 100. A "+20" flies from the button to the points counter in the top bar on each award (transform and opacity only). Points never come from page views, draft saves, settings toggles or undo and redo, and one item can earn only once a day, so nobody can farm them.
- [ ] 63aq (High) Levels: points add up to site-owner levels with fun names (1 Spark, 2 Builder, 3 Maker, 4 Launcher, 5 Grower, 6 Automator, 7 Legend, ...). Level-up gets the biggest celebration (63ar) and a shareable card ("I reached Automator on Engage") the user can download as an image.
- [ ] 63ar (High) Celebration memes with an Engage mascot. Commission or draw one mascot (an original character, so Engage owns it) in a set of meme-style reaction poses: dancing, mind-blown, "chef's kiss", sunglasses "deal with it", flexing, party hat, crying-happy, rocket ride, "this is fine" for a failed automation that was fixed. Each pose comes with short meme captions in the top/bottom bold-caption style ("ONE DOES NOT SIMPLY... publish 10 posts. You just did."; "Automation on. Robot does the boring part now."; "Site score 90. Look at you."). Shown as a toast card that slides in, stays 4 seconds, and is never a blocking dialog. Like Asana, random and occasional (about 1 in 3 small actions, always on milestones), so it stays a surprise. Ships as SVG or Lottie-free CSS animation in the admin bundle budget (`bundle-budget.json`), lazy-loaded only when a celebration fires.
- [ ] 63as (High) No copyrighted memes. Do not ship or hotlink famous meme images (Distracted Boyfriend, Drake, Doge and so on): those photos and drawings are owned by others. Use our mascot in the classic formats instead, which is fine and keeps the brand. Optional later: a GIF picker (GIPHY or Tenor) for the team board only, which needs an API key and their terms, so it goes behind a setting and into Task 2c live checks.
- [ ] 63at (Medium) Reward chest: finishing the weekly goals (63v) or a site-path stage opens a chest with a random reward: bonus points, an extra streak pause week, a new mascot outfit or sticker, a new admin colour theme, or an unlocked Example layout or section from the library. Cosmetic and helpful rewards only; never paid features withheld from people who skip the game.
- [ ] 63au (Medium) Rewards shop: spend points on admin themes (Sunset, Ocean, Neon, Forest palettes for the admin, each passing the contrast check), mascot outfits shown in celebrations, profile frames, and a streak pause week. Makes the points mean something without touching billing.
- [ ] 63av (Medium) Trophy room on the profile and Home: badges (63x), level, points this week, longest streak, a wall of earned stickers and the meme cards unlocked so far, plus "Next up" with a progress bar.
- [ ] 63aw (Medium) Points recap in the weekly email and on Monday's Home: "You earned 340 points, 3 badges and saved 2 h 10 min" with that week's best meme card.
- [ ] 63ax (Low) Settings: per user "Celebrations: All / Milestones only / Off" in My preferences. The personal on/off switch (My preferences, ADM-063) and the site owner switch (Settings > System > Rewards) are built. Respect `prefers-reduced-motion` with a still image instead of animation.

**Order suggested:** 63al (bold colour) first; then 63ap, 63ar and 63as (points and mascot memes), since every later item lands on them; then 63k and 63m (Automate area and recipes, the switching reason); then 63t and 63u (site path and score); then 63a to 63f (consolidation, after Matt agrees the sidebar behaviour in 44c); then the rest.
- [ ] Matt: mark each item Go, Change or Skip. Nothing is built until he does.
- [ ] Build the approved items, High first. Each one ends with the security and PageSpeed steps and a live check line.
