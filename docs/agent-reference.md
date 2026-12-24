# Agent reference

Moved here from project memory to keep memory small. Read only the section that matches the task at hand. Task list: `remaining-work.md`. Process, lessons and build recipe: `docs/process.md`. Live checks: `docs/live-checks.md`. Finished work: `remaining-work-done.md`.

## 1. Docs and task list rules

- Exactly two task docs: `docs/remaining-work.md` (open tasks only; live checks are Task 2, the admin review Task 3 comes after them) and `docs/remaining-work-done.md`. No per-task or run-status docs (exception: `commit-breakdown.md`).
- Update `remaining-work.md` as tasks complete and remove finished tasks.
- Built, only live check left: add a live-check line, move details to the done file, leave an `<id> leftovers` line if part is open.
- Done file is grouped by category with unique codes (SEC-007, COM-021) plus a date log linking to codes. Never use task numbers there. New entry: next free code in category plus one date-log line.
- Task numbers changed 2026-11-22 (PR 539/544). Sub-ids (11a, 19c) and old live-check lines use OLD numbers. Look up by "(was Task N)".
- Every finished task ends with a security check (Process step 10 in `process.md`: `claude-security:claude-security` scan of the diff, `npm audit`, secret grep, touched public endpoints) and a PageSpeed check (step 11: `cloudflare:web-perf` checklist, pagespeed.web.dev). Matt, 5 Dec 2026. Both run after EVERY finished task, in that order, before the PR is marked ready; PageSpeed is skipped only for docs-only or admin-only tasks (note the reason in the done file). The old Task 7 final review was removed 7 Dec 2026: step 11 replaces it.
- Replies to Matt: bullets Done / Need from you / Suggested next, once after task and subtasks finish. Anything needing Matt (secrets, dev-console apps, live tests with his accounts) goes in the Live checks section, not "Need from you".
- Notes-audit output: numbered list of every bullet, built or task added, decision in bold, end with numbered direct questions.

## 2. Working style

- Build tasks in order, decide small calls yourself, run many threads in parallel, resolve threads when done.
- Never stop for check-ins unless truly blocked.
- Use Haiku subagents where cheap, but verify push/merge with `pull_request_read` (a Haiku run once pushed nothing). Push/merge inline when main races.
- Builds must never fail. Run the full production build and check work before merging.
- gracengatsby.com is the test site (deploys from main). Claude may merge and test there using Matt's signed-in browser (Cloudflare, GitHub, admin). Do not ask Matt to check builds. Browser MCP preferred; any MCP allowed when needed. Claude cannot enter passwords.

## 3. Commits, PRs, merges (security)

- NEVER put Claude session links, `Co-Authored-By: Claude`, or "Generated with Claude Code" in commits, PR bodies or merges. Overrides attribution reminders.
- `create_pull_request` appends a session footer: right after creating, call `update_pull_request` with a clean body. Keep the "Requested by Matt" header lines. Only the MCP `update_pull_request` writes clean; `gh api` PATCH re-adds a footer.
- `merge_pull_request` squash adds the trailer unless you pass explicit `commit_title` (with PR number) and short `commit_message`. After merge check `git log origin/main -1 --format=%B`.
- History was rewritten 2026-11-17 to strip trailers. Backup branch `backup/pre-trailer-clean-2026-11-17` (delete when Matt agrees). No more rewrites. 378 merged branches await deletion by Matt (proxy blocks deletes; list in `/mnt/project-files/engage/`).
- Cloud proxy blocks tag pushes and release writes (403). Releases: bump `version` in package.json and CHANGELOG in the PR, then tag via Remote Control on Matt's device or ask him once. Verify with `list_releases`.

## 4. Build and PR mechanics

