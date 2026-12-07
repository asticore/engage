# Remaining work

**How to clear a task:** when a task is done, move it to "Done" with its PR numbers and delete it from the to-do list ("Open now" and "Tasks").

Finished tasks: `docs/remaining-work-done.md`. Process and lessons: `docs/process.md`. Older notes: `docs/history-notes.md`. Reference audits: `docs/reference/`.

## Open now
- PageSpeed leftovers (5 Dec 2026, moved here when Task 7 was removed 7 Dec 2026; re-measured by Process step 11 after each finished task) (home mobile, scores 95/96/92/100, FCP and LCP 1.8 s): render-blocking CSS 450 ms (only inlining CSS removes it, which broke the deploy in PR 545; `cssChunking: 'loose'` tried and removed, PR 837); 12 KiB legacy JavaScript (Array.prototype.at, flat, flatMap polyfills in one shared chunk, source dependency not traced); cache lifetimes 241 KiB are Google Maps tiles and script, not fixable (accept). Shine and Spark already pinned to exact tags (PR 835).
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

### Task 1. Security audit with Claude Red and Cloudflare Security
Matt: audit the security of the app with Claude Red and Cloudflare Security. From 5 Dec 2026 a lighter version also runs at the end of every task (Process step 10), so only the one-off whole-repository pass and the Cloudflare review stay here.
Done 5 Dec 2026 (thread "/caveman:caveman"): 45c dependencies: `npm audit --package-lock-only --omit=dev` shows 8 (1 critical, 1 high, 6 moderate), all in build tooling chains (`@opennextjs/cloudflare` > `@opennextjs/aws` > `@node-minify/*` > `glob`, `terser`; `cross-spawn` command injection on Windows batch files; `minimatch` DoS). None ships in the Worker bundle; fix by bumping `@opennextjs/cloudflare` when a release pulls in patched versions (check before each release). Secret grep over tracked files (AWS, GitHub, `sk-` keys, private key blocks): none; the only hit is a generated test key in `tests/int/social-login.int.spec.ts`. 45e `/api/visibility-state` returns role slugs, country and one `ordered` boolean for the signed-in user only (never an id, name or email, `private, no-store`); `/api/auth-options` returns booleans and public button labels only (`readAuthOptions`). Neither can be used to guess another person's data. Age gate: no separate lookup endpoint exists today (country comes from `cf-ipcountry`).
Manual review 7 Dec 2026 (Haiku agents over access control, auth and sessions, uploads, SSRF, webhooks, backups; each finding re-read by the main session; stands in for 45a until workflows are on). Fixed in this PR: (1) `INTERNAL_ROUTE_KEY` no longer falls back to the committed value `gracengatsby-seed`, so the internal routes refuse everything when the secret is unset (`deploy:migrate` and `deploy:seed` scripts and README updated; spec `internal-route-guard`); (2) `locked-documents` REST is limited to admin, editor and viewer (any signed-in customer could read or delete edit locks); (3) SCIM refuses to create users when `ENGAGE_SECRET` is unset (the placeholder password would be a public value); (4) A/B tracker escapes `<` in its inline JSON. Open findings, each a small task (decide order with Matt):
Round 2, 7 Dec 2026 (Matt asked for a full penetration pass; thread "/caveman:caveman"). Live test of gracengatsby.com from his Chrome, unauthenticated, GET only plus one default-login try and 12 wrong logins: about 150 admin API routes all answer 401, 403 or 404; admin REST collections (users, orders, form submissions, locked documents, preferences) answer 403; `/.env`, `/.git/config` and source files answer 404; the image proxy refuses private and traversal URLs; no reflected script in search, query or 404 pages; no open redirect on sign-in; the old start password `admin` is refused; the sign-in limiter answers 429 from the tenth wrong try. Cloudflare (gracengatsby.com zone): minimum TLS was 1.0 and is now 1.2 (set by Claude in the dashboard); HSTS is already sent by the app (2 years); SSL mode Full; Always Use HTTPS on; Cloudflare managed free ruleset on. Not changed, for Matt: no SPF, DKIM or DMARC records on gracengatsby.com (only an SES verification record), so mail from the domain can be spoofed (add `v=spf1 include:amazonses.com -all`, the SES DKIM records and `_dmarc` `v=DMARC1; p=none` once the real senders are known); the QJBD zone `jewishqld.com` (Jason's account) has Always Use HTTPS off, minimum TLS 1.0 and HSTS off, left alone because it serves a live site. Fixed in this round (PR for Task 1): (a) 45f the start admin password is no longer the public `admin`: the installer build makes a random `START_ADMIN_PASSWORD` secret and prints it once in the build log, the seed uses it (random and unknown when unset), `admin` stays refused as a new password; existing installs are unchanged; (b) 45g reset-password tokens are stored as sha256 hashes (emailed token unchanged; reset links already sent before the deploy stop working); (c) 45h one-time code tries (email code, text code, sign-in link code) are counted in one SQL statement before the code is checked, so parallel guesses cannot pass the cap; (d) 45l the cross-site guard in `src/middleware.ts` refuses browser writes to any `/api/admin-*` route that come from another site (`Sec-Fetch-Site: cross-site` or a foreign `Origin`), covering the 60 routes with no check of their own; (e) default `Permissions-Policy` header (camera, microphone, location and payment limited to the site itself, `usb` and `interest-cohort` off) when the setting is blank; (f) media import by URL resolves the host over DNS-over-HTTPS and refuses private answers, like outbound webhooks. Still open or accepted, with reasons:
  - [x] 45i (fixed 7 Dec 2026, round 3) Backups now encrypt every hash, salt, secret and token column value (password hashes, 2FA secret and backup-code hashes, reset tokens) with a key from `ENGAGE_SECRET` before writing the NDJSON (`src/features/backups/export/protect.ts`, marker `bk:v1:`). Restore reads old unmarked backups as before and refuses with a clear message when `ENGAGE_SECRET` is not the one the backup was made with, instead of wiping passwords. A backup run on a site with no `ENGAGE_SECRET` now fails rather than writing hashes in the clear. Rotating `ENGAGE_SECRET` makes older backups unrestorable for sign-in data: keep the old value with the backup.
  - [x] 45n (fixed 7 Dec 2026, round 5) `/api/affiliate-join` no longer returns the private dashboard link: anyone could type another person's email and get that person's link. The link is only emailed (approval email, or the Affiliates screen for the owner); a taken email gets the same answer as a new one (no email enumeration); `JoinForm` says the link is emailed. When Affiliate emails are off the owner copies the link from the Affiliates screen.
  - [x] 45m (fixed 7 Dec 2026) The text question fallback of the CAPTCHA (`src/features/security/captchaFallback.ts`) was weak: 14 possible answers, `Math.random`, and one solved token reusable for 15 minutes. Now: a longer sum with a larger answer space, `crypto.getRandomValues`, a random id in every signed token that is spent on first use, a 10 minute lifetime, digits-only answers, and at most 8 text answers per address per window (shared counter, so wrong guesses are capped). Tests in `tests/int/captcha-modes.int.spec.ts`.
  - [x] 45n (fixed 7 Dec 2026) Form submit and checkout limits were per isolate (`hit`). Now counted in D1 through `hitShared` (one upsert per request, memory fallback if D1 fails): form submission (`rateLimitSubmission`), the public POST `form` class in `requestGuard.ts`, card initiate (`/payments/stripe/initiate`), PayPal create and capture, offline order. Left per isolate on purpose: the general `api` class (every API GET would cost a D1 write) and the cheap read-only shop routes.
  - [ ] 45k (shipped as Report only, 7 Dec 2026; enforce waits for Matt) Public pages still enforce `'unsafe-inline'` and `'unsafe-eval'` in `script-src`. The strict nonce policy (both dropped) now goes out as `Content-Security-Policy-Report-Only` by default on every site with no saved builder (`DEFAULT_CSP_BUILDER`), reports land in Security, CSP builder, Violations. Matt checks `docs/live-checks.md` (CSP report-only check), then sets Mode to Enforce. Tick this when enforced. Medium.
  - [x] 45j (fixed 7 Dec 2026) An inbound webhook signed request replayed within the replay window with a new `Idempotency-Key` ran twice. Fix without changing the signing format: the accepted `v1` signature is claimed once per endpoint (log key `~sig:<hex>`, hidden from the request log), so a replay with the same signature is answered `duplicate` whatever key it carries. Existing senders work unchanged. A failed try releases both claims so a retry still runs.
  - Accepted 45l: `requestAddress` trusts `x-forwarded-for` only when `cf-connecting-ip` is missing (never on Cloudflare); cart secret compares with `!==` (160-bit secrets, not reachable by timing over the network); passkey `sameSite()` passes when `Origin` is absent (SameSite=Lax cookie covers it); inbound webhook bodies without a `Content-Length` are read before the 64 KB check (Workers cap the body); `admin-domain-list` shows host names to any signed-in user (host names are public). Public `/api/pages` and `/api/access` show internal field names, review status and page-speed scores to visitors: harmless today, trim later.
Manual review round 4, 7 Dec 2026 (seven Haiku agents by area: XSS, SQL, route authorization, uploads, payments and webhooks, email/redirects/cookies, imports and secrets; no Workflow tool). Fixed in the round 4 PR: stored XSS through `javascript:` links in rich text (`convertLink` now uses `safeUrl`); open redirect in `content-unlock` via a tab character; comments no longer take name or email from the body for a signed-in user; `admin-domain-list` needs admin-panel access (it leaked the secret admin path to customers); email links no longer use the raw Host header (`SITE_URL` is the fallback); REST auth cookie gets `Secure` in production and a valid `HttpOnly`; LIKE search escapes `%` `_` `\` and `where` or `sort` ignore prototype names; refund, mark-paid and subscription POSTs use the cross-site guard; quote-request body is size capped and the file count off-by-one fixed; DAM text extraction caps inflated output at 8 MB; SVG sent as `.jpg` is stored as `.svg`; WordPress menu links drop `javascript:`; GraphQL `limit` clamped to 1..100; REST forgot-password no longer overwrites a pending reset token; cart and maintenance secrets compared in constant time; backup and carrier ids use crypto random; `/admin` always sends `X-Frame-Options: SAMEORIGIN`. Round 5, 7 Dec 2026: anonymous mail relays are capped per recipient (`src/features/security/recipientMailCap.ts`: 3 mails an hour for each kind and 12 a day in total, counted in D1 through `hitShared`) on form confirmations, quote acknowledgments (quote request and form-to-quote), livechat transcripts and comment reply or author notices; a capped mail is skipped, the submission still saves. Open after round 4 (each needs a decision): inbound webhook Idempotency-Key is not signed (changing the signature breaks senders); captcha text fallback is a simple sum and passes any bot; PBKDF2 at 25,000 iterations (needs rehash-on-login and a CPU check); installer integrity uses the same release manifest (needs signing); per-isolate rate limits (`hit`) on form submit and checkout (needs a shared limiter); affiliate-join returns the dashboard link without email proof; Mandrill events have no freshness check (SES now has a 1 hour window); backups copy private form and quote files unencrypted; `shipment-tracking` accepts its secret in the query string; `npm audit` shows `@opennextjs/cloudflare` below 1.20.2 (cache interception not enabled here, so not reachable; the bump needs the pnpm patch re-made) and Windows-only `cross-spawn` in build tooling.

- [ ] 45a Run Claude Red (the Claude security scan, `claude-security:claude-security` skill, job "scan codebase", medium effort) over the whole repository. Tried again 7 Dec 2026 (round 3): the scan only runs through the `Workflow` tool and this cloud session still has none, so it stopped; the skill forbids imitating it with subagents. Needs Matt to run `/claude-security scan codebase` in a local Claude Code session (Workflows on), or turn on "Dynamic workflows" for this environment. Until then the manual reviews in rounds 1 and 2 stand in for it.
- [x] 45b Cloudflare review of gracengatsby.com (7 Dec 2026, read-only through Matt's Chrome, round 3). Fine: min TLS 1.2, TLS 1.3 on, Always Use HTTPS on, automatic HTTPS rewrites on, HTTP/3 on, SSL mode Full, managed free ruleset, normalization and DDoS L7 rulesets on, browser integrity check on, security level medium. Not on, left unchanged because each could block real traffic (Stripe and other webhooks, API clients, the visual editor) and needs Matt's choice: no custom WAF rules and no rate-limiting rule (the app rate limits sign-in itself, see round 2; a Cloudflare rule on `/api/*` would add a second layer, Free plan allows one), Bot Fight Mode off, DNSSEC off (needs a DS record at the registrar), Cloudflare HSTS off (the app sends HSTS itself), SSL mode Full not Full strict, no Access policy on `/admin` (Free Zero Trust allows 50 users; recommended for a single-owner site). Subdomains `ai`, `automate`, `cloudstack`, `media`, `panel` point at one Cloudflare Tunnel that is down (error 1033), so nothing is exposed now; delete those DNS records if the tunnel is retired. SPF, DKIM and DMARC: parked in `docs/future-ideas.md`. The README now lists these as recommended manual settings for every install.
- [ ] 45m Release signing (7 Dec 2026): installer checks an Ed25519 signature of `manifest.json` (`manifest.json.sig`), built; releases stay unsigned and the check is off until Matt turns it on. Needs Matt: (1) run `node scripts/release-keygen.mjs` locally, (2) save the private PEM as the repo secret `RELEASE_SIGNING_KEY` (release workflow then signs), (3) commit the public value into `RELEASE_PUBLIC_KEY` in `installer/scripts/install.mjs` and the installer template repo, (4) after a signed release, set `ENGAGE_REQUIRE_SIGNED=1` on installs. Old installers ignore the `.sig` file, so existing installs and updates keep working.
- [ ] 45d Record the findings, fixes and anything accepted with its reason after 45a and 45b; repeat the scan after the fixes. Put the finished audit in the done file.
- [ ] Add a live check for anything that needs Matt's accounts.


### Task 2. Live checks (Matt, with his own accounts)
All live checks are kept whole in [docs/live-checks.md](live-checks.md) (634 unchecked items, none removed). Add a new live check there. Sections:
- Repo rename follow-ups (9 Nov 2026, Matt)
- Visual editor, walkthrough and setup (PR #226, 8 Nov 2026)
- Webhooks (PR #214): needs a live site, a receiver you control and the admin
- Accounts, sign-in and security (site: magic link, email code and passkeys ON since 25 Oct; "test 2" is "Visible to signed-in accounts"; anonymous visitors see the sign-in gate, verified 25 Oct)
- Portal review and passkey setting (PR #216)
- Operations (PR #199)
- Privacy (#160, #164)
- Design (#165, #166, #168, #177)
- Forms (#167, #170, #175, #176, #213)
- Templates and pages (#153, #159, #169, #179)
- Visual editor, embeds and AI (#154, #155, #158, #178, #182)
- Admin text and accessibility (#134, #181)
- Languages and tracking (#54, #134, #135 to #145, #151)
- Portal search (#152)
- Commerce and API (#147 to #150)
- Admin hardening and domains (closed Task 1)
- Fresh install and deploy (Open now item 1)
- Closed Task 9c settings checks (PR #198)
- Closed Task 9a settings safety (PR #197)
- Closed Task 7 integrations (PR #193, PR #195)
- Closed Task 8 shop (PR #194)
- Settings UX (PR #196)
- Closed Task 10 API (categories, keys and feeds) (PR pending)
- Closed Task 10 SEO (PR #200)
- Known limits sweep (PR #205)
- Known limits sweep: media, import, fonts (PR #207)
- Media formats, video links and admin progress bar (PR #202)
- Speed (closed Task 12, PR #201)
- Editing, approval and locks (PR #206)
- Media SVG, Openverse hosts and RSVP guest details (PR #210)
- Next 16 (closed Task 4, PR #220)
- Architecture (closed Task 4, PR #215)
- Activity log (closed Task 18, PR pending)
- Next.js 16.4.6 patch (closed security upgrade)
- Fresh-account deploy and setup script (last live check)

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
