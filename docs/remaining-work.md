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
  - [ ] 45f Start admin: `src/features/security/defaultAdmin.ts` seeds `example@example.com` with password `admin` on an empty database; admin routes stay usable until it is changed. Use a random one-time password shown once, or block admin routes until it is changed. High.
  - [ ] 45g Reset-password token is stored in plain text (`src/localapi/auth.ts` around 1222 and 1267); store a sha256 hash and compare hashes, as the verify and passwordless tokens do. Medium.
  - [ ] 45h Attempt counters are read, add one, write (`src/features/passwordless/core.ts` 180, `src/features/security/twoFactorSms.ts` 127): parallel guesses can pass the 5-try cap on a 6-digit code. Use one atomic update. Medium.
  - [ ] 45i Backups (`src/features/backups/export/tables.ts` 61 to 68) dump `eg_users` with password hash, salt and 2FA backup hashes as plain NDJSON to the backup destination; encrypt the parts or drop credential columns. Medium.
  - [ ] 45j Inbound webhooks sign only the body, so a captured request replayed inside 300 s with a new `Idempotency-Key` runs again (`src/features/webhooks/inbound.ts` 211 to 227); sign the key too. Medium.
  - [ ] 45k Default CSP has `'unsafe-inline'` and `'unsafe-eval'` in `script-src` (`src/features/security/headers.ts` 48). Covered by the nonce live check in Task 2 (Live checks); drop `unsafe-eval` if no feature needs it. Medium.
  - [ ] 45l Low: media import by URL (`src/features/dam/importUrl.ts` 41) checks the host name only, add the DNS check the outbound webhook path has; `requestAddress` (`src/features/accounts/session.ts` 126 to 133) trusts `x-forwarded-for` when `cf-connecting-ip` is absent; passkey `sameSite()` passes when `Origin` is missing; `request.text()` on inbound webhooks reads the body before the 64 KB check; cart secret compares use `!==` (`shop-quote`, `shop-offline-order`, `shop-paypal-*`, `shop-stock-hold`); about 60 cookie-auth admin POST routes do not call `adminRequestRefusal` (only SameSite=Lax stops cross-site posts), add it in one sweep.
  - Accepted: `admin-domain-list` returns host names to any signed-in user; host names are public and the header comment says so.
- [ ] 45a Run Claude Red (the Claude security scan, `claude-security:claude-security` skill, job "scan codebase", medium effort) over the whole repository, verify each finding, and fix or record it. It could not run on 5 Dec 2026: the cloud session has no `Workflow` tool (needs `enableWorkflows` true, or "Dynamic workflows" under /config), and the scan needs Matt's yes to its time and token cost. Cover sign-in and sessions, Better Auth, API keys and tokens, access control on every route, forms and uploads, injection and XSS, SSRF, secrets handling, webhooks, backups and exports, the portal and the public site.
- [ ] 45b Review Cloudflare Security for the live site and fix what it shows: WAF and managed rules, rate limiting, bot protection and Turnstile, security headers (CSP, HSTS, COOP, XFO or `frame-ancestors`, referrer policy, permissions policy), SSL mode, DNS and email security (SPF, DKIM, DMARC), Access on the admin, API Shield and the security analytics events. Keep Cloudflare observability off (standing rule). Needs Matt's signed-in Chrome (the Cloudflare MCP is blocked by the cloud proxy).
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