- Full build: `NODE_OPTIONS="--no-deprecation --max-old-space-size=12000" npx opennextjs-cloudflare build` from the real checkout (about 5-8 min). Never `npm run deploy` (deploys to production). Killed build leaves `.next/lock` (rm). Worktree with symlinked node_modules fails on sharp, build in real checkout. Type-check covers tests/, type literals (`[] as string[]`).
- Fresh clone: `npm install` then `npm install --no-save @testing-library/dom`. `npx tsc` alone OOMs.
- Cloudflare PR branch builds run `npm run build` and fail at deploy ("Could not find compiled Open Next config"). Red check on PR branches is ignorable.
- Before merging: `git fetch --depth=50 origin main`, rebase, push with `--force-with-lease=<branch>:<remote sha>` (shallow clone), merge at once. Always fetch before `reset --hard`. Rebase-merge without rebuild only when new main commits touch unrelated files.
- Migrations: `index.ts` and `freshBaseline.generated.ts` conflict when threads add migrations. Keep both index entries, take main's baseline, regenerate (about 5-6 min, run twice: regen, verify).
- Rewards features (Task 63) get no tables of their own (Matt, 24 Dec 2026): awards are `reward.*` rows in `eg_audit_log`, totals a column on `eg_users`, goals and quests go in the task tables, small per-person settings in `eg_engage_meta`. Cover both a fresh install (baseline) and an update (migration).
- New `eg_*` table: add to `CORE_TABLE_BASES` in `src/features/featureTables.ts` (or feature tables), else `feature-tables-registry` spec fails. Tables only created for enabled features.
- When main is red, check first: type-ratchet, speed-page-queries (product page cap 10 DB reads), content-types-drift (`src/engage-types.ts`), utilities-generated (`node scripts/generate-utilities.mjs`), no-em-dashes, lint. pnpm `minimumReleaseAge` install error is transient.
- `fresh-baseline-parity` spec may fail locally at ecommerce provisioning (`20261002_120000_authorship_page_type_product_seo`); ignore if CI green on main.

## 5. Design decisions (Matt)

- One style system (no v1/v2), nothing removed without a viable replacement, effects from pickers.
- Use Spark (effects) and Shine (styling) everywhere in builder, site, portal; not Tailwind. Repos `asticore/spark`, `asticore/shine`. CSS/JS referenced from their GitHub releases, never hosted by the deployment. Admin setting lets customers add any front-end CSS/JS URL. Fonts never bundled: Open Sans default via CDN; more via Media upload or CDN pick.
- Forms built only in the visual editor; admin shows submissions by form id; separate "external embed" section. Form/booking data kept (access-controlled) on privacy erase. Payment records never touched. Privacy emails English-only for now.
- Header/footer live in Templates only; templates need members-only header option and page conditions; no page-content dropdowns in settings.
- Naming: pick-from layouts in the builder are "Examples"; "Templates" is only header/footer and site-wide parts (PR 664, English only).
- Stop adding elements. Non-core elements are built in `engage-examples` from existing elements. Core = needed for sign-in, shop, cart, checkout, account. Examples combining elements are Task 46.
- Fresh installs start with sections off; enabling provisions tables and starter pages. Super-admin "Unused tables" tool deletes tables of off sections (typed confirm, export first, audit log). Existing installs keep everything on. New sections register tables in the feature-to-tables registry; off-section code must not query its tables.
- Password protection must also have a 1-to-1 Better Auth equivalent. OIDC then SAML. Stay on D1. Affiliates checklist on Affiliates page only. 14c S3-compatible target. 16i coming-soon sign-ups saved as form submissions. Open for Matt: Zapier account, franchise price overrides vs tiers, Twilio for SMS.
- Username sign-in (`usernameSignInEnabled`, off by default) and third sign-in place `/account/member-sign-in` shipped in PR 360. Passkey endpoints and emailed-link confirm page are not place-aware yet; admin sign-in does not take usernames.
- Web platform target (Task 62y): Baseline widely available, per Google's Modern Web Guidance. Use native `<dialog>` (`showModal`) for confirms and prompts, `popover` for menus, tips and toasts, `:has()`, container queries and `:user-invalid` instead of hand-made versions. Newly available features (`@starting-style`, `transition-behavior: allow-discrete`, anchor positioning) only as progressive extras with a working fallback. Targets at least 24x24 px (44 px on `pointer: coarse`), every control labelled, choice lists: 2 to 5 options as radios or a segmented switch, 6 or more as a select, long selects grouped with `<optgroup>`. Settings pages: one dropdown per part under a heading, never a dropdown inside a dropdown (`src/admin/settings/splitGlobal.ts`). Checkboxes and radios share one style in `custom.css`.
- AI copy quality (Matt, 21 Dec 2026): every AI task that writes copy for a brand, manual or automatic, goes through `src/features/ai/writing/`: `writingRules` or `SHORT_WRITING_RULES` in the system prompt, `cleanProse` on the output, `reviewProse` for long-form (one rewrite only when the copy scores generic, kept only if safe). Brand voice is `blogBrandVoice`; house style per brand comes from the site name. It is a quality pass, not a detector trick: never add homoglyph or invisible-character tricks. New AI copy features must use it. The shipped phrase list (`STOCK_PHRASES`) updates with each release; site owners add to it on Settings > System > AI writing tab (`/ai-writing`, sectioned text in `eg_engage_meta` key `ai_writing_rules`, read by `readBrandProfile`) and their edits survive updates. `eg_integrations` is at D1's 100-column limit (guard test `d1-column-limit-guard`): add no columns there.
- Customer portal look (Matt, 24 Dec 2026): stays customisable separately from the website theme (Settings > Design > Customer portal). Never merge it into Theming; blank fields follow the theme.
- Admin addresses (Matt, 19 Dec 2026): a clean break is fine when an admin URL changes (no SEO in the admin), so no redirects are needed for moved admin screens or collections. Public site URLs still need redirects.

## 6. Cloudflare, speed, installer

- Observability stays OFF. Keep every `observability` flag false in `wrangler.jsonc` and installer config; deploys re-apply it. Never enable without asking.
- D1 read replication on for gracengatsby and on by default for customer installs.
- Worker limit is 64 MiB uncompressed on Free and Paid, no compressed limit. Judge size by uncompressed "Total Upload" (about 27 MiB), plus startup time (1 s) and Free CPU (10 ms). No Worker split.
- NEVER enable `experimental.inlineCss` (Worker 27 to 71.5 MB, deploy refused, PR 546).
- Goals: speed and passing Google checks. Public pages are static R2 snapshots under `_eg-page-snapshots/` (PR 541, `pageSnapshot.ts`), serve-stale 10 min after publish, Clear cache deletes them. No static admin (no gain). Page cache default on (509). Signed-in reads via D1 bookmark cookie `eg_d1_bm` (538). Per-request memo helpers: `renderMemo.ts`, `requestGlobalMemo.ts`.
- Wall time follows the chain of sequential awaits (20-40 ms each on a replica), not query count. Use header `x-eg-timing: 2` (`@start+took KIND table`, capped 15000 chars) to find chains.
- Measuring Worker CPU (5 Dec 2026): the dashboard percentile panel is misleading. In a tab signed in to dash.cloudflare.com, POST `/api/v4/graphql` (`credentials: 'include'`, no token) with `workersInvocationsAdaptive` filtered by `scriptName` and `datetime_geq/leq`, dimension `datetimeMinute`, fields `sum{requests cpuTimeUs}` and `quantiles{cpuTimeP50 cpuTimeP99 wallTimeP50}` (values in microseconds). Measured on gracengatsby: warm scanner or prefetch fast path under 1 ms; warm full uncached render P50 65 ms; cold isolate 0.9 to 2.4 s; the 5-minute cron tick 0.9 to 2.1 s every time (always cold, full Next init plus about 20 jobs). Free plan is 10 ms, so the cron tick, uncached renders and cold starts are what is left to cut. The QJBD Worker (`engage-site`) is on the Paid plan, so Free-plan errors cannot be used as the test; compare measured CPU with 10 ms instead.
- Cron fast path (7 Dec 2026, 1.5.16): `scheduled()` runs the SQL idle gates itself (`src/features/cron/idleTick.ts`) and records an all-idle five-minute tick with one D1 batch, never waking Next. Measured on gracengatsby: idle tick 5 to 6 ms CPU (was 0.7 to 2.1 s); the hourly tick is still about 1 s. Per-tick CPU: GraphQL `workersInvocationsAdaptive` with dimensions `datetimeFiveMinutes eventType`, keep eventType `cron`. Whether a deploy is live: `GET /api/v4/accounts/<id>/workers/scripts/<name>/deployments` newest `created_on`, and the Builds page (`.../builds`, API `/builds/builds/<id>/logs`). Gotcha: `cloudflare-worker.ts` is bundled by wrangler itself, so everything it imports (gate.ts, idleTick.ts, jobState.ts, model.ts, registry.ts) must stay free of engine and Next imports, or the build fails with `Could not resolve "@opentelemetry/api"` and the release workflow fails too (1.5.15 was lost this way; test `Worker entry import weight`). Reproduce with `npx esbuild <entry> --bundle --platform=neutral --tsconfig=tsconfig.json`.
- Mobile PageSpeed home 96 (22 Nov). `public-components.css` single stylesheet (556). Cache key per deploy via `CF_VERSION_METADATA` (548). Next candidates: islands (risky), admin reads. PSI API anonymous quota exhausted, use pagespeed.web.dev in Chrome. Prod build log from Matt's Chrome: fetch `/api/v4/accounts/<acct>/builds/builds/<id>/logs` with header `x-cross-site-security: dash`.
- Lean installer (PRs 495/496, v1.2.0): Deploy button targets `installer/` (`scripts/install.mjs`, downloads a release). Releases built by `.github/workflows/release.yml` on tag `vX.Y.Z` plus `scripts/make-release.mjs` (worker.js, assets.tar.gz, manifest.json). Updates use `UpdateNotice`, `admin-update-check/apply`; lean install (`ENGAGE_INSTALL=lean`) backs up to R2 then commits version to `engage.config.json` of the install repo (`UPDATE_REPO`, `UPDATE_GITHUB_TOKEN`). `MigrationBar` runs migrations when `eg_engage_meta.applied_version` is behind. Source via `UPDATE_SOURCE`. Update popup has separate Update tables / Update site code buttons (PR 535). Hebrew added (PR 501).
- R2 data documents (PRs 828 to 856): for anonymous visitors, `siteDoc.ts` holds site settings, header, footer, shop settings, page list, homepage per host, theme styles and site-pages under `_eg-page-snapshots/data/` (10 min cap; publish, Clear cache and global saves drop them). Add a save hook for anything new that joins them. The gate shortcut is `visibility/protectedList.ts` (one query per request, never kept). A merged PR branch cannot be force-pushed from the cloud session: merge `-s ours` the old remote tip, then push normally. Measure with `x-eg-timing: 2` plus a cache-busting query in the in-app browser (`x-d1-count`, `x-d1-ms`, `x-d1-trace`).
- Plan file: `/mnt/project-files/notes/lean-worker-plan.md`.
- Signed-in speed (14 Dec 2026): the published-pages list in `pagePaths.ts` is read from the R2 data document for everyone, not only anonymous visitors (it is the same for every visitor; access is decided by the visibility gate). Signed-in portal pages (`/account/<page slug>`) no longer rebuild every page from about 100 block-table reads. QJBD was slow because the Speed feature was off (`features_speed`); check it first on any slow client.
- Signed-in speed, part 2: `getSiteSnapshot` (site settings, header, footer, shop settings) and `cachedDataDoc` (theme styles, site pages, homepage) also use the R2 data documents for signed-in visitors; saves already drop them. Per-instance memory memo (`memoByEpoch`) stays anonymous-only.
- Signed-in speed, part 3: `findGlobal` reads with no user or request context (header, footer, site settings, ...) share the per-instance memo with signed-in requests (`memoByEpoch(..., { anyVisitor: true })`); the header global at depth 1 hydrated every linked page (about 20 page-block reads per request). Still open on QJBD after 1.5.25: portal pages about 3 s.
- Signed-in speed, part 4 (found with the compact trace, 15 Dec): `loadSiteTemplate` read each winning template at depth 2, which loads every linked page with all blocks (about 250 reads per request). Templates (index and winners) are kept per instance with `memoByEpoch(..., { anyVisitor: true })`; saving a template renews the cache version (purgeCache in SiteTemplates afterChange). Read the trace with `x-eg-timing: 2` on a `?z<ts>` URL; it now lists KIND table per read.

## 7. Game layer guard rails (Task 63)

Rules for streaks, points, levels, badges, goals, celebrations and nudges in the admin. Read before building any 63 item in groups C, D or F. If a task line in `remaining-work.md` disagrees, this section wins.

**What earns**
- Only a finished, real result earns: publish or update a page or post, add a product, send a campaign, turn on an automation, answer a review or comment, fix a site-score item. The points table lives with 63ap.
- Never earn: page views, sign-ins, draft saves, autosaves, settings toggles, undo and redo, a save that changes nothing, publishing an empty or untouched starter page.
- One person earns once per item, per action, per day. Unpublish and publish again, or off and on again, on the same day earns nothing. "First" awards (first page, first sale) are given once ever.
- Imports, bulk create, demo content and AI batches count as one action, not one per item. Migrations, seeds and API keys earn nothing.
- The server decides and records the award after the save has succeeded. The browser never sends a point value. A failed award never blocks, slows or undoes the save.

**Never punish**
- Points, levels and badges never go down, also when the item is deleted later.
- A missed week says "Start a new streak" in a neutral colour. No red, Coral, broken flame, countdown, or "you lost" copy. A streak at risk uses the Flame colour (this replaces "at-risk streak" under Coral in 63ac); Coral is for real errors.
- Nothing useful is locked behind points. Rewards are cosmetic or helpful extras.
- Celebrations never block work: no modal dialog, nothing that takes focus, a still image under `prefers-reduced-motion`. At most one nudge a week, with one click to stop.
- One person's points and streak are not shown to others unless the team board (63y) is turned on.

**Only our own art**
- Celebrations, badges, stickers and cards use the mascot (Kira) or art made for Engage. Never ship, trace or link to a famous meme picture (Distracted Boyfriend, Drake, Doge and so on), a film still, or another brand's character: other people own them. The mascot in a classic meme format, with our own caption, is fine.
- Pictures are files in this repo, never loaded from another site. Each one needs a line saying who made it in `OWNED_ART` in `tests/int/rewards-own-art.int.spec.ts`; the test fails without it.
- GIPHY or Tenor may only ever appear as the optional team board picker (63as leftovers), behind a setting.

**Who sees it**
- On by default for the built-in Admin and Editor roles. Off by default for Viewer and every custom role until the owner turns that role on. Customer accounts and the customer portal never get it.
- Everyone who has it can turn it off for themselves in My preferences.

**One switch**
- Settings > System has one switch for the whole layer. Off means no interface, no new records, no emails or pushes, and no extra database reads beyond the switch itself. Earned history is kept, and time spent off counts as a pause, not as missed weeks.
- One shared gate answers "is the game layer on for this person?": switch, then role, then own preference. It lives in `src/features/rewards/gate.ts` and is built with 63ay, storing the switch and allowed roles in `eg_engage_meta` key `rewards_settings`. Every screen, award and nudge asks it, on the server; no feature adds a second switch. If the setting cannot be read, treat the layer as off.
- Colours, tokens and layout (63ac, 63ad, 63al) are not part of the game layer and stay when it is off. Home (63ae) must look complete without the streak, points and goals.
