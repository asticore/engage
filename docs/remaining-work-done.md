# Done (archive)

Everything that has been built and closed, moved here from `docs/remaining-work.md`. Part 1 groups every finished feature or change by category, each with a stable code (for example `SEC-007`). Part 2 is a log by date that links back to those codes. The appendices at the end are the closed planning documents, unchanged.

**Codes, not task numbers.** Old task numbers repeat (several "Task 4"s, 16a and 21a reused), so they are only kept inside the original text. Refer to a finished item by its code.

**Adding an entry.** Add it at the end of the right category in Part 1 with the next free number (never renumber), then add one line to the log in Part 2 under its date. Every entry must also end with a **Where to find it:** line giving the admin or site path so it can be reviewed easily (for example `/admin/content/pages`, `/admin/settings/speed > Page cache`, or the visual editor > element panel), checked against the routes in the code; write `No UI (backend only)` plus the file when there is no screen. Open items stay in `docs/remaining-work.md`.

## Categories

| Code | Category | Entries |
|---|---|---|
| [SPD](#cat-spd) | Speed, builds and updates | 23 |
| [STY](#cat-sty) | Spark, Shine and fonts | 22 |
| [SEC](#cat-sec) | Security, sign-in and privacy | 61 |
| [INT](#cat-int) | Integrations, API and webhooks | 20 |
| [EVT](#cat-evt) | Events, tickets and bookings | 11 |
| [COM](#cat-com) | Commerce and shop | 56 |
| [FRM](#cat-frm) | Forms, comments and spam | 11 |
| [MEM](#cat-mem) | Members, companies and portal | 11 |
| [MED](#cat-med) | Media and files | 13 |
| [I18N](#cat-i18n) | Languages and translations | 17 |
| [AFF](#cat-aff) | Affiliates, agencies and franchising | 28 |
| [SEO](#cat-seo) | SEO, blog and content | 30 |
| [BLD](#cat-bld) | Visual builder, templates and elements | 87 |
| [ADM](#cat-adm) | Admin and settings | 58 |

Appendices: [Elementor-parity tweaks](#appendix-elementor-parity-tweaks-task-list-closed-ve-01-to-ve-15-built-pr-226), [Visual editor vs Elementor gap review](#appendix-visual-editor-vs-elementor-gap-review-closed-items-3-and-4-moved-to-tasks-in-docsremaining-workmd), [Events and tickets audit](#appendix-events-and-tickets-audit-closed-task-1-moved-from-remaining-workmd-22-nov-2026)

---

## Part 1: By category

<a id="cat-spd"></a>
### SPD: Speed, builds and updates

<a id="spd-001"></a>
#### SPD-001 · Fresh-install rules

_Date not recorded_

**Fresh-install rules:** enforced by `tests/int/fresh-install-schema-coverage.int.spec.ts`; the thin-install gap is about repo size and fallbacks, not schema (Task 4).

**Where to find it:** No UI (backend only): tests/int/fresh-install-schema-coverage.int.spec.ts

<a id="spd-002"></a>
#### SPD-002 · Task 15 SITE_URL fallback removed (#158)

_Date: 31 Oct 2026 (inferred from neighbouring entries)_

**Task 15 SITE_URL fallback removed (#158):** the hard-coded production domain fallback is gone; SITE_URL is required for canonical and mail links. Live check in Task 6.

**Where to find it:** No UI (backend only): SITE_URL setting, no domain fallback in src/utilities/siteOrigin.ts

<a id="spd-003"></a>
#### SPD-003 · Task 13 CI workflow (#162)

_Date: 31 Oct 2026 (inferred from neighbouring entries)_

**Task 13 CI workflow (#162):** `.github/workflows/ci.yml` `test` job on PRs and main (tsc, eslint, about 390 test files). Open decisions: closed in Task 11 (PR #199).

**Where to find it:** No UI (backend only): .github/workflows/ci.yml (test job)

<a id="spd-004"></a>
#### SPD-004 · Task 12 speed (PR #201, 1 Nov)

_Date: 1 Nov 2026_

**Task 12 speed (PR #201, 1 Nov):** per-request site snapshot (site settings, header, footer, shop settings; buildMetadata reuses it); published pages scanned once per request; home, post and product loaders memoised per request; query counter spec with bounds (home 14 to 11, post 11 to 9, product 11 to 9 reads, layout included). Theme fonts: only the built-in faces the theme picks, from jsDelivr pinned to @fontsource 5.3.0 (Cinzel has no Cyrillic file). Video: optional poster image; with a poster the file video uses preload none. No transcoding here (12b). Images: decoding async everywhere, lazy below the fold, high priority on the header logo and the post's featured image; R2 media stays a plain img (EngageImage's note: next/image cannot resize on Workers). Not done, by decision: no width and height attributes on block images (sizing is CSS-driven and cannot be checked visually here); no 'use client' removals (EmbedConsentFrame must stay client so the iframe never reaches server HTML); bundle size is measured in Task 6; no cross-request JSON snapshot, because the edge page cache already serves anonymous visitors and is purged on change.

**Where to find it:** No UI (backend only): per-request loaders in src, bounds checked by tests/int/speed-page-queries.int.spec.ts

<a id="spd-005"></a>
#### SPD-005 · Task 4 (architecture) closed 2 Nov 2026 (PRs #215, #218, #219, #220, #222)

_Date: 2 Nov 2026_

Task 4 (architecture) closed 2 Nov 2026 (PRs #215, #218, #219, #220, #222): setup script, schema source of truth, bundle budget, lazy sections, sharded CI, Next 16, baseline schema. Only the framework package split is parked as a Matt decision.

**Where to find it:** No UI (backend only): pnpm run setup:cloudflare (scripts/setup-cloudflare.mjs), .github/workflows/ci.yml, src/migrations/baseline/

<a id="spd-006"></a>
#### SPD-006 · Tasks 1 and 5 closed 2 Nov 2026 (PR #221 type debt 83 to 9 any, 43 to 15 eslint-disable)

_Date: 2 Nov 2026_

Tasks 1 and 5 closed 2 Nov 2026 (PR #221 type debt 83 to 9 any, 43 to 15 eslint-disable). Vendor Products mirror moved to Open now as Permanent.

**Where to find it:** No UI (backend only): src/engine/types.ts and eslint.config.mjs (type debt cleanup)

<a id="spd-007"></a>
#### SPD-007 · Task 4 architecture (PR #215, 2 Nov)

_Date: 2 Nov 2026_

**Task 4 architecture (PR #215, 2 Nov):** site name from Site Settings in Header, Footer, checkout, the home page and the seed (neutral default "My website"; no extra reads on page paths). `pnpm run setup:cloudflare` creates or reuses the D1 database and R2 bucket and rewrites the names and ID in `wrangler.jsonc` (idempotent; refuses to change the ID without `--replace`; live values unchanged). `pnpm run bundle:size` reads per-route first-load JS from the `.next` build against `bundle-budget.json` (the budget value is a placeholder until Task 6). Content-type drift test (`tests/int/content-types-drift.int.spec.ts`): about 230 collection fields added to `src/engage-types.ts`, two unused keys removed, stored-elsewhere keys mapped, `seo.xCard` typed as a union. README deploy steps, scripts, feature status (every feature is implemented), database cleanup and template libraries corrected. Checks: tsc, eslint, related vitest. Matt's live checks are in Task 6.

**Where to find it:** /admin/settings/site (General): Site name field, used in Header, Footer, checkout and home page; setup itself is CLI pnpm run setup:cloudflare

<a id="spd-008"></a>
#### SPD-008 · Task 4 speed and Task 5 type debt (PR #217, 2 Nov)

_Date: 2 Nov 2026_

**Task 4 speed and Task 5 type debt (PR #217, 2 Nov):** `any` 167 to 83, eslint-disable 86 to 43 (ratchet baseline lowered). `src/engine/types.ts` has one named loose default (`Loose`); hook results are `unknown`, records `Record<string, unknown>`; edit-screen and lock guards are typed. `@next/next/no-img-element` is off in `eslint.config.mjs` (pictures use the site's own image pipeline; 29 directives gone, decided). Real fixes for set-state-in-effect and exhaustive-deps in SeoCard (useSyncExternalStore), SocialImageInfo, ListRowActions, PasswordGroups, GenerateVariations, useResolvedMedia, commerce provider. Speed (measured on the stale 25 Oct `.next`: admin page 510 KB gzip, public pages about 210 KB; no new build run): admin field widgets (`componentRegistry`) load on use; all admin screens in `adminViewRegistry` load when their route opens (server `lazyView`); PageSpeed and Google cards in EditForm, the popup script, the tracking picker (admins only) and the form renderer load on demand. Server rendering unchanged. Re-measure after the next build with `pnpm run bundle:size` and set the budget in Task 6. Checks: tsc, eslint, related vitest (ratchet, forms, popup, tracking picker, roles guards, edit screens, speed page queries, password groups, bundle reader).

**Where to find it:** No UI (backend only): src/engine/types.ts and eslint.config.mjs (any and eslint-disable counts)

<a id="spd-009"></a>
#### SPD-009 · Task 4 lazy sections and Unused tables (PR #218, 2 Nov)

_Date: 2 Nov 2026_

**Task 4 lazy sections and Unused tables (PR #218, 2 Nov):** a fresh install creates core tables (pages, media, users, settings, navigation) and the sections on by default (tracking); shop, events, blog, FAQs, forms, courses, members, A/B tests, ads, backups, redirects, translations and approval get their tables the first time they are ticked in Settings > General > Features (the same migration sequence replayed with only that section's statements, run before the save lands; a failure rejects the save and the switch stays off), plus a starter template for shop, events and FAQs. Switching off keeps data and tables. Existing installs: migration `20270310_100000_feature_tables_state` marks every section that already has tables as provisioned, switches untouched (tested on a simulated older database). A lazy install plus every section provisioned equals the old install table for table, column for column. Registry `src/features/featureTables.ts` (one owner per table, derived from `FEATURES[].tables`; settings tables are core; test fails for an unclassified or doubly claimed table). Reads of a missing section table return empty (find, findByID, count; privacy export and unsubscribe guarded). Settings > Data and System > Unused tables (admin role is the super admin): rows and size estimate, JSON export, delete by typing the table name, audit entry `database.table-dropped`, refuses core, sections that are on and payment records (orders, refunds, transactions, gift cards, store credit, credit ledger, subscriptions, coupon reservations); a deleted table marks its section deferred so switching it on recreates it. `POST /api/internal-migrate?provision=all` makes every section at once. Measured locally: fresh install about 15 percent faster; the rest is the 147 migrations' own lookups (next speed target: fewer per-migration reads, or the package split); one section takes about 5 s to create. Decisions: posts stay in the Blog section; settings pages are always created; the old Database screen (per-feature cleanup) stays. Live checks in Task 6. Known: `content-types-drift` fails on main (FormSubmission embedId and embedSource not declared), not from this PR.

**Where to find it:** /admin/settings/site > Features (section switches create their tables on first switch on); leftover tables at /admin/unused-tables

<a id="spd-010"></a>
#### SPD-010 · Task 4 Next 16 upgrade (PR #220, 2 Nov)

_Date: 2 Nov 2026_

**Task 4 Next 16 upgrade (PR #220, 2 Nov):** next 15.4.11 to 16.4.3 with eslint-config-next 16.2.7; `@opennextjs/cloudflare` 1.18.1 supports `^16.1.5`, so `--dangerouslyUseUnsupportedNextVersion` is gone from `deploy`, `deploy:app` and `scripts/build.mjs`. Next 16 builds with Turbopack by default and rejects the webpack `extensionAlias`, so build, dev and the OpenNext `buildCommand` use `--webpack`. `middleware.ts` kept (deprecated but supported on the edge; the Node-runtime `proxy` rename is a separate change). tsc, eslint (0 errors), edge-middleware-graph, speed-page-queries and `next build --webpack` pass; the OpenNext build and live deploy are a Task 6 check.

**Where to find it:** No UI (backend only): package.json (Next 16) and scripts/build.mjs

<a id="spd-011"></a>
#### SPD-011 · Task 4 fresh-install speed (PR #222, 2 Nov)

_Date: 2 Nov 2026_

**Task 4 fresh-install speed (PR #222, 2 Nov):** an empty database gets a precomputed final schema (`src/migrations/baseline/`, generated) and the existing migrations are recorded as run, so only newer ones run; existing installs and lazy sections unchanged. Local fresh install 78-83 s down to 6.5-7.5 s. `tests/int/fresh-baseline-parity.int.spec.ts` proves table, column, index, foreign key and seed parity with the full run (lazy default and all sections on) and that a later migration still runs; regenerate with `REGENERATE_BASELINE=1`. Specs that test migrations pass `baseline: false`.

**Where to find it:** No UI (backend only): src/migrations/baseline/ and tests/int/fresh-baseline-parity.int.spec.ts

<a id="spd-012"></a>
#### SPD-012 · Next.js security patch (16 Nov)

_Date: 16 Nov 2026_

**Next.js security patch (16 Nov):** `next` 16.4.3 to 16.4.6 (same minor, clears the known-vulnerability notice that stopped the production build twice). `@opennextjs/cloudflare` stays 1.18.1 (peer range `^16.1.5`), patch file unchanged. Full OpenNext build and type check pass; live deploy check in Live checks.

**Where to find it:** No UI (backend only): package.json (next 16.4.6)

<a id="spd-013"></a>
#### SPD-013 · Fresh install fix (PR)

_Date: 17 Nov 2026 (inferred from neighbouring entries) · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

Fresh install fix (PR): bid mode terms now live in one JSON column (bid, version_bid) so the product version table is back under D1's 100-column limit; wholesale_applications and customer_tags registered under ecommerce.

Task 15a (part 3, built 17 Nov 2026): the state harness now also covers cards, alerts (default, danger, success, warning, solid), selects, text areas, tabs, accordion summaries, checkboxes and radios (accent colour 3:1) in light and dark, plus focus rings and borders for selects, text areas, tabs and accordions. All passed without a Shine change. The public block CSS (`components/blocks/elements/*.css`) was scanned for fixed colours; the only failures were the star rating colours in `wave66.css` (empty star 1.6:1, filled 2.1:1), now #767676 and #b87d00 with the half star drawn as a gradient instead of opacity. Spec: `tests/int/state-contrast.int.spec.ts`.

Task 14b (leftovers, built 17 Nov 2026): AI tagging. `POST /api/admin-media-ai-tags` (`src/app/(engage)/api/admin-media-ai-tags/route.ts`) asks the chosen vision model which of the site's existing tags fit each picture (`src/features/ai/tagSuggest.ts`); it never creates tags, never removes any, up to 25 pictures a request, JPEG, PNG and WebP only, same AI keys and provider picker as alt text. The Media page bulk bar has an AI tag button and a file's edit screen has Suggest tags with AI (adds and ticks the tags, untick to undo). The tag filter shows a dot in the chosen tag's colour. Files CSV import now tags every file that shares a filename (the export lists them once). Tags and files CSV imports over 1 MB are sent in pieces of up to 900,000 characters with the header repeated (`splitCsv` in `src/features/mediaTags/logic.ts`), so there is no size limit in the screen. No schema change. Specs: `tests/int/media-ai-tags.int.spec.ts`.

**Where to find it:** No UI (backend only): product version table columns in src/migrations (bid JSON column); guard tests/int/d1-column-limit-guard.int.spec.ts

<a id="spd-014"></a>
#### SPD-014 · Lean installer with remote updates (built 18 Nov 2026, v1.2.0)

_Date: 18 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Lean installer with remote updates (built 18 Nov 2026, v1.2.0).** The Deploy button now targets `installer/` (README): `wrangler.jsonc` (no ids, `no_bundle`, D1/R2/Images/cron, `ENGAGE_INSTALL=lean`), `engage.config.json` (`source`, `version`) and `scripts/install.mjs`, which downloads the named release from GitHub, checks sha256 and unpacks to `.engage/`. Releases come from `.github/workflows/release.yml` (tag `vX.Y.Z`) and `scripts/make-release.mjs`: worker.js (wrangler dry-run bundle), assets.tar.gz and `manifest.json` (version, notes from CHANGELOG, migration list, `requiresMigration`, `destructive`, `minFromVersion`, checksums, `workerGzipKiB`). Release source is configurable: `UPDATE_SOURCE` env or `source` in the config (`upstreamRepo` in `src/features/updates/versions.ts`), private sources with `ENGAGE_SOURCE_TOKEN`. The existing update popup (`UpdateNotice`, `admin-update-check`) now reads the manifest (notes, data-change warning). `admin-update-apply`: forks still sync upstream; a lean install takes an R2 backup (`runBackup`; failure offers continue without) then pins the version in the install repo through `pinInstallVersion` (`oneClick.ts`), and `{ rollback: true, version }` pins the previous one. `MigrationBar` and `admin-engage-migrate` show Run migration when the running version is newer than `eg_engage_meta.applied_version` (set by the migration and by first-run init). Local clones deploy as before. Worker is 10.8 MiB gzip, over the 3 MB limit; tracked under Task 39. Tests: `tests/int/engage-updates.int.spec.ts`. Verified: full OpenNext build, release script, installer run against a local release server, `wrangler deploy --dry-run` of the installed site.

**Where to find it:** No UI (backend only): installer/ (wrangler.jsonc, engage.config.json, installer/scripts/install.mjs), behind the Deploy button

<a id="spd-015"></a>
#### SPD-015 · One-click updates, tables and code separate (built 21 Nov 2026)

_Date: 21 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**One-click updates, tables and code separate (built 21 Nov 2026).** The update popup no longer links to GitHub releases. It has two independent parts: "Update tables" (shown when migrations the code runs are not recorded; `/api/admin-engage-migrate`) and "Update site code" (shown only on lean installs and forks when a release changes the Worker; `/api/admin-update-apply` takes a safety backup to R2, then commits the new version to the install repository so the host redeploys). A destructive release needs its checkbox ticked first (also enforced by the API). The GitHub connection is entered once in the popup: `/api/admin-update-connect` checks the token (reads `engage.config.json`, picks the one repository a fine-grained token reaches, or takes `owner/name`) and stores repo and token encrypted in `eg_engage_meta` (`src/features/updates/connection.ts`); `UPDATE_REPO` and `UPDATE_GITHUB_TOKEN` Worker settings still win. Sites deployed straight from the repository show neither code part.

**Where to find it:** Updates popup, bottom right on any /admin page (shows only when action is needed): Update tables and Update site code buttons

<a id="spd-016"></a>
#### SPD-016 · Update popup live check (21 Nov 2026, PRs 531, 532)

_Date: 21 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Update popup live check (21 Nov 2026, PRs 531, 532).** On gracengatsby: no bar and no popup with nothing pending; with the no-op migration `20270321_100000_update_popup_probe` pending the one popup showed, Run migration ran it, the record was written and the popup cleared. Found and fixed (PR 532): the popup's Run migration and Update now posted without a JSON content type and the admin guard refused them (403 "Send a JSON body"). Note: git-deployed sites such as gracengatsby run migrations at deploy, so the popup only matters for release-based installs.

**Where to find it:** Same Updates popup as SPD-015 (bottom right on /admin pages): Update tables button, checked live

<a id="spd-017"></a>
#### SPD-017 · One update popup, stable Shine/Spark URLs (built 21 Nov 2026)

_Date: 21 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**One update popup, stable Shine/Spark URLs (built 21 Nov 2026).** The top "run migration" bar (`MigrationBar`) is gone. `UpdateNotice` (super admins only) is the only popup and shows only when action is needed: `/api/admin-engage-migrate` GET now reports `pending` from the migrations the code runs (`EARLY_MIGRATIONS` + `LATE_MIGRATIONS`) that are not recorded in `eg_migrations` (`pendingMigrationNames`, `src/features/updates/state.ts`), not from the version number, so a release without a new migration never shows it; or a newer release whose manifest says the Worker changed. `manifest.json` gains `requiresWorkerUpdate` (older manifests and a missing manifest read as true): `scripts/make-release.mjs` sets it false when the Worker checksum equals the previous release's and no migration was added, or when run with `--static-only` (asset-only release). The reference-update ("Newer version available for Spark") text no longer appears and the update check no longer calls GitHub for references. Shine and Spark now load from the stable major channel (`shine@v1`, `spark@v0` on jsDelivr), so a new Shine/Spark release reaches every page and portal with no deploy. Trade-off: a changing file cannot carry a fixed SRI hash, so the built-in two have no integrity attribute; protection is the pinned host path `cdn.jsdelivr.net/gh/asticore/` plus the bundled fallback; customer-added assets still support SRI. A runtime hash manifest was rejected: it is served from the same repo so it adds no trust.

**Where to find it:** Updates popup (UpdateNotice) bottom right on /admin pages; replaces the old top migration bar; no separate screen

<a id="spd-018"></a>
#### SPD-018 · 41c

_Date: 22 Nov 2026 · Original group: Task 4 leftovers 41a to 41c (built 22 Nov 2026)_

41c: `tests/int/d1-column-limit-guard.int.spec.ts` fails when a table comes within 5 columns of D1's 100-column limit; the four tables already there (`eg_integrations` 97, `eg_shop_settings` 100, `eg_security_settings` 100, `_eg_products_v` 99) are listed and may not grow.

**Where to find it:** No UI (backend only): tests/int/d1-column-limit-guard.int.spec.ts

<a id="spd-019"></a>
#### SPD-019 · Task 1 speed and Worker size history (closed items, 18 to 22 Nov 2026)

_Date: 22 Nov 2026 · Original group: Task 1 (was Task 39)_

- **Speed cause found 20 Nov 2026 (Matt asked: admin and front end load very slowly).** On gracengatsby.com every public page rendered live (first byte 2.7 s on `/about`, 6 to 12 s on busy loads). The edge page cache already existed but was off (no saved Speed settings row), and even when on it could never store a page because Next.js stamps `private, no-cache, no-store` on every dynamic page. Fixed: the cache now ignores that framework default (still never stores a response that sets a cookie, nor a visitor with a session or unlock cookie), keys copies by language and cookie-banner region, and is **on by default for a fresh install** (no saved Speed row means on when the Speed feature is on; saving Speed settings later decides, so it stays switchable in Settings → Speed). Page cache turned on for gracengatsby by hand (row inserted 20 Nov). Worker startup measured: 35 ms active, far under the 1 s limit.
- 20 Nov 2026 trace of an uncached `/blog`: 150 D1 statements, each about 165 ms because the database is in Denver and the Worker runs in Sydney (settings reads at the start run one after another, then about 100 parallel page and block reads). Debug headers `x-eg-timing: 1` (count and time) and `2` (each statement) exist for re-measuring. Shipped: anonymous page views read from the nearest D1 replica (`d1Replica.ts`) and concurrent settings reads share one query. **Needs Matt:** switch on D1 read replication (Cloudflare dashboard, D1, Gracengatsby, Settings); until then reads still go to the primary. Open: batch the first sequential settings reads into one D1 batch, and a render cache so fewer queries run.
- 20 Nov 2026: observability switched OFF in `wrangler.jsonc` (every flag false, comment says why); each deploy re-applies this block, so it had been turning logs back on. Matt turned D1 read replication on for gracengatsby by hand. `scripts/setup-cloudflare.mjs` now switches replication on for new installs when `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are set (otherwise it prints the one dashboard step); the Deploy button path still needs this checked.
- Publishing now creates the Speed row (page cache on) when a site has none, so the epoch purge works on fresh installs that never saved the Speed screen (21 Nov 2026).
- Uncached public pages now 0.6-0.75 s (was 4-7 s): engine per-request D1 binding (PR 521), page list memo keyed by cache epoch (PR 524), root layout starts independent reads together (PR 525). Remaining time is mostly page render plus network, so the single-document page snapshot / R2 render source has less to gain for public pages now; keep it only if render CPU shows up in a profile.
- Signed-in reads (admin included) use a D1 session starting at the primary then nearby replicas, so editors see their own saves (21 Nov 2026). Writes and /api keep the primary. Re-measure the admin after deploy.
- Public page snapshots in R2 (PR 541, 22 Nov 2026): every cacheable public page is also kept in R2, so a visitor in a location without an edge copy gets the stored HTML with no page build and no database read; right after a publish (10 min) or after the cache time (up to 1 day) the old copy is served at once while the page rebuilds in the background. Clear cache now deletes all snapshots; backups skip them. Live: misses 0.67-0.72 s, hits 56-59 ms.
- Step 1 done 19 Nov 2026: admin UI translations moved to static JSON (`public/ui-strings/*.json`, regenerate with `node scripts/gen-ui-strings.mjs`). Worker 10.8 -> 7.8 MiB gzip (58.2 -> 42.4 MiB raw). Next: static admin shell + data routes, R2-cached public pages (D1 stays the editable source, export on publish per domain/language), static widget JS, then ENFORCE_FREE_LIMIT at 2048.
- Minify on 20 Nov 2026: `"minify": true` in `wrangler.jsonc` (also used for the release's `worker.js`): 8.0 -> 6.9 MiB gzip (43.5 -> 31.4 MiB raw). Verify after deploy that pages, admin and API still work.
- Server actions removed 20 Nov 2026: the 21 `use server` files are plain modules, and browsers call them through `/api/rpc` with generated `*.client.ts` stubs (`node scripts/gen-action-stubs.mjs`, list in `src/features/rpc/modules.json`; server components use `RpcForm` for forms). Worker 6.9 -> 6.0 MiB gzip. Do not add `'use server'` again (a test fails): it brings back a third copy of the code. Live check: sign in, sign out, 2FA, account switcher, API keys, webhooks, privacy, organisations.
- Step 2b batch 1 done 20 Nov 2026: the visual builder and 35 large admin client screens load with `ssr: false` (generated `*.nossr.tsx` wrappers next to each, used only by admin server views), so the server-render copy no longer carries them. Worker 5.95 -> 5.68 MiB gzip. Replacing the `stripe` package with a fetch client saved only 30 KiB gzip, so it was not kept. Next: find what else the server copy holds, then static admin shell, then R2 public pages.
- Step 2b batch 2 done 20 Nov 2026: 36 more admin client panels (3 KB source or more) load with `ssr: false`; tables, link and button primitives, the session watcher and the results tabs stay server-rendered on purpose. Worker 5.62 -> 5.56 MiB gzip. Each further batch of this kind gains under 0.1 MiB, so the rest of the gain has to come from the static admin shell and the runtime review below.

**Where to find it:** docs and Settings > Speed; open items stay in Task 1

<a id="spd-020"></a>
#### SPD-020 · Update popup release notes closed (3 Dec 2026)

_Date: 3 Dec 2026 · Original group: Task 3 (was Task 28, earlier Task 9)_

The update popup for super admins was already built (`src/features/updates/`, `src/admin/ui/UpdateNotice.tsx`, `/api/admin-update-check`). Its last open item was to tag `v1.1.0` and publish a GitHub release so the popup's Changelog link opens notes. Releases are now published up to `v1.5.10`, each from its `CHANGELOG.md` section, so the item is closed with no code change.

**Where to find it:** Admin sidebar update popup (super admins); release notes at github.com/asticore/engage/releases

<a id="spd-021"></a>
#### SPD-021 · Task 2 closed: static admin, R2 data and cold-start fixes (4 to 5 Dec 2026)

_Date: 5 Dec 2026 · Original group: Task 2 (was Task 39, then Task 1)_

Shipped: page snapshot documents for anonymous visitors. Publish clears the stored R2 page copies (PR 828). Site settings, header, footer and shop settings, the published page list, the homepage per host, the theme styles and the site-pages global are each one R2 document under `_eg-page-snapshots/data/` (PRs 828, 840, 846), dropped by publish, Clear cache and their own save, and ignored after 10 minutes (`src/features/speed/siteDoc.ts`). The page access check and every grid and list filter answer from one protected-documents list per request (`src/features/visibility/protectedList.ts`, PRs 852 and 856); a page not on the list is open, a page on it runs the unchanged full check, and a failed read or more than 5000 rows falls back to the earlier queries. Measured live on `gracengatsby.com` with a cache-busting query and `x-eg-timing: 2`: an uncached home page ran 113 statements and 10 s at the start, 49 after PR 828, 28 after 846, 15 statements and about 0.15 s of D1 time after 856. Static admin pilot Cache tools plus `/api/admin-shell` (one session lookup and one settings read, 12 down to 7 D1 statements, about 350 ms warm), static Find and replace, Categories and Email testing, static Site health (#847) after the server page 500 was fixed (#839), table counts in one batch (#834). Static screens linked from the menu cards (#851) and load the person's language as JSON (#853). Cold instance: setup wait polls with one statement instead of six (#830, max cold statements 193 to 163). PageSpeed: Shine and Spark pinned to exact tags (#835); `cssChunking: 'loose'` tried and removed (#837). CPU baseline 4 Dec on the `gracengatsby` Worker: median 419 ms, no Exceeded CPU errors. Static SEO audit with its broken links and site audit panels (#855), measured live 5 Dec 2026: opening it cost about 288 D1 statements (server page 92 to 113, 349 KB, plus the data call at 172 to 175), now about 180 (static file 0 statements and 1 KB, shell 7 to 8 warm, data call 172). The data call (about 40 block-type tables per collection, 6.9 s of D1 time) is unchanged by choice. Left: the page snapshot leftovers listed in `remaining-work.md` Task 2. Live checks in `remaining-work.md` Task 6.

**Where to find it:** `/admin-static/cache-tools.html`, `find-replace.html`, `categories.html`, `email-testing.html`, `/admin-static/site-health`, `/admin-static/seo-audit`; `/api/admin-shell`; response header `x-eg-timing`; R2 objects `_eg-page-snapshots/data/*.json`

<a id="spd-023"></a>
#### SPD-023 · Home paints before its heavy parts (63an)

_Date: 24 Dec 2026 · Original group: Task 63_

- Next step, Tasks, the review queue and the trend charts stream in with Suspense, so their reads no longer hold back the first paint.
- Both chart sections use `content-visibility: auto`, so the browser skips them until they are near. Home has no sign-in stats part to defer.

**Where to find it:** `/admin` (Home)

<a id="cat-sty"></a>
### STY: Spark, Shine and fonts

<a id="sty-001"></a>
#### SPD-022 · Automatic updates for lean installs (15 Dec 2026)

_Date: 15 Dec 2026 · Original group: updates_

Matt (15 Dec): client installs should update themselves when a release is published, so he does not have to click Update. Lean installs (the Deploy button's small repository) pin a published release, so only published releases are installed (drafts and prereleases are ignored); forks stay manual because their one-click sync copies main, which holds unreleased work.
- New hourly job `auto-update` (Scheduled tasks screen): reads the newest published release and its manifest, and when the rules say go, takes the safety backup to R2, commits the version to `engage.config.json` (same as the Update button), records the result and emails every admin. Rules and settings are in `src/features/updates/autoUpdate.ts` (pure `decideAutoUpdate`, tested).
- Settings under Site updates (`/api/admin-update-auto`, `AutoUpdateSettings`): on by default, wait 3 days after the release, only small updates (a new major version waits). Releases that change existing data or database tables, or have no manifest, never install on their own; the admins get one email saying so.
- A failed backup stops the update; rollback is the existing pin-version rollback. Not on a fork, not without the saved GitHub token.

**Where to find it:** Settings, System, Health, Site updates

#### STY-001 · Design model steps 1 to 3 (#165, #166, #168); step 4 data side (#177)

_Date not recorded_

**Design model steps 1 to 3 (#165, #166, #168); step 4 data side (#177):** grouped design storage, migration `20270126_100000_design_grouped`, write hooks. #163 closed via #165. Open items: Task 1a.

**Where to find it:** No UI (backend only): src/migrations/20270126_100000_design_grouped.ts and src/lib/design/storedGrouped.ts

<a id="sty-002"></a>
#### STY-002 · Design model step 4c, typed emitter removed (PR #183, 31 Oct)

_Date: 31 Oct 2026_

**Design model step 4c, typed emitter removed (PR #183, 31 Oct):** production check first (zero typed-v2 rows). Typed emitter modules, design-v2-* specs, withElementDesign removed; grouped and v1 paths unchanged.

**Where to find it:** No UI (backend only): design storage in src/lib/design/storedGrouped.ts (typed emitter removed)

<a id="sty-003"></a>
#### STY-003 · Known limits sweep: Fonts (PR #209, 1 Nov)

_Date: 1 Nov 2026_

**Known limits sweep: Fonts (PR #209, 1 Nov):** fixed: fonts installed before 1 Nov get a pinned jsDelivr version, the latest one (what a new install gets) (migration 20270302_100000_font_versions_pinned; if jsDelivr cannot be read during the migration that font keeps its old path until it is reinstalled); built-in faces gain Vietnamese (Cormorant Garamond, Playfair Display, Montserrat, Inter) and Greek (Inter), each pinned with its unicode range. Permanent: none.

**Where to find it:** /admin/theme-styles (Settings > General > Theming), font choices; built-in faces and pinned font versions (migration 20270302_100000_font_versions_pinned)

<a id="sty-004"></a>
#### STY-004 · closed Task 1 (reference file `reference/references.json` with shine, spark and engage-tem

_Date: 9 Nov 2026_

9 Nov 2026: closed Task 1 (reference file `reference/references.json` with shine, spark and engage-templates; Tailwind replaced by Shine CSS in the portal and on the site, vendored in `src/styles/shine`, generated utilities in `src/styles/engage-utilities.css`; Spark loader on the public site), closed Task 2 (Engage templates library listed by default on every install, switchable off, not removable), closed Task 3 (per currency rounding rules on top of the existing display currencies), closed Task 4 (price tiers: quantity breaks and customer type prices, bulk editor, table `eg_shop_price_tiers`), closed Task 5 (events and tickets audited, "Sold out" shown, gaps moved to open Task 1), closed Task 6 (promo badges on shop cards), closed Task 7 (nested categories for shop and blog, tree admin, archive pages and breadcrumbs). One PR for all seven.

**Where to find it:** /admin/references (Settings > Data and System > Reference sources); file reference/references.json

<a id="sty-005"></a>
#### STY-005 · Task 2 (part), 15 Nov 2026, PR pending

_Date: 15 Nov 2026_

Task 2 (part), 15 Nov 2026, PR pending: Spark effects picker in the Design panel and the Reference sources admin screen with the update check. Left: real Spark catalogue, update popup tie-in, Tailwind-era classes.

**Where to find it:** /admin/content/pages, open a page in Edit visually > Design panel > Spark effects picker; Reference sources at /admin/references

<a id="sty-006"></a>
#### STY-006 · 20b Size checks (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**20b Size checks (built 16 Nov 2026).** New `tests/int/size-checks.int.spec.ts` renders the real admin and Shine controls (buttons in every size, fields, selects, checkboxes in labels, tabs, list toolbar, text links) in headless Chromium at 375 and 1280 px and checks: every target at least 24 by 24 px, text at least 12 px, neighbouring targets not touching, the primary action at least 44 px high on a phone, and no sideways scrolling at 640 px (200 percent zoom on desktop) and 320 px (400 percent). Fixes: buttons at least 44 px high on narrow screens and touch devices, bare text buttons at least 24 px, checkbox and radio labels at least 24 px (all in `src/styles/a11y-states.css`).

**Where to find it:** No UI (backend only): tests/int/size-checks.int.spec.ts

<a id="sty-007"></a>
#### STY-007 · 20a State contrast tests (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**20a State contrast tests (built 16 Nov 2026).** New `tests/int/state-contrast.int.spec.ts` loads the real admin CSS and the public Shine CSS in headless Chromium and checks, in light and dark: text of buttons, quiet buttons, links and tabs (resting, hover, pressed, keyboard focus, selected) at 4.5:1; disabled buttons, links and fields at 3:1 (we require this although WCAG exempts disabled); keyboard focus rings at 3:1 against the surface; Shine field borders at 3:1. Colours are measured after `color-mix`, transparency and element opacity, and after Shine's colour transitions finish. It found and fixed: Shine disabled buttons and fields too faint (new `src/styles/a11y-states.css`, loaded after Shine in the admin and the public site, so the vendored Shine copy is unchanged), Shine field borders far too pale (1.2:1 now 3:1+), the keyboard ring being too faint on dark in the admin, and admin disabled links (opacity 0.5 to 0.62). Code: `tests/int/state-contrast.int.spec.ts`, `src/styles/a11y-states.css`, `admin.css`, `(frontend)/styles.css`, `custom.css`.

**Where to find it:** No UI (backend only): tests/int/state-contrast.int.spec.ts

<a id="sty-008"></a>
#### STY-008 · CSS modules removed (17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Effix renamed to Spark, Shine only (17 Nov 2026)_

CSS modules removed (17 Nov 2026): the four `*.module.css` files (admin roles and permissions, setup questionnaire and host, Getting started card) are now global classes named `eg-<area>-<name>` in `src/app/(engage)/module-styles.css`, imported by `admin.css` on top of Shine tokens. No CSS module is left, so Shine plus the admin layer is the only style system. Task 2 is closed (open task numbers were not renumbered, to avoid clashing with parallel work).

**Where to find it:** No UI (backend only): src/app/(engage)/module-styles.css (admin roles, setup questionnaire, Getting started card)

<a id="sty-009"></a>
#### STY-009 · Tailwind audit

_Date: 17 Nov 2026 · Original group: Effix renamed to Spark, Shine only (17 Nov 2026)_

Tailwind audit: no Tailwind package, config, `@apply` or `@tailwind` is left. Utility names such as `flex`, `gap-2`, `text-sm` come from Shine, and arbitrary values (`text-[12px]`) come from `src/styles/engage-utilities.css` generated by `scripts/generate-utilities.mjs`. Only the four CSS modules remain (open, Task 2).

**Where to find it:** No UI (backend only): src/styles/engage-utilities.css, generated by scripts/generate-utilities.mjs

<a id="sty-010"></a>
#### STY-010 · Repo renamed `asticore/effix` to `asticore/spark` (v0.4.0, `efx-` became `spark-`, `data-e

_Date: 17 Nov 2026 · Original group: Effix renamed to Spark, Shine only (17 Nov 2026)_

Repo renamed `asticore/effix` to `asticore/spark` (v0.4.0, `efx-` became `spark-`, `data-efx-*` became `data-spark-*`, `window.Effix` became `window.Spark`). Engage now pins Spark at commit `dc0d630` (`reference/references.json`, id `spark`), `SparkLoader` loads `spark.auto.min.js` from jsDelivr and falls back to the vendored copy in `public/vendor/spark/` (core, auto loader and every feature, 1.1 MB), and `EFFECT_CATALOG` was regenerated from Spark (119 effects, `spark-` classes). Pages saved with old `efx-` classes and `data-efx-*` attributes are rewritten in the browser before Spark starts, so nothing stored needs a migration. UI labels, settings description (13 languages), CSP labels, docs and the templates draft say Spark. Closed former Task 40a and the offline copy item of Task 2.

**Where to find it:** /admin/references (Reference sources, Spark pin); code: reference/references.json and SparkLoader in src

<a id="sty-011"></a>
#### STY-011 · Task 2 effects

_Date: 17 Nov 2026 · Original group: Tasks 1 to 3 leftovers (17 Nov 2026)_

Task 2 effects: `EFFECT_CATALOG` is generated from the Spark `.meta.js` files at the pinned commit (`scripts/gen-effect-catalog.cjs`, `src/features/effects/catalogData.ts`, 96 effects including all chart types and diagrams). Reference sources check feeds the update popup (`referencesOutdated` in `/api/admin-update-check`, `src/admin/ui/UpdateNotice.tsx`).

**Where to find it:** Visual editor > Design panel effects picker (list from src/features/effects/catalogData.ts); update check at /admin/references

<a id="sty-012"></a>
#### STY-012 · Shine and Spark from their releases, plus Front-end files (20 Nov 2026)

_Date: 20 Nov 2026_

**Shine and Spark from their releases, plus Front-end files (20 Nov 2026).** The public site and customer portal no longer bundle Shine: the layout writes a `<link>` to `asticore/shine@v1.0.0/dist/shine.min.css` on jsDelivr (a release tag, served unchanged) with a SHA-384 integrity hash, and a one-line script swaps to `public/vendor/shine/shine.min.css` if the CDN or the hash fails (`ShineLink` in `src/features/frontendAssets/FrontendAssetsHead.tsx`). `(frontend)/styles.css` only declares the Shine layer order now. Spark loads from `asticore/spark@v0.4.0` (the same commit as before) with the loader's integrity hash and the bundled fallback; its feature files are fetched by the loader without hashes. Tag, URL and hashes live in `src/features/frontendAssets/builtin.ts`; `tests/int/frontend-assets.int.spec.ts` checks the bundled copies against the hashes. The admin still bundles `src/styles/shine/shine.css` (static admin work owns that). New admin screen Settings > Speed > Front-end files (`/frontend-files`, admin only, `src/features/frontendAssets/`): add any https stylesheet or script by address with optional integrity, type, head or end of body, defer or async, scope (site, portal or both) and an on switch, with presets for Bootstrap 5.3.3, Bulma, Pico, Tailwind Play CDN, Font Awesome Free, jQuery and Alpine (hashes taken from the served files). Stored as one row in `eg_kv` (key `frontend-assets`, no migration, no baseline change), read from isolate memory for 30 s by the layout and the middleware; the admin never loads these files. The hosts are added to the default Content-Security-Policy for public pages (script-src, style-src, font-src); a hand-typed policy is left as written. Saves are audited as `frontend-assets.save`. English only for now (like the CSP builder).

**Where to find it:** /admin/frontend-files (Settings > Speed > Front-end files); public site loads Shine and Spark (src/features/frontendAssets/builtin.ts)

<a id="sty-013"></a>
#### STY-013 · Fonts never bundled; Open Sans is the default (20 Nov 2026)

_Date: 20 Nov 2026_

**Fonts never bundled; Open Sans is the default (20 Nov 2026).** All six `@fontsource/*` packages are gone from `package.json` and the lockfile; nothing imports a font package any more. The admin used to bundle Inter through `@fontsource/inter` CSS imports; `(engage)/layout.tsx` now writes the Open Sans `@font-face` rules (jsDelivr, pinned 5.3.0) and `--font-sans` is Open Sans. Open Sans is a new built-in face (latin, latin-ext, cyrillic, greek, vietnamese and hebrew subsets, 400 to 700) and the default heading and body font for new sites, the layouts' fallback, the settings import and the embed layout. The older built-in faces (Cormorant Garamond, Playfair Display, Cinzel, Jost, Montserrat, Inter) still render from the CDN for sites that already chose them, are marked `legacy`, and the heading and body pickers list them only while one is selected. More fonts are added in Theming > Fonts either from a CDN (Google Fonts or the Fontsource catalog via jsDelivr) or by uploading the font file, which is stored in Media on R2 (existing flow, `src/features/fonts/install.ts`). `tests/int/built-in-fonts.int.spec.ts` checks Open Sans and that no `@fontsource` package is a dependency. Existing sites keep their stored choice; the database default for a missing value on an old row is unchanged, so only rows with no stored font change look (to Open Sans).

**Where to find it:** /admin/theme-styles (Settings > General > Theming), font setting; Open Sans is the default and no font is bundled

<a id="sty-014"></a>
#### STY-014 · 40d third batch and data source (23 Nov 2026)

_Date: 23 Nov 2026 · Original group: Task 3 (Spark and Shine for every element), first batch (23 Nov 2026)_

**40d third batch and data source (23 Nov 2026).** count-up on `spark-counter`, flip box on `spark-flip`, tooltip on Shine `data-tooltip`; the CSS counter-math and flip CSS removed. Chart and Table have a "Data from a saved table or chart" field: on the live page `DataViewBackedElement` loads the public Data view and passes its rows as CSV (`src/features/dataViews/csv.ts`). Test baselines in `merge-stats-notice.int.spec.ts` updated for the progress bar and counter markup.

**Where to find it:** Visual editor > Table or Chart element > "Data from a saved table or chart" field; saved tables at /admin/content/data-views

<a id="sty-015"></a>
#### STY-015 · 40d second batch (23 Nov 2026)

_Date: 23 Nov 2026 · Original group: Task 3 (Spark and Shine for every element), first batch (23 Nov 2026)_

**40d second batch (23 Nov 2026).** Image carousel on Shine `carousel` + `spark-carousel` (new autoplay, fade, dots and arrows fields), the gallery and image lightbox on `spark-lightbox` (React lightbox dialog and its CSS and tests removed), text ticker on `spark-marquee`, pagination links styled by Shine `pagination`.

**Where to find it:** Visual editor > Gallery element (layout Carousel, larger view option), Text ticker and Pagination elements

<a id="sty-016"></a>
#### STY-016 · 40d (part)

_Date: 23 Nov 2026 · Original group: Task 3 (Spark and Shine for every element), first batch (23 Nov 2026)_

**40d (part).** Countdown on `spark-countdown` (the React clock is gone), counter animate on `spark-counter`, progress bar on Shine `progress`, accordion and toggle on Shine `accordion` + `spark-collapse`, back to top on `spark-totop`. Duplicate CSS removed from `styles.css` and `wave36.css`.

**Where to find it:** Visual editor > Elements: Countdown, Counter, Progress bar; Accordion, Toggle and Back to top are hidden from the palette but still render

<a id="sty-017"></a>
#### STY-017 · 40c Tables

_Date: 23 Nov 2026 · Original group: Task 3 (Spark and Shine for every element), first batch (23 Nov 2026)_

**40c Tables.** The Table element renders Shine `table`, `table-striped`, `table-hover`, `table-bordered`, `table-compact`, `table-stack` in `table-wrap`; sort, search, column filters, paging, sticky header, column visibility, row selection and CSV download switch on `spark-table` with `data-spark-*` options. Data: CSV or the old "|" lines, 500 rows and 24 columns. Old `be-el-table` CSS removed.

**Where to find it:** Visual editor > Elements > Table (sort, search, filters, paging, sticky header, CSV download options)

<a id="sty-018"></a>
#### STY-018 · 40b Charts

_Date: 23 Nov 2026 · Original group: Task 3 (Spark and Shine for every element), first batch (23 Nov 2026)_

**40b Charts.** The Chart element lists every Spark chart, diagram and visualisation (21 charts, 8 diagrams, 10 viz types from `features/effects/catalogData.ts`); option fields are generated from each effect's meta (`src/lib/elements/sparkChartFields.ts`), stored as `o_<id>_<attr>` and rendered as `data-spark-*` (`components/blocks/elements/sparkData.ts`). Data is CSV (header row = series names); the 12 value limit is gone. Charts from the first version (`chartType` bar, line, pie, radar, polar and "label | value" rows) convert when read, so no migration. Series colours follow the theme unless set; a visually hidden table repeats the data. The editor canvas starts Spark for chart and table (`views/visualEditor/SparkCanvasPreview.tsx`). Old SVG renderer and its CSS removed. Tests: `tests/int/elements-wave48.int.spec.ts`, `tests/int/spark-elements.int.spec.ts`.

**Where to find it:** Visual editor > Elements > Chart (21 charts, 8 diagrams, 10 viz types); options in the element panel

<a id="sty-019"></a>
#### STY-019 · Task 21 Shine and Spark review, widgets add-on, Skeleton picker

_Date: 29 Nov 2026 · Original group: Task 21 (Review Shine and Spark for new features to bring into the visual builder)_

**Task 21.** Reviewed both repos against the pins. Spark v0.4.0 (same commit as Spark main): the picker catalogue (120 entries) already lists every Spark feature including the data widgets (`table`, `rating`, `calendar`, `steps`, `lottie`, `timeline`, `chart-polar`), all vendored in `public/vendor/spark/features`. Shine main has an unreleased widgets add-on (`dist/shine-widgets.min.css`: data table, timeline, stepper, star rating, skeleton, calendar), which Spark widgets use for their markup when present. Built: the add-on is loaded on every public and portal page after Shine, pinned to Shine commit `6b7c165` through jsDelivr with an integrity hash (`SHINE_WIDGETS_*` in `src/features/frontendAssets/builtin.ts`), with the vendored fallback `public/vendor/shine/shine-widgets.min.css` and the same swap script as Shine; and a Placeholder (Shine) choice in the Design panel effects picker (Text line, Title, Avatar, Card, Divider line; adds `skeleton` plus the shape class; `applySkeleton` in `features/effects/catalog.ts`). Issues appendix: every Spark issue 1 to 8 and Shine issue 1 to 6 is built in its repo, so none to open. When Shine tags a release with the add-on, change `SHINE_WIDGETS_REF`, the hash and the vendored copy together (tests check the hash against the vendored file).

**Where to find it:** Visual editor > Design panel > Effect (Spark) and Placeholder (Shine); live check in Task 47 (Task 21 line)

<a id="sty-020"></a>
#### STY-020 · Task 25 style guide and theming: style picks and site defaults for charts, maps and effects

_Date: 30 Nov 2026 · Original group: Task 25 (was Task 6)_

**Style picks.** Theming > Presets > "Styles you like": ten style cards (`src/features/themeStyles/styleCards.ts`) with drawn thumbnails (`StyleThumb.tsx`), a reason line per pick (translated), and a generated theme (blended colour, corner radius, heading font, button case, light or dark) from the picks. The seed (site name and Shuffle) shifts the palette so two sites with the same picks differ. The result is an ordinary theme, saved with Save changes, so there is one style system only. The suggested effect is remembered and offered in the Effects picker; it is never applied automatically (effects stay chosen from the picker).

**6c Charts, maps and effects (PRs 734, 752, 754, 756 and the translations PR).** Theming > Layout > "Charts and effects" holds site defaults stored in `globals.charts`, `globals.maps` and `globals.effects` (`src/features/themeStyles/types.ts`, sanitised in `sanitize.ts`, emitted in `css.ts`). Charts: six series colours, grid colour, tooltip background and text, corner radius, emitted as `--eg-chart-1..6`, `--eg-chart-grid`, `--eg-chart-tip-bg`, `--eg-chart-tip-text`, `--eg-chart-radius` and used by data view charts with the old colours as fallback. Colours can be theme tokens so they follow light and dark. Contrast warnings (3:1 for series, 4.5:1 for tooltip text, light and dark) show under the fields. Maps: marker colour, size and picture, style, popup background and text, "Maps follow the site dark mode" and a pasted Google style JSON. Order of precedence: the element's own value, then the theme default, then Maps and weather settings. Dark follow swaps the tiles for MapTiler and Mapbox and the filter for OpenStreetMap when `html[data-theme="dark"]`. Google style JSON styles the keyed Google static map only (the plain embed cannot be styled). Effects: speed (percent) and a reduced-motion switch (`--eg-effect-speed`, and an always-reduce rule). Nothing set means the old look. All labels are in the 13 dictionaries (`ly.ce.*`). Tests: `tests/int/theme-styles.int.spec.ts` (defaults, sanitising, CSS output, contrast, map defaults).

**Where to find it:** /admin/theme-styles > Layout > Charts and effects; style picks in Presets > Styles you like; live check in Task 47 (Task 25 line)

<a id="sty-021"></a>
#### STY-021 · Task 34 accessibility contrast and size: closed leftovers

_Date: 1 Dec 2026 · Original group: Task 34 (was Task 15)_

**Task 34 closed 1 Dec 2026.** The built part is STY-007 and Task 15a above (state contrast tests for admin and Shine). Leftovers closed as not needed now: real picture sampling, one-click apply of the suggested colour, disabled styles in the design panel, dark values of site-specific tokens, and inherited block backgrounds (small gain, large work; reopen as a new task if a real site fails). The full-page contrast crawl moved to Task 47 as a live check.

**Where to find it:** tests/int/state-contrast.int.spec.ts; live check in Task 47 (Task 34 line)

<a id="sty-022"></a>
#### STY-022 · Task 60 theme builder: coverage, live preview, quick start, import and export

_Date: 14 Dec 2026 · Original group: Task 60_

**Coverage.** Calendar (`calendar.css`), bar and pie chart elements, tabs and accordion, and the block CSS of wave37, 43, 64, 65, 70 and the password gate now read theme variables (`--eg-cal-*`, `--eg-chart-1..6`, `--eg-tab-accent`, `--eg-c-*`) with the old hex as the fallback. New Theming groups (Layout and forms): Calendar, Choice controls (checkbox, radio, slider, progress accent and size), Components (tabs and accordion accent, badge, alert and card radius, card shadow, pagination current page). Data: `globals.calendar`, `globals.controls`, `globals.components`. Field styles also reach `input.input`, the search box and the quantity stepper. Shine `--sh-*` tokens map to theme colours once a theme is saved, so Shine badges, alerts, cards, breadcrumbs and pagination follow Theming. Decorative gradients in `effects.css` and code token colours stay as they were; the consent banner has its own colour settings.

**Preview.** `ThemeStylesPreview.tsx` and `previewKitchen.ts`: Example page (nav, hero, stat cards, alerts and badges, charts, calendar, tabs and accordion, tables, form, choice controls, pagination, links and images, colours) and Elements view (one group, buttons in normal, hover, focus and disabled states). Desktop, tablet and mobile widths; light and dark. Click any section to open its controls and flash them. The preview loads the real CSS through `scripts/generate-theme-preview-css.mjs` (a test fails when the generated file is stale).

**Easier tweaks.** Quick start tab (`QuickControls.tsx`, `quickTheme.ts`): simple mode (brand, accent, heading font, body font, roundness, density), the quick generator (start from blank, my theme or a preset; mood shortcuts; palette with locks and Generate; corners; curated font pairs that apply when installed in Site fonts; light, dark or both; density; shadows; button look; text size) showing four variations, WCAG AA report with Fix all, undo and redo, before and after view.

**Saved themes and export.** Saved themes limit raised to 40 with thumbnails, duplicate, compare two, and a Live badge. Export as Engage JSON, `theme.css` variables, Shine variables and Bootstrap SCSS variables (`themeExport.ts`); JSON import loads into the editor with the preview and undo.

**Start from a site or a style guide.** Clone a site now also proposes type sizes, button padding, link colour, form field look and chart colours, each with a tick box, and the proposal shows in the live preview before Apply. New upload `/api/admin-theme-styleguide` (admin only, rate limited, 4 MB, file type from its bytes, never stored): text, Markdown, CSS, JSON and PDF are read by rules (labelled colours, hex codes, font names); images and, optionally, text and PDF go through an AI key.

**Duplicates.** Settings > General "Customise portal" colours apply only until a theme is saved; Theming is then the single source (descriptions say so). Email brand and Email design colours follow the theme since STY-023.

**Where to find it:** /admin/theme-styles; tests `theme-components`, `theme-preview-kitchen`, `theme-quick`, `theme-styleguide`; live check in `live-checks.md` (Task 60 line).

<a id="sty-023"></a>
#### STY-023 · Task 60 leftovers: email colours follow Theming

_Date: 24 Dec 2026 · Original group: Task 60_

- The Email design brand colours (button and link, text, background, panel) now come from the theme's Accent, Text, Background and Surface once a theme is saved. Without a saved theme the built-in email colours stay.
- Blank means "follow the theme". Email designer > Brand look shows the theme colour, takes your own colour as an override, and has a Use theme colour button. The settings form takes a blank field the same way.
- No table change. Older versions stored the four built-in colours with any brand save, so a record holding exactly those four reads as blank. A record with at least one changed colour keeps all four as overrides.
- rgb() and hsl() theme colours are converted to plain hex for email apps; see-through ones fall back to the built-in colour.
- Dark themes: small print, light table headers and light sections switch text colour when it would not be readable.
- The Roundness select staying on the old value after Undo (live check batch 8) was already fixed in PR 992.
- Live check follow-up (24 Dec 2026): the style guide upload in Theming works again (the JSON-only guard refused every file; uploads now have their own same-site guard, `adminUploadRefusal`), and reading a website ignores heading sizes that belong to one component or a flat reset.
- Process step 10 security check: no new endpoint, the brand save stays admin only with the origin guard, and every colour is checked as a hex code before it reaches an email. No new packages. Step 11 PageSpeed skipped (admin and email only).

**Where to find it:** Email designer > Brand look; `src/features/email/themeColours.ts`; tests `email-theme-colours`, `email-brand-panel`; live check in `live-checks.md`

<a id="cat-sec"></a>
### SEC: Security, sign-in and privacy

<a id="sec-001"></a>
#### SEC-001 · Password protection and authentication

_Date: 24 Oct 2026_

**Password protection and authentication:** built and merged, including PR #3 (products and events password protection, 24 Oct). Only the Task 6 checks remain.

**Where to find it:** /admin/content/pages (also posts, products, events): edit > Publish box > Visibility > Password protected; visitors get a password gate

<a id="sec-002"></a>
#### SEC-002 · Task 6 admin hardening and multi-domain (29 Oct)

_Date: 29 Oct 2026_

**Task 6 admin hardening and multi-domain (29 Oct):** #122 to #132: admin noindex; custom admin URL; Settings > Domains (host routing, per-domain language, canonical, hreflang, sitemap, robots, redirect to primary, allow-admin); content 'Available on domains'; users and roles 'Allowed domains' with the `domains` permission; per-domain overrides (#129); domain checklist (#130); per-domain page scoping (#131, #132). Open items: Task 6.

**Where to find it:** /admin/settings/domains (Domains): host routing, per-domain language, canonical, sitemap, allow-admin, domain checklist

<a id="sec-003"></a>
#### SEC-003 · Task 13 privacy requests (#160, #164)

_Date: 31 Oct 2026 (inferred from neighbouring entries)_

**Task 13 privacy requests (#160, #164):** `/account/privacy` download (JSON, no secrets), deletion request with password and email confirmation, admin approve then Erase, completion email, `privacy.*` audit entries. #164 follow-up. Open decisions: closed in Task 11 (PR #199).

**Where to find it:** /admin/privacy (Settings > Security > Privacy requests); customer side at /account/privacy

<a id="sec-004"></a>
#### SEC-004 · Password protection implementation notes folded in (1 Nov)

_Date: 1 Nov 2026_

**Password protection implementation notes folded in (1 Nov):** PBKDF2-SHA256 (100000 iterations, 16-byte salt) hashes in `eg_content_passwords`; 7-day HMAC unlock cookie `eg_unlock_<collection>_<id>`; gate in `src/features/visibility/gate.ts`; admin route `/api/admin-visibility-password`; public `/api/content-unlock` (400 ms delay, safe redirect); locked pages get generic metadata, noindex and no sitemap entry. Leftovers (not blocking): cache purge when a password is set or cleared; confirm protected pages bypass the public cache; role-based permission for managing passwords. Live checks: Task 6.

**Where to find it:** /admin/content/pages (also posts, products, events) > Publish box > Visibility > Password protected; gate in src/features/visibility/gate.ts

<a id="sec-005"></a>
#### SEC-005 · Task 17b password leftovers (PR #190, 1 Nov)

_Date: 1 Nov 2026_

**Task 17b password leftovers (PR #190, 1 Nov):** content-update roles (pages, posts, products, events) can set, clear and list passwords, with ownership still checked (`canManagePasswords`, `src/features/visibility/passwordAccess.ts`). Cache purge on set or clear was already in place (forced, tested). Protected content is never stored: unlock cookies bypass the edge and page caches, private responses are not stored; tests in `tests/int/password-permissions-cache.int.spec.ts`. Decided: a locked gate page has no protected content, so it may be shared. Better Auth is not in this repository; the accounts sign-in path already uses the same gate.

**Where to find it:** /admin/content/pages, posts, products, events > Publish box > Visibility > Password protected; shared passwords at /admin/security/password-groups

<a id="sec-006"></a>
#### SEC-006 · 18l leftovers (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Task 20a SAML 2.0, sign-in button and self-service setup (16 Nov 2026)_

**18l leftovers (built 16 Nov 2026).** Three sign-in places now: admin, customers (`/account/sign-in`) and members (`/account/member-sign-in`, same accounts, its own column in Authentication, Who can sign in with what; organisation-only pages send visitors there). The password can be blocked per customer or member place, never on the admin sign-in, and never when it would leave the place with no way in (refused when saving, and at run time the password form stays open if nothing else is left; `placeHasWayIn`, `passwordOpenFor`). The account forms now enforce the matrix on the server too (password, emailed link, emailed code, posted as a hidden `area` field); before this only the HTTP endpoints did. A blocked social provider now redirects to the sign-in with a sentence that names it ("Signing in with Google is not turned on here") instead of a bare 404; only known provider ids are echoed. Passkeys and the emailed link confirm page are still not place aware. Code: `authMatrix.ts`, `authMethods.ts`, `authMethodActions.ts`, `accounts/placeMethods.ts`, `socialLogin/http.ts`, `socialLogin/messages.ts`, `app/(frontend)/account/member-sign-in/page.tsx`, `tests/int/auth-matrix.int.spec.ts`.

**Where to find it:** /admin/authentication (Who can sign in with what matrix); public /account/sign-in and /account/member-sign-in

<a id="sec-007"></a>
#### SEC-007 · 18g Username sign-in (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Task 20a SAML 2.0, sign-in button and self-service setup (16 Nov 2026)_

**18g Username sign-in (built 16 Nov 2026).** Optional `username` on users (lowercase, unique, 3 to 32 of letters, digits, underscore and dash, reserved words such as admin refused, empty clears it), set from the account profile (shown only while the setting is on). Authentication overview has a Username switch (`usernameSignInEnabled` on Security settings, off by default); when on, the account sign-in field reads "Email or username" and an entry without an at sign is looked up by username and turned into that account's email before the normal login, so the lockout, the audit entries and the failure text are the same as email sign-in and a username cannot be probed (a taken name and an unusable name give the same message). Admin sign-in is unchanged (email). Migration `20270317_130000_username_sign_in` (column, unique index, setting column), baseline regenerated. All 13 dictionaries have the profile strings and the field label. Code: `src/features/accounts/username.ts`, `profile.ts` (`changeUsername`), `actions.ts` (`saveUsernameAction`, `signInActionImpl`), `components/AccountForms.tsx` (`UsernameForm`), `AuthForms.tsx`, `src/collections/Users.ts`, `tests/int/username-sign-in.int.spec.ts`.

**Where to find it:** /admin/authentication > Username switch (off by default); usernames set on the account profile at /account/profile

<a id="sec-008"></a>
#### SEC-008 · Task 20a SAML 2.0, sign-in button and self-service setup (16 Nov 2026)

_Date: 16 Nov 2026_

**Task 20a SAML 2.0, sign-in button and self-service setup (16 Nov 2026).** SAML 2.0 per organisation next to OpenID Connect. Signature checking is done by xml-crypto; nothing is parsed by hand. Only the provider's pinned keys count, SHA-1 is refused, DOCTYPE is refused, content is read only from what the signature covers (stops signature wrapping), and issuer, audience, recipient, time window, InResponseTo and one-time assertion id are checked (`src/features/orgSso/saml.ts`, tests in `tests/int/org-sso-saml.int.spec.ts`). Routes: `/api/sso/saml/acs` (POST) and `/api/sso/saml/metadata/<connection id>`. Setup by pasting provider metadata XML or the fields, with certificate rotation (up to three keys). Lazy tables `eg_org_sso_saml`, `eg_saml_seen`. The sign-in page shows a Sign in with single sign-on link when a connection is ready. Organisation owners set up their own organisation's connection, domains and provisioning token on the organisation page (`/api/org-sso`, scoped by the session; shared logic in `adminActions.ts`).

**Where to find it:** /admin/sso (Single sign-on, one connection per organisation; SAML 2.0 option next to OpenID Connect)

<a id="sec-009"></a>
#### SEC-009 · 25c Device authorisation and 25d MCP endpoint (built 16 Nov 2026; part of AI agent access)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**25c Device authorisation and 25d MCP endpoint (built 16 Nov 2026; part of AI agent access).** Device authorisation (RFC 8628): a tool calls `POST /api/device/code` (`client_name`, `scope` read or write) and gets a device code, a short user code like BCDF-GHJK, an address and a polling interval; the admin opens Admin > AI agent access (the address carries the code), checks the code against the tool's name, confirms with their password and approves or denies; the tool polls `POST /api/device/token` with `grant_type=urn:ietf:params:oauth:grant-type:device_code` and receives a normal agent token once (waiting, slow down, denied, expired and used answers follow the RFC). Approved tokens get the scope the tool asked for with the default caps (read only unless it asked to write). Codes last 10 minutes, at most 50 wait at once, only the hash of the device code is stored, the token is held encrypted and wiped at the first collection. MCP: `POST /api/mcp` speaks Model Context Protocol (JSON-RPC over HTTP) for an agent token only, with tools list_collections, find, get, create and update (no delete). Each call is checked like the same REST request (scopes, forbidden fields) and counted against the token's daily caps and the action log. Both are off unless AI agent access is switched on. The `eg_device_codes` table is created on first use, so no migration. Not built: OAuth proxy for preview deployments (Matt marked it later). Code: `src/features/agentAccess/` (`device.ts`, `deviceStore.ts`, `mint.ts`, `mcp.ts`), routes `src/app/(engage)/api/device/{code,token}`, `api/mcp`, `admin-agents` (approve and deny), `tests/int/agent-mcp-device.int.spec.ts`.

**Where to find it:** /admin/agent-access: approve a device code from a connected tool, confirmed with password

<a id="sec-010"></a>
#### SEC-010 · 25b SCIM provisioning (built 16 Nov 2026; part of Single sign-on)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**25b SCIM provisioning (built 16 Nov 2026; part of Single sign-on).** In Admin > Single sign-on, each connection has a Provisioning (SCIM) line: Turn on makes a token for the organisation and shows it once (Make a new token replaces it, Turn off stops it). Give the identity provider the SCIM address shown on the page (`/api/scim/v2`) and the token as a bearer token. Supports SCIM 2.0 Users (list with paging and `eq` filters on userName, externalId and id; create; get; replace; patch; delete), Groups mapped to the organisation's teams (list, create, get, patch members, delete) and the discovery endpoints (ServiceProviderConfig, ResourceTypes). A token reaches only its own organisation. A new user is a customer account (created if the address has none) with an organisation membership. Deactivating or deleting removes the membership, marks the person inactive and ends their sessions; the account is never deleted and an owner is never removed (409). Staff accounts are never created, changed or removed through it. Only organisation members can be put in a group. The tables (`eg_org_scim`, `eg_org_scim_users`) are created on first use, so no migration. Needs Single sign-on switched on in Site Settings. Code: `src/features/scim/` (core, handler, store), `src/app/(engage)/api/scim/v2/[[...path]]/route.ts`, `api/admin-sso`, `tests/int/scim.int.spec.ts`.

**Where to find it:** /admin/sso > each connection > Provisioning (SCIM) line: Turn on, Make a new token, Turn off

<a id="sec-011"></a>
#### SEC-011 · 25a Single sign-on per organisation, OpenID Connect (built 16 Nov 2026; also covers the OIDC part of 22b)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**25a Single sign-on per organisation, OpenID Connect (built 16 Nov 2026; also covers the OIDC part of 22b).** Switch Single sign-on on in Site Settings, under Features. Admin > Single sign-on (`/admin/sso`, admin only): one connection per organisation with the issuer address, client ID and secret (encrypted), the role new members get (member or admin, never owner), create-on-first-sign-in, and an On switch. Give the identity provider the redirect address shown on the page. Each email domain is claimed by adding a TXT record `_engage-sso.<domain>` = `engage-sso-verify=<token>`; Check now looks it up over DNS (Cloudflare DNS-over-HTTPS) and a domain can be verified for only one connection. People sign in at `/api/sso/start` with their work email (a small form when no email is given); an unknown domain gets the same neutral answer as a failed one. The provider flow reuses the generic OpenID Connect code from 23d (discovery, PKCE, nonce, signature and issuer checks). Rules in `service.ts`: the address must be verified and on a verified domain of the connection; a linked identity signs in as its owner; an existing customer with the address is linked; a staff account is never linked this way; otherwise a customer is created when creation is on; the person is made a member of the organisation without changing an existing role. Two-step still applies. Enforcement: with Require single sign-on ticked (needs a verified domain), password sign-in for addresses on the verified domains is refused with a clear message; staff (admin, editor, viewer) are never blocked. The Authentication overview has a Single sign-on row. Privacy erase removes the links. Code: `src/features/orgSso/` (core, store, service, http, runtime, enforce, `components/SsoPanel.tsx`), routes `src/app/(engage)/api/sso/{start,callback}` and `api/admin-sso`, enforcement in `handleLogin` in `src/localapi/rest.ts`, migration `20270316_435000_org_sso`, `tests/int/org-sso.int.spec.ts`.

**Where to find it:** /admin/settings/site > Features (Single sign-on switch), then /admin/sso

<a id="sec-012"></a>
#### SEC-012 · 23a1 Pending two-step token bound to the browser (built 16 Nov 2026; completes 23a1)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**23a1 Pending two-step token bound to the browser (built 16 Nov 2026; completes 23a1).** The first step now sets an HttpOnly cookie `eg_pending_bind` holding a random value and puts only its SHA-256 in the pending token (`pb`). The code step and the emailed-code send refuse a token sent without the matching cookie, without counting toward the lockout and without spending a code. Every path that issues a pending token sets the cookie: password (account form and `/api/users/login`), emailed code and link, passkey, and social sign-in. Tokens issued before this change have no `pb` and are accepted until they expire (5 minutes). Code: `src/features/security/pendingBinding.ts`, `src/localapi/auth.ts` (`newPendingBinding`, `pendingBindingHolds`), `setPendingBindingCookie` in `src/features/accounts/session.ts`, tests in `tests/int/two-factor.int.spec.ts`.

**Where to find it:** No UI (backend only): src/features/security/pendingBinding.ts; tests/int/two-factor.int.spec.ts

<a id="sec-013"></a>
#### SEC-013 · 23h Account switcher (built 16 Nov 2026; shows on the customer account screens and the sign-in screens once so

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**23h Account switcher (built 16 Nov 2026; shows on the customer account screens and the sign-in screens once someone is signed in or has another account parked).** The normal `engage-token` cookie stays the active account; the other accounts' session tokens sit in a second signed, HttpOnly, SameSite=Lax cookie `eg_other_sessions` (HMAC with `ENGAGE_SECRET`, at most 4 tokens, newest first, no duplicates). Switching re-validates the target through the engine's own session check (a revoked, expired or deleted account is dropped), parks the account being left, and writes the audit entry `login.success` (detail 'switched account'). Add another account parks the current token and opens sign-in. Logout removes only the active token and promotes none. Admin sessions are never parked or listed. The switcher shows email addresses only; the ids sent from the page are parked session ids, never account ids; the action is rate limited (`switch-account`). Four new portal strings in all thirteen languages. Code: `src/features/accounts/otherSessions.ts` (pure cookie), `switcher.ts`, `switcherActions.ts`, `components/AccountSwitcher.tsx`, wired into `AccountShell.tsx`, test `tests/int/account-switcher.int.spec.ts`.

**Where to find it:** Account switcher on public /account and /account/sign-in screens (shows once someone is signed in or another account is parked)

<a id="sec-014"></a>
#### SEC-014 · 25d AI agent access, first slice (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**25d AI agent access, first slice (built 16 Nov 2026).** Switch AI agent access on in Site Settings, under Features (needs API keys switched on in Security settings). Admin > AI agent access (`/admin/agent-access`, admin only): make a token for a connected AI tool by naming it, choosing read only or read and write (never delete), picking the content it may touch (none ticked means all), a daily cap on writes and reads (defaults 200 and 5000, 0 means no cap) and an expiry; the admin confirms with their password or a two-step code and the token (`egk_...`, an ordinary API key owned by the admin) is shown once. The tool sends it as `Authorization: Bearer <token>`. Every request the token makes is checked against its scopes as before, then against its caps (over a cap returns 429 and is logged as capped, not counted), and written to an action log (time, method, path, result) shown on the page, filterable per agent, with a purge of rows older than 90 days. Admins can change caps or revoke at once (revokes the key too). A revoked grant, or a grant while the feature is off, is refused (fails closed). The Authentication overview has an AI agent access row (Off, Needs setup, On with the active token count). Privacy erase removes the owner's grants and logs. Code: `src/features/agentAccess/` (core, store, gate, `components/AgentAccessPanel.tsx`), `src/app/(engage)/api/admin-agents/route.ts`, gate call at the end of `gateApiKeyRequest` in `src/localapi/rest.ts`, migration `20270316_425000_agent_access`, `tests/int/agent-access.int.spec.ts`.

**Where to find it:** /admin/settings/site > Features (AI agent access switch; API keys on in /admin/settings/security), then /admin/agent-access

<a id="sec-015"></a>
#### SEC-015 · 23k OpenAPI for auth endpoints (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**23k OpenAPI for auth endpoints (built 16 Nov 2026).** An OpenAPI 3.1 document for the sign-in side: password sign-in, two-step (code and email code), logout, refresh, forgot and reset password, unlock, `me`; emailed link and code; passkeys (options, register, login, list, rename, remove); social sign-in (providers list, start, callback, pending, One Tap); API key exchange, one-time tokens and the JWKS. Three security schemes (session cookie, API key, access token). Download `JSON` or `YAML` from the API builder page (link under the developer guide downloads) at `/api/admin-api-builder-docs?format=auth-openapi.json` or `.yaml` (admins and the `api` read permission), or with the public docs token like the other formats. The base URL is the request's own origin and no key or secret is written in. A test fails when a documented path has no route file or the documented method is not exported, when a user route is not one the REST dispatcher serves, when an operation id repeats, or a reference does not resolve. Browser-only flows (passkeys, social, One Tap) are described so a client can see what each endpoint expects; English only. Code: `src/features/apiBuilder/authOpenApi.ts`, `guideResponse.ts`, `components/ApiBuilderPanel.tsx`, `tests/int/auth-openapi.int.spec.ts`.

**Where to find it:** /admin/api-builder (developer guide, download JSON or YAML); also /api/admin-api-builder-docs?format=auth-openapi.json

<a id="sec-016"></a>
#### SEC-016 · 23a2 Google connection reuses the sign-in client (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**23a2 Google connection reuses the sign-in client (built 16 Nov 2026).** When the Google connection has no client ID and secret of its own, it uses the Google sign-in client from Security. The connection's redirect address must be added to that Google app. Code: `resolveGoogleClient` in `src/features/google/auth.ts`, `tests/int/google-client-fallback.int.spec.ts`. No migration.

**Where to find it:** /admin/google-connection (Settings > General): leave client ID and secret empty to reuse the Security sign-in client

<a id="sec-017"></a>
#### SEC-017 · 23a1 Pending two-step token single use (built 16 Nov 2026, part)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**23a1 Pending two-step token single use (built 16 Nov 2026, part).** The token after the password step now carries a `jti`; a successful second step records it (in `eg_kv` as `p2fa:<jti>`, swept once expired) and a repeat is refused like a wrong code. Fails open on a database error because the lockout still guards the code. Not done: browser binding (see leftovers). Code: `src/localapi/auth.ts` (`PendingTokenOps`, `loginWithSecondFactor`), `src/features/security/pendingTokenStore.ts`, `src/localapi/engine.ts`, test in `tests/int/two-factor.int.spec.ts`. No migration.

**Where to find it:** No UI (backend only): src/features/security/pendingTokenStore.ts; tests/int/two-factor.int.spec.ts

<a id="sec-018"></a>
#### SEC-018 · 23g Guest accounts and 28a Account cart with merge on sign-in (built 16 Nov 2026; live check in Live checks)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**23g Guest accounts and 28a Account cart with merge on sign-in (built 16 Nov 2026; live check in Live checks).** A signed-out visitor's cart pair (id and secret, still kept in the browser) is also remembered in an HttpOnly cookie `eg_guest_cart` (30 days, set by `POST /api/shop-cart/guest` after the pair is checked against the cart). On every page load the shop client asks `GET /api/shop-cart/session`: signed out gives `signedIn: false` and the guest cart carries on; signed in gives the account's one persistent cart (found or created, with its own secret, newest unpurchased cart of that customer) after folding the guest cart into it (same product, variation, price and add-ons add quantities; gift cards and name-your-price lines stay their own lines), then deleting the guest cart and clearing the cookie. Because every sign-in and sign-up path ends in a page load, this covers password, code, magic link, social and passkey sign-in and registration with no change to each path. The cart rules re-check stock and limits on every save; if the whole merge is refused the lines go in one at a time and refused lines are counted, shown as a notice on the cart page. The browser marks an account cart so signing out never keeps showing it. Guest carts untouched for 30 days (no customer, not purchased) are deleted by the hourly Data clean-up job. Payment and cart mutations use the account cart's secret exactly as for a guest cart. The older `/merge` endpoint is unchanged and unused. Code: `src/features/ecommerce/lib/guestCart.ts`, `src/features/ecommerce/server/accountCart.ts`, `src/app/(engage)/api/shop-cart/{session,guest}/route.ts`, `src/engine/commerce/react.tsx`, `src/features/cron/jobs.ts`. Tests: `tests/int/guest-cart.int.spec.ts`. Not built: the cookie holds only the cart pair, not a general anonymous session id (nothing else needs one yet); the notice text is English only.

**Where to find it:** Public /cart and /account/sign-in: guest cart kept in a cookie and merged on sign-in (no admin setting)

<a id="sec-019"></a>
#### SEC-019 · 23g Passkey as a second sign-in step (built 16 Nov 2026; live check in Live checks)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**23g Passkey as a second sign-in step (built 16 Nov 2026; live check in Live checks).** The second-step screen (customer sign-in and admin sign-in) shows "Use a passkey instead" when the account named by the pending token has a passkey and passkeys are allowed for that area in the Authentication matrix. `POST /api/passkeys/second-options` takes the pending token, reads the account from it (never from the body), and returns a challenge limited to that account's passkeys (`allowCredentials`); the challenge is a new `second` kind bound to that user id. `POST /api/passkeys/second-verify` runs the same checks as passkey sign-in (shared `checkAssertion` in `passkeys/core.ts`: origin, rpId, known credential, user handle, role and lock, user verification, signature, counter) plus a refusal when the credential belongs to another account or the challenge was issued to another account, then finishes through `loginWithSecondFactor` with `method: 'passkey'`. That method takes no code and is accepted only when the server passes `passkeyVerifiedUserId` equal to the pending token's user (an argument the REST route never sets, so the public second-step endpoint cannot use it); a refused passkey answer calls the same function without it, which counts toward the account lockout like a wrong code. The pending token is marked used on success (23a1), trusted-device cookie and landing redirect work as for a code. Audit: `passkey.login` "second step", `passkey.refused` "second step: ...". New text key `portal.auth.usePasskeyInstead` in all thirteen languages. Code: `src/features/passkeys/core.ts` (`secondStepOptions`, `verifySecondStep`), `src/features/accounts/passkeysHttp.ts`, `src/localapi/auth.ts` (`pendingTokenUser`), `SecondFactorChoice.tsx`, `src/features/passkeys/client.ts`. Tests: `tests/int/passkeys.int.spec.ts` (second sign-in step: only the account's passkeys offered, own passkey accepted, other account's passkey refused, other account's challenge refused, bad signature, locked account), `tests/int/two-factor.int.spec.ts` (passkey as the second step: single use token, refused without or with another user id, lockout, forged token).

**Where to find it:** Public /account/sign-in second step ("Use a passkey instead"); allowed per area in /admin/authentication

<a id="sec-020"></a>
#### SEC-020 · 23d More social providers, generic OpenID Connect and Google One Tap (built 16 Nov 2026; every provider is off

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**23d More social providers, generic OpenID Connect and Google One Tap (built 16 Nov 2026; every provider is off until its credentials are saved and it is switched on).** X (OAuth 2.0 with PKCE, Basic client auth, email only when X returns `confirmed_email`), LinkedIn (Sign In with LinkedIn using OpenID Connect, ID token checked against LinkedIn's keys), TikTok (Login Kit v2, `client_key`, profile id only, never an email, so it signs in only after being connected from a profile) and Slack (Sign in with Slack, OpenID Connect) each have a setup guide with console link, scopes and the exact redirect URL, an encrypted client secret, a button with an icon, and a Test sign-in button. A free-form OAuth 2.0 / OpenID Connect provider takes a discovery URL (or authorize, token and optional user info URLs), client ID and secret, scopes, button text, claim names for subject, email and verified, and a Trust the email switch; ID tokens must be RS256 and are checked for signature, issuer, audience and nonce, with a user info fallback when no ID token is returned. Every address must be https on a public host name (no http, IP addresses, localhost, internal names, credentials or ports), checked before any call; the discovery document is cached ten minutes. Google One Tap (Settings > Security > More sign-in providers, needs Google sign-in on and complete) shows Google's prompt on the member sign-in page; the credential is posted to `/api/social/one-tap` with a server-issued nonce and state in the signed state cookie, same-origin only, and goes through exactly the same account rules as the Google button (no staff accounts, no unverified emails, two-step still required). All providers use the existing start, callback, test, linking, unlinking, rate limit, audit and per-place method blocking (Who can sign in with what) paths, and appear on the Authentication overview with switches. Settings for the five new providers and One Tap live in table `eg_social_providers` (created on first use, secret encrypted, no migration, no column added to Security settings, whose table is full). Code: `src/features/socialLogin/` (`providers.ts`, `endpoints.ts`, `flow.ts`, `extraStore.ts`, `extraValidate.ts`, `extraActions.ts`, `admin/ExtraProvidersForm.tsx`, `components/GoogleOneTap.tsx`, `components/ProviderIcon.tsx`), `src/admin/views/SignInProvidersView.tsx`, `src/app/(engage)/api/social/one-tap/route.ts`, `tests/int/social-login-extra.int.spec.ts`. Admin text is English only. Not done: ES256 ID tokens for the free-form provider; the buttons use simple glyphs, not each brand's official artwork.

**Where to find it:** /admin/security/sign-in-providers (X, LinkedIn, TikTok, Slack, generic OpenID Connect, Google One Tap); connected accounts at /admin/security/social

<a id="sec-021"></a>
#### SEC-021 · 23i Access tokens, signing keys and one-time tokens (built 16 Nov 2026; needs API keys switched on in Settings

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**23i Access tokens, signing keys and one-time tokens (built 16 Nov 2026; needs API keys switched on in Settings > Security).** `POST /api/auth/token` trades an API key (`Authorization: Bearer egk_...`) for a signed ES256 access token (RFC 9068 shape: header `at+jwt`, claims iss, sub, aud `engage-api`, iat, exp, jti, scope, key). Optional body `scope` (space separated, narrows the key, never widens it) and `expires_in` (default 900 s, 60 to 3600). Send the token as `Authorization: Bearer <token>` anywhere an API key works: it counts as its key, so every check still runs on each request (key revoked or expired, owner locked, category limits) and revoking a key ends its tokens at once. A token cannot be exchanged for another token. Signing keys rotate by themselves every 30 days (lazy, on the next signing); a retired key stays published 25 hours so live tokens still verify, then is deleted. `/.well-known/jwks.json` publishes the public keys (empty while API keys are off); private keys are stored encrypted with the site secret. Admin: API builder page, Access tokens and signing keys (list, Rotate now). One-time tokens: `POST /api/auth/one-time-token` (purpose, optional payload up to 1 KB, `expires_in` up to 3600, default 300) returns an `egot_` token once; `POST /api/auth/one-time-token/verify` uses it up and answers `{valid, purpose, subject, payload}` (404 when unknown, wrong purpose, used or expired). Both need a staff-owned key; API purposes are stored as `app:<purpose>` so they never collide with a site purpose; only a hash is stored; claiming is one atomic update, so two simultaneous uses cannot both win. New audit actions `api-token.issued`, `one-time-token.issued`, `one-time-token.used`, `signing-key.rotated`. The tables `eg_signing_keys` and `eg_one_time_tokens` are created the first time they are used (no migration). Admin panel text is English only. Code: `src/features/apiKeys/tokens/`, `src/features/apiKeys/core.ts` (`isAccessTokenShape`), `service.ts` (`verifyAccessToken` dep), `src/localapi/engine.ts`, `src/app/(engage)/api/auth/`, `src/app/.well-known/jwks.json/route.ts`, `tests/int/api-tokens.int.spec.ts`.

**Where to find it:** /admin/security/api-keys (needs API keys on in /admin/settings/security); token endpoint /api/auth/token

<a id="sec-022"></a>
#### SEC-022 · 23h Session location and self-service delete (built 16 Nov 2026, part)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**23h Session location and self-service delete (built 16 Nov 2026, part).** A new session's device label now ends with "(near Germany)" style wording from the Cloudflare country header (nothing for a missing, unknown or Tor code), shown as approximate in the sessions list. Password, emailed link or code, and passkey sign-ins record it. No migration (added to the label). Self-service delete already existed: the customer asks on `/account/privacy`, confirms by email, an admin reviews, then `src/features/privacy/erase.ts` runs. English only. Code: `withApproxPlace` in `src/features/security/userSessions.ts`, `src/localapi/rest.ts` (`sessionClient`), `src/features/accounts/session.ts`, `passkeysWiring.ts`, `passwordlessWiring.ts`, `tests/int/session-place.int.spec.ts`.

**Where to find it:** /admin/security/sessions (Signed-in devices, approximate location); customer delete request at /account/privacy

<a id="sec-023"></a>
#### SEC-023 · 23l Who can sign in with what (built 16 Nov 2026, part)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**23l Who can sign in with what (built 16 Nov 2026, part).** The Authentication screen has a matrix: for the admin sign-in (staff) and the account sign-in (members and customers) the owner allows or blocks magic link, email code, passkeys and each social provider. Everything is allowed until blocked. A blocked method disappears from that form and the server refuses it (social start returns 404, emailed link and code and passkey endpoints return 403; passkeys are refused only when blocked for both places because the endpoints do not know the place). Password cannot be blocked so a site can never lock itself out. Two-step after a social sign-in already existed. Stored as one JSON row in `eg_kv`, no migration. English only. Code: `src/features/security/authMatrix.ts`, `authMethodActions.ts` (`setMethodAreaAction`), `src/admin/views/AuthMethodToggle.tsx` (`AreaToggle`), `AuthenticationView.tsx`, `socialLogin/settings.ts` (`blocked`), `accounts/passwordlessWiring.ts`, `passwordlessHttp.ts`, `passkeysHttp.ts`, `tests/int/auth-matrix.int.spec.ts`.

**Task 43 Forms: forward submissions and get form data out (built 16 Nov 2026).** 43a: notification rules in the form editor now take cc (visible), bcc (hidden, one message per address) and a reply-to-the-visitor switch, next to the existing Only when condition for routing by an answer (`sendSubmissionEmails` in `src/features/forms/notify.ts`). A Forward button on each entry in the form's Submissions tab (`ForwardEntry.tsx`, `/api/admin-form-submission-forward`) emails one entry to typed addresses with a note and optional cc and bcc via the connected email provider (`forwardSubmission`); files are sent as signed links that expire after 7 days (`fileLinks.ts`, public `/api/form-file-link`, needs ENGAGE_SECRET); the forward is appended to the entry's notification status (who, when, to) and written to the activity log as an export; with no email provider the screen says none is connected. Bcc and cc are done as separate or extra recipients, not provider headers, so no provider adapter changed. 43b: `GET /api/forms/{id}` (field names, labels, types, options) and `GET /api/forms/{id}/submissions` (page, limit up to 200, since, until, status, format=csv; oldest first; spam, IP, browser, notes and assignee left out; files as signed links) with an API key holding forms:read and form-submissions:read, the key owner also needing read access to all entries, per-key rate limit (`dataApi.ts`). Webhooks gained: all answers or chosen fields, include meta (page address, consent record, status), an optional shared secret header beside the HMAC signature, files as signed links instead of storage keys, a Send test button (event `form.test`), a delivery log per form with status code and error, Re-send of one delivery (`/api/admin-form-webhooks`, `FormWebhookTools.tsx`); retries with backoff already existed. Recipes for Zapier, Make and the API are in `docs/form-data-recipes.md`, also served by the Recipes link in the delivery log. Tests: `tests/int/form-forwarding-data-api.int.spec.ts`. Leftovers: the privacy-erase and field-level redaction rules do not exist for entries yet, so the API returns what is stored; a separate per-field routing table beyond rules with one condition each is not built. Live check: Task 14 form forwarding and data API.

**Where to find it:** /admin/authentication (matrix: magic link, email code, passkeys, each social provider, for admin and account sign-in)

<a id="sec-024"></a>
#### SEC-024 · 29a Folders as records (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**29a Folders as records (built 16 Nov 2026).** A folder is now a record in `eg_media_folders` (made empty with New folder, or filled in the first time the tree is opened for folders that already hold files, parents included). Files keep their folder as a text path, so file addresses and queries are unchanged. Each folder has colour (dot in the tree), description (shown under the tree), who may use it (roles and companies from Task 10, nearest limited folder decides, admins always pass, only admins change it), default alt text start and default licence for new files (nearest folder that sets them wins), and visibility (the 29f private rule, shared with Private folders). Rename, move and delete change the paths on files and on the records in one action; a record already at the new path wins. Limited folders and their files are hidden from the tree, the gallery and the folder list for people outside the rule, and uploads or moves into them are refused with 403. Left out: a folder optimisation preset (the optimiser settings are site wide and the upload engine takes no per file override), and the rule only guards the admin side (staff); public file addresses stay governed by visibility (29f) and company gates. Code: `src/features/media/folderRecords.ts`, `folderRecordsStore.ts`, `src/views/media/MediaFolderSettings.tsx`, `MediaFolderTree.tsx`, `/api/admin-media-folders` (create, update, rename, move, delete), `admin-media-upload`, `admin-media-move`, migration `20270316_420000_media_folder_records` (adds `allowed_companies`), `tests/int/media-folder-records.int.spec.ts`.

**Where to find it:** /admin/asset-manager (folder tree: colour, description, access, alt text, licence); switch on under Site settings > Features

<a id="sec-025"></a>
#### SEC-025 · 23a Verify auth behaviours (checked 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**23a Verify auth behaviours (checked 16 Nov 2026).** Confirmed in code: admin reset of a user's 2FA (`twoFactorActions.ts`, audit `two-factor.reset`); revoke one session (`userSessionService.ts`, audit `session.revoked`); wrong second-step codes count toward the account lockout; magic link and email code entry cap attempts (`MAX_CODE_ATTEMPTS`); exactly 10 distinct backup codes, stored only as hashes (test); Users list uses the generic list view with filters and bulk selection. Delete own account is the privacy erase request flow today (self-service is 23h). Gaps became 23a1 and 23a2. Tests: `tests/int/auth-verify-23a.int.spec.ts`.

**Where to find it:** No UI (backend only): tests/int/auth-verify-23a.int.spec.ts; admin 2FA reset is on the user screen at /admin/other/users

<a id="sec-026"></a>
#### SEC-026 · 23c new sign-ups and active sessions (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**23c new sign-ups and active sessions (built 16 Nov 2026).** The dashboard sign-in section shows new accounts in the last 30 days and sessions not yet expired. Code: `loadAccountCounts` in `src/features/security/authStats.ts`, `src/views/dashboard/Dashboard.tsx`, `tests/int/auth-account-counts.int.spec.ts`. No migration.

**Where to find it:** /admin (dashboard), sign-in section: new accounts in the last 30 days and active sessions

<a id="sec-027"></a>
#### SEC-027 · 23b switches on the Authentication overview (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**23b switches on the Authentication overview (built 16 Nov 2026).** Magic link, email code, passkeys, email verification and each social provider (once its credentials are complete) now have an On/Off switch on `/authentication`. Admin only, refused while impersonating, written to the audit log as a settings update. A method that is off disappears from the sign-in form and is refused by the server as before. English only. Code: `src/features/security/authMethods.ts` (`togglePatch`), `authMethodActions.ts`, `src/admin/views/AuthMethodToggle.tsx`, `tests/int/auth-methods.int.spec.ts`. No migration.

**Where to find it:** /admin/authentication: On/Off switches for magic link, email code, passkeys, email verification and each social provider

<a id="sec-028"></a>
#### SEC-028 · 24h Disposable email blocking (built 16 Nov 2026, member sign-up)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**24h Disposable email blocking (built 16 Nov 2026, member sign-up).** Members settings, Registration: switch on Refuse sign-ups from throwaway email services (off by default). A built-in list of about 65 well-known services (including subdomains) is refused with a clear message at member sign-up. Typo suggestions for common domains exist as a helper (`suggestEmail`) but are not shown anywhere yet. Code: `src/features/security/emailCheck.ts`, `src/features/members/signup.ts`, `MemberSettings.ts`, migration `20270316_310000_disposable_email`, `tests/int/email-check.int.spec.ts`.

**Where to find it:** /admin/settings/commerce > Member settings > Registration: Refuse sign-ups from throwaway email services

<a id="sec-029"></a>
#### SEC-029 · 24a Challenge on sign-in, register and forgot password (built 16 Nov 2026, member screens)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**24a Challenge on sign-in, register and forgot password (built 16 Nov 2026, member screens).** Form settings, Spam protection: switch on the challenge (Turnstile or reCAPTCHA, with its keys) and Also require the challenge on sign-in, create account and forgot password. The widget appears inside those three forms, the token is checked on the server, a missing or wrong token is refused with a clear message, and it fails open when the keys are missing or the provider cannot be reached so a site is never locked out. Always on when enabled; modes after N failures, admin sign-in, magic link and email code request, reset and code entry are left. English only. Code: `src/features/security/{authCaptcha.ts,AuthCaptcha.tsx,AuthCaptchaField.tsx}`, `accounts/actions.ts`, `AuthForms.tsx`, `AuthScreens.tsx`, setting `spam.protectSignIn`, migration `20270316_360000_auth_captcha`, `tests/int/auth-captcha.int.spec.ts`. Not run against live Cloudflare or Google keys.

**Where to find it:** /admin/settings/content > Form settings > Spam protection: challenge on member sign-in, create account and forgot password

<a id="sec-030"></a>
#### SEC-030 · 18e leftovers built (16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**18e leftovers built (16 Nov 2026).** (1) The user record now keeps `lastLoginMethod` and `lastLoginAt` (password, magic-link, email-code, passkey, or a social provider id), written when a session is minted, carried through the two-step code; impersonation is not recorded. Migration `20270317_130000_last_login_method` adds two nullable columns on `eg_users`. (2) The Last used badge now also shows for magic link, email code and passkey buttons, and on the admin sign-in screen. (3) The account-linking rule is written above `resolveSignIn` in `src/features/socialLogin/service.ts` (link only when the provider email and the account email are both verified and match; staff never auto-link; a signed-in person may link; unlink never removes the last way in). (4) Unlinking the last provider is now also allowed when the account has a passkey or an emailed sign-in is switched on (`otherMethods.ts`). Tests: `auth-slice-3`, `last-used-method`, `social-login` specs. The last login method is stored but not yet shown on the admin user screen.

**Where to find it:** Public /account/member-sign-in and admin sign-in screen: Last used badge; the last method is not shown on the admin user screen

<a id="sec-031"></a>
#### SEC-031 · 23e Last used badge (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**23e Last used badge (built 16 Nov 2026).** The member sign-in screen remembers, in a plain cookie `eg_last_method` (one method name, one year), whether this browser last used the password form or a social provider, and shows a small "Last used" badge beside it next time (English only; blocked cookies mean no badge). Code: `src/features/accounts/lastUsed.ts`, `components/LastUsedBadge.tsx`, `AuthScreens.tsx`, `tests/int/last-used-method.int.spec.ts`. No migration.

**Where to find it:** Public /account/member-sign-in: Last used badge beside the method last used in this browser

<a id="sec-032"></a>
#### SEC-032 · 23c Dashboard sign-in cards (built 16 Nov 2026, part)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**23c Dashboard sign-in cards (built 16 Nov 2026, part).** On the admin dashboard, admins see Failed sign-ins (a 30 day bar chart) and Sign-in methods used (password, social, email link or code, passkey) read from the audit log, shown only while Security is on. English only. Code: `src/features/security/authStats.ts`, `src/views/dashboard/Dashboard.tsx`, `tests/int/auth-stats.int.spec.ts`. No migration.

**Where to find it:** /admin (dashboard): Failed sign-ins (30 day chart) and Sign-in methods used cards

<a id="sec-033"></a>
#### SEC-033 · 23b Authentication overview (built 16 Nov 2026, read only)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**23b Authentication overview (built 16 Nov 2026, read only).** Settings > Security has an Authentication overview link (`/authentication`, admin only): one table with every method (password, email verification, magic link, email code, passkeys, two-step, and each social provider), its status (On, Off, Needs setup with the missing credentials named) and an Open link to the screen that owns the setting. Nothing was removed. English only. Code: `src/features/security/authMethods.ts`, `src/admin/views/AuthenticationView.tsx`, `adminViewRegistry.ts`, `settingsPages.ts`, `tests/int/auth-methods.int.spec.ts`. No migration.

**Where to find it:** /admin/authentication (read only; linked from Settings > Security as Authentication overview)

<a id="sec-034"></a>
#### SEC-034 · Bot challenge on the PayPal buy step (12d leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Bot challenge on the PayPal buy step (12d leftover, built 17 Nov 2026).** The card payment (`/payments/stripe/initiate`) and bank transfer, cheque and cash orders already asked the Turnstile or reCAPTCHA challenge (Task 19a places `cardCheckout` and `offlineOrder`); PayPal did not. `/api/shop-paypal-create` now checks the same `cardCheckout` place (renamed Checkout: card and PayPal payment, mode kept) before reading the cart, so one setting covers both. `PayPalButton` sends the challenge token from the checkout page's widget and the widget renews after each try. Tests in `tests/int/paypal-create-captcha.int.spec.ts`.

**Where to find it:** /admin/settings/content > Form settings > Spam protection, Checkout: card payment and offline orders; PayPal buy step uses the same place

<a id="sec-035"></a>
#### SEC-035 · Customer and member sign-in URL (19l, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Customer and member sign-in URL (19l, built 17 Nov 2026).** Settings > Security has Customer sign-in URL, and Members settings has Member sign-in URL (one segment, lowercase letters, digits and hyphens, 3 to 40 characters; empty keeps `/account/sign-in` and `/account/member-sign-in`). The routes stay at the default paths; the middleware serves a custom path by rewrite (including `/link` for emailed links), redirects a page view of the old path to the new one (form posts and server actions on the old path are still served), sends handler redirects straight to the new path, and marks the custom path noindex. Refused: the admin URL or anything under it, words the site uses (including `account` and `admin`), and the same path for both places. A bad saved value is skipped, never lost. Recovery: `ENGAGE_CUSTOMER_SIGN_IN_PATH` and `ENGAGE_MEMBER_SIGN_IN_PATH` override the fields. Code: `src/features/security/signInPath.ts`, `signInPathValidate.ts`, `src/middleware.ts`, `src/globals/SecuritySettings.ts`, migration `20270317_280000_sign_in_paths` (the member path is a column on `eg_member_settings` because `eg_security_settings` is at the 100 column limit), `tests/int/sign-in-custom-path.int.spec.ts`. Saving a custom path is refused when a top-level page already uses that slug. A locale-prefixed old path (`/fr/account/sign-in`) is not redirected on purpose: the account area never takes a language prefix (see `isPortalPath`), so those addresses were never valid. Not covered: creating a page with the slug of a custom sign-in path afterwards (the sign-in wins).

**Where to find it:** /admin/settings/security (Customer sign-in URL) and /admin/settings/commerce > Member settings (Member sign-in URL)

<a id="sec-036"></a>
#### SEC-036 · Audit drain filter and redaction (19i, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Audit drain filter and redaction (19i, built 17 Nov 2026).** Each webhook subscribed to Activity log entry can now list the actions it wants (one per line; a name ending in a dot such as `user.` matches the whole family; empty means all) and tick fields to leave out of the payload (`actorEmail`, `ip`, `documentId`, `detail`; they are sent as empty strings so the shape stays the same). Settings are in a new JSON column `audit_options` on `eg_webhooks` (migration `20270317_270000_webhook_audit_options`, baseline regenerated), included in webhook export and import. The filter runs when the event is queued (`queueEvent`), redaction when the payload is built (`queueFor`), so a filtered-out entry never creates a log row. Code: `src/features/webhooks/core.ts` (`auditActionMatches`, `redactAuditData`, `parseAuditOptions`), `delivery.ts`, `store.ts`, editor in `components/WebhooksPanel.tsx`; tests in `tests/int/webhooks-core.int.spec.ts` and `webhooks-delivery.int.spec.ts`. Live check in the live-check section.

**Where to find it:** /admin/webhooks: a webhook subscribed to Activity log entry, with the actions it wants and redaction

<a id="sec-037"></a>
#### SEC-037 · Customer and member sign-in URL (19l, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Customer and member sign-in URL (19l, built 17 Nov 2026).** Settings > Security has Customer sign-in URL, and Members settings has Member sign-in URL (one segment, lowercase letters, digits and hyphens, 3 to 40 characters; empty keeps `/account/sign-in` and `/account/member-sign-in`). The routes stay at the default paths; the middleware serves a custom path by rewrite (including `/link` for emailed links), redirects a page view of the old path to the new one (form posts and server actions on the old path are still served), sends handler redirects straight to the new path, and marks the custom path noindex. Refused: the admin URL or anything under it, words the site uses (including `account` and `admin`), and the same path for both places. A bad saved value is skipped, never lost. Recovery: `ENGAGE_CUSTOMER_SIGN_IN_PATH` and `ENGAGE_MEMBER_SIGN_IN_PATH` override the fields. Code: `src/features/security/signInPath.ts`, `signInPathValidate.ts`, `src/middleware.ts`, `src/globals/SecuritySettings.ts`, migration `20270317_280000_sign_in_paths` (the member path is a column on `eg_member_settings` because `eg_security_settings` is at the 100 column limit), `tests/int/sign-in-custom-path.int.spec.ts`. Not done: locale-prefixed old paths (`/fr/account/sign-in`) do not redirect; a published page with the same slug as the custom path is hidden behind the sign-in.

**Where to find it:** /admin/settings/security (Customer sign-in URL) and /admin/settings/commerce > Member settings (Member sign-in URL)

<a id="sec-038"></a>
#### SEC-038 · Guided CSP builder (19j, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Guided CSP builder (19j, built 17 Nov 2026).** Settings > Security > Content-Security-Policy builder (`/admin/security/csp`, admin only). Mode off, report-only or enforce; per directive (default, script, style, image, font, connect, media, frame, worker, object, base, form action, frame ancestors) pick keywords, known hosts (Google Fonts, jsDelivr, GTM, Clarity, Meta Pixel, Stripe, Turnstile, reCAPTCHA, cdnjs, unpkg, chat widgets) or type a host, each added to the default policy or replacing it for that directive. Live preview, validation with the same rules as the free-text policy, and risk warnings. Report-only sends `Content-Security-Policy-Report-Only` while the normal policy keeps enforcing; enforce replaces the enforced policy. Both add `report-uri /api/csp-report`, a public endpoint (only while the builder is on, 16 KB body cap, rate limited, 300 distinct entries, browser-extension noise dropped) that fills the Violations table; Allow adds the reported host to the right directive and saves. The admin, the embed frame document and the shareable data page never get the builder's policy. The free-text policy stays and is merged first. Code: `src/features/security/cspBuilder.ts` (pure), `cspBuilderStore.ts`, `headers.ts` (third argument), `requestGuard.ts` (30 second cached read), `api/admin-csp`, `api/csp-report`, `components/CspBuilderPanel.tsx`, migration `20270318_100000_csp_builder` (`eg_csp_builder`, `eg_csp_reports`), `tests/int/csp-builder.int.spec.ts`. Live check is in Live checks.

**Where to find it:** /admin/security/csp (Content-Security-Policy builder: off, report-only or enforce, per directive)

<a id="sec-039"></a>
#### SEC-039 · Customer and member sign-in URL (19l, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Customer and member sign-in URL (19l, built 17 Nov 2026).** Settings > Security has Customer sign-in URL, and Members settings has Member sign-in URL (one segment, lowercase letters, digits and hyphens, 3 to 40 characters; empty keeps `/account/sign-in` and `/account/member-sign-in`). The routes stay at the default paths; the middleware serves a custom path by rewrite (including `/link` for emailed links), redirects a page view of the old path to the new one (form posts and server actions on the old path are still served), sends handler redirects straight to the new path, and marks the custom path noindex. Refused: the admin URL or anything under it, words the site uses (including `account` and `admin`), and the same path for both places. A bad saved value is skipped, never lost. Recovery: `ENGAGE_CUSTOMER_SIGN_IN_PATH` and `ENGAGE_MEMBER_SIGN_IN_PATH` override the fields. Code: `src/features/security/signInPath.ts`, `signInPathValidate.ts`, `src/middleware.ts`, `src/globals/SecuritySettings.ts`, migration `20270317_280000_sign_in_paths` (the member path is a column on `eg_member_settings` because `eg_security_settings` is at the 100 column limit), `tests/int/sign-in-custom-path.int.spec.ts`. Saving a custom path is refused when a top-level page already uses that slug. A locale-prefixed old path (`/fr/account/sign-in`) is not redirected on purpose: the account area never takes a language prefix (see `isPortalPath`), so those addresses were never valid. A top-level page cannot be saved with the slug of a custom sign-in path either.

**Where to find it:** /admin/settings/security (Customer sign-in URL) and /admin/settings/commerce > Member settings (Member sign-in URL)

<a id="sec-040"></a>
#### SEC-040 · Last sign-in on the admin user screen (18e leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Last sign-in on the admin user screen (18e leftover, built 17 Nov 2026).** The admin edit screen for a user shows a Last sign-in card with the method (password, magic link, passkey, social and so on) and the time (UTC), from the `lastLoginMethod` and `lastLoginAt` columns set at every sign-in. Accounts that have not signed in since those columns were added show a plain notice. Thirteen languages. Code: `src/admin/views/EditView.tsx` (`lastLoginCard`), keys `lastLogin.*`. No migration.

Task 15a (part 2): the state harness now covers badges, chips (outline badges), menu items (resting, hover, focus, current), table rows (hover, selected) and switches (track 3:1 off and on) in light and dark, plus size checks for menu items, badges and switches at 375 and 1280 px. Specs: `tests/int/state-contrast.int.spec.ts`, `tests/int/size-checks.int.spec.ts`. No CSS change was needed. Left: other Shine components, public block CSS, 15c one-click apply.

**Where to find it:** /admin/other/users, open a user > Last sign-in card (method and time, UTC)

<a id="sec-041"></a>
#### SEC-041 · IP and country blocking leftovers (19c, 19d, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**IP and country blocking leftovers (19c, 19d, built 17 Nov 2026).** The Security audit page shows a Block this IP button beside every address (confirm, adds to the block list, your own address refused). IP lists > Import a list takes a text or CSV file or an https web address (up to 1 MB, SSRF-safe download shared with media import, up to 2000 entries, bad lines reported). Admin bypass: an admin turns it on in IP lists and that browser gets a signed 30 day cookie (`eg_ip_bypass`, HMAC with ENGAGE_SECRET) that skips both IP and country rules in the middleware. Custom block message (plain text, 300 characters, stored as a `message` row). Country picker with English names and search (`Intl.DisplayNames`). Code: `ipBypass.ts`, `countryNames.ts`, `components/BlockIpButton.tsx`, `IpRulesPanel.tsx`, `/api/admin-ip-rules` (actions `import`, `message`, `bypass`), `requestGuard.ts`, `tests/int/ip-rules.int.spec.ts`.

**Where to find it:** /admin/security/audit (Block this IP button beside each address) and /admin/security/ip-lists (Import a list)

<a id="sec-042"></a>
#### SEC-042 · Audit log drain (19i, built 17 Nov 2026, first slice)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Audit log drain (19i, built 17 Nov 2026, first slice).** Webhooks can subscribe to a new event, Activity log entry (`audit.recorded`). Every ordinary audit entry (sign-ins, setting and user changes, bans, exports and so on) is also sent, signed and retried like any webhook, with only action, actor email, collection, document id, address, detail and time. The noisy request-level entries (blocked probes and addresses, rate limits, API key use) and the webhook system's own entries are left out so the drain cannot loop. Labels in all thirteen languages. Code: `src/features/security/auditLog.ts` (`recordAuditEvent`), `src/features/webhooks/events.ts`.

**Where to find it:** /admin/webhooks, event Activity log entry (audit.recorded); no separate screen

<a id="sec-043"></a>
#### SEC-043 · Per-route rate limit rules (19b, built 17 Nov 2026, first slice)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Per-route rate limit rules (19b, built 17 Nov 2026, first slice).** Settings > Security > Rate limit rules (admin only): a path prefix, a method (or any), a limit and a window (10 s to 24 h), with an on/off switch and a note. Requests are counted per address in D1 (`hitShared`) and the most specific path wins; over the limit gets a 429 with Retry-After and an audit entry. Rules reach all servers within 30 s; `SECURITY_RATE_RULES_OFF=1` switches them off. Code: `src/features/security/{routeRules,routeRulesStore}.ts`, `requestGuard.ts`, `/api/admin-rate-rules`, `RateRulesPanel.tsx`, `RateRulesView.tsx`, migration `20270317_260000_rate_rules` (table `eg_rate_rules`), test `tests/int/rate-rules.int.spec.ts`. Live check: "Live check rate limit rules (19b)".

**Where to find it:** /admin/security/rate-rules (Rate limit rules: path prefix, method, limit, window, on/off)

<a id="sec-044"></a>
#### SEC-044 · Bot detection (19k and 21c, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Bot detection (19k and 21c, built 17 Nov 2026).** Form settings > Spam protection > Bot detection: Off, Ask for the challenge, or Ask for the challenge and refuse the worst, with a minimum score (default 30). Reads the Cloudflare bot score from the `cf-bot-score` header or `request.cf.botManagement.score`; verified bots are never touched; no score from the plan means no change. Challenge mode makes sign-in, create account and forgot password show and require the CAPTCHA even when Protect sign-in is off (needs the keys); block mode also refuses those and quietly discards form submissions from low scores. Honeypot, fill time and probe-path blocking are unchanged. Code: `src/features/security/botSignals.ts`, `authCaptcha.ts`, `forms/submit.ts`, migration `20270317_260000_bot_detection`, `tests/int/bot-detection.int.spec.ts`. Left: see 19k leftovers.

**Where to find it:** /admin/settings/content > Form settings > Spam protection > Bot detection (Off, Ask for the challenge, Refuse; minimum score)

<a id="sec-045"></a>
#### SEC-045 · Sign-in alerts (19g, built 17 Nov 2026, first slice)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Sign-in alerts (19g, built 17 Nov 2026, first slice).** Each sign-in records the device (browser and system) and country in `eg_login_seen`; a sign-in from a new country or new device emails the account owner. An account's first recorded sign-in is never alerted, so enabling it does not mail everyone. Sink pattern: `notifySignIn` in `src/localapi/auth.ts` `finishLogin`, handler registered in `src/localapi/engine.ts`. Skips impersonation and re-authentication checks. Code: `src/features/security/{loginAlert,loginAlertStore}.ts`, migration `20270317_250000_login_seen`, test `tests/int/login-alert.int.spec.ts`. Live check: "Live check sign-in alerts (19g)".

**Where to find it:** No UI (backend only): src/features/security/loginAlert.ts (emails on a new device or country; LOGIN_ALERTS_OFF=1 turns it off)

<a id="sec-046"></a>
#### SEC-046 · Bulk user actions (19f, built 17 Nov 2026, first slice)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Bulk user actions (19f, built 17 Nov 2026, first slice).** Users list (admin only) shows a bulk bar over selectable rows: ban (reason, optional days), unban, sign out everywhere, change role to editor or viewer, each with a confirm step and per-row results. Staff and member accounts only: shop customers, admins (except unban) and the person running it are refused per row. Max 100 per run. Code: `src/features/security/{userBulk,userBulkStore}.ts`, `/api/admin-user-bulk`, `src/admin/views/UsersBulkBar.tsx`, audit action `user.bulk`, test `tests/int/user-bulk.int.spec.ts`. Live check: Task 14 line "Live check bulk user actions (19f)". The Users list also has an All and Banned filter (`?status=banned`, in `src/admin/views/ListView.tsx`).

**Where to find it:** /admin/other/users (Users list): select rows for the bulk bar (ban, unban, sign out everywhere, change role)

<a id="sec-047"></a>
#### SEC-047 · Ban and unban users (19e, built 17 Nov 2026, first slice)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Ban and unban users (19e, built 17 Nov 2026, first slice).** Settings > Security > Banned accounts (admin only): ban an account by email with an internal reason and optional days; it is signed out at once (every session row is deleted) and cannot sign in by any method, and sees only "This account cannot sign in." with no reason. The ban rides on the existing sign-in lock: `lock_until` is the end date (or 9999 for permanent) and `login_attempts` holds a marker (100000) no automatic lockout can reach, so an expired ban lifts itself and the sign-in code can tell a ban from a lockout. Cannot ban yourself. Audit entries `user.banned` and `user.unbanned`. Code: `src/features/security/{userBans,userBansStore}.ts`, `checkLoginPermission` in `src/localapi/auth.ts`, `/api/admin-user-bans`, `UserBansView`, migration `20270317_240000_user_bans` (table `eg_user_bans`), `tests/int/user-bans.int.spec.ts`.

**Where to find it:** /admin/security/bans (Banned accounts)

<a id="sec-048"></a>
#### SEC-048 · Country blocking (19d, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Country blocking (19d, built 17 Nov 2026).** In IP lists, Countries: Off, Block these countries, or Only allow these countries, from two letter codes (XX means an unknown country, which includes missing and T1 headers). Uses Cloudflare's `cf-ipcountry` header for the whole site (pages, admin, sign-in, checkout, API); blocked visitors get a plain 403 message; addresses on the IP allow list skip it; the saving admin cannot block their own country. Stored as rows in `eg_ip_rules` (kinds `country-allow` and `country-block`), no new table. Code: `ipRules.ts` (`decideCountry`), `requestGuard.ts`, `/api/admin-ip-rules` (action `countries`), `tests/int/ip-rules.int.spec.ts`.

**Where to find it:** /admin/security/ip-lists > Countries (Off, Block these countries, Only allow these countries)

<a id="sec-049"></a>
#### SEC-049 · IP allow and block lists (19c, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**IP allow and block lists (19c, built 17 Nov 2026).** Settings > Security > IP lists (admin only): paste addresses or CIDR ranges (IPv4 and IPv6) into the Block or Allow list with a private reason and an optional expiry, remove entries, download a CSV. The middleware answers a plain 403 for a blocked address before any page loads; the allow list wins; an unreadable address is never blocked; the saving admin cannot block their own address; SECURITY_IP_RULES_OFF=1 in the environment switches the lists off. Changes reach every server within 30 seconds (cached read). Audit entries `ip.rule` and `ip.blocked`. Code: `src/features/security/{ipRules,ipRulesStore}.ts`, `requestGuard.ts`, `/api/admin-ip-rules`, `IpRulesView`, migration `20270317_230000_ip_rules` (table `eg_ip_rules`), `tests/int/ip-rules.int.spec.ts`.

**Where to find it:** /admin/security/ip-lists (Block or Allow list, IPv4 and IPv6 ranges, CSV download)

<a id="sec-050"></a>
#### SEC-050 · 19a CAPTCHA modes (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**19a CAPTCHA modes (built 17 Nov 2026).** Form settings > Spam protection has a mode for each place: Member sign-in, Create account, Forgot password (request and new password), Magic link and email code request, Email code entry, Comments, Chat and live chat, Product reviews, Back-in-stock sign-up, Event RSVP, and bank transfer, cheque and cash orders. Modes: Same as before, Off, Always, or Only after repeated failures from the same address (threshold and window are settings; places with a failed step count failures, the others count tries). Needs the keys; no keys means nothing is asked. The widget appears in the form by itself (`/api/captcha-config`, `PlaceCaptcha`) and is replaced after each submit; a blocked script shows a message. Refused attempts are logged as `captcha.failed` in the audit log. The Cloudflare bot score (19k) now applies to every place: challenge mode asks, block mode refuses. Code: `src/features/security/{captchaPlaces,authCaptcha,PlaceCaptcha,rsvpCaptcha}.ts(x)`, `accounts/actions.ts`, review, back-in-stock, offline order, comment and chat routes, migration `20270317_270000_captcha_modes`, `tests/int/captcha-modes.int.spec.ts`. Not run against live keys.

**Where to find it:** /admin/settings/content > Form settings > Spam protection (a mode for each place: sign-in, create account, comments, reviews, checkout)

<a id="sec-051"></a>
#### SEC-051 · 19a and 19k follow-ups (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**19a and 19k follow-ups (built 17 Nov 2026).** (1) Admin sign-in has its own place, Admin sign-in, in the same modes; the admin login form draws the widget and sends the token with the password (`rest.ts` `handleLogin`, `LoginView.tsx`). (2) The card checkout has a place, Checkout: card payment; the token travels with the payment start request, and only the request is checked, never an order or payment record. (3) Accessible alternative: next to the widget a button, Can't use the security check? Answer a question instead, shows a plain question ("What is 7 plus 4?"); it also appears by itself when the widget cannot load. The answer is held in a signed token (ENGAGE_SECRET, 15 minutes); no secret means no alternative (`captchaFallback.ts`). (4) Flagged visitors: Authentication overview shows how many visitors the bot score flagged in the last 7 days, asked or refused, by place; one audit line (`bot.flagged`) per address and hour. (5) Per-form override: Forms > Spam > Bot detection (Use site setting, Off, Ask for the challenge, Ask and refuse the worst). Migration `20270317_280000_captcha_followups`, `tests/int/captcha-modes.int.spec.ts`. Not run against live keys.

**Where to find it:** /admin/settings/content, Form settings > Spam protection (place modes, incl. Admin sign-in); flagged counts on /admin/authentication; per form: /admin/content/forms > Spam > Bot detection

<a id="sec-052"></a>
#### SEC-052 · 19k Cloudflare signal rules (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**19k Cloudflare signal rules (built 17 Nov 2026).** Form settings > Spam protection > Bot detection (when on) has two more lists. Bot fingerprints: JA3 or JA4 hashes, one per line, that always count as a bot whatever the score (read from `cf-ja3-hash` and `cf-ja4`, or the Bot Management data). Allowed verified bot categories: empty lets every verified bot through as before; with categories listed, only verified bots in those categories pass and any other verified bot (an AI crawler, say) is treated like a bot (read from `cf-verified-bot-category` or `cf.verifiedBotCategory`). Same modes apply (ask for the challenge, or refuse), on every place and on forms. No signal from the plan means no change. Code: `src/features/security/botSignals.ts` (`BotRules`, `parseList`), `authCaptcha.ts`, `forms/submit.ts`, migration `20270318_110000_bot_rules`, `tests/int/bot-detection.int.spec.ts`. Not run against live Cloudflare headers.

**Where to find it:** /admin/settings/content, Form settings > Spam protection > Bot detection (Bot fingerprints and Allowed verified bot categories lists)

<a id="sec-053"></a>
#### SEC-053 · Admin two-step on by default and 30-day sign-ins (21 Nov 2026)

_Date: 21 Nov 2026_

**Admin two-step on by default and 30-day sign-ins (21 Nov 2026).** `requireTwoFactorForAdmins` now defaults on and covers administrators even when the Security section is off (`isCovered` in `twoFactorEnforcement.ts`, gate in `localapi/rest.ts`); an unenrolled admin is sent to the setup screen, the sole admin's API is never refused, and `ENGAGE_DISABLE_2FA_ENFORCEMENT` still works. Migration `20270320_100000_admin_two_step_and_30_day_sessions` turns it on for existing sites with a 7 day grace if none was set, and moves the old 720 minute default to 43200. Sessions are server-side rows (revocable from the sessions list) and last a fixed 30 days from sign-in: `TOKEN_EXPIRATION_SECONDS` is 30 days and a refresh never extends past that cap. Release installs get both through the migration. Tests: `two-factor`, `auth-slice-3`, `localapi-auth`, `user-sessions`, `fresh-baseline-parity`.

**Where to find it:** /admin/settings/security, two-step sign-in for admins (Require two-step sign-in or a passkey for the admin); 30-day sessions listed at /admin/security/sessions

<a id="sec-054"></a>
#### SEC-054 · Step-up confirmation for adding administrators (21 Nov 2026)

_Date: 21 Nov 2026_

**Step-up confirmation for adding administrators (21 Nov 2026).** Giving an account the admin role (create or update) now needs a password or authenticator code entered again in the last ten minutes: the screen `/admin/security/confirm` (Security > Confirm it is you) sets a signed httpOnly cookie (`src/features/security/stepUp.ts`, `confirmIdentityAction`), and the Users `beforeChange` hook `requireStepUpForAdminGrant` refuses with 403 and the screen's address otherwise. Not asked: the first admin, internal calls with no signed-in user. Changing your own password (current password) and turning two-step off or regenerating backup codes (password or code) already re-checked. The old 720 minute session setting moves to 30 days in the earlier migration; other values are kept. Tests: `step-up`.

**Where to find it:** /admin/security/confirm (Confirm it is you), shown when adding an admin role on the Users screen at /admin/other/users

<a id="sec-055"></a>
#### SEC-055 · Task 38 enterprise sign-in and AI agent access, closed (1 Dec 2026)

_Date: 1 Dec 2026 · Original group: Task 38 (was Task 20)_

**Closed 1 Dec 2026.** SAML, SCIM, OAuth, device authorisation and the MCP endpoint are built (see SEC-008 and the 20a to 20d lines above). The remaining leftovers were extras with no pending need, so they moved to Future ideas in `docs/remaining-work.md` instead of staying open: group role mapping, single sign-on enforcement for every sign-in method, provider sign-out, SAML signing and IdP-initiated sign-in, SCIM bulk and site-wide, a provisioning log, the preview OAuth proxy, token exchange, agent money caps and rates, MCP resources and prompts. No live check needed.

<a id="sec-056"></a>
#### SEC-056 · CSP script nonces and Reporting API (built 1 Dec 2026)

_Date: 1 Dec 2026_

**CSP script nonces and Reporting API (1 Dec 2026).** The CSP builder has a nonce box: each response gets a fresh nonce used in `script-src` in place of `'unsafe-inline'`, forwarded as the `x-nonce` request header and read by `SpeedHead` and `ABTracker` (`src/features/security/nonce.ts`). Reports also go through the Reporting API (`report-to` and a `Reporting-Endpoints` header) next to `report-uri`. Code: `cspBuilder.ts` (`makeNonce`, `applyNonce`, `builderHeaders`), `headers.ts`, `requestGuard.ts`, tests in `tests/int/csp-builder.int.spec.ts`. No migration. Live check is in Live checks. Task 37 closed: its other leftovers are parked in Future ideas.

**Where to find it:** /admin/settings/security, Content Security Policy builder (nonce box)

<a id="sec-057"></a>
#### SEC-057 · Task 57 sign-up by email domain (built 2 Dec 2026)

_Date: 2 Dec 2026_

**Sign-up by email domain (2 Dec 2026).** Scope decided: both staff and members, staff limited to non-admin roles. An admin lists domains with a role (`customer`, `viewer` or `editor`) at Admin, Settings, Security, Sign-up by email domain (table `eg_domain_signup`, migration `20270410_100000_domain_signup`). When a person confirms their email from the emailed link and the address is on a listed domain, they get that role (a customer rule can also add a free membership tier). Rules: the admin role and any other role are refused when saving and again when granting; nothing is granted before the address is confirmed; an account that already holds a staff role is never changed; free-mail domains such as gmail.com are refused unless the box is ticked on purpose (with a warning); subdomains match only when opted in and never look-alikes (`evilcompany.com`); the most specific rule wins. A rule can be set to hold for an admin: the request is written to the audit log and no role is given. Every grant, hold and rule change writes an audit entry (`domain-signup.granted`, `domain-signup.held`, `domain-signup.rule`). Code: `src/features/domainSignup/`, hook in `completeVerification`, API `/api/admin-domain-signup` (admin only, same-origin check). Tests: `tests/int/domain-signup.int.spec.ts`. Leftovers: held grants have no approve button yet (an admin sets the role by hand); company-portal join by domain is not built (organisation SSO already covers verified domains).

**Where to find it:** /admin/security/domain-signup

<a id="sec-058"></a>
#### SEC-058 · Task 1 whole-app security audit (closed 7 Dec 2026)

_Date: 7 Dec 2026_

**Whole-app security audit (5 to 7 Dec 2026, six rounds).** Dependencies: `npm audit --package-lock-only --omit=dev` shows 8 findings, all in build tooling (`@opennextjs/cloudflare` > `@opennextjs/aws` chain, Windows-only `cross-spawn`), none in the Worker bundle; bump `@opennextjs/cloudflare` when a release carries the fixes (the pnpm patch must be re-made). No committed secrets. `/api/visibility-state` and `/api/auth-options` only return the signed-in user's own role slugs, country, one `ordered` flag, and public button labels. Live unauthenticated pass on gracengatsby.com: about 150 admin routes answer 401, 403 or 404, no reflected script, no open redirect, the sign-in limiter answers 429 from the tenth wrong try. Manual review by Haiku agents (access control, auth, uploads, SSRF, webhooks, backups, XSS, SQL, payments, email, imports), each finding re-read by the main session; it stood in for the Claude Red scan, which needs the `Workflow` tool.

Fixed: internal routes refuse everything when `INTERNAL_ROUTE_KEY` is unset; `locked-documents` limited to staff roles; SCIM needs `ENGAGE_SECRET`; A/B tracker JSON escaped; random `START_ADMIN_PASSWORD` instead of the public `admin`; reset tokens stored as sha256; one-time code tries counted in one SQL statement; cross-site guard on every `/api/admin-*` write; default `Permissions-Policy`; media import and form webhooks resolve the host over DNS-over-HTTPS and refuse private answers; backups encrypt hashes, salts, secrets and tokens (`bk:v1:`) and skip private form and quote uploads; captcha text fallback hardened; form, checkout and payment rate limits counted in D1 (`hitShared`); per-recipient mail caps; affiliate-join no longer returns the private link; PBKDF2 raised to 600,000 rounds with rehash on sign-in; inbound webhook replay claimed by signature; `javascript:` links in rich text, open redirect in `content-unlock`, comment identity, admin domain list, Host-header email links, LIKE escaping, GraphQL limit, REST cookie flags, constant-time secret compares; Stripe fails closed on a missing or mismatched amount; Mandrill and SES freshness windows; `shipment-tracking` secret in a header only. Release signing built (Ed25519 `manifest.json.sig`, off until Matt turns it on). Strict nonce CSP ships as Report-Only by default (`DEFAULT_CSP_BUILDER`).

Cloudflare review of gracengatsby.com (read-only, plus minimum TLS raised from 1.0 to 1.2 by hand): TLS 1.3, Always Use HTTPS, HSTS from the app, SSL mode Full, managed free ruleset all fine. Accepted or left to Matt, each with its reason: no custom WAF or rate-limit rule, Bot Fight Mode off, DNSSEC off, SSL mode Full not Full strict, no Access policy on `/admin` (each could block real traffic, needs his choice); SPF, DKIM and DMARC parked in `docs/future-ideas.md`; the QJBD zone `jewishqld.com` (Jason's account) has Always Use HTTPS off, minimum TLS 1.0 and HSTS off, left alone because it serves a live site; Accepted 45l: `requestAddress` trusts `x-forwarded-for` only without `cf-connecting-ip` (never on Cloudflare), cart secret `!==` compare, passkey `sameSite()` with no `Origin`, inbound webhook body read before the 64 KB check, public `/api/pages` and `/api/access` show internal field names (trim later). Matt-only steps left as live checks: run the Claude Red scan locally, switch the CSP to Enforce, turn on release signing.

**Where to find it:** No UI (backend only): `src/middleware.ts`, `src/features/security/`, `src/features/backups/export/protect.ts`; CSP builder at /admin/settings/security

<a id="sec-063"></a>
#### SEC-063 · Access control and IDOR audit fixes (8 Dec 2026)

_Date: 8 Dec 2026_

**Access control and IDOR white-box audit, High and Medium fixed.** Report: `audit-2-access-control.md` in project files. Fixed: a customer can no longer write `emailVerifiedAt` or the verification token fields on their own account (they were open to `PATCH /api/users/<id>`, which unlocked other people's RSVPs and appointments); the generic REST sign-in now holds an unconfirmed customer back like the storefront form, also after the two-step code; changing the email address clears the confirmation and sends a new one; media folder limits now apply to search, zip, version download, rendition, replace, details and move-out (`src/features/media/folderGuard.ts`) and a folder rename or delete that would merge into a restricted folder is refused; SCIM no longer links an account that already exists; `assertDocAccess` refuses a user with no grant on the content collection (schedule, lock, co-edit, visibility, version delete, page tree); shop collections (coupons, gift cards, store credit, refunds, tax, shipping, reviews) need an all-documents grant, not an own-only one; bulk PATCH keeps the step-up check for granting admin; task board card comments only show for cards on the open board; form uploads need a readable submission; live chat writes need editor or admin; review actions respect own-only document access; calendar and SEO page need panel access; the content import follows redirects by hand and resolves every hop; Try it key revoke and the key list are limited to the caller unless admin. Organisation sign-in already refused unconfirmed accounts on main. Low findings fixed too: custom role matrices are staff only to read; where and sort on password hash, salt and session columns are refused; a cart's customer and purchasedAt cannot be set by a customer; bulk create checks the publish right of the target collection; outbound click stats are admin only; the custom element picker needs panel access; Asset manager status changes follow the allowed moves; the order bump no longer shows a protected product's headline; client address headers are trusted only off production (one helper in `features/security/rateLimit.ts`, also used by device, SCIM and accounts); forgot password and resend confirmation also count per address; the cart unsubscribe link asks for a confirm click; group password tries are throttled per group; a signed-in comment skips review only when the email is confirmed. Still open as Low or Info (accepted): Media list shows file names of private assets, media route gates fail open on a database fault, booking manage links never expire, tokens in chat query strings, a protected product can still be added to a cart by id (the cart write checks only the password gate).

**Where to find it:** No UI (backend only): `src/collections/Users.ts`, `src/localapi/rest.ts`, `src/features/media/folderGuard.ts`, `src/features/roles/docAccess.ts`, `src/features/scim/handler.ts`, `src/features/security/rateLimit.ts`
<a id="sec-062"></a>
#### SEC-062 · Cryptography and secrets audit fixes (7 Dec 2026)

_Date: 7 Dec 2026_

**White-box audit of cryptography and secrets (report: `engage/audit-5-crypto-secrets.md` in the project files; 0 Critical, 0 High, 6 Medium, 14 Low, 4 Info). The SEC-058 fixes were re-checked and hold.**

Fixed in code:
- **SES bounce webhook** (`/api/email-events/ses`): the SNS signature only proves the message came from AWS, and every AWS account shares the certificates, so anyone could post bounces for any address. The topic is now pinned: set `SES_SNS_TOPIC_ARN` to the topic's ARN or every post is refused. The certificate URL must also end in `.pem`.
- **Installer** (`installer/scripts/install.mjs`): a missing signature file only counts as unsigned on a plain 404 (any other download error stops the install); once `RELEASE_PUBLIC_KEY` is pinned an unsigned release is refused by default (`ENGAGE_REQUIRE_SIGNED=0` opts out); both checksums are always required, so a manifest with them stripped can no longer skip the file checks.
- **Release workflow** (`.github/workflows/release.yml`): refuses to publish an unsigned release unless the repo variable `ALLOW_UNSIGNED_RELEASE` is `1`; installs with `--frozen-lockfile`. `pnpm-lock.yaml` is now committed and no longer ignored (after changing dependencies run `pnpm install --lockfile-only` and commit it). CI keeps `--no-frozen-lockfile` so open branches do not break.
- **Unset `ENGAGE_SECRET`**: sessions were signed with the public hash of an empty string. The auth audit round (SEC-059) now makes sign-in fail closed with an empty secret (`signJWT` and `verifyJWT` refuse it); nothing more was needed here.
- **Retired start password** (`src/localapi/auth.ts`): `example@example.com` with password `admin` can never sign in, even on a site seeded before that password was retired. Use `scripts/reset-admin.mjs` or Forgot password.
- **Content-password gates** (`src/features/visibility/password.ts`): new hashes use 600,000 PBKDF2 rounds; hashes with 100,000 to 2,000,000 rounds still verify using their stored count; `needsRehash` exported.
- **Settings export** (`src/features/settingsTransfer/crypto.ts`): 600,000 rounds, the count stored in the file (`i`); older files (210,000) still open.
- **Maintenance bypass cookie** compared in constant time.
- **Backup destinations**: R2 account id and S3 region validated before use in a host name; the S3 canonical query uses the RFC 3986 encoder.
- **Inbound webhooks**: the 64 KB cap now applies to the streamed body, not only `Content-Length`.
- **Web push**: subscription endpoints must be on a known push service host.
- **Agent access**: if today's usage cannot be counted the request is refused (was counted as zero).
- `usingLegacyKey` renamed `internalRoutesDisabled`; `.env.example` comment corrected.
- Tests: `tests/int/crypto-audit-5.int.spec.ts` and updates to the SES, password, internal route specs.

Accepted or left open, each with its reason (open ones are in `docs/remaining-work.md`):
- 2FA backup codes stay unsalted SHA-256: a keyed hash would stop working after `ENGAGE_SECRET` rotates, and backup codes are the way back in then; a slow hash per code costs too much Worker CPU. Needs a database copy to exploit.
- Single `ENGAGE_SECRET` root with no key separation and no strength check: needs a versioned format (`enc:v2:`) and session migration, left open.
- Device-code approval screen, passkey challenge reuse and counter race, placeholder passwords for social accounts, SAML transform allow-list, outbound webhook DNS rebinding, PayPal webhook age limit, GitHub Actions pinned by commit SHA: left open.
- A retired `INTERNAL_ROUTE_KEY` value is in git history (history is not rewritten). Matt must rotate `INTERNAL_ROUTE_KEY` on every live site (live check).

**Where to find it:** No UI (backend only): `src/features/email/providerSignatures.ts`, `installer/scripts/install.mjs`, `.github/workflows/release.yml`, `src/localapi/engine.ts`

<a id="sec-061"></a>
#### SEC-061 · Audit 4 API and business logic fixes (7 Dec 2026)

_Date: 7 Dec 2026_

**Audit 4 (API and business logic) fixes.** Found by a white-box review of REST, checkout, payments, refunds, bookings, quotes and webhooks; the report is `engage/audit-4-api-business-logic.md` in the project files. Fixed: (1) cart item routes in `src/localapi/rest.ts` (add, remove, update, clear, merge) read the cart with access checks on, and the not-found answer no longer carries the cart, so a stranger can no longer read a guest cart's secret and email by id; (2) `releaseExpiredHolds` now uses `releaseHold`, which only cancels a booking still waiting for payment, so a payment that lands first is never cancelled; (3) `/api/admin-order-refund/:id` needs `order-refunds.create`, and refunds to store credit also need `store-credits.update`, on top of `orders.update`; (4) order money fields (`amount`, `subtotal`, `discountTotal`, `shippingTotal`, `taxTotal`, `refundedTotal`, `giftCardTotal`, `storeCreditTotal`, `lineItems`, `couponLines`, `taxLines`, `shippingMethod`, `paidAt`) can only be written by an admin through the REST API, and a non-admin cannot set an unpaid order straight to processing or completed (use Mark paid); (5) the SES webhook checks the SNS topic when `SES_SNS_TOPIC_ARN` is set; (6) a bid with no product is refused; (7) REST list calls from visitors and customers are capped at 100 rows and `limit=0` or `pagination=false` no longer return the whole table; (8) `/api/users/unlock` is admin only. Tests: `localapi-rest` (cart read, unlock, limit cap) and `paid-bookings` updated; tsc clean. Left open (listed in Open now): bookings status changes and cancel race, chatbot captcha fail-open, shared rate limits on shop-quote, polls and comments, CSRF guard outside `/api/admin-*`, separate cron key, and the Low items in the report.

**Setup note:** set `SES_SNS_TOPIC_ARN` (the full topic ARN) in the Worker environment (the topic check is now always on, see SEC-062: without it every SES post is refused).

**Where to find it:** No UI (backend only): `src/localapi/rest.ts`, `src/features/bookings/payment.ts`, `src/features/ecommerce/collections/Orders.ts`, `src/app/(engage)/api/admin-order-refund/[id]/route.ts`, `src/app/(engage)/api/email-events/ses/route.ts`
<a id="sec-059"></a>
#### SEC-059 · Auth and sessions audit fixes (8 Dec 2026)

_Date: 8 Dec 2026_

**Auth and sessions white-box audit, fixed.** Report: `audit-1-auth-sessions.md` in project files. Fixed: `POST /api/users/unlock` is admin only and never lifts a ban; a password reset no longer signs the person in (no session, cookie or token), so two-step, ban, lock and single sign-on checks always apply, and a banned account cannot reset; single sign-on enforcement now also covers the portal password form, passkeys, emailed and texted codes (checked in `engine.login` and `engine.loginAsUser`); single sign-on no longer links an existing account whose email is unverified; the reset-token lookup in `passwordStore.ts` hashes the token and checks expiry again, so the password policy and history run on every reset; the sign-in length setting is enforced for staff on every API call from the session start (a refreshed token does not extend it); an empty `ENGAGE_SECRET` now refuses to sign or verify tokens and to seal two-step secrets; passkey sign-in and second-step challenges are single use (`eg_kv` key `pkc:`). Left open (Low): lockout counter not atomic, REST 423 and login timing reveal real accounts, two-step management guesses use a per-isolate limiter, TOTP and backup code replay race, email code accepted as second step for authenticator-only accounts, passkey origin fallback without `SITE_URL`. Not yet audited: impersonation service, API keys, social and SAML flows.

**Where to find it:** No UI (backend only): `src/localapi/auth.ts`, `src/localapi/rest.ts`, `src/localapi/engine.ts`, `src/features/orgSso/`, `src/features/passkeys/`, `src/features/security/passwordStore.ts`

<a id="sec-060"></a>
#### SEC-060 · AI and LLM security audit fixes (closed 7 Dec 2026)

_Date: 7 Dec 2026_

**AI and LLM audit (domain 7), report in the project files as `audit-7-llm-ai.md`.** Fixed: the public chatbot counts questions in D1 (`hitShared`) per visitor and adds a site-wide ceiling (`sitePerHour`, default 300), its own monthly cap now defaults to 5 US dollars, visitor history keeps only `user` turns, and an AI answer with no valid citation hands off; alt text, media tag and design assistant calls now stop at the monthly AI cap and write usage rows, alt text gets the cross-site guard, the design assistant counts in D1; page and blog builder POSTs get the cross-site guard and 60 requests per hour per user; the design assistant and theme clone fetch resolve the host over DNS-over-HTTPS (`assertPublicTarget`) and read at most the size limit; MCP tool results carry an "untrusted site data" notice. Left open: agent tokens are not forced to drafts or read-only by default (needs a per-collection draft check), the blog per-post call limit is still sent by the browser (the per-user hourly limit and monthly cap cover it), alt text from picture text, `llms-full.txt` shows blocks hidden by display conditions, machine translation output render path not traced.

**Where to find it:** No UI (backend only): `src/features/chatbot/`, `src/features/agentAccess/mcp.ts`, `src/features/themeStyles/readSite.ts`, the `admin-media-alt`, `admin-media-ai-tags`, `admin-design-assist`, `admin-ai-builder` and `admin-blog-builder` routes
<a id="sec-059"></a>
#### SEC-059 · Audit 3 injection and input validation fixes (7 Dec 2026)

_Date: 7 Dec 2026_

**Injection and input-validation audit (7 Dec 2026).** A read-only white-box review found no exploitable SQL injection and 0 Critical or High items; 4 Medium and 11 Low findings were all fixed in one pass except the unsigned installer default, which stays Matt's choice (SEC-058: release signing is built and off until he turns it on). Fixed: theme colours in the public layout now go through `sanitizeColourValue` and the three colour fields reject anything it rejects (a closing style tag in a colour was stored XSS); the event `externalRegistrationUrl` accepts only http or https and renders through `safeUrl`; header and footer social links use `safeUrl` and a scheme check; the WordPress site import follows redirects by hand, checks every hop over DNS-over-HTTPS and caps the body at 6 MB (`src/features/importContent/fetchJsonChecked.ts`); OIDC discovery, token, userinfo and JWKS calls and web push sends refuse redirects; push subscriptions must be https on the default port at a known push service host (FCM, Mozilla, Windows, Apple), and a stored subscription at any other host is dropped; the SEO link checker runs `checkDeliveryTarget` first (a DNS failure marks the link unknown); the admin SEO page loader and the client report logo fetch no longer follow redirects off site and cap the body; public multipart form uploads are capped at 25 MB, form bodies are built without a prototype and skip `__proto__`, `constructor` and `prototype`; block custom CSS now needs every comma-separated selector to start with `selector` and only allows safe media `url()` values; backup restore validates table names (`quoteTable`) and refuses media keys with `..`, a backslash, a leading slash or a private upload prefix; rendition downloads reuse the safe Content-Disposition name; a reversed byte range answers 416. Tests added in `tests/int/` for the redirect fetch, push allow-list, form `__proto__`, custom CSS scope and the colour payload. Open follow-ups, not built: stream form uploads straight to R2 instead of buffering; pin the release signing key and default to signed-only; check `SITE_URL` is set in production, whether Media `url` is writable through the API, and the unread files listed in the report. Full report: `engage/audit-3-injection-input.md` in the project files.

**Where to find it:** No UI (backend only): `src/features/importContent/fetchJsonChecked.ts`, `src/features/push/webpush.ts`, `src/features/backups/export/tables.ts`, `src/lib/blockStyle.ts`, `src/features/forms/submitRequest.ts`

<a id="cat-int"></a>
### INT: Integrations, API and webhooks

<a id="int-001"></a>
#### INT-001 · Wave 68 social-feed

_Date not recorded_

**Wave 68 social-feed:** new `social-feed` element. Connected accounts in Settings > Integrations > Social accounts: Instagram, Facebook Page, Pinterest and TikTok need tokens; YouTube channel and RSS need none. Server-side fetch, 30 min cache. X not supported (paid API).

**Where to find it:** /admin/globals/integrations, Social accounts (Settings > General > Integrations); Social feed element in the visual editor

<a id="int-002"></a>
#### INT-002 · Wave 68 embeds

_Date not recorded_

**Wave 68 embeds:** embed element is real consent-gated iframes for Instagram, X, Facebook, TikTok, Pinterest pin, LinkedIn, Spotify and SoundCloud. Shared parser `src/lib/embedProviders.ts`; hosts in `src/lib/embedHosts.ts` feed the CSP. Spotify and SoundCloud also work in audio and video-playlist.

**Where to find it:** Embed element in the visual editor (consent-gated Instagram, X, Facebook, TikTok, Pinterest, LinkedIn, Spotify and SoundCloud); no admin screen of its own

<a id="int-003"></a>
#### INT-003 · Task 19 API and webhooks (30 Oct)

_Date: 30 Oct 2026_

**Task 19 API and webhooks (30 Oct):** API builder #147 and #148 (endpoints at /api/x/<version>/<name>, field whitelist, filters, rate limit, call log, Try it, keys, OpenAPI, Markdown, HTML and Postman downloads, optional guide link, `api` permission); webhooks builder #149 (9 events, HTTPS and SSRF guard, HMAC signing, retries, delivery log with replay and test); gap-fill #150 (failure alerts, `tracking-event.saved`, checkout wiring checked in code). Open items: Task 19.

**Where to find it:** /admin/api-builder (API builder, Try it, keys, OpenAPI and downloads; public /api/x/<version>/<name>) and /admin/webhooks (webhook builder and delivery log)

<a id="int-004"></a>
#### INT-004 · Task 4 tracking (29 and 30 Oct)

_Date: 30 Oct 2026_

**Task 4 tracking (29 and 30 Oct):** #135 to #138 and #140 (events collection, consent-gated runtime, TikTok/Meta/GA4/GTM switches, Settings > Tracking, visual picker); #141 and #142 Add tags editor and follow-up; #143 to #145 tracking connections, editor suggestions, values and Add all; #151 GA4/GTM consent split (Analytics-only loads GA4 and GTM; Marketing-only does not).

**Where to find it:** /admin/settings/tracking (Tracking switches and visual picker); tracking events list at /admin/content/tracking-events

<a id="int-005"></a>
#### INT-005 · Task 3 tracking connections code (PR #187, 1 Nov)

_Date: 1 Nov 2026_

**Task 3 tracking connections code (PR #187, 1 Nov):** Settings > Tracking connections shows a setup status for Google, Meta and TikTok (Done or Missing for app ID or client ID, app secret, ENGAGE_SECRET, sign-in; values never shown). Saving an app secret without ENGAGE_SECRET is refused with a message; the encrypted-field hook refuses to encrypt without ENGAGE_SECRET instead of using an empty key. Connect flows re-tested (80 tests). Decision: task numbers kept as they are, so the gap at 3 is intentional while other tasks are in flight. Live checks in Task 6.

**Where to find it:** /admin/settings/tracking, Tracking connections setup status (Done or Missing); connections screen at /admin/tracking-connections

<a id="int-006"></a>
#### INT-006 · Task 7 integrations leftovers (PR #193, 1 Nov)

_Date: 1 Nov 2026_

**Task 7 integrations leftovers (PR #193, 1 Nov):** reminder and marketing mail (event and cart reminders) sent per recipient with a signed one-click unsubscribe link, List-Unsubscribe headers (Postmark, Resend, SendGrid, Mailgun, Brevo, Mandrill, Cloudflare) and a footer; suppression list `eg_email_suppressions` (migration 20270129) checked before bulk sends; `/api/email-unsubscribe` and Postmark bounce/complaint webhook `/api/email-events/postmark`; Search Console "Submit sitemap" (sign-in now asks for full webmasters scope). Decided: Postmark is the first bounce feed; Twilio stays the only SMS provider; no SMTP, Gmail or indexing request now. Fixed: shop-review-fixes sets SITE_URL itself. Live checks in Task 6.

**Where to find it:** /admin/globals/integrations (Text messages and email connections); suppression list at /admin/email-suppressions; unsubscribe and bounce endpoints are public (/api/email-unsubscribe)

<a id="int-007"></a>
#### INT-007 · Task 7 integrations, what was left (PR #195, 1 Nov)

_Date: 1 Nov 2026_

**Task 7 integrations, what was left (PR #195, 1 Nov):** shipped-order text, opt-in and off by default (Integrations > Text messages switch, migration `20270130_100000_sms_shipped_text`, sent with the shipped email when the first label is bought); bounce and complaint webhooks for Resend, SendGrid, Mailgun, Brevo, Mandrill and SES feed `eg_email_suppressions` (signature checked per provider; Brevo by key in the URL, as Postmark). Decided: Cloudflare Email has no bounce feed; SMTP and Gmail sending not needed; Google services and newsletter or CRM sync are in Open now as build on request. Live checks in Task 6.

**Where to find it:** /admin/globals/integrations, Text messages switch; suppression list at /admin/email-suppressions; bounce and complaint feeds have no screen of their own

<a id="int-008"></a>
#### INT-008 · Task 1 leftovers: relation fields on import and export, options page rules (PR #211, 2 Nov)

_Date: 2 Nov 2026_

**Task 1 leftovers: relation fields on import and export, options page rules (PR #211, 2 Nov):** pages (parent), posts (author, featured image) and products (images, brand, tags, variation pictures) export by name (slug, file name, email, template or group name) and import links them back by the same name; a name not on the site is left unlinked with a warning on the check and the apply; pages import parents first. Options pages: location rules match on user role and on a new "Field value (options page)" rule that compares another field's saved value (the form re-checks it as values change; save uses the values sent); a group with no collection rule applies to an options page when its other rules match. Permanent: public merge tags never know the viewer's roles, so a role rule adds no tag there; relation ids inside block content keep their old behaviour (only top-level, grouped and array fields of pages, posts and products are mapped). No migration.

**Where to find it:** /admin/settings-transfer (Export and import, relation fields); /admin/import-content (import pages and posts); /admin/options (options page location rules, field value rule)

<a id="int-009"></a>
#### INT-009 · Task 2 API gaps: DELETE, custom fields, messages, PDF, send to developer (PR #212, 2 Nov)

_Date: 2 Nov 2026_

**Task 2 API gaps: DELETE, custom fields, messages, PDF, send to developer (PR #212, 2 Nov):** DELETE per endpoint, off by default (`allowDelete`); the key's owner needs delete permission for the collection; pages, posts and events move to the trash (the trash guard applies), other collections are deleted; every DELETE is audited (endpoint path, collection, id, key id, mode; no key or body). Custom fields `cf:<name>` are exposed, read and written: reads and writes follow the field groups that apply to the record for the owner's roles, hide values by their conditions, and run the collection's own save validation (400 with each field); a field no group gives the account is 403. Decided: custom fields are not filtered or sorted yet (the builder refuses them). API runtime messages are in uiStrings (`api.*`, English default, answered in Accept-Language); the admin builder's validation stays English; the 12 other dictionaries hold English for the new keys until a translation pass. PDF guide (`format=guide.pdf`, admin download and public link) is built from the Markdown guide with no library (standard Helvetica and Courier, nothing embedded, Workers-safe). "Send to developer" block: mailto and copy for the read-only public guide link, never a key. OpenAPI, Markdown and Postman include DELETE and custom field types. No migration (endpoint config is JSON). Live checks in Task 6.

**Where to find it:** /admin/api-builder (DELETE switch per endpoint, custom fields cf:, PDF guide, Send to developer block); keys at /admin/security/api-keys

<a id="int-010"></a>
#### INT-010 · Task 2 webhooks: log redaction, retention, DNS guard, booking event, inbound webhooks (PR #214, 2 Nov)

_Date: 2 Nov 2026_

**Task 2 webhooks: log redaction, retention, DNS guard, booking event, inbound webhooks (PR #214, 2 Nov):** the stored body of a finished delivery has secret-looking keys and credential-shaped values replaced (a pending one keeps its exact body until sent; a redacted one cannot be replayed). Retention 7 to 365 days (default 30) on the webhooks screen, with a clean-up button; the cron job purges at that setting. Before each send the host is resolved over DNS over HTTPS and private, loopback, link-local and metadata answers are refused (limits in outbound.ts). `booking.made` fires from event RSVPs and appointment bookings. Inbound endpoints (`/api/webhooks-inbound/<token>`): HMAC per endpoint, replay window 1, 5 or 15 minutes, required Idempotency-Key, creates a draft or published page or post from a payload field, or triggers an outgoing event; request log without bodies. Migration `20270304_100000_webhook_redaction_inbound`. Decisions: inbound content is pages and posts only; "automation" means an outgoing event; the title field is a typed payload path. Checks: tsc, eslint, vitest (webhook specs, fresh-install, related forms, strings, cron, RSVP and migration specs).

**Where to find it:** /admin/webhooks (retention 7 to 365 days with clean-up button, log redaction, DNS guard); inbound endpoints are public at /api/webhooks-inbound/<token>

<a id="int-011"></a>
#### INT-011 · 9 Nov Task 10 easy API creation, keys and feeds (PR pending)

_Date: 9 Nov 2026_

**9 Nov Task 10 easy API creation, keys and feeds (PR pending):** most of it already existed (API builder, per-user keys with scopes, revoke, call log, developer guide, webhooks, members portal keys). Added: API access categories (`eg_api_categories`, `eg_api_category_members`; scopes, rate per minute, key cap; members are a person or a customer organisation; a key is narrowed to its owner's category on every request and the category's rate applies; once any category exists a customer without one cannot use or create a key, staff are unaffected), key rotate (re-checks password or code, old key dies at once, audited), per-key daily usage (`eg_api_key_usage`, 30 days, shown on the key row), admin creates a key for a customer, endpoints can be limited to categories, the customer's portal API guide lists only the endpoints their account can call, data feeds (CSV with formula defusing, JSON lines, XML; `?format=` per call), drag and drop field picker with buttons for keyboard and touch (replaces the checkbox list), webhook link from the builder. Strings in 13 languages. Live checks in Task 20 (Closed Task 10 API).

**Where to find it:** /admin/security/api-keys, API access categories panel; key rotate and daily usage on each key row; data feeds via ?format= on API endpoints

<a id="int-012"></a>
#### INT-012 · 25b Native live chat, first version (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**25b Native live chat, first version (built 16 Nov 2026).** Switch Live chat on in Site Settings, under Features, and set it up in Admin > Live chat: opening hours (time zone aware, overnight allowed), notify email, canned replies, retention, purge. Visitors reach it from the chatbot widget (a Talk to a person button, also after a hand-off) and see staff replies in the same window, polled every 4 seconds; staff inbox polls every 5 seconds with filters, assign, internal notes, canned replies with {name}, transcript, close, reopen and delete. Staff are online while the admin inbox is open (90 second heartbeat); outside hours or with nobody online the visitor sends an offline message that is emailed. New chats email the notify address (or shop admin) and send web push. Visitors can end a chat and email themselves the transcript (notes excluded). CAPTCHA and rate limit apply; chats link to the signed-in account and are erased with the customer in the privacy erase. Code: `src/features/livechat/{core,store,notify}.ts`, `components/{LiveChat,LiveChatPanel}.tsx`, `src/admin/views/LiveChatView.tsx`, `/api/livechat`, `/api/admin-livechat`, migration `20270316_425000_livechat`, `tests/int/livechat.int.spec.ts`.

**Where to find it:** /admin/livechat (Live chat inbox and settings); switch Live chat on at /admin/settings/site, Features; visitors use Talk to a person in the chatbot widget

<a id="int-013"></a>
#### INT-013 · 30a AI site chatbot, first version (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**30a AI site chatbot, first version (built 16 Nov 2026).** Switch Chatbot on in Site Settings, under Features, and set it up in Admin > Chatbot: name, avatar, greeting, tone, brand voice, extra instructions, allowed and blocked topics, languages, opening hours and the hand-off message, contact page and email. Visitors get a corner chat button (when Show on every page is on) or the Chatbot element placed on any page in the visual editor. Answer order: the FAQ first, then pages, posts and products (published, not password protected, title and excerpt only), each answer with links to its sources. With a Claude or OpenAI key (cheap model, chosen from Integrations keys) the model writes the answer only from those numbered sources and cites them; it replies NO_ANSWER when they do not hold it, which becomes a hand-off to the contact page, email and opening hours. With no key, with AI switched off, with the shared AI spend cap reached or with the chatbot's own optional cap reached, a strong FAQ match is returned as it is and anything weaker shows page links or the hand-off. Switches, all off by default: store help (shipping, returns and policy pages as sources), order status (signed-in customers only, only their own latest three orders, read straight from the store with no AI), product recommendations. Rate limit per visitor per hour, honeypot, the Form settings spam challenge on the chat box, a consent notice before the first message, retention in days (old conversations are removed when a new chat starts, or by the Delete old conversations now button) and erase with the customer in the privacy erase. The admin sees use and spend (chatbot calls cost like the AI page builder, in the same usage table with mode chatbot), the conversation log with filters for handed off and rated not helpful, a delete per conversation, and Teach it, which saves a corrected answer as a new FAQ. Visitors rate each answer with thumbs. English labels only for now. Code: `src/features/chatbot/{core,store,service}.ts`, `components/{ChatWidget,ChatWidget.server,ChatbotPanel}.tsx`, `src/admin/views/ChatbotView.tsx`, `/api/chatbot`, `/api/admin-chatbot`, element `chatbot` in `wave38Defs.ts`, tables `chatbot_settings`, `chatbot_conversations`, `chatbot_messages`, migration `20270316_395000_chatbot`, `tests/int/chatbot-core.int.spec.ts`, `tests/int/chatbot-service.int.spec.ts`.

**Where to find it:** /admin/chatbot (chatbot settings and conversation log); switch Chatbot on at /admin/settings/site, Features; visitors get a corner chat button or the Chatbot element

<a id="int-014"></a>
#### INT-014 · 17h Google Analytics link (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**17h Google Analytics link (built 16 Nov 2026).** Settings pages can now hold an external link card (`type: 'external'`, an https address that opens in a new tab with `noopener noreferrer`, shown with a ↗ arrow, left out of the settings search). Settings > Tracking has a Google Analytics card to analytics.google.com. Code: `src/admin/settingsPages.ts`, `views/SettingsPageClient.tsx`, `views/SettingsHubView.tsx`. No migration.

**Where to find it:** /admin/settings/tracking, Google Analytics external card (opens analytics.google.com in a new tab)

<a id="int-015"></a>
#### INT-015 · 22h Google Analytics user_id (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**22h Google Analytics user_id (built 16 Nov 2026).** In SEO settings, Analytics: switch on Send signed-in user ID to GA4 (off by default) and keep Hash the ID on (default; a keyed SHA-256 using the site secret, first 32 hex characters, so the account number never leaves the site). The ID is only added when analytics loads, so it is consent gated by the same loader, and only for signed-in users. Code: `src/features/seo/ga4User.ts`, `AnalyticsLoader.tsx`, `SeoScripts.tsx`, `SeoSettings.ts`, migration `20270316_300000_ga4_user_id`, `tests/int/ga4-user-id.int.spec.ts`.

**Where to find it:** /admin/settings/marketing-seo, SEO settings > Analytics > Send signed-in user ID to GA4 (off by default; Hash the ID on)

<a id="int-016"></a>
#### INT-016 · 21b Ads and Pinterest (built 16 Nov 2026, partly)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**21b Ads and Pinterest (built 16 Nov 2026, partly).** AdSense: checked `src/features/ads/adapters.ts`. It lists header-bidding adapters (Prebid bidders and Amazon TAM), and AdSense is not one: it is its own ad tag, so there is no AdSense unit type today. Auto ads limit stays Permanent. Not added: a display unit kind for AdSense needs a new kind on the ad unit, its own tag output and its own consent handling, which is a separate piece of work. Pinterest: the existing embed (pin) and the connected-board feed (`socialFeeds`) stay. New: (1) a Pin it button in the Share buttons element (tick Pinterest and give the picture address; with no picture the button is left out, because Pinterest needs one); (2) the Pinterest Tag: an optional Pinterest Tag ID on Tracking connections (10 to 16 digits, validated), loaded for marketing consent only and counted in the withdraw-reload rule. It is kept there because Integrations is at the column limit. Code: `wave36Defs.ts`, `Wave36Elements.tsx`, `src/globals/TrackingConnections.ts`, `AnalyticsLoader.tsx`, `SeoScripts.tsx`, migration `20270316_240000_pinterest_tag`, `tests/int/pinterest-tag-share.int.spec.ts`.

**Where to find it:** /admin/tracking-connections (Pinterest Tag ID); Share buttons element in the visual editor (Pinterest ticked, Pin it button)

<a id="int-017"></a>
#### INT-017 · 18b Live order tracking (built 16 Nov 2026; Sendle polling and a webhook built, other carriers need live check

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**18b Live order tracking (built 16 Nov 2026; Sendle polling and a webhook built, other carriers need live checks or the webhook).** Each parcel on an order now carries a tracking timeline (status, events with time, text and place) saved inside the shipment, so no new table. Five states: label created, in transit, out for delivery, delivered, delivery problem. Sources: the hourly `shipment-tracking` job asks carriers that can answer (Sendle is built in: `track` on the carrier adapter, a new optional method) about undelivered parcels shipped in the last 45 days; a webhook `POST /api/shipment-tracking` (secret in the `TRACKING_WEBHOOK_SECRET` setting, header `x-tracking-secret`, absent secret means the address does not exist) takes updates from any carrier or tracking service (ShipStation, AfterShip, a carrier portal); and staff can add an update by hand on the order (the Shipping panel, for carriers that cannot be asked). The customer is emailed once each when a parcel is out for delivery, delivered, or has a problem (delivered also covers a missed out-for-delivery), switched by Shop switches, Email the customer as their parcel moves. The timeline shows on the admin order and on the customer's order page (`/account/orders/<id>`). Delivered is final; repeat scans change nothing. Code: `ecom/lib/tracking.ts` (pure), `ecom/server/tracking.ts`, `ecom/shipping/{types,sendle}.ts`, `/api/shipment-tracking`, `/api/admin-order-tracking/[id]`, `ecom/admin/OrderPanels.tsx`, `accounts/components/AccountScreens.tsx`, cron job, migration `20270316_220000_shipment_tracking`, `tests/int/shipment-tracking.int.spec.ts`.

**Where to find it:** /admin/shop/orders > order > Shipping panel (timeline and manual update); /admin/globals/shop-extra-settings, Email the customer as their parcel moves; webhook at /api/shipment-tracking

<a id="int-018"></a>
#### INT-020 · Task 11, 11x Weather element uses the saved weather connection (29 Nov 2026)

_Date: 29 Nov 2026_

**Task 11, 11x (29 Nov 2026).** The Weather element and the `{{weather.*}}` dynamic tags read the provider and key saved in Settings > General > Maps and weather on the server (`loadConfiguredWeather` in `src/features/weather/providers.ts`, called from `Wave70Server.tsx` and `DynamicText.tsx`); the key never reaches the browser. A provider with no saved key falls back to Open-Meteo. The code was already in place; this closes the item and adds `tests/int/weather-configured-provider.int.spec.ts` (default is Open-Meteo, a saved WeatherAPI key switches the data source, missing key falls back, the key is not in the returned data). The visual check stays in Task 47 (live check Task 11).

**Where to find it:** Weather element in the visual editor; provider and key in /admin/maps-weather (Settings > General > Maps and weather)

#### INT-019 · Task 15 34j Two-way Google Calendar sync (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 15 34j (23 Nov 2026).** Events now sync both ways with Google Calendar. Settings sit on the Google connection page (Google Calendar sync card): on/off, default calendar, rules `word | calendar address` to send matching events to other calendars, sync interval (5 to 1440 minutes), Test connection, Sync now and a log. A five-minute cron job (`gcal-sync`, runs on the chosen interval) reads Google changes with sync tokens (repeating events arrive as single occurrences, a lapsed token restarts with a fresh read), creates, edits and deletes the matching events here, then sends new, edited and deleted site events to Google. When both sides changed since the last sync the later edit wins and the clash is logged; echoes of our own writes are ignored (5 second clock tolerance). Times go to Google in UTC; all-day Google events import as full days. Tables are created on first use (no migration). The Google sign-in now also asks for the Calendar events permission, so an existing connection must click Connect with Google again. Code: `src/features/gcalSync/{map,store,api,run}.ts`, `admin-gcal-sync` route, `GoogleCalendarSyncCard.tsx`, `cron/jobs.ts`, `google/constants.ts`; tests `tests/int/gcal-sync-34j.int.spec.ts`.

**Where to find it:** Admin > Google connection > Google Calendar sync

#### INT-018 · Task 9, 28d Live review sources (built 22 Nov 2026)

_Date: 22 Nov 2026_

**Task 9, 28d Live review sources (built 22 Nov 2026).** Google reviews (Places API key), Facebook Page reviews (Graph token) and Yelp reviews (Fusion key) are new options in Integrations > Social accounts (each customer enters their own key; stored encrypted like the other tokens). The Reviews block has Live reviews from (the saved source) and a place, page or business ID per block (empty = the default saved with the key). Reviews are fetched on the server through a six hour memory and edge cache with stale fallback, so a visit never calls the provider; they are added after the manual reviews as one wall with the source as a badge. Review structured data is switched off while live reviews show, because search engines do not accept third-party reviews as markup. Code: `src/features/reviewSources/`, `ReviewsLive.tsx`, `/api/admin-review-sources`, `wave48Defs.ts`. Not built: Facebook reviews link back (the API gives none), per-source review counts from the provider (Google returns only five reviews).

**Where to find it:** Reviews block in the visual editor (Live reviews from, place, page or business ID); API keys in /admin/globals/integrations > Social accounts

<a id="cat-evt"></a>
### EVT: Events, tickets and bookings

<a id="evt-001"></a>
#### EVT-001 · 8 Nov Task 6 bookings research and plan (PR #226, 8 Nov)

_Date: 8 Nov 2026_

**8 Nov Task 6 bookings research and plan (PR #226, 8 Nov):** `the Bookings plan appendix of `docs/remaining-work.md`` (gap list, data model, 4 phases, 14 decisions for Matt).

**Where to find it:** No UI (docs/process only)

<a id="evt-002"></a>
#### EVT-002 · Task 1 (events and tickets), 15 Nov 2026, PR pending

_Date: 15 Nov 2026_

Task 1 (events and tickets), 15 Nov 2026, PR pending: `event-rsvps` gets `order_id`, `status` and `cancelled_at` (migration `20270315_100000_event_rsvp_orders`); `markOrderPaid` books each ticket line through `src/features/events/orderRsvps.ts`; a full refund or a cancelled or refunded order cancels the bookings; capacity is settled after insert by `verifyEventCapacity` (lowest id wins); the booking email names the ticket type (`ticketLine`); `EventTiers`, `RsvpForm` and the event page use Shine classes and `events.*` keys in all thirteen languages. Tests: `tests/int/event-order-bookings.int.spec.ts`.

**Where to find it:** No UI (backend only): src/features/events/orderRsvps.ts; ticket bookings show on the event page /events/<slug> and in /admin/content/events

<a id="evt-003"></a>
#### EVT-003 · 17b Booking pages, phase 1 (built 16 Nov 2026 on the proposed defaults in `the Bookings plan appendix of `docs

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**17b Booking pages, phase 1 (built 16 Nov 2026 on the proposed defaults in `the Bookings plan appendix of `docs/remaining-work.md``; free appointments only).** New feature Bookings (off by default, switch on in Site Settings, Features; five lazy tables). Settings, Bookings: add a person or place (with a time zone), write weekly hours as lines like `mon-fri 09:00-17:00`, change single days (closed all day, closed for lunch, open extra hours), add booking types (name, address, who it is booked with, length, start every N minutes, gap before and after, least notice, how far ahead, people per time, location), and see the bookings with Completed, No show and Cancel. Public page `/book/<address>`: pick a day, pick a time, give name and email; times are checked again on booking, and two people asking for the last place cannot both get it (insert, then verify). The confirmation email has an add-to-calendar link (`/api/booking-ics`) and a private link `/book/manage/<token>` to cancel before it starts; only a hash of the link is stored. The slot engine is pure and tested across the Sydney and London daylight saving changes. Slot, create and manage routes are rate limited. Code: `src/features/bookings/{engine,logic,store,service}.ts`, `BookingWidget.tsx`, `ManageBooking.tsx`, `BookingsAdminPanel.tsx`, `/api/booking-*`, `/api/admin-bookings`, migration `20270316_170000_bookings`, tests `bookings-engine`, `bookings-logic`.

**Where to find it:** /admin/bookings (Bookings: people or places, weekly hours, booking types, bookings list); switch Bookings on at /admin/settings/site, Features; public page /book/<address>

<a id="evt-004"></a>
#### EVT-004 · 17a Service products (built 16 Nov 2026; deposit and booking still open)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**17a Service products (built 16 Nov 2026; deposit and booking still open).** Decision: a service is a tick box on a simple or variable product, not a separate product type, so it keeps price, options, quantity breaks, add-ons and subscriptions (a new type would have needed every one of the many simple-type checks changed). The Service group has Is a service and a duration in minutes. A service is never shipped (no weight, no shipping step, no shipment label; the existing Virtual flag works the same way) and its page shows a Duration row. It appears in orders and the account like any product. Code: `ecom/lib/service.ts`, `productFields.ts` (serviceFields), `server/pricing.ts`, `server/shipments.ts`, `storefront.ts`, migration `20270316_160000_service_products`, `tests/int/service-product.int.spec.ts`.

**Where to find it:** /admin/shop/products > service product > Service group (Is a service, Duration in minutes); product page shows a Duration row

<a id="evt-005"></a>
#### EVT-005 · Paid bookings (12b leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Paid bookings (12b leftover, built 17 Nov 2026).** A booking type has a price in cents and a full-refund window in hours (Settings, Bookings; migration `20270318_180000_paid_bookings` adds `price_cents`, `refund_hours` and, on bookings, `amount_cents`, `payment_intent_id`, `paid_at`, `refunded_cents`). A booking on a priced type is `pending_payment`: it holds its time (counted as busy) for 30 minutes while the customer pays on a Stripe Checkout Session (`createBookingCheckout` in `src/features/bookings/payment.ts`, session and intent metadata `bookingId` and `bookingToken`). The existing `payment_intent.succeeded` webhook in `src/localapi/rest.ts` calls `onBookingPaid`: it confirms the booking once (replays do nothing) and sends the confirmation email with the private link (taken from the metadata, because only its hash is stored); a payment that arrives after the hold was released is refunded in full. The Reminder emails cron job releases holds that ran out (`releaseExpiredHolds`). Cancelling a paid booking (private link or account page) goes through `cancelWithRefund`: full refund when the cancel is at least the refund window before the start, nothing after that (`refundCentsFor`), and the customer sees which. No hidden service product or order is made: the booking holds the payment itself, so paid bookings do not appear in Orders. Tax, partial refunds, deposits and staff-side refunds are not built. English only. Tests in `tests/int/paid-bookings.int.spec.ts`; not tested against live Stripe.

**Where to find it:** /admin/bookings (booking type price and refund window); public /book/<address>; customer cancel at /account/bookings

<a id="evt-006"></a>
#### EVT-006 · Event places per person (12d leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Event places per person (12d leftover, built 17 Nov 2026).** An event has Most places per person (sidebar, next to Capacity; migration `20270318_170000_event_max_per_person`, columns `max_per_person` and `version_max_per_person`). The RSVP check in `src/hooks/checkEventCapacity.ts` refuses a booking that would take one email over the limit, counting every active booking by that email with case and `+tag` ignored (`perPersonRefusal` in `src/features/events/perPersonLimit.ts`). Ticket purchases through checkout are not limited here (use a purchase limit rule on the ticket product). English only. Tests in `tests/int/event-per-person-limit.int.spec.ts`.

**Where to find it:** /admin/content/events > event sidebar > Most places per person (next to Capacity)

<a id="evt-007"></a>
#### EVT-007 · Appointments in the account portal (12b leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Appointments in the account portal (12b leftover, built 17 Nov 2026).** The Event bookings page in the account (`BookingsScreen`) lists the customer's booking-page appointments, upcoming first, with a Cancel appointment button. They are matched by booking email and shown only once the account's email is confirmed (same rule as event bookings). `src/features/bookings/MyAppointments.tsx`, `CancelAppointment.tsx`, `/api/account-appointments` (checks the booking email is the signed-in account's, then reuses `cancelError`), `listBookingsByEmail` in `store.ts`. English only. Customer reschedule is not built.

**Where to find it:** /account/bookings (Event bookings page, appointments list with Cancel appointment; needs a confirmed account email)

<a id="evt-008"></a>
#### EVT-008 · Booking reminder email (12b leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Booking reminder email (12b leftover, built 17 Nov 2026).** Each confirmed booking starting within the next 24 hours gets one reminder email. `runBookingReminders` in `src/features/bookings/reminders.ts` runs inside the Reminder emails cron job (every 5 minutes); `reminder_sent_at` on `eg_bookings` (migration `20270318_160000_booking_reminders`) is set before sending so nothing goes out twice. The email has no cancel link (only a hash of the manage token is stored), so it points back to the confirmation email. The lead time is fixed at 24 hours. Tests in `tests/int/booking-reminders.int.spec.ts`. English only.

**Where to find it:** No UI (backend only): src/features/bookings/reminders.ts (runs inside the Reminder emails cron job)

<a id="evt-009"></a>
#### EVT-009 · Service staff field and card badge (12a leftovers, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Service staff field and card badge (12a leftovers, built 17 Nov 2026).** A service product has a With field (who does it or what is used). The product page lists it under Duration (`serviceDetails` in `src/features/ecommerce/lib/service.ts`) and the shop card shows a `Service · 1 hour` label (`serviceBadge`, in `ProductCard.tsx`). Migration `20270318_150000_service_staff` adds `service_staff` and `version_service_staff`. The badge on orders, deposits and booking-based selling are not built. English only.

**Where to find it:** /admin/shop/products > service product > With field (under Duration); card badge on the public /shop list (ProductCard.tsx)

<a id="evt-010"></a>
#### EVT-010 · Task 1 ticket tier pricing

_Date: 17 Nov 2026 · Original group: Tasks 1 to 3 leftovers (17 Nov 2026)_

Task 1 ticket tier pricing: decided to build the picker. Each ticket tier on a paid event can have its own shop product (`productId` inside `ticketTiers`, no migration). The event page shows a buy button per tier; a paid order for a tier's product books that tier (`tierForLine`, `createRsvpsForOrder`); the old single ticket product and variation-label matching still work.

**Where to find it:** /admin/content/events > event > ticket tiers (each tier can link its own shop product); event page /events/<slug> shows a buy button per tier

<a id="evt-011"></a>
#### EVT-011 · 16g Event page type on posts (built 22 Nov 2026)

_Date: 22 Nov 2026 · Original group: Task 9, 28d Live review sources (built 22 Nov 2026)_

**16g Event page type on posts (built 22 Nov 2026).** Posts can pick Event as the Page type. The facts form has Name, Starts, Ends, Venue, Venue address, Image, Ticket price, Currency, Organizer and Status; Name, Starts and Venue are required and the rest recommended, listed in the page checks like the other rich types. Emitted as the post's mainEntity Event node (`richTypes.ts`, `POST_SCHEMA_TYPES`). No migration: the page type and facts columns on posts already existed as text, so no baseline change. AggregateRating on Product was already emitted from approved shop reviews (checked 17 Nov 2026).

**Where to find it:** /admin/content/posts > post > Page type: Event (facts: Name, Starts, Venue, Ticket price); emitted as Event schema on the post page

<a id="cat-com"></a>
### COM: Commerce and shop

<a id="com-001"></a>
#### COM-001 · Task 8 shop (PR #194, 1 Nov)

_Date: 1 Nov 2026_

**Task 8 shop (PR #194, 1 Nov):** offline payments (bank transfer, cheque, cash on delivery): the order is Pending payment with the method, the customer gets the instructions by email, staff press Mark payment received on the order (same paid path as a card payment; no stored transaction changed). Product tags and brands are two collections picked on the product, and both can be set in bulk. Bulk actions on products (publish, trash, tags, brand) and orders (status, with the transition rules). Review request email after an order is completed (off by default, Shop switches row). Verified buyer badge on the product page and as an admin column. Carrier live rates checked in code and pinned by a test (six carriers have built-in rates and labels). Decided: offline orders are Pending payment, not On hold; order statuses stay at seven (shipments track fulfilment); customer bulk actions are not built (personal data, privacy request flow). Brand and tags show under the short description on the product page (translated), and the shop list has Brand and Tag filters (`?brand=`, `?tag=`, kept through paging and other filters). Site search finds products by brand or tag name (newest 200 published products, each once). Migration 20270129_100000_shop_organise_offline. Live checks in Task 6.

**Where to find it:** /admin/shop/orders > order > Mark payment received (offline orders); /admin/shop/products bulk actions, tags and brands; review request switch in /admin/globals/shop-extra-settings

<a id="com-002"></a>
#### COM-002 · Task 4 (part), 15 Nov 2026, PR pending

_Date: 15 Nov 2026_

Task 4 (part), 15 Nov 2026, PR pending: variation tier notes, badge product picker, nested blog category URLs and tree merge tags, company-based tier matching.

**Where to find it:** /admin/shop/products > variable product > variation tier notes; /admin/price-tiers (company-based tier matching)

<a id="com-003"></a>
#### COM-003 · 23e Stock hold at checkout (built 16 Nov 2026, part)

_Date: 16 Nov 2026 · Original group: Task 20a SAML 2.0, sign-in button and self-service setup (16 Nov 2026)_

**23e Stock hold at checkout (built 16 Nov 2026, part).** Shop switches: Hold stock while a cart is in checkout (off by default) and Stock hold minutes (15). The final checkout (strict pricing) holds the stock of managed-stock products for its cart with one conditional insert into `eg_stock_reservations`, counting other carts' running holds that have not been paid; a refused hold stops checkout with a clear message. Variations that manage their own stock hold their own pool, others draw on the product's; backorder products and bundles are not held. Ended holds are swept by the abandoned-carts job. Migration `20270317_150000_stock_hold`. Code: `src/features/ecommerce/server/stockHold.ts`, `pricing.ts`, `tests/int/stock-hold.int.spec.ts`.

**Where to find it:** /admin/globals/shop-extra-settings, Shop switches: Hold stock while a cart is in checkout and Stock hold minutes (15); no screen of its own for the hold

<a id="com-004"></a>
#### COM-004 · 23f Cart accessibility (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Task 20a SAML 2.0, sign-in button and self-service setup (16 Nov 2026)_

**23f Cart accessibility (built 16 Nov 2026).** Labelled quantity and remove buttons per product, a live region announcing item count and subtotal, focus to the cart heading after Remove. The 375 px check is a live check.

**Where to find it:** Public /cart: labelled quantity and remove buttons per line and live region; no admin setting

<a id="com-005"></a>
#### COM-005 · 23c Coupon, shipping estimate and tax on the cart (built 16 Nov 2026, part)

_Date: 16 Nov 2026 · Original group: Task 20a SAML 2.0, sign-in button and self-service setup (16 Nov 2026)_

**23c Coupon, shipping estimate and tax on the cart (built 16 Nov 2026, part).** `CartEstimate` on the cart page and in the mini cart: coupon code, country and postcode, then subtotal, discount, shipping, tax and estimated total from `/api/shop-quote`, the same server quote checkout uses, so the numbers match. Re-prices when the lines change. Code: `src/components/CartEstimate.tsx`.

**Where to find it:** Public /cart and mini cart (CartEstimate: coupon, country and postcode, shipping and tax estimate); no admin setting

<a id="com-006"></a>
#### COM-006 · 23b Mini cart drawer or dropdown (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Task 20a SAML 2.0, sign-in button and self-service setup (16 Nov 2026)_

**23b Mini cart drawer or dropdown (built 16 Nov 2026).** New Shop switches settings (Settings > Shop): What the cart button does (go to the cart page, slide-out drawer, dropdown) and Open after add to cart. Any link to `/cart` (header, cart button element, locale prefixed) and add to cart on the product page, the add to cart button and the visual editor add to cart element open it. It shows lines, quantity, remove, free-shipping bar, coupon, shipping estimate and tax, cross-sells and Checkout; focus is trapped, Escape closes and returns focus, quantity changes are announced. Migration `20270316_428000_mini_cart`. Code: `src/components/MiniCart.tsx`, `src/features/ecommerce/lib/miniCart.ts`, `/api/shop-cart-ui`, `tests/int/mini-cart.int.spec.ts`. English only; effects from the Spark picker are not wired yet.

**Where to find it:** /admin/globals/shop-extra-settings, Shop switches: What the cart button does and Open the drawer or dropdown after add to cart; public mini cart on any page

<a id="com-007"></a>
#### COM-007 · 28c Free-shipping progress bar (built 16 Nov 2026, part)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**28c Free-shipping progress bar (built 16 Nov 2026, part).** The cart page shows "Spend $X more for free shipping" with a progress bar (and "You have free shipping." once reached), using the lowest enabled Free over amount threshold across shipping zones. Hidden when no threshold is set. It is a hint: checkout still prices shipping from the address. English only. Code: `src/features/ecommerce/lib/freeShipping.ts`, `/api/shop-free-shipping`, `src/components/FreeShippingBar.tsx`, cart page, `tests/int/free-shipping-progress.int.spec.ts`. No migration.

**Where to find it:** Public /cart free-shipping progress bar; threshold comes from shipping zones at /admin/shop/shipping-zones

<a id="com-008"></a>
#### COM-008 · 17d Purchase limits against hoarders and bots (built 16 Nov 2026; waiting list, card fingerprint and bot chall

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**17d Purchase limits against hoarders and bots (built 16 Nov 2026; waiting list, card fingerprint and bot challenge still open).** New feature Purchase limits (off by default, switch on in Site Settings, Features; two lazy tables). Settings, Purchase limits: add rules for all products or one product (event tickets are products): most per person (over N days or ever), a wait in hours between orders, and an option to need a signed-in account with a verified email. A person is matched by account, by email (ignoring +tags and Gmail dots) and by delivery address; paid orders and orders still waiting for payment count, cancelled, refunded and failed ones do not, and the order already made from the same cart is not counted twice. The check runs when the order is priced (`buildOrderDraft`, so card, PayPal and offline checkouts all pass through it) and refuses with a clear sentence such as the limit and how many more can be ordered. A throttle of 20 checkout attempts per email per minute stops probing. Every refusal goes to a report with counts for the last day and week. If the feature is off or its tables cannot be read, orders go through. Code: `src/features/purchaseLimits/{logic,store,enforce}.ts`, `PurchaseLimitsPanel.tsx`, `/api/admin-purchase-limits`, hook in `ecom/payments/stripeAdapter.ts`, migration `20270316_190000_purchase_limits`, `tests/int/purchase-limits.int.spec.ts`.

**Where to find it:** /admin/purchase-limits (Purchase limits rules: all or one product, most per person, wait hours, signed-in account); switch on at /admin/settings/site, Features

<a id="com-009"></a>
#### COM-009 · 17c Quote, bid and item requests (built 16 Nov 2026; card payment, bid auctions and form feed still open)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**17c Quote, bid and item requests (built 16 Nov 2026; card payment, bid auctions and form feed still open).** New feature Quotes and requests (off by default, switch on in Site Settings, Features; one lazy table `eg_quote_requests`). Public page `/request-quote?kind=quote|bid|item&product=<id>&title=<name>` (and the `RequestForm` component) takes name, email, phone, quantity, details, needed-by date and, for an offer, the amount; it has a hidden bot field and is rate limited. The customer gets a received email and the shop's admin email gets a notice. Settings, Quotes and requests is the inbox: filter by status, write a quote (lines, price each, days open, terms, and an email message that can use merge tags such as `{{name}}`, `{{total}}`, `{{validUntil}}` and `{{link}}`), send it, decline or close a request, and read the activity log. Sending makes a fresh private link `/quote/<token>` (only its hash is stored). The customer reads the quote, accepts, declines or sends a counter-offer (a note and an optional amount, which puts the request back in front of staff). Accepting is atomic (a double click makes one order) and creates a Pending payment order on the first offline method the shop has switched on, with the payment instructions emailed; staff mark it paid with the usual order action. Quotes past their date show as expired at once and are closed when the inbox is opened. Code: `src/features/quotes/{logic,store,service}.ts`, `RequestForm.tsx`, `QuoteView.tsx`, `QuotesAdminPanel.tsx`, `/api/quote-request`, `/api/quote-view`, `/api/admin-quotes`, `app/(frontend)/{request-quote,quote/[token]}`, migration `20270316_180000_quotes`, `tests/int/quotes-logic.int.spec.ts`.

**Where to find it:** /admin/quotes (Quotes and requests inbox); public /request-quote?kind=quote|bid|item; switch on at /admin/settings/site, Features

<a id="com-010"></a>
#### COM-010 · 16j Storefront currency sweep (built 16 Nov 2026; product screen redesign still open)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**16j Storefront currency sweep (built 16 Nov 2026; product screen redesign still open).** Checked every place that formats a shop price. Fixed the ones that ignored the shop currency: the product page structured data (offers were always AUD), event ticket offers in the page structured data, the Wishlist page prices, and the admin new order email total. Other AUD defaults are fallbacks that only apply when no currency is passed, and every storefront caller passes the shop currency. Pre-order behaviour (button text, release date, cart rules) is already covered by `shop-extra-preorders-wave11` and `preorders-variation-images-wave9`. Test: `tests/int/shop-currency-follow.int.spec.ts`.

**Where to find it:** No UI (backend only): tests/int/shop-currency-follow.int.spec.ts; affects storefront prices on /shop, /wishlist and product page structured data

<a id="com-011"></a>
#### COM-011 · 16i Donations (built 16 Nov 2026; recurring and goal bar still open)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**16i Donations (built 16 Nov 2026; recurring and goal bar still open).** A simple product has a Donation group: tick Is a donation and the buyer sets the amount (name your price rules, so the lowest amount is the minimum price field), with suggested amounts as buttons, a largest amount checked on the server, a campaign name, an optional Give anonymously tick box, and receipt wording. The page shows Donate, the amount buttons and the tick box. The confirmation email (paid and completed) adds a thank you per donation (amount, campaign, anonymous) and the receipt wording once, where the shop puts its ABN and tax text. Order lines keep the campaign, and Shop reports has Donations by campaign with a CSV. A monthly donation is a donation product that is also a subscription product (existing subscription fields). Code: `ecom/lib/donations.ts`, `catalogue.ts`, `storefront.ts`, `server/pricing.ts`, `hooks/cartHooks.ts`, `server/emails.ts`, `shopReports/queries.ts`, `ProductPurchase.tsx`, migration `20270316_150000_product_donations`, `tests/int/donations.int.spec.ts`.

**Where to find it:** /admin/shop/products > simple product > Donation group (Is a donation, suggested amounts, campaign); Donations by campaign on /admin/shop-reports

<a id="com-012"></a>
#### COM-012 · 16h Checkout handoff from forms (built 16 Nov 2026; order bump and upsell still open)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**16h Checkout handoff from forms (built 16 Nov 2026; order bump and upsell still open).** In the visual editor, Form tab, Go to checkout: switch it on and name the product (number, optional variation id, quantity) or a choice field whose option values are product numbers (`12` or `12:variationId`), and map checkout details to form field names (email, full name, phone, street, suburb, state, postcode, country, order note). After the entry is saved the visitor is sent to `/checkout?handoff=...`; the checkout adds the product to the cart, fills the email and address, puts the phone and note in the checkout fields, and removes the code from the address. The handoff only names a product and details; prices, stock and totals come from the cart as always. The settings come from the form, so a visitor can only pick products the form's own choice field offers. Code: `src/features/forms/checkoutHandoff.ts`, `submit.ts`, `config.ts`, `FormSettingsPanel.tsx`, `src/components/CheckoutForm.tsx`, `CheckoutExtras.tsx`, `tests/int/form-checkout-handoff.int.spec.ts`. No migration.

**Where to find it:** Visual editor > form > Form tab > Go to checkout (product number and checkout detail mapping); visitors land on public /checkout?handoff=...

<a id="com-013"></a>
#### COM-013 · 16f Pay-later messaging (already built, verified 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**16f Pay-later messaging (already built, verified 16 Nov 2026).** The "or 4 payments of $X with Afterpay" and Klarna lines already show on the product page and the cart (`components/PayLaterMessage.tsx`), only when the method is on, the Show messaging setting is on, and the shop currency and the amount fit the provider's range; the setting hides them. Added `tests/int/pay-later-messaging.int.spec.ts` to lock the rules in. Stripe sandbox check is in Task 14.

**Where to find it:** Public product page and /cart (Afterpay and Klarna lines); Show messaging switch in /admin/settings/commerce, payment settings

<a id="com-014"></a>
#### COM-014 · 16e Product feeds per channel and Pinterest (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**16e Product feeds per channel and Pinterest (built 16 Nov 2026).** Feeds are records (table `eg_product_feeds`, lazy with the ecommerce feature) managed at Settings, Product feeds: name, channel (Google Merchant XML, Meta CSV, Pinterest CSV, generic CSV, generic XML), currency (from the display currencies, falls back to the shop currency when no usable rate), price tier (a customer type, uses the Price tiers at quantity 1), category and tag slug, include out of stock, on or off. Each feed has a secret address `/feeds/custom/<32 hex>.xml` or `.csv`, a New address button to rotate it, and a Preview of the first 20 rows plus what the channel would reject (missing columns, duplicate ids, long titles). Password protected products never appear. The two built-in feeds are unchanged. Code: `ecom/lib/feedRecords.ts`, `ecom/server/feedRecords.ts`, `loadFeedFor` in `ecom/server/feeds.ts`, `/api/admin-product-feeds`, `ProductFeedsPanel`, migration `20270316_140000_product_feeds`, `tests/int/product-feeds.int.spec.ts`.

**Where to find it:** /admin/product-feeds (Product feeds: channel, currency, price tier, address, Preview); public /feeds/custom/<token>.xml or .csv

<a id="com-015"></a>
#### COM-015 · 16d Pricing rules by customer variables and preview (built 16 Nov 2026; wholesale mode still open)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**16d Pricing rules by customer variables and preview (built 16 Nov 2026; wholesale mode still open).** Pricing rules (Shop switches) can now match on customer lifetime spend (paid orders by email, less refunds), number of past orders and shipping country, next to the existing quantity, subtotal, category and role rules. Company or member group already worked through the role rule (a role name, a company name or `company:<slug>`; price tiers match the same way, so "match tiers by company" from Task 4 is covered). A rule "spend over 5000 gets 10 percent" shows in the rules taken off the cart and the order. New admin screen Pricing preview (`/admin/pricing-preview`, in Shop settings links) runs the real checkout calculation for a customer email, country and cart, so the preview matches the real cart. Code: `ecom/lib/pricingRules.ts`, `ecom/server/customerStats.ts`, `/api/admin-pricing-preview`, migration `20270316_130000_pricing_rule_customer_conditions`, tests `tests/int/pricing-rules-customer.int.spec.ts`.

**Where to find it:** /admin/pricing-preview (Pricing preview); pricing rules in /admin/globals/shop-extra-settings, Dynamic pricing rules

<a id="com-016"></a>
#### COM-016 · 16c Local pickup method (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**16c Local pickup method (built 16 Nov 2026).** The existing Local pickup shipping method takes a list of locations (one per line: name, address, hours, instructions). Checkout shows one choice per location (the option id carries the location, so every payment method works unchanged), the order keeps the chosen place, the packing slip says "Collect from", and ticking "Ready for pickup" on the order emails the customer once (Shop switches: on by default, wording editable). Done as a tick box plus a timestamp, not a new order status, because paid-status lists in reports, numbering, stock and course access would otherwise need changing everywhere; the order stays Processing until you complete it. Code: `ecom/lib/pickup.ts`, `lib/shipping.ts`, `server/orderHooks.ts`, migration `20270316_120000_local_pickup`, test `tests/int/local-pickup.int.spec.ts`.

**Where to find it:** /admin/shop/shipping-zones (Local pickup method, one location per line); Ready for pickup tick box on /admin/shop/orders > order

<a id="com-017"></a>
#### COM-017 · 16a Carton and pallet quantity (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**16a Carton and pallet quantity (built 16 Nov 2026).** Products have a Packaging group (units per carton, cartons per pallet, sell in single units, whole cartons or whole pallets, round up, minimum cartons). The cart and checkout refuse an off-size quantity with a plain message (`resolveCartLine`), or raise it to the next full carton or pallet when Round up is on (cart save hook); the storefront box steps by the carton or pallet size and shows "Sold in multiples of 12"; order lines keep the carton size, so the invoice and packing slip read "2 cartons (24 units)"; CSV import and export carry five new columns. Rules in `ecom/lib/packaging.ts`, migration `20270316_110000_product_packaging`, test `tests/int/packaging-quantity.int.spec.ts`.

**Where to find it:** /admin/shop/products > product > Packaging (cartons and pallets) group; public product page quantity box steps by carton

<a id="com-018"></a>
#### COM-018 · Quote text in other languages (12c leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Quote text in other languages (12c leftover, built 17 Nov 2026).** 59 new UI string keys in all twelve dictionaries: `store.quote.*` for the public request form, the quote page (`QuoteView`, heading from `storeTexts()` on `/quote/[token]`, amounts and dates formatted with the visitor's locale) and the request button default text (`requestHref` takes the defaults as a third argument), and `email.quoteReceived|quoteSent|quoteExpiring|quoteBidLost` plus `email.quoteKind.*` for the customer emails. `sendQuoteEmail` and the expiry sweep look up the customer's language with `localeForRecipient` and pass it through `renderQuoteMail` to `renderEmailTemplate`, so wording the site typed in Email templates still wins. The staff emails (new request, counter-offer, accepted, declined), the account Quotes section and the admin panels stay English. No migration. Tests in `tests/int/quote-translations.int.spec.ts`.

**Where to find it:** No admin screen of its own: translations at /admin/translations; public quote page /quote/<token> and request form /request-quote

<a id="com-019"></a>
#### COM-019 · Editable quote emails (12c leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Editable quote emails (12c leftover, built 17 Nov 2026).** The eight quote emails (received, new request, quote sent, expiring, offer not successful, counter-offer, accepted, declined) are templates `quoteReceived`, `quoteAdminNew`, `quoteSent`, `quoteExpiring`, `quoteBidLost`, `quoteCounter`, `quoteAccepted`, `quoteDeclined` in `src/features/email/templateDefaults.ts` (the built-in wording moved there; `QUOTE_EMAILS` in `quotes/logic.ts` now reads it), with wording groups and design fields in the Email templates global (`src/globals/EmailTemplates.ts`), labels and test samples, so they show in Email templates, the email designer and test sends. `renderQuoteMail` (`src/features/quotes/mail.ts`) renders them through `renderEmailTemplate` (site wording and design, built-in wording when blank or unreadable) and fills `{{message}}` with the staff note; `sendQuoteEmail`, the expiry reminder and the auction sweep all use it. Migration `20270318_230000_quote_email_templates` adds 24 text columns to `eg_email_templates`. The baseline file was edited by hand for it (the table SQL produced by running the same ALTERs in SQLite, the migration list entry and header), because `fresh-baseline-parity` fails in the cloud container before it reaches the regeneration step (an unrelated ALTER on `_eg_products_v`); a check that the baseline columns equal the generated schema columns passed. Run `REGENERATE_BASELINE=1` on a machine where that spec runs to confirm. English only. Tests in `tests/int/quote-email-templates.int.spec.ts`.

**Where to find it:** /admin/settings/communication > Email templates (quoteReceived, quoteSent, quoteExpiring, quoteBidLost and the other quote emails)

<a id="com-020"></a>
#### COM-020 · Quote link in the account portal (12c leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Quote link in the account portal (12c leftover, built 17 Nov 2026).** Account, Bookings has a Quotes and requests section (`src/features/quotes/MyQuotes.tsx`, shown with a confirmed email while Quotes is on) listing the customer's requests by email with status, total and valid-until date. Open quote (`OpenQuote.tsx`) posts to `/api/account-quote-link`, which checks the request's email is the account's confirmed email, makes a new private token (only its hash is stored, `setTokenHash`), notes `Opened the quote from their account.` in the activity, and answers the `/quote/<token>` address. The link in the earlier email stops working, which is the price of storing only a hash. Offered only for quoted, countered and accepted requests that are not past their date (`portalCanOpen`). English only. No migration. Tests in `tests/int/quote-portal-link.int.spec.ts`.

**Where to find it:** Public /account/bookings (Quotes and requests section), Open quote link to /quote/<token>; shown while Quotes and requests is on

<a id="com-021"></a>
#### COM-021 · Files on a request (12c leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Files on a request (12c leftover, built 17 Nov 2026).** The public request form has an Attach files box (up to 5). With files it posts multipart to `/api/quote-request`, which checks them with the Media settings allow-list and the file's own bytes (`checkQuoteFiles` in `src/features/quotes/attachments.ts`) before the request is saved, so a refused file makes no request. Files go to the media bucket under `quote-uploads/<request number>/`, a prefix the public media route refuses. No migration and no column: the request number in the key is the link, and files are listed by prefix. Admins see download links on each request (`/api/admin-quote-file`, admin only, sent as downloads with a sandbox CSP); deleting a request deletes its files. Forms feeding a request keep their own file fields on the form entry. Tests in `tests/int/quote-attachments.int.spec.ts`.

**Where to find it:** Public /request-quote (Attach files, up to 5); admin download links on /admin/quotes > request

<a id="com-022"></a>
#### COM-022 · Request buttons (12c leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Request buttons (12c leftover, built 17 Nov 2026).** A `request-button` element (Commerce, `src/lib/elements/requestButtonDefs.ts`, renderer `src/components/blocks/elements/RequestButtonServer.tsx`, a server element in `SITE_ELEMENT_TYPES`) links to `/request-quote` for a request type (quote, offer, item), with optional button text, product number, style, size and alignment. On a product page, or in the single product template, it is about the page's product (read from the block context, name passed as `title`); a product number overrides that. It renders nothing while Quotes and requests is off. No migration. English only (the default wording is the request type name). Tests in `tests/int/request-button-element.int.spec.ts`.

**Where to find it:** Visual editor > Commerce > Request button element (on product pages or the single product template); shows only while Quotes and requests is on

<a id="com-023"></a>
#### COM-023 · Form-fed requests (12c leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Form-fed requests (12c leftover, built 17 Nov 2026).** A form built in the visual editor can feed the quotes feature: Form settings, Send as a request (`requestFeed` in the form's `formConfig`, normalised in `src/features/forms/requestFeed.ts`, no migration). The settings pick the request type (quote, offer or item), an optional product or a choice field whose option values are product numbers, and which form fields fill name, email, phone, quantity, details, needed by and offer. After the entry is stored, `feedRequest` in `src/features/forms/submit.ts` builds the same body the public request form posts, runs it through `parseRequest` and the bid minimum and end checks, saves the request, and sends the received and admin new emails. Details default to a summary of all answers. An entry that does not make a valid request (bad email, offer under the minimum) is still saved as an entry and logged, and Quotes switched off skips the request. Tests in `tests/int/form-request-feed.int.spec.ts`.

**Where to find it:** Visual editor > form settings > Send as a request (request type, product, field mapping)

<a id="com-024"></a>
#### COM-024 · Bid mode (12c leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Bid mode (12c leftover, built 17 Nov 2026).** A simple product has an Offers (bids) section: a minimum offer and an end time (migration `20270318_190000_bid_mode`, `bid_minimum`, `bid_ends_at` and the `version_` pair). `/api/quote-request` refuses a bid under the minimum or after the end (`bidRefusal`). When the end time passes, `runAuctionSweep` (`src/features/quotes/auctions.ts`, run inside the Reminder emails cron job) turns the highest unanswered offer (earliest wins a tie, `auctionWinner`) into a quote at its own price valid for 7 days and emails the accept link (`auctionQuote.ts`), and declines every other offer with a Your offer was not successful email (`bidLost` in `QUOTE_EMAILS`). Products with no end time are left for staff to quote or decline by hand. The offer form is still dropped on a page or product with kind bid and the product number; a built-in button on the product page is part of the open request buttons item. English only. Tests in `tests/int/quote-auctions.int.spec.ts`.

**Where to find it:** /admin/shop/products > simple product > Offers (bids) section (minimum offer, end time); bids handled at /admin/quotes

<a id="com-025"></a>
#### COM-025 · Waiting list with held places (12d leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Waiting list with held places (12d leftover, built 17 Nov 2026).** Shop switches has Waiting list mode (Emailed all at once, the old behaviour, or Offered a held place in order) and Hold hours (default 24). In order mode a restock, or any product save that frees places, offers each free place to the earliest back-in-stock sign-ups, one per person, and emails them (`src/features/ecommerce/waitingList.ts`, pure rules in `lib/waitingList.ts`). An offer sets the sign-up to Offered with a Hold until time; checkout (`resolveCartLine` through `loadPricedLines`) leaves held places free for everyone but the holder, matched on checkout email. A paid order marks the offer Purchased; the Data clean-up job ends lapsed holds (Expired) and offers the place to the next in line. Migration `20270318_210000_waiting_list` adds `waiting_list_mode` and `waiting_list_hold_hours` to `eg_shop_extra_settings` (Shop settings is at the 100-column limit) and `hold_until` to `eg_stock_subscriptions`. Needs stock tracked on the product; unmanaged stock offers one place at a time. English only. Tests in `tests/int/waiting-list.int.spec.ts` and `waiting-list-service.int.spec.ts`.

**Where to find it:** /admin/globals/shop-extra-settings: When stock returns, back-in-stock sign-ups are (Offered a held place in order) and Waiting list hold hours

<a id="com-026"></a>
#### COM-026 · Card fingerprint match for purchase limits (12d leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Card fingerprint match for purchase limits (12d leftover, built 17 Nov 2026).** When a card payment succeeds (`finalizePaidIntent`), the card's Stripe fingerprint (an opaque id, never the number) is saved against the order in `eg_purchase_card_prints` (only while Purchase limits is on; migration `20270318_230000_card_prints`, table owned by the `limits` feature). `priorPurchases` in `src/features/purchaseLimits/store.ts` then also counts orders paid with a card that any of the buyer's matched orders (same account, email or address) used, so one person behind several emails and addresses is one person. Missing table or Stripe error means no link, never a refused sale. Capture in `purchaseLimits/cardPrint.ts`. Tests in `tests/int/purchase-limit-card-match.int.spec.ts`. Orders paid before this change have no fingerprint.

**Where to find it:** No UI (backend only): src/features/purchaseLimits/store.ts (card fingerprint); rules are set at /admin/purchase-limits

<a id="com-027"></a>
#### COM-027 · Atomic last place for purchase limits (12d leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Atomic last place for purchase limits (12d leftover, built 17 Nov 2026).** The limit check used to read earlier orders and the order was written later, so two near-simultaneous orders could both pass. `checkRules` in `src/features/purchaseLimits/enforce.ts` now claims the place first (`claimPlace`, one row per cart and product in `eg_purchase_limit_claims`, kept 10 minutes, migration `20270318_240000_limit_claims`, table owned by the `limits` feature) and only then counts orders and other carts' live claims by the same person (account, email or address). Two racing orders can both be refused but never both pass; a refused order lets go of its claim; a cart with an order is counted by the order, not its claim. An abandoned payment holds the place for up to 10 minutes. Tests in `tests/int/purchase-limit-last-place-race.int.spec.ts` (interleaved callers on an in-memory SQLite, including the old race with the claim table removed).

**Where to find it:** No UI (backend only): src/features/purchaseLimits/enforce.ts (checkRules, claimPlace); rules are set at /admin/purchase-limits

<a id="com-028"></a>
#### COM-028 · Quote expiry reminder and sweep (12c leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Quote expiry reminder and sweep (12c leftover, built 17 Nov 2026).** `runQuoteSweep` in `src/features/quotes/expiry.ts` runs inside the Reminder emails cron job (every 5 minutes): it closes quotes past their validity date and emails the customer once when an open quote ends within 3 days (`expiring` wording in `QUOTE_EMAILS`). The reminder is noted in the quote activity as `Expiry reminder sent for <date>`, so a re-sent quote with a new date is reminded again. The email has no link (only a hash of the token is stored); it points back to the earlier quote email. No migration. English only. Tests in `tests/int/quote-expiry.int.spec.ts`.

**Where to find it:** No UI (backend only): src/features/quotes/expiry.ts (runQuoteSweep, inside the Reminder emails cron job); quote status shown at /admin/quotes

<a id="com-029"></a>
#### COM-029 · Card expiry warning (13a leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Card expiry warning (13a leftover, built 17 Nov 2026).** Once a day (03:00 UTC, inside the `member-dunning` job) `sweepCardExpiry` in `src/features/billing/cardExpiry.ts` reads the card on each active membership and active or past-due shop subscription from Stripe and emails the person when it expires within 30 days, with an update-card link (Stripe billing portal, else the account page). One email per card expiry: a `Card expiry warning sent for MM/YYYY` line in the membership notes or subscription history stops repeats. English only. Tests in `tests/int/card-expiry.int.spec.ts`. Shop subscription dunning (own retry schedule and grace) is not built: shop subscriptions keep Stripe's own retries and the existing failed-payment email.

**Where to find it:** No UI (backend only): src/features/billing/cardExpiry.ts (daily member-dunning job); emails members whose card expires within 30 days

<a id="com-030"></a>
#### COM-030 · Order bump (11h leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Order bump (11h leftover, built 17 Nov 2026).** A product has an Order bump section: pick one simple product and optional wording. While that product is in the cart the checkout shows a tick-box offer (`src/components/OrderBump.tsx`, `/api/shop-order-bump`); ticking adds the product to the cart, unticking removes it. Skipped when the product is unpublished, protected, out of stock or not simple. Migration `20270318_140000_order_bump` adds `order_bump_product_id` and `order_bump_headline` (and the `version_` pair). English only.

**Where to find it:** /admin/shop/products > simple product > Order bump section (pick one product and wording); tick box shown on public /checkout

<a id="com-031"></a>
#### COM-031 · Failed payment email wording (13a leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Failed payment email wording (13a leftover, built 17 Nov 2026).** Settings, Members, Emails has a subject and body for each of the five dunning emails (failed, retry, ended, downgraded, recovered); a blank one keeps the built-in text. Migration `20270318_130000_member_dunning_emails`; `dunningWording` in `src/features/members/dunning.ts`, used by `dunningRun.ts`. The wording lives in Members settings, not the Email templates screen (that screen's global is column-limited). English only.

**Where to find it:** /admin/settings/commerce, Member settings > Emails (subject and body for the five dunning emails)

<a id="com-032"></a>
#### COM-032 · Pay a quote by card (12c leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Pay a quote by card (12c leftover, built 17 Nov 2026).** The quote page has Accept and pay by card next to the offline option. `acceptQuote` in `src/features/quotes/service.ts` makes the order (payment method stripe, pending) and a Stripe Checkout session with `orderID` in the payment intent metadata, so the existing `payment_intent.succeeded` webhook marks it paid. A failed session cancels the order and puts the quote back. Tests in `tests/int/quote-card-payment.int.spec.ts`.

**Where to find it:** Public quote page /quote/<token>: Accept and pay by card button next to the offline option

<a id="com-033"></a>
#### COM-033 · Purchase limit message and trusted customers (12d leftovers, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Purchase limit message and trusted customers (12d leftovers, built 17 Nov 2026).** Each rule has an editable refusal message (`{{product}}` merge field) and an exceptions list of emails the rule never refuses (stored normalised, one per line). Migration `20270318_110000_purchase_limit_message_exempt` adds `message` and `exempt_emails` to `eg_purchase_limit_rules`; logic in `src/features/purchaseLimits/logic.ts`, panel in `PurchaseLimitsPanel.tsx`. Tests in `tests/int/purchase-limits.int.spec.ts`.

**Where to find it:** /admin/purchase-limits > rule > refusal message ({{product}} merge field) and exempt emails list

<a id="com-034"></a>
#### COM-034 · Composite products (11b, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Composite products (11b, built 17 Nov 2026).** New product type Composite (build your own kit). In the product editor, Kit choices holds two lists: Items to choose from (step name, a simple product, price mode Included, Adds a price or Its own price less a percentage, default ticked) and optional Step rules (help text, required, fewest and most items; a step with no rule is required and takes one item). The product's Regular price (and sale schedule) is the starting price; each pick adds to it. The product page shows a picker (radio buttons for one-item steps, tick boxes for several) with a live total, defaults preselected and out-of-stock items disabled. Picks ride on the cart line as JSON in a new `composite` column on `eg_carts_items`; the cart hook, checkout pricing and `/api/shop-composites` (cart display) all price from the database, check the rules and stock (items are tallied across lines with bundles and single products) and keep only the accepted picks. The order line name lists the picks and the order keeps a snapshot of the picked items (`bundleContents`), so stock decrement, oversold flagging and per-line refund restock reuse the bundle path. Tax, shipping class and weight come from the kit product plus the picked items' weights. Only simple, published, non name-your-price products can be offered; saving checks this. No new `eg_products` columns (two child tables per live and versioned copy). Code: `src/features/ecommerce/lib/composite.ts`, `server/composite.ts`, `collections/productComposite.ts`, `src/components/CompositePicker.tsx`, `src/app/(engage)/api/shop-composites/route.ts`, migration `20270317_265000_composite_products`, tests `tests/int/shop-composite.int.spec.ts`. Left open: a Save for later move is disabled for kit lines, and a kit cannot yet be its own source of stock (the kit product itself holds none).

**Where to find it:** /admin/shop/products > product type Composite > Kit choices (Items to choose from, Step rules); public product page shows the picker

<a id="com-035"></a>
#### COM-035 · Local pickup leftovers (11c, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Local pickup leftovers (11c, built 17 Nov 2026).** Pickup hours text such as `Mon-Fri 9-5; Sat 10-2` or `Sun closed` is read by `pickupClosedOn` in `src/features/ecommerce/lib/pickup.ts`; a location closed today gets `closedToday` on its shipping option and checkout shows "(closed today)" (the order is still allowed). The order confirmation and awaiting-payment emails add a "Collect from" block (unless the template places `{{pickup_location}}`), and the account order page shows the collection point and whether it is ready. English only. Tests in `tests/int/local-pickup.int.spec.ts`.

**Where to find it:** /admin/shop/shipping-zones (Local pickup hours, for example Mon-Fri 9-5); public checkout shows (closed today); /account/orders/<id> shows collection point

<a id="com-036"></a>
#### COM-036 · Header cart dropdown (23d)

_Date: 17 Nov 2026 (inferred from neighbouring entries) · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Header cart dropdown (23d):** Library > Commerce preset Header cart dropdown (compact lines and the subtotal with Checkout).

**Where to find it:** Visual editor > Library > Commerce presets > Header cart dropdown

<a id="com-037"></a>
#### COM-037 · Pre-checkout hold and countdown (23e)

_Date: 17 Nov 2026 (inferred from neighbouring entries) · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Pre-checkout hold and countdown (23e):** switch Also hold stock while shoppers view their cart (Shop switches, needs the checkout hold on; migration `20270317_200000_stock_hold_in_cart`). `/api/shop-stock-hold` (cart secret required, rate limited) takes the holds when the cart page opens (`server/cartHold.ts`) and returns when the earliest ends. `CartHoldNotice` shows the ticking countdown at the top of the cart totals; screen readers hear it only at the start and end. Holds are never taken when an item is added.

**Where to find it:** /admin/globals/shop-extra-settings, Also hold stock while shoppers view their cart; countdown shown on public /cart

<a id="com-038"></a>
#### COM-038 · Bundle holds (23e)

_Date: 17 Nov 2026 (inferred from neighbouring entries) · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Bundle holds (23e):** `resolveBundle` now returns the stock pool of each component (`pools`), merged into the cart's pools in `loadPricedLines`, so checkout holds a bundle's component stock.

**Where to find it:** No UI (backend only): src/features/ecommerce/server/bundles.ts (resolveBundle pools); controlled by the stock hold switches in /admin/globals/shop-extra-settings

<a id="com-039"></a>
#### COM-039 · Elements and /cart (23d)

_Date: 17 Nov 2026 (inferred from neighbouring entries) · Original group: Task 23 leftovers, third batch (cart lifetime follow-ups)_

**Elements and /cart (23d):** `MiniCartLinesPart` is the compact list the mini cart drawer now uses and is the new Cart lines (compact) element. Switch Build the cart page in the visual editor (Shop switches) makes `/cart` show the published page with slug cart (`server/cartPage.ts`); the built-in cart is `components/CartPageClient.tsx`.

**Where to find it:** Visual editor elements Cart lines (compact) and the cart page; /admin/globals/shop-extra-settings, Build the cart page in the visual editor

<a id="com-040"></a>
#### COM-040 · Cart expiry reminder (23e)

_Date: 17 Nov 2026 (inferred from neighbouring entries) · Original group: Task 23 leftovers, third batch (cart lifetime follow-ups)_

**Cart expiry reminder (23e):** Cart expiry reminder (days before) in Shop switches, off by default. `server/cartExpiry.ts` runs in the abandoned-carts job, emails a signed-out cart's owner once, only for a known address that has not unsubscribed. Column `expiry_reminder_at` on carts, migration `20270317_190000_cart_expiry_reminder`. English only.

**Where to find it:** /admin/globals/shop-extra-settings, Cart expiry reminder (days before); emails signed-out cart owners from the abandoned-carts job

<a id="com-041"></a>
#### COM-041 · Free-shipping bar per zone (23c)

_Date: 17 Nov 2026 (inferred from neighbouring entries) · Original group: Task 23 leftovers, third batch (cart lifetime follow-ups)_

**Free-shipping bar per zone (23c):** `/api/shop-free-shipping` takes country, state and postcode and uses the matching zone (`thresholdForAddress` in `lib/freeShipping.ts`); the bar reads the destination saved by the cart estimate and updates when it changes.

**Where to find it:** /admin/shop/shipping-zones (Free over amount per zone); public /cart free-shipping bar follows the destination

<a id="com-042"></a>
#### COM-042 · Empty cart suggestions (23c)

_Date: 17 Nov 2026 (inferred from neighbouring entries) · Original group: Task 23 leftovers, third batch (cart lifetime follow-ups)_

**Empty cart suggestions (23c):** an empty cart shows You might like with the newest in-stock products (`newestProducts` in `server/recommendations.ts`, `/api/shop-recommendations` with an empty list). Follows the Show product recommendations switch.

**Where to find it:** Public /cart when empty (You might like); follows Show product recommendations in /admin/globals/shop-extra-settings

<a id="com-043"></a>
#### COM-043 · 23e Cart lifetime setting (built 17 Nov 2026, part)

_Date: 17 Nov 2026 · Original group: Task 20a SAML 2.0, sign-in button and self-service setup (16 Nov 2026)_

**23e Cart lifetime setting (built 17 Nov 2026, part).** Shop switches: Cart lifetime (days), 30 by default, 1 to 365. The clean-up job deletes untouched guest carts older than that; account and paid carts stay. Migration `20270317_180000_cart_lifetime`. Code: `lib/cartLifetime.ts`, `accountCart.ts` (`sweepGuestCarts`), `cron/jobs.ts`, tests in `tests/int/guest-cart.int.spec.ts`. Still open: the expiry reminder email.

**Where to find it:** /admin/globals/shop-extra-settings, Cart lifetime (days), 30 by default

<a id="com-044"></a>
#### COM-044 · 23c Per-line stock warnings (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 20a SAML 2.0, sign-in button and self-service setup (16 Nov 2026)_

**23c Per-line stock warnings (built 17 Nov 2026).** The cart lines show a red message when the quantity in the cart can no longer be bought (stock or limits), using the same catalogue rules as add to cart. The server decides again at checkout. Code: `src/components/CartParts.tsx`.

**Where to find it:** Public /cart: red message on lines that can no longer be bought; no admin setting

<a id="com-045"></a>
#### COM-045 · 23d Cart elements for the visual editor (built 17 Nov 2026, part)

_Date: 17 Nov 2026 · Original group: Task 20a SAML 2.0, sign-in button and self-service setup (16 Nov 2026)_

**23d Cart elements for the visual editor (built 17 Nov 2026, part).** The cart page is now composed from four reusable parts, each also a visual editor element in the Commerce group: Cart lines (items, quantity, remove, save for later, empty message, saved list), Cart coupon and estimate (free-shipping bar, coupon, shipping estimate, tax, note and gift message), Cart cross-sells, and Cart subtotal and checkout. The Library has a Cart layout preset that places them in two columns. Code: `src/components/CartParts.tsx`, `src/lib/elements/wave66Defs.ts`, `Wave66Server.tsx`, `libraryCommercePresets.ts`, `tests/int/wave66-elements.int.spec.ts`. No migration. The `/cart` route itself is still the app's own page built from the same parts.

**Where to find it:** Visual editor > Commerce elements: Cart lines, Cart coupon and estimate, Cart cross-sells, Cart subtotal and checkout; Library > Cart layout preset

<a id="com-046"></a>
#### COM-046 · 23c Gift wrap flat fee (built 17 Nov 2026, part)

_Date: 17 Nov 2026 · Original group: Task 20a SAML 2.0, sign-in button and self-service setup (16 Nov 2026)_

**23c Gift wrap flat fee (built 17 Nov 2026, part).** Shop switches: Offer gift wrap at checkout (off by default) and Gift wrap fee. Checkout shows a Gift wrap tick box with the fee; the server prices it (`giftWrap` in `priceCart`, `giftWrapCents` in `computeOrderTotals`), taxes it like shipping, adds it to the total and stores it inside the order's shipping total with "Gift wrap requested." appended to the order note, so refunds, invoices and reports need no change. Migration `20270317_160000_gift_wrap`. Code: `src/features/ecommerce/lib/giftWrap.ts`, `totals.ts`, `pricing.ts`, `stripeAdapter.ts`, `CheckoutExtras.tsx`, `tests/int/gift-wrap.int.spec.ts`. The invoice shows the fee inside the Shipping line (no separate Gift wrap row yet).

**Where to find it:** /admin/globals/shop-extra-settings, Offer gift wrap at checkout and Gift wrap fee; tick box on public /checkout

<a id="com-047"></a>
#### COM-047 · 23c Cart note and gift message (built 17 Nov 2026, part)

_Date: 17 Nov 2026 · Original group: Task 20a SAML 2.0, sign-in button and self-service setup (16 Nov 2026)_

**23c Cart note and gift message (built 17 Nov 2026, part).** The cart page offers an Order note and This order is a gift with a gift message, only when the Order notes checkout field is switched on (`/api/shop-checkout-fields`). They are kept in the browser and pre-filled into that field at checkout (gift message written as "Gift message: ..."), so the order carries one note; the box is cleared once an order is placed. No migration. Code: `src/components/CartNoteBox.tsx`, `src/features/ecommerce/lib/cartNote.ts`, `tests/int/cart-note.int.spec.ts`.

**Where to find it:** Public /cart: Order note and gift message box (shown when the Order notes checkout field is on)

<a id="com-048"></a>
#### COM-048 · 23c Save for later (built 17 Nov 2026, part)

_Date: 17 Nov 2026 · Original group: Task 20a SAML 2.0, sign-in button and self-service setup (16 Nov 2026)_

**23c Save for later (built 17 Nov 2026, part).** Each cart line (without add-on answers) has Save for later; saved lines are kept in this browser (local storage, up to 30), listed under the cart, and Move to cart goes through the normal add to cart so stock and limits are checked again. Not saved to the account, so it does not follow the shopper across devices. No migration. Code: `src/components/SavedForLater.tsx`, `src/features/ecommerce/lib/savedForLater.ts`, `tests/int/saved-for-later.int.spec.ts`.

**Where to find it:** Public /cart: Save for later on each line and the saved list (kept in the browser only)

<a id="com-049"></a>
#### COM-049 · 11e field mapping and update schedule (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**11e field mapping and update schedule (built 17 Nov 2026).** Each custom feed has optional column templates for title, description, brand, GTIN, MPN, condition, Google category, product type, colour and size (text with `{field}` placeholders read from the product, dotted paths allowed, plain text used as written, a blank result keeps the built-in value, a bad condition is ignored; a mapped title on a variation keeps its variation label), and a rebuild interval of 15 or 30 minutes, 1, 6 or 24 hours (default 1 hour) that replaces the fixed hour in the feed cache. Columns `mapping` and `refresh_minutes` on `eg_product_feeds` from migration `20270318_200000_product_feed_mapping`. Edited in Settings, Product feeds. English only. Code: `src/features/ecommerce/lib/feedMapping.ts`, `feeds.ts` (`map` hook), `server/feedRecords.ts`, `ProductFeedsPanel.tsx`, test `tests/int/product-feed-mapping.int.spec.ts`.

**Where to find it:** /admin/product-feeds > feed > field mapping (title, description, brand, GTIN and more) and rebuild interval

<a id="com-050"></a>
#### COM-050 · 11e feed cache (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**11e feed cache (built 17 Nov 2026).** Custom feed addresses now serve a stored copy instead of building the whole catalogue on every request. The built text is kept per feed and site address in table `eg_product_feed_cache` (lazy with the ecommerce feature, migration `20270317_270000_product_feed_cache`), reused for up to an hour, and cleared when any product is saved or deleted and when a feed is edited, given a new address or deleted; the next request rebuilds it (the response header `x-feed-cache` shows `hit` or `miss`). The hour limit also picks up price tier, currency rate and settings changes. Feeds over 1.5 MB are built on each request. Code: `src/features/ecommerce/server/feedCache.ts`, `feedCacheHook.ts` (Products hooks), `src/app/(frontend)/feeds/custom/[token]/route.ts`, test `tests/int/product-feed-cache.int.spec.ts`. Still open: field mapping, update schedule, Merchant API sync.

**Where to find it:** No UI (backend only): src/features/ecommerce/server/feedCache.ts (table eg_product_feed_cache); public /feeds/custom/<token> sends x-feed-cache header

<a id="com-051"></a>
#### COM-051 · Task 11d wholesale mode (17 Nov)

_Date: 17 Nov 2026_

**Task 11d wholesale mode (17 Nov):** Shop switches > Wholesale mode (off by default): role name (default `wholesale`), hide prices from signed-out visitors or from everyone but approved wholesale accounts with custom text, minimum order value for wholesale accounts, and open applications. Hidden prices are removed server side from product cards, the product page (the view sent to the browser carries no prices, JSON-LD offers and the template price merge tag are dropped), the shop archive and its filters, and the cart quote and checkout refuse with the same text (`priceCart` in `server/pricing.ts`, `signedIn` input). Products have a Wholesale only checkbox (`wholesale_only`, migration `20270318_100000_wholesale`): hidden from lists, search, related and upsells (`excludeProtected`), 404 on the product page, refused on add to cart (`cartHooks.ts`) and at checkout, and filtered from REST and GraphQL reads (`wholesaleReadClause`). Minimum order is checked at the final checkout for wholesale accounts (admins exempt). Registration: `/account/wholesale` (signed-in customers, `/api/wholesale-apply`, rate limited) stores a pending row in `eg_wholesale_applications`; the Wholesale admin screen (`/admin/wholesale`, `/api/admin-wholesale`, admin only, audited) approves, rejects or removes access, and approving creates a company account owned by the applicant. Approved accounts get the wholesale role in their customer types (`customerTypesForUser`), so existing tiers and rules by role apply. Customer tags (`eg_customer_tags`, edited on the Wholesale screen) are customer types `tag:<name>` and a pricing rule condition "Customers with a tag". The product page shows the viewer's own tiers and a Wholesale minimum order note from the lowest wholesale tier quantity. Code: `lib/wholesale.ts` (pure), `server/wholesale.ts`, `components/WholesalePanel.tsx`, `WholesaleApplyForm.tsx`, test `tests/int/wholesale.int.spec.ts`. Follow-up (17 Nov): wholesale-only now applies to bundles at checkout, approving or rejecting an application emails the applicant (`sendDecisionEmail`, template name `wholesale.decision`, plain text, the admin's optional note included), and the cart estimate shows the minimum order and how much to add (`wholesaleMinOrder` in the `/api/shop-quote` answer). Follow-up (17 Nov): with wholesale mode on and prices hidden the public product feeds publish no rows (a feed has no viewer, so prices would show to everyone); secret-address custom feeds keep their prices and still leave wholesale-only products out. The cart minimum-order notice, product page minimum note, hidden-price text (when the owner leaves it blank), apply form, account page, admin Wholesale screen, Settings link and the approve/reject emails now use the shared UI strings (`store.wholesale.*`, `portal.wholesale.*`, `wholesale.*`, `email.wholesale.*`) in all twelve languages; an owner-typed hidden-price text is shown as typed.

**Where to find it:** /admin/globals/shop-extra-settings, Wholesale mode (role, Hide prices from, minimum order, Accept wholesale applications); /admin/wholesale; product Wholesale only tick box

#### COM-052 · Task 32 tracking emails editable, order completes, Delayed filter (29 Nov 2026)

_Date: 29 Nov 2026_

**Task 32 13b leftovers (29 Nov 2026):** the three tracking emails (out for delivery, delivered, delivery problem) are now in Email templates and the email designer (keys `trackingOutForDelivery`, `trackingDelivered`, `trackingException`; tags `{{customer_name}}`, `{{order_id}}`, `{{carrier}}`, `{{tracking_number}}`, `{{tracking_url}}`, `{{latest}}`, `{{site_name}}`). A blank field keeps the old built-in wording (`TRACKING_EMAILS` in `ecom/lib/tracking.ts`), and the Shop switches tracking-emails switch still turns them off. When every parcel on an order is delivered, a processing order is set to completed (refunded, held or cancelled orders are left alone). Orders list has a Delayed filter: shipped over a week ago and still processing. Migration `20270325_110000_tracking_email_templates`. Tests in `tests/int/tracking-complete-order.int.spec.ts`. `shop-shipping-flow.int.spec.ts` loads and passes again. English only (see the Task 32 translation item still open).

**Out for delivery text (29 Nov 2026):** Shop switches has Text the customer when a parcel is out for delivery (on by default; migration `20270327_100000_tracking_sms_switch`). Nothing is sent unless the site has a Twilio connection (Integrations > Communications > SMS), because `sendSms` refuses without one. Also needs the order's shipping phone in international format and a carrier, webhook or manual tracking update marking the parcel out for delivery; one text per parcel (`sendOutForDeliveryText` in `src/features/sms/shippedText.ts`, called from `recordTracking`). Tests in `tests/int/out-for-delivery-text.int.spec.ts`.

**Where to find it:** /admin/globals/email-templates (Out for delivery, Delivered, Delivery problem), the Email design page, /admin/collections/orders (Delayed link), `src/features/ecommerce/server/tracking.ts`

#### COM-053 · Task 32 shop subscription dunning (29 Nov 2026)

_Date: 29 Nov 2026_

**Task 32 13a leftover dunning (29 Nov 2026):** a failed shop subscription payment now starts a run with the same schedule as memberships (Settings, Members, Billing: retry days and grace days). First failure sets Past due, records the dates on the subscription and emails the customer. The hourly `member-dunning` job retries the open Stripe invoice on the schedule, emails a reminder after each failed retry, and cancels the Stripe subscription (status Cancelled, Subscription cancelled email) when the grace period ends. A paid invoice clears the run and sends a Payment went through email. Pure rules are shared with memberships (`src/features/members/dunning.ts`); effects in `src/features/ecommerce/subscriptions/dunning.ts`. Migration `20270325_120000_subscription_dunning` adds four columns to `eg_product_subscriptions`. Tests in `tests/int/subscription-dunning.int.spec.ts`. Not run against live Stripe: see Task 47.

**Where to find it:** /admin/collections/product-subscriptions (History lines, Past due status), /admin/settings (Members, Billing schedule), `src/features/ecommerce/subscriptions/dunning.ts`

#### COM-054 · Task 32 round 2 text, first part translated (29 Nov 2026)

_Date: 29 Nov 2026_

**Task 32 round 2 translations, first part (29 Nov 2026):** the three tracking emails (`email.tracking*` keys, used when a customer's language is known) and the storefront text for the checkout form (preparing, continue to payment, three error messages), the order bump fallback line, the booking widget confirmation (booked, emailed, manage link), and the service badge, Duration and With rows with hour and minute words (`store.checkout.*`, `store.bump.*`, `store.booking.*`, `store.service.*`, `store.duration.*`) are in all 13 dictionaries. `serviceBadge`, `serviceDetails` and `durationText` take an optional translator; English output is unchanged without one. Tests: the existing coverage and static-JSON specs.

**Where to find it:** the public shop checkout (/checkout), a service product card and page, the booking widget on a bookable page; keys in `src/features/uiStrings/keys.ts`

#### COM-055 · Task 32 round 2 text, second part translated (29 Nov 2026)

_Date: 29 Nov 2026_

**Task 32 round 2 translations, second part (29 Nov 2026):** the rest of the round 2 text is in all 13 dictionaries: the card expiry warning email, the booking confirmation and reminder emails, the quote default message and the auction winner message, the Appointments section of the account page and its cancel button, the booking manage page and its refund notes, the account-appointments and booking-create error messages, the event places per person messages, the bid refusal messages, and the Overdue tag on the review queue (reuses `tb.overdue`). Emails go out in the customer's account language (`localeForRecipient`), the booking confirmation in the visitor's language; no language is stored on bookings or subscriptions. Messages a route sends back use `requestText()` (`src/features/uiStrings/requestText.ts`). English wording is unchanged. Tests: the coverage and static-JSON specs plus `tests/int/booking-reminders.int.spec.ts`. Not translated and left English on purpose: the Overdue review email subject and the approval workflow help text (admin screens and staff emails).

**Where to find it:** account page > Appointments, /book/manage/<token>, booking and card expiry emails, event RSVP form errors, quote offer form errors, /admin/approval review queue; keys in `src/features/uiStrings/keys.ts`

#### COM-056 · Task 32 carrier tracking polling for Australia Post, DHL, UPS, FedEx (30 Nov 2026)

_Date: 30 Nov 2026_

**Task 32 13b carrier polling (30 Nov 2026):** the hourly tracking job now also asks Australia Post (Shipping and Mailing API `/track`, uses the ShipPing keys), DHL Express (MyDHL `/shipments/{n}/tracking`), UPS (Track API `/api/track/v1/details`) and FedEx (Track API `/track/v1/trackingnumbers`) where each parcel is. Sendle already did. Code in `src/features/ecommerce/shipping/carrier-tracking.ts`, one `track` method per adapter. ShipStation has no tracking-events API of its own, so ShipStation parcels keep using the webhook or the manual update. Written from each carrier's public API reference and tested with canned answers only (`tests/int/carrier-tracking-poll.int.spec.ts`); none has run against a real carrier account yet, so the live checks are in Task 47. Rates and labels for StarTrack, Couriers Please and Shippit (13c) are not built, they need those test accounts and API docs.

**Where to find it:** hourly job `pollTracking` in `src/features/ecommerce/server/tracking.ts`; order timeline in admin and `/account/orders/<id>`

<a id="com-058"></a>
#### COM-058 · Carton wording in cart, account, refund panel and manifest

_Date: 30 Nov 2026 · Original group: Task 30 (11a leftovers)_

Lines sold by the carton or pallet now read "2 cartons (24 units)" instead of a bare unit count: storefront cart and mini cart show "(2 cartons)" beside the quantity (`cartonNote` in `components/CartParts.tsx`), the account order page and the order edit refund panel use `describeQuantity`, and the printable order manifest carries `cartonSize` from the order snapshot. The CSV manifest stays in units. Order emails never printed line quantities, so nothing changed there. Invoice and packing slip already did this.

**Where to find it:** a product with units per carton and Sell in multiples of carton, in the cart, /account/orders/<id>, an order's refund panel and the manifest print.

<a id="com-059"></a>
#### COM-059 · Carton and pallet packaging per variation

_Date: 30 Nov 2026 · Original group: Task 30 (11a leftovers)_

Each variation can set its own units per carton, cartons per pallet, sell in multiples of (Same as product by default), round up and minimum cartons; anything left blank follows the product (`effectivePackaging` in `lib/packaging.ts`). The cart check (`resolveCartLine`), round-up on add (`cartHooks.ts`), the order line carton size (`pricing.ts`), the product page quantity box (per-option `qtyLimits` in `storefront.ts`, used by `ProductPurchase.tsx`) and the cart wording all use the chosen option's packaging. Migration `20270329_100000_variation_packaging` adds the columns to the variation table and its version copy. Help text translated into the twelve other languages. Test: `tests/int/packaging-quantity.int.spec.ts`.

**Where to find it:** a variable product, Variations, an option's carton fields.

<a id="com-060"></a>
#### COM-060 · Product editor tabs and first-product checklist (11j)

_Date: 30 Nov 2026 · Original group: Task 30 (11j)_

The product editor groups its option cards into tabs: General (name fields, attributes, variations, bundle and kit contents, donation), Pricing (pricing, quantity limits, order bump, bids), Inventory (stock, service, pre-order), Shipping (shipping and tax, downloads), Packaging, and Advanced (everything else). Every tab stays mounted so unsaved edits survive switching. A new product shows a four-step checklist. Tab names and checklist text are translated into the twelve other languages. Field labels and help text were already plain language with tooltips. Code: `src/admin/views/ProductTabs.tsx`, wired in `EditForm.tsx`, styles in `edit-collapse.css`, test `tests/int/product-tabs.int.spec.ts`. Left as accepted: advanced cards still show for every product type (their own conditions already hide the ones that do not apply); Composite (11b) is already built (COM-034); save for later is not offered for kit lines or lines with add-ons.

**Where to find it:** /admin/collections/products/create and any product.

<a id="com-061"></a>
#### COM-061 · Donation extras: monthly toggle, campaign total, tax receipt (11i)

_Date: 30 Nov 2026 · Original group: Task 30 (11i leftovers)_

A donation product can name a monthly donation product (Donation group, Make it monthly product, a second donation that is a subscription); the donate box then shows a Make it monthly tick box and adds that product at the chosen amount. With a campaign name the product page shows how much the campaign has raised (paid donation lines of every product with that campaign, `campaignRaised` in `shopReports/queries.ts`), and a progress bar and "raised of goal" when a goal is set. The account order page links to Print donation receipt (`/account/orders/<id>/receipt`): a printable receipt for the signed-in customer's own order listing only the donation lines, the campaign and each product's receipt wording (`donationReceiptOrder` in `lib/donations.ts`, reusing the invoice layout with the Receipt title). New text translated into the twelve other languages. No migration (a many-to-one list, stored in the relationship table, because the product version table is at D1's column limit). Tests in `tests/int/donations.int.spec.ts`. The goal progress bar as a visual-editor commerce widget stays with Task 29d.

**Where to find it:** a donation product (Donation group), its product page, and /account/orders/<id> after a donation.

#### COM-062 · Bulk create batch history and longer undo (11g)

_Date: 30 Nov 2026 · Original group: Task 30 (11g leftovers)_

Every bulk create batch is now stored (last 30, in `eg_kv` key `bulk-create-history`). Settings, Bulk create shows a Recent batches list with an Undo button per batch that still works after a reload. Undo removes drafts that are unpublished and either under a day old, or under 30 days old and never edited since they were made. Edited or published drafts are kept and reported.

**Where to find it:** Settings, Bulk create, Recent batches. Code: `src/features/bulkCreate/history.ts`, `run.ts`, `/api/admin-bulk-create`.

#### COM-063 · Bulk create screen in all languages, template choice settled (11g)

_Date: 30 Nov 2026 · Original group: Task 30 (11g leftovers)_

The Bulk create screen (Settings, Bulk create) text comes from the admin strings in all 13 languages. Template choice stays pages only: posts have no template, and a product's layout is its own block builder, so there is nothing to pick at creation. Nothing left open for 11g except the AI first draft (a live check, needs AI keys).

<a id="com-064"></a>
#### COM-064 · Coupon limits and verified buyers matched no orders; failing int specs fixed (was Task 45)

_Date: 24 Dec 2026 · Original group: Task 45_

- **Shop bug.** PR 992 made `like` match its text literally. Two order lookups still passed a wildcard (`j%`), so they found nothing: per-customer coupon limits were not enforced and no review was marked as a verified buyer. Both now use `emailCandidatesWhere` (`src/features/ecommerce/lib/email.ts`), which narrows by address without wildcards.
- **Specs.** `shop-review-fixes` and `preferences-access` build their own in-memory database, so they no longer clash with other specs over the shared local one. `cloudflare-worker` uses a stub of the built worker and needs no build. `shop-review-fixes` and `cloudflare-worker` run in CI again.
- **Checks.** PageSpeed skipped: no public page output changed. The security scan tool needs an interactive confirmation, so the diff was reviewed by hand instead. Live check line added.

**Where to find it:** `/admin/content/coupons` (limit per customer) and `/admin/content/product-reviews` (verified buyer).


<a id="cat-frm"></a>
### FRM: Forms, comments and spam

<a id="frm-001"></a>
#### COM-052 · Checkout order summary element (23d leftover, 29 Nov 2026)

_Date: 29 Nov 2026_

**Checkout order summary element (23d leftover, 29 Nov 2026):** new visual editor element Checkout order summary (Commerce group, heading and Show the items options) shows the cart items and the live totals (discount, shipping, gift wrap, tax, gift cards, store credit, total, to pay by card). It reads the quote that `CheckoutExtras` already fetches from `/api/shop-quote` through a small shared store (`src/components/checkoutSummaryStore.ts`), so the checkout form's payment, shipping, coupon and address state is untouched. While the element is on the page the form hides its own totals; without it the form is unchanged. Code: `src/components/CheckoutSummary.tsx`, `wave74Defs.ts`, `Wave74Elements.tsx`, `tests/int/wave74-elements.int.spec.ts`. No migration. Closes Task 40.

#### FRM-001 · Task 20 forms and embeds (31 Oct)

_Date: 31 Oct 2026_

**Task 20 forms and embeds (31 Oct):** #167 Form element in the visual editor (New form, Design the fields, Choose existing; the admin Forms list has no Create button; forms are not created in the admin any more; existing forms keep working); #170 form fields editor-only and RSVP verified-email; #175 pages that use a form on the Forms screens, and form fields in the page visual editor; #176 External embeds admin, first slice. Open: see Task 20.

**Where to find it:** /admin/content/forms (no Create button); forms are built in the visual editor (Form element > New form); External embeds at /admin/external-embeds

<a id="frm-002"></a>
#### FRM-002 · Task 3 forms and external embeds (PR #213, 2 Nov)

_Date: 2 Nov 2026_

**Task 3 forms and external embeds (PR #213, 2 Nov):** draft-only pages: a form used only in an unpublished draft lists its page on the Forms screens as a draft (the usage query reads drafts too). External embeds phase 2: a form can have several embeds, each a row in `eg_form_embeds` (migration 20270306_100000_form_embeds, which carries over existing embed keys, switch and websites, so placed snippets keep working) with its own hosted page at `/embed/<key>` (`/embed/forms/<key>` still works; numeric embed addresses do not), a source name, its own websites and a theme picked from the site's design: palette colour, heading or body font, site corner radius. The embed layout now uses the site's theme styles and fonts (it had its own colours). Submissions through an embed carry the source (`embedSource`, shown with the form in Forms). Decided: forms are still built only in the visual editor, whose form panel no longer holds the embed switch or websites (they are on Forms > External embeds); a post that is not through an embed is accepted from this site only; embed keys are random, not numeric ids; the shortcode keeps the form's own key. Live checks are in Task 6.

**Where to find it:** /admin/external-embeds (embeds per form with own websites and theme); /admin/content/forms lists draft-only pages that use a form

<a id="frm-003"></a>
#### FRM-003 · 26b Spam rules for forms (built 16 Nov 2026, forms only)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**26b Spam rules for forms (built 16 Nov 2026, forms only).** Form settings, Spam protection has Blocked words (one per line), Link limit (0 means none) and Blocked senders (email or domain per line). A submission that hits one is discarded with the normal success message, like a honeypot hit, and logged. Code: `src/features/forms/spamRules.ts`, `submit.ts`, `FormSettings.ts`, migration `20270316_380000_spam_rules`, `tests/int/spam-rules.int.spec.ts`.

**Where to find it:** /admin/settings/content, Form settings > Spam protection (Blocked words, Link limit, Blocked senders)

<a id="frm-004"></a>
#### FRM-004 · 27b Moderation (built 16 Nov 2026, first slice)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**27b Moderation (built 16 Nov 2026, first slice).** Admin > Comments (Data and System): tabs per status with counts, bulk approve, spam, trash or delete, reply as the site team, and settings: hold every comment, hold a person's first comment, hold comments with links, or publish at once; publish signed-in people at once; blocked words (a match is marked spam); reply levels; close after days. A spam comment looks accepted to the poster. `/api/admin-comments`.

**Where to find it:** /admin/comments > status tabs, bulk approve, spam, trash and settings (hold rules, blocked words, reply depth, close after days)

<a id="frm-005"></a>
#### FRM-005 · 27a Comments on blog posts (built 16 Nov 2026, first slice)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**27a Comments on blog posts (built 16 Nov 2026, first slice).** Switch Comments on in Site Settings, under Features. Each published blog post then shows a Comments block under its content: the approved comments as threads (replies up to a depth you set, 1 to 5; too-deep replies sit beside their parent), initials avatars, a form with name, email (never shown) and comment, a hidden honeypot field, and a Reply button. Comments close a set number of days after the post was published (0 never). Code: `src/features/comments/{core,store}.ts`, `components/CommentsSection*.tsx`, `/api/comments`, tables `comments` and `comment_settings`, migration `20270316_370000_comments`, `tests/int/comments-core.int.spec.ts`.

**Where to find it:** Public: a published blog post (/blog/<slug>) > Comments block. Switch on: /admin/settings/site > Features > Comments. Moderate: /admin/comments

<a id="frm-006"></a>
#### FRM-006 · Moderator email for new comments (22, built 17 Nov 2026, first slice)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Moderator email for new comments (22, built 17 Nov 2026, first slice).** A comment that lands Pending emails every admin address with an excerpt and a link to the Comments screen. Best effort, never blocks posting; `COMMENT_EMAILS_OFF=1` switches it off. Code: `src/features/comments/moderatorMail.ts`, `src/app/(engage)/api/comments/route.ts`, test in `tests/int/comments-core.int.spec.ts`. Live check: "Live check moderator comment email (22)".

**Where to find it:** No UI (backend only): src/features/comments/moderatorMail.ts (admin email for new pending comments; COMMENT_EMAILS_OFF=1 turns it off)

<a id="frm-007"></a>
#### FRM-007 · Spam rules on comments and reviews (21b, built 17 Nov 2026, first slice)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Spam rules on comments and reviews (21b, built 17 Nov 2026, first slice).** The site-wide form spam rules (blocked words, link limit, blocked senders in Settings > Forms) now also run on blog comments (`src/app/(engage)/api/comments/route.ts`) and product reviews (`src/features/ecommerce/reviewEndpoint.ts`). A hit is stored with the Spam status and the poster sees the normal thank-you, so a bot learns nothing. Reuses `checkSpamRules`. Live check: "Live check spam rules on comments and reviews (21b)".

**Where to find it:** /admin/settings/content > Form settings > Spam (blocked words, link limit, blocked senders); also applies to blog comments (/admin/comments) and /admin/shop/product-reviews

<a id="frm-008"></a>
#### FRM-008 · Site-wide CAPTCHA keys, test and look (Task 5, 21a, built 22 Nov 2026)

_Date: 22 Nov 2026 · Original group: Task 9, 28d Live review sources (built 22 Nov 2026)_

**Site-wide CAPTCHA keys, test and look (Task 5, 21a, built 22 Nov 2026).** Form settings > Spam protection has Test CAPTCHA keys (site key shape plus a siteverify call with a made-up token, for Turnstile or reCAPTCHA, whichever is chosen; route `admin-integration-checks` check `captcha`, `checkTurnstileKeys` in `remoteChecks.ts`) and Appearance (Visible or Invisible: Turnstile `interaction-only`; reCAPTCHA v3 is always invisible), used by forms and every sign-in/place widget. When the reCAPTCHA keys are empty in Form settings, the keys on the Integrations page are used (`getFormSettings`), so one saved pair serves everything. The places list (forms, sign-in, register, reset, magic link, comments, chat, reviews, back-in-stock, RSVP, checkout, offline orders) was built in 19a; a newsletter signup is an ordinary form, so it follows the forms setting. Migration `20270322_110000_captcha_appearance`. Live check: CAPTCHA keys and look.

**Where to find it:** /admin/settings/content > Form settings > Spam (Test CAPTCHA keys button, Appearance: Visible or Invisible); fallback reCAPTCHA keys: /admin/settings/site > Integrations

<a id="frm-013"></a>
#### FRM-013 · Task 39 comments closed: pages, products, element, own edit, report, paging, notices, ban list (30 Nov 2026)

_Date: 30 Nov 2026_

**Comments, the rest (22a to 22e, closed 30 Nov 2026).** Comments stay off until the Comments section is switched on in Site Settings under Features (`defaultEnabled: false`). New: comments work on posts, pages and products (`ref_type`), through a Post comments element (type `post-comments`, in Site elements; it reads the post, page or product being viewed, and a blog post whose layout already holds the element does not also show the built-in block). Comments settings (Admin > Comments): comments per page (0 shows all, top level only, with Previous and Next), newest first, an on or off switch for the moderator email (the `COMMENT_EMAILS_OFF=1` variable still works), email to the post author and to the person replied to when a comment goes up (bulk mail, so each carries an unsubscribe link and unsubscribed addresses are skipped; the commenter is never emailed about their own comment), signed-in people may edit or delete their own comment for 30 minutes, Gravatar pictures (off by default; only a SHA-256 hash of the email reaches the page), and a ban list of emails, domains and phrases (a match is dropped quietly and looks accepted). Visitors can press Report: three reports send an approved comment back to Pending, the admin list shows the count and Clear reports resets it. Each list row has Close comments here or Open comments here for that one item (stored as `type:id` in `closed_items`). Settings saves, status changes, deletes and per-item closes are written to the activity log (action update, collection comments). The comment form already honours the per-place CAPTCHA mode (19a), so 26a for Comments is covered. Third-party embeds stay out (decided: native only). Code: `src/features/comments/{core,store,notify,moderatorMail}.ts`, `components/{CommentsSection,CommentsPanel}.tsx`, `/api/comments`, `/api/admin-comments`, `src/components/blocks/elements/Wave63Server.tsx`, `src/lib/elements/wave63Defs.ts`, `BlockContext.commentRef`, migration `20270328_100000_comments_more`, tests in `tests/int/comments-core.int.spec.ts`. Live check: "Live check comments (Task 39)".

<a id="frm-012"></a>
#### FRM-012 · Task 39 comments: privacy export and erase, sort, schema.org markup (29 Nov 2026)

_Date: 29 Nov 2026_

**Comments privacy, sort and markup (22a, 22b, 22c leftovers, built 29 Nov 2026).** Privacy export now lists the customer's comments (matched by account or email: id, post, parent, text, status, date; no address hash). Privacy erase keeps comments as site content but rewrites the name to "Former commenter" and clears the email, account link and address hash (the count shows as `comments` in the request result). Public comment block: a Sort by choice (Oldest first or Newest first, top level, in the browser), a permalink on each date, and schema.org `Comment` and `Person` markup (author, name, dateCreated, text). Code: `src/features/privacy/{core,export,erase}.ts`, `src/features/comments/components/CommentsSection.tsx`, test in `tests/int/privacy-requests.int.spec.ts`. Live check: "Live check comments privacy and markup (Task 39)".

<a id="frm-009"></a>
#### FRM-011 · Task 15 34h5b Shared lists on custom fields (26 Nov 2026)

_Date: 26 Nov 2026_

**Task 15 34h5b (26 Nov 2026).** Select, radio and button group fields in a custom field group have a Shared list box above their choices. A list name (made in the visual editor under Form settings > Shared lists) replaces the field's own choices when the field groups are loaded, in the editor input, the public output and the server value check, so a list edited once updates forms and custom fields alike. An unknown list keeps the field's own choices. Code: `fields/customFields/types.ts`, `customFields/normalize.ts`, `customFields/server.ts`, `FieldGroupBuilderField.tsx`; test added to `tests/int/datasources-34h5.int.spec.ts`.

**Where to find it:** Admin > Custom fields > a select field > Shared list

#### FRM-010 · Task 15 34h5 Datasources: shared option lists (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 15 34h5 (23 Nov 2026).** Shared option lists edited once. In the visual editor, Form settings > Shared lists (admins) creates a list (name, title, one `Label | value` per line). A Dropdown, Radio or Checkbox field has a new Shared list box: type the list name and its choices replace the field's own, in the form view and in the submission check, because the form is filled in when loaded (`withDatasources` in `loadForm` and the Form block). An unknown or removed list keeps the field's own choices. Lists live in `eg_datasources`, created on first use. Code: `src/features/datasources/{core,store,withDatasources}.ts`, `api/admin-datasources/route.ts`, `SharedListsCard.tsx`, `FormSettingsPanel.tsx`, `forms/elementDefs.ts`, `forms/server.ts`; tests `tests/int/datasources-34h5.int.spec.ts`. Custom fields on other collections do not use shared lists yet.

**Where to find it:** Visual editor > Form settings > Shared lists; any choice field > Shared list

#### FRM-009 · Spam folder, rule actions and Akismet (Task 5, 21b, built 22 Nov 2026)

_Date: 22 Nov 2026 · Original group: Task 3 (Spark and Shine for every element), first batch (23 Nov 2026)_

**Spam folder, rule actions and Akismet (Task 5, 21b, built 22 Nov 2026).** Form settings > Spam protection has When a spam rule matches: Hold (default), Flag or Discard. Hold keeps a form entry that hit blocked words, the link limit, a blocked sender or Akismet with the Spam status (visitor sees the normal thanks; no emails, webhooks, requests or appointment slots); staff release it by setting its status to New in Form entries. Flag stores and delivers as normal with Possible spam at the start of the summary. Discard keeps nothing (the old behaviour). Reviews follow the same choice (hold = Spam status, flag = ordinary Pending, discard = nothing stored). New optional Akismet key (encrypted, admin only): when set, every form entry and review is also sent to Akismet; unreachable Akismet never blocks anyone. The Authentication page shows how many form entries, reviews and comments are held (total and this week). Code: `src/features/forms/{akismet,spamCounts,submit}.ts`, `reviewEndpoint.ts`, migration `20270322_100000_spam_rule_action`. Tests in `tests/int/spam-hold-akismet.int.spec.ts`. Live checks: spam rules (26b) and Akismet.

**Where to find it:** /admin/settings/content > Form settings > Spam (When a spam rule matches: Hold, Flag or Discard; Akismet API key); held entries: /admin/other/form-submissions; counts on /admin/authentication

<a id="cat-mem"></a>
### MEM: Members, companies and portal

<a id="mem-001"></a>
#### MEM-001 · Task 6 portal search, slice 1 (#152)

_Date: 31 Oct 2026 (inferred from neighbouring entries)_

**Task 6 portal search, slice 1 (#152):** search on /account finds orders, site pages and products. Live check in Task 6.

**Where to find it:** Public: /account > search box (orders, site pages, products)

<a id="mem-002"></a>
#### MEM-002 · Task 5 portal search, later slices (PR #191, 1 Nov)

_Date: 1 Nov 2026_

**Task 5 portal search, later slices (PR #191, 1 Nov):** own orders by number, bookings, subscriptions (authenticated `/api/account-search`), settings fields that link to their own anchors on the profile page, and English synonyms shared with site search (`src/features/search/synonyms.ts`). Six new strings in all 12 dictionaries; no migration. Decided: synonyms are English only; site live search uses the same synonyms (`src/features/search/synonyms.ts`). Live check in Task 6.

**Where to find it:** Public: /account > search box (own orders by number, bookings, subscriptions, setting links); site search /search uses the same English synonyms

<a id="mem-003"></a>
#### MEM-003 · Task 5 portal review (PR #216, 2 Nov)

_Date: 2 Nov 2026_

**Task 5 portal review (PR #216, 2 Nov):** account read-through: the order link, bookings heading and empty state (an unconfirmed address now says why), reorder failure message, a confirmation before removing an address, autocomplete on address fields, alert role for errors, a loading state for signed-in screens, translated privacy titles; the Asticore SaaS placeholder removed. Passkey decision: new Security setting "A passkey that verified the user skips the authenticator-app code", **off by default** (migration `20270308_100000_passkey_skip_two_factor`). Correction to the old note: user-verified passkeys already skipped the code; they now do so only when this is on. RSVP decision: keep the email match; bookings and the privacy export show only for a confirmed address, and a customer can now ask for the confirmation link (it was never sent when verification is off). Ratchet: `tests/int/type-ratchet.int.spec.ts` against `tests/int/type-ratchet-baseline.json` (any 249 to 167, eslint-disable 107 to 86). Checks: tsc, eslint, related vitest (passkeys, verification, RSVP, privacy, roles, pages tree, strings, fresh-install); cookie-consent SEO cases time out at 5 s under load and pass with a longer timeout. Matt's checks are in Task 6.

**Where to find it:** Public: /account (order link, bookings heading, address confirmation). Security setting: passkey skips the authenticator-app code, off by default: /admin/settings/security

<a id="mem-004"></a>
#### MEM-004 · Task 14 member groups and companies (9 Nov)

_Date: 9 Nov 2026_

**Task 14 member groups and companies (9 Nov):** companies already existed as organisations (members, teams, roles, invitations, per-document "visible to company"); added company-admin control over who inside the company reads each page, post, product or event: new permission `content:manage` (owners and admins have it, custom roles can carry it), table `eg_content_org_grants` (migration `20270313_100000_org_content_grants`, baseline regenerated, fresh-install specs extended), grants name members or teams and narrow only: no grants means every member (previous behaviour); owners, admins and `content:manage` holders always read; grants are dropped when a member leaves, a team is deleted or the company is deleted; the gate fails closed. Account company page has a Company content access section; strings in all 13 dictionaries. Customer types and API categories read a member's companies through `listOrgsForUser`. Files and downloads moved to open Task 14 (media is served public today). Live check in Task 20.

**Where to find it:** Public: /account/organizations/[id] > Company content access (per-page grants); permission content:manage at /admin/roles

<a id="mem-005"></a>
#### MEM-005 · 18j Organisation access helper (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**18j Organisation access helper (built 16 Nov 2026).** `src/features/organizations/access.ts` is the one place to ask which companies and teams a person is in and whether they may see a record: `loadOrgAccess(d1, userId)` (two small queries; unknown person or failed lookup gives no access), `mayAccessRecord(access, { organizationId, teamId, ownerUserId })` (true, false, or null for an unscoped record so the caller applies its own rule), `orgScopeClause(orgColumn, teamColumn, access, { ownerColumn, includeUnscoped })` for SQL lists, plus `isOrgMember`, `isOrgManager`, `sharesOrg`. Rules: the owner of a record, owners and admins of its company, members of its team (or any member when it names no team). For use by the shop (orders), forms (submissions), approval (requests) and the taskboard (tasks): add nullable `organization_id` and `team_id` columns on that table, then AND the clause into the list query and call `mayAccessRecord` on single reads. Wiring each of those lists is Task 15 and Task 10. Test: `tests/int/org-access-helper.int.spec.ts` (real SQL through node:sqlite). No migration.

**Where to find it:** No UI (backend only): src/features/organizations/access.ts (access helper used by shop, forms, approvals and taskboard)

<a id="mem-006"></a>
#### MEM-006 · 18a Dunning and retry for failed membership payments (built 16 Nov 2026; card-expiring warning and live Stripe

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**18a Dunning and retry for failed membership payments (built 16 Nov 2026; card-expiring warning and live Stripe test still open).** Settings, Members, Billing has three new settings: retry days (default `1,3,5,7`, days after the first failure), grace days (default 10, access kept) and what happens at the end (end the membership, or move to the free tier, which is the default tier in Registration). A failed renewal (`invoice.payment_failed`) now starts a run on the membership (started, attempts, next retry, access-until, all shown read-only): the member keeps access through the grace period (`grantsAccess` reads it), gets a failed-payment email with an update-card link (the Stripe billing portal when it is set up, otherwise the account page), and the hourly `member-dunning` job retries the open invoice on each retry day and emails again. When the grace period ends still unpaid the membership ends or moves to the free tier, the Stripe subscription is cancelled (the id is dropped first so the cancel webhook cannot undo a downgrade) and the member is told. A paid invoice or an active subscription clears the run and sends one thanks email. Each step is added to the membership's internal notes as a log. Settings, Past due members lists the chase with Retry card now and End now. The schedule is pure and tested by moving a clock through retries to the end. Code: `src/features/members/{dunning,dunningRun,webhooks,entitlement,settings}.ts`, `PastDuePanel.tsx`, `/api/admin-member-dunning`, cron job `member-dunning`, migration `20270316_210000_member_dunning`, `tests/int/member-dunning.int.spec.ts`.

**Where to find it:** /admin/settings/commerce > Member settings > Billing (retry days, grace days, end action); run list with Retry card now and End now at /admin/past-due-members

<a id="mem-007"></a>
#### MEM-007 · Task 22c company theming and portal layout (16 Nov)

_Date: 16 Nov 2026_

**Task 22c company theming and portal layout (16 Nov):** a company (organisation) sets its own logo (existing field), colours (main, accent, background, text), heading and body font (fixed safe stacks) and the order and visibility of the sections on its portal page; applies to every member of that company only, scoped to `.org-portal`, never the site theme. Data model decision: stored inside the organisation's own `metadata` JSON under `branding` and `layout`, so no table or migration; every value is validated on write and again on read (`src/features/organizations/branding.ts`), a free-form metadata edit keeps those keys. Owners and admins with `organization:update` use the Details section (`BrandingForm`); a site administrator overrides any company from /admin/security/organizations (`adminSaveOrganizationBranding`, works with customer organisations off, audited). Details can never be hidden. Texts in 13 languages. Tests: `tests/int/organization-branding.int.spec.ts`, 22c block in `tests/int/organizations.int.spec.ts`. Left out: a company-level admin-panel layout (the admin panel is for site staff; the company's dashboard is its portal page, which is what this configures), uploaded custom fonts, and locking a company out of changing its look.

**Where to find it:** Public: /account/organizations/[id] > Details (company colours, fonts, portal section order); site admin override: /admin/security/organizations

<a id="mem-008"></a>
#### MEM-008 · Task 22a ownership transfer and delegation (16 Nov)

_Date: 16 Nov 2026_

**Task 22a ownership transfer and delegation (16 Nov):** accounts here are companies (organisations). Transfer is now two steps: the owner picks a member (`requestOwnershipTransfer`), the member gets an email with a single-use link valid 7 days (`/account/transfer/[token]`, only a SHA-256 is stored), and the roles swap (new owner first, old owner becomes admin) only when that member, signed in as the named account, accepts; the offer can be declined or cancelled, a newer request replaces an older one, and nothing swaps if either person left meanwhile. Delegation: a real member lets another existing account act for them in one company for chosen rights and 1 hour to 90 days (`createDelegation`); rights are limited to what the delegator holds now and never include membership, role, delete or transfer rights (`DELEGABLE_ACTIONS`), a delegate cannot delegate or leave, and it dies on expiry, revoke (delegator, delegate or an owner) or when the delegator leaves. The delegate sees the company in their list with an "acting for" banner, every change they make is audited as `organization.delegate-action` with whose rights were used. Tables `eg_org_transfers` and `eg_org_delegations` (migration `20270316_420000_org_transfer_delegation`, baseline regenerated); code in `src/features/organizations/service.ts`, `store.ts`, `actions.ts`, `OrganizationScreens.tsx`; tests in the 22a block of `tests/int/organizations.int.spec.ts`. Left out: delegation across a person's own account outside companies (sign in as is still admin only), email to the delegate when access is granted, and a site-administrator view of all delegations.

**Where to find it:** Public: /account/organizations/[id] (ownership transfer and delegation); accept a transfer via the emailed link /account/transfer/[token]

<a id="mem-009"></a>
#### MEM-009 · Task 22a (now 17a) ownership transfer and delegation (16 Nov)

_Date: 16 Nov 2026_

**Task 22a (now 17a) ownership transfer and delegation (16 Nov):** accounts here are companies (organisations). Transfer is two steps: the owner picks a member (`requestOwnershipTransfer`), the member gets an email with a single-use link valid 7 days (`/account/transfer/[token]`, only a SHA-256 is stored), and the roles swap (new owner first, old owner becomes admin) only when that member, signed in as the named account, accepts; the offer can be declined or cancelled, a newer request replaces an older one, and nothing swaps if either person left meanwhile. Delegation: a real member lets another existing account act for them in one company for chosen rights and 1 hour to 90 days (`createDelegation`); rights are limited to what the delegator holds now and never include membership, role, delete or transfer rights (`DELEGABLE_ACTIONS`), a delegate cannot delegate or leave, and it ends on expiry, revoke (delegator, delegate or an owner) or when the delegator leaves. The delegate sees the company in their list with an "acting for" banner, and every change they make is audited as `organization.delegate-action` with whose rights were used. Tables `eg_org_transfers` and `eg_org_delegations` (migration `20270316_420000_org_transfer_delegation`, baseline regenerated); code in `src/features/organizations/` (`service.ts`, `store.ts`, `actions.ts`, `OrganizationScreens.tsx`); tests in the 22a block of `tests/int/organizations.int.spec.ts`. Left out: email to the delegate when access is granted, a site-administrator view of all delegations, and delegation of a person's own account outside companies (sign in as is still admin only).

**Where to find it:** Public: /account/organizations/[id] (ownership transfer and delegation); accept a transfer via the emailed link /account/transfer/[token]

<a id="mem-010"></a>
#### MEM-010 · Member past-due banner (13a leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Member past-due banner (13a leftover, built 17 Nov 2026).** `src/features/accounts/components/PastDueBanner.tsx`, shown inside `AccountShell`, tells a member whose membership is past due that the payment failed and when access ends. English only.

**Where to find it:** Public: member account pages (/account) when the membership is past due: payment-failed notice with the date access ends

<a id="mem-011"></a>
#### MEM-011 · 23c Saved for later follows the account (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 20a SAML 2.0, sign-in button and self-service setup (16 Nov 2026)_

**23c Saved for later follows the account (built 17 Nov 2026).** For a signed-in shopper `POST /api/shop-saved` merges the browser's saved lines into the account list (the same product and variation adds quantities, like the guest cart merge on sign-in) and returns the merged list; explicit changes (save, move back, delete) send `replace` so a delete stays deleted. Signed out it only uses the browser list. Table `eg_saved_cart_lines` (migration `20270317_170000_saved_cart_lines`), removed by the privacy erase. Code: `src/features/ecommerce/server/savedLines.ts`, `src/app/(engage)/api/shop-saved/route.ts`, `src/components/SavedForLater.tsx`, `tests/int/saved-for-later.int.spec.ts`.

**Where to find it:** Public: /cart > Save for later (signed-in shoppers keep the list on their account)

<a id="cat-med"></a>
### MED: Media and files

<a id="med-001"></a>
#### MED-001 · Task 12b media formats and admin progress bar (PR #202, 1 Nov)

_Date: 1 Nov 2026_

**Task 12b media formats and admin progress bar (PR #202, 1 Nov):** picture output format (follow the WebP and AVIF switches by default, Original, JPEG, WebP, AVIF; JPEG XL kept as it is because Cloudflare cannot write it) and video output format (Original, MP4, WebM), each overridable per file. Block images use the delivery URL (block media resolved in ElementWithMedia). Video links (`video/link`) added from the gallery with a title and a poster; the Video element picks an upload or a link. Optimise on videos converts to MP4 through Cloudflare Stream in steps, only with a Stream account ID and token (WebM is not made by Stream and is kept). Admin progress bar on link clicks, submits and data requests. Lazy-loaded tag editor, visual editor field panel and pages tree. Theme fonts stay on jsDelivr (self-host option later). Matt's steps are in Task 6.

**Where to find it:** /admin/settings/content > Media settings > Optimisation (output format for pictures and videos); per-file override on /admin/content/media

<a id="med-002"></a>
#### MED-002 · Known limits sweep: Media, Import and export, Fonts, Speed (PR #207, 1 Nov)

_Date: 1 Nov 2026_

**Known limits sweep: Media, Import and export, Fonts, Speed (PR #207, 1 Nov):** 16 fixed: new media types (ico, heic, bmp, tiff, ogg, m4a, json, rtf, ods; JSON and RTF are downloads only); uploads over 25 MB as R2 multipart; names starting with original are served; transparent pictures become WebP instead of JPEG; ODS read as a spreadsheet; settings and template imports count streamed bytes; shop customers exportable (admin only); picture details matched by id then file name, and settings remap picture ids; fonts kept on a settings import when their files are on the site; font files of removed fonts deleted from R2 after the save; Fontsource files pinned to the version recorded at install; font subsets chosen (latin, latin-ext, cyrillic, greek, vietnamese); Google stylesheets ask only for offered weights; Speed option to self-host the built-in theme fonts; image block srcset. Permanent: SVG (no sanitiser in deps); old .xls; re-optimising keeps a picture's file name so links work; Stream makes MP4 only, JPEG XL and WebM choices keep the file, video links are URLs; the Worker reads a request into memory once; imported admin users stay editors unless allowed; font files are not in exports; customers are not recreated on import. Moved to tasks: relation fields (Task 1), JS bundle (Task 4), gallery and card srcset (Task 5).

**Where to find it:** /admin/settings/content > Media settings (Uploads: file types, SVG; Optimisation); /admin/settings/speed (self-host theme fonts); /admin/settings-transfer (imports)

<a id="med-003"></a>
#### MED-003 · Task 5 srcset and account colours (PR #208, 1 Nov)

_Date: 1 Nov 2026_

**Task 5 srcset and account colours (PR #208, 1 Nov):** gallery, image gallery, carousel, card, team member and image box pictures get a srcset from the ElementWithMedia candidates and a sizes attribute (no extra reads; the image block already had one). Account and portal search colours use theme roles (surface, text, error, success), so they follow the dark theme; the mobile nav scrim fades to the theme background. TODO/FIXME: none left in `src/` (nothing to clear). Decided: sizes are column-share estimates (phone full width, desktop 50vw for card top, 25vw left or right, 50vw image box, 280px team photo). Logo strip keeps one URL (fixed height, no sizes yet). Permanent: none. Live check in Task 6.

**Where to find it:** Public site: gallery, image gallery, carousel, card, team member and image box pictures (srcset automatic, no setting); no admin spot

<a id="med-004"></a>
#### MED-004 · Known limits: SVG, Openverse hosts, RSVP guest details (PR #210, 2 Nov)

_Date: 2 Nov 2026_

**Known limits: SVG, Openverse hosts, RSVP guest details (PR #210, 2 Nov):** 3 fixed: SVG uploads behind Allow SVG uploads (off by default), each file cleaned on upload against an in-repo allow-list (scripts, event attributes, foreignObject, outside links and url(), style imports and non-picture data addresses removed; DOCTYPE, entities and processing instructions refused) and served sandboxed with nosniff; the Openverse picture host list is editable in Media settings, defaulting to the built-in list; a View guest details permission: Event RSVPs read now gives the RSVP counts (no names, emails or CSV), and View guest details adds the rows and export (editors keep it, viewers and custom roles do not by default). Permanent: a customer sees only RSVPs under their own verified address; check-in keeps its own guard. Live checks in Task 6.

**Where to find it:** /admin/settings/content > Media settings > Uploads (Allow SVG uploads, off by default); Openverse hosts in Media settings; View guest details permission: /admin/roles

<a id="med-005"></a>
#### MED-005 · 29g Previews, renditions, import, quotas (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**29g Previews, renditions, import, quotas (built 16 Nov 2026).** File page: inline players for video and audio and an inline sandboxed PDF preview; video tiles in the Media grid show the first frame. Asset manager, Rendition presets: named size, fit (scale-down, contain, cover, crop, pad) and format (auto, jpeg, png, webp, avif); each picture's page lists them under Download as, served by `/api/admin-media-rendition` through the Cloudflare Images binding (501 with a plain message when the account has none; nothing is stored). Import a file (`/api/admin-media-import`): an https address or a Google Drive link to one file shared as Anyone with the link; never http, credentials, odd ports or local and private hosts; redirects followed by hand and checked at every hop; size capped by the upload limit; then stored like an upload (type check, folder access and defaults from 29a, quota, duplicate check, rights default licence, activity). Activity log now also records upload by whom, import, replace (when a version is kept), and downloads by zip, rendition and share link. Storage section: totals by kind and the largest folders; site limit (MB) is now enforced on upload and import, plus per role and per company limits (stored as JSON on the settings row, use counted from uploads by the people in that role or company). Code: `src/features/dam/{importUrl,renditions,quota,quotaGuard}.ts`, `store.ts` (renditions, totals, quota use), `AssetManagerPanel.tsx`, `DamAssetPanel.tsx`, `MediaGalleryGrid.tsx`, `admin-media-rendition`, `admin-media-import`, `admin-media-dam`, `media-share/[token]`, migration `20270316_440000_media_quotas` (`quotas_json`), `tests/int/dam-previews-import-quota.int.spec.ts`.

**Where to find it:** /admin/content/media > file page (inline video, audio and PDF previews; Download as rendition presets); storage limits on /admin/asset-manager

<a id="med-006"></a>
#### MED-006 · 29c Search and filters (built 16 Nov 2026; part of the Asset manager, switch on under Site Settings, Features)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**29c Search and filters (built 16 Nov 2026; part of the Asset manager, switch on under Site Settings, Features).** Settings, Media search (`/admin/media-search`, anyone who can read media; an Advanced search link sits beside the Media page's search box): one form searches words (every word must match in the file name, alt text, caption, credit, folder, custom details, camera data or the words inside a document), type (pictures, video, audio, documents), folder (and sub-folders), collection, tag (and its sub-tags, when Media tags is on), added date range, size, minimum width and height, shape (landscape, portrait, square), status, licence state (expired, expiring soon, embargoed, any problem) and each searchable custom detail; sort by newest, oldest, name or size; 48 per page. Saved searches (Save this search, Run, Delete) and smart collections (Make a smart collection): a collection that has no fixed members and fills itself from its search whenever it is opened from the Collection filter on the Media page; files cannot be added to one by hand. Words inside documents: on upload (and Read it from the file, which also works in bulk through the API) the text of a .docx and of a PDF with plain or Flate-compressed text is read, up to 20,000 characters, and stored after a marker in the file's search text so editing its details never loses it. Every value is a bound SQL parameter. Code: `src/features/dam/{search,textExtract}.ts`, `store.ts` (`runSearch`, `smartCollectionIds`, saved searches), `MediaSearchPanel.tsx`, `src/admin/views/MediaSearchView.tsx`, `/api/admin-media-dam?search=1`, `tests/int/dam-search.int.spec.ts`, `tests/int/dam-search-db.int.spec.ts` (runs the SQL on an emulated D1).

**29f Private files, share links and zip (built).** Files and folders can be made private (single file, bulk, or a folder rule that new uploads inherit). A private file's public address returns the same not-found to anyone without media read access, with no-store headers. Share links (`/api/media-share/<token>`) cover a file or a collection, with expiry, optional password, and a download limit counted atomically; only a hash of the token is stored and the link is shown once. The share page lists files, offers single downloads, previews (uncounted, only for links without a password) and a zip (max 100 files / 100 MB); files whose rights are expired or unapproved are left out. Access check fails open to public if the tables are missing. Code: `src/features/dam/{access,share,zip}.ts`, `store.ts`, `src/app/(engage)/api/media-share/[token]/route.ts`, `src/localapi/rest.ts` (`handleGetMediaFile`), `DamAssetPanel.tsx`, `AssetManagerPanel.tsx`, `MediaGalleryGrid.tsx`, `tests/int/dam-private.int.spec.ts`.

**Where to find it:** /admin/media-search (Advanced search link on /admin/content/media); switch on at /admin/settings/site > Features > Asset manager

<a id="med-007"></a>
#### MED-007 · 29d Versions and safe delete (built 16 Nov 2026; part of the Asset manager, switch on under Site Settings, Fea

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**29d Versions and safe delete (built 16 Nov 2026; part of the Asset manager, switch on under Site Settings, Features).** Every Replace from a file's page keeps the file being replaced as a version (stored under `versions/<id>/...`, never served by the public file route), newest few kept (Settings, Asset manager, Previous versions kept, default 5, 0 turns it off). A file's Asset manager panel lists versions with date, size and pixel size, Compare (earlier version and current side by side, pictures), Restore (the current file becomes a version first, so a restore can be undone) and Delete. Deleting a file that is in use through the media collection (the edit page, the REST API) is refused with the places listed when Warn before deleting is on; a new `beforeDelete` collection hook in `src/localapi/operations.ts` makes that possible (a throwing hook refuses the delete). The panel offers Replace everywhere (every page, post, product, setting and so on that uses the file is pointed at another file, only the changed fields are written) and Delete anyway (passes `context.allowUsedDelete`). Deleting a file removes its asset record, collection links, versions and stored version objects. Code: `src/features/dam/{versions,versionsIo,safeDelete,replaceEverywhere}.ts`, `store.ts`, `src/collections/Media.ts` hooks, `admin-media-replace/[id]/route.ts`, `admin-media-dam` actions `restoreVersion`, `deleteVersion`, `replaceEverywhere`, `deleteMedia`, `tests/int/dam-versions.int.spec.ts`, `localapi-operations.int.spec.ts`.

**Where to find it:** /admin/content/media > file page > Asset manager panel (Versions, Compare, Restore, Delete, Replace everywhere); versions kept on /admin/asset-manager

<a id="med-008"></a>
#### MED-008 · 29b and 29e Asset manager, first slice (built 16 Nov 2026; switch on under Site Settings, Features, Asset mana

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**29b and 29e Asset manager, first slice (built 16 Nov 2026; switch on under Site Settings, Features, Asset manager).** One feature key `dam` owns every table for Task 29 (migration `20270316_390000_dam`: `media_assets`, `media_folders`, `media_collections`, `media_collection_items`, `media_meta_fields`, `media_versions`, `media_shares`, `media_activity`, `media_saved_searches`, `media_renditions`, `media_dam_settings`), so later parts of Task 29 add no schema. The media collection is untouched: per-file details live in `eg_media_assets`. **Rights and status:** each file's page has an Asset manager panel with status (draft, in review, approved, archived), licence type and terms, credit, usage notes, territory, release note, licence start and expiry and embargo date. A file with no row counts as approved with no rights. An expired, embargoed, not yet started or archived file (and, if Require approval is on, any file not approved) is flagged on its page and left out of the visual editor media picker (`/api/admin-media-dam?unusable=1`). Only an admin can approve; anyone with media access can send for review. Bulk Set status on the Media page. **Collections:** a file can be in many; create, rename and delete under Settings, Asset manager (`/admin/asset-manager`), tick them on the file's page, bulk Add to collection or Remove from collection on the Media page, and a Collection filter that combines with folder and tag. **Custom metadata:** the admin defines fields (text, select, date, number, link) with required, searchable and applies-to (images, video, audio, documents); values are validated and stored with a search text. **Camera data:** on JPEG upload the EXIF block is read (camera, lens, date taken, exposure, creator, copyright, description, GPS) and stored searchable; GPS is dropped unless Do not keep GPS is switched off; Read it from the file does existing photos. **Duplicates (part of 29d):** every upload is hashed (SHA-256 of the bytes sent); the same bytes again are reported in the upload reply (`duplicateOf`) and, if set to Refuse, rejected with 409. **Report and settings:** expired and soon-to-expire licences on the Asset manager page, activity log per file, settings for warning days, versions kept, delete warning and storage limit (the last three are stored, used by later parts). Code: `src/features/dam/{rights,metaFields,exif,hash,store,onUpload}.ts`, `DamAssetPanel.tsx`, `AssetManagerPanel.tsx`, `src/admin/views/AssetManagerView.tsx`, `/api/admin-media-dam`, hooks in `admin-media-upload`, `MediaGalleryView.tsx`, `MediaGalleryGrid.tsx`, `MediaPicker.tsx`, `tests/int/dam-logic.int.spec.ts`.

**Where to find it:** /admin/settings/site > Features > Asset manager (switch on); then /admin/asset-manager and /admin/content/media > file page > Asset manager panel

<a id="med-009"></a>
#### MED-009 · 19b Media tags and sub-tags (built 16 Nov 2026; switch on under Site Settings, Features, Media tags)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**19b Media tags and sub-tags (built 16 Nov 2026; switch on under Site Settings, Features, Media tags).** A tree of tags (parent and child) each with a colour. Tag manager at Settings, Media tags (`/admin/media-tags`): add, edit (rename, recolour, move inside another tag; a tag cannot go inside itself or repeat a name beside its siblings), delete (sub-tags move up a level, files are untouched), file counts per tag and with sub-tags. On the Media page: select files, pick a tag, Add tag or Remove tag (bulk), and a Tag filter beside the folder filter; filtering by a parent tag shows files with any of its sub-tags, and it combines with the folder filter. CSV: Download tags CSV (`tag,color`, nested as `Parent > Child`) and Download files CSV (`filename,tags` with several tags joined by `;`), and paste or choose a file to import either; import only adds, never removes, and files are matched by filename. Tags survive export and import. Code: `src/features/mediaTags/{logic,store}.ts`, `MediaTagsPanel.tsx`, `src/admin/views/MediaTagsView.tsx`, `/api/admin-media-tags`, `MediaGalleryView.tsx` and `MediaGalleryGrid.tsx`, migration `20270316_230000_media_tags` (feature key `mediatags`, tables `media_tags`, `media_tag_links`), `tests/int/media-tags.int.spec.ts`.

**Where to find it:** /admin/media-tags (tag tree, CSV import and export); /admin/content/media (select files, Add tag, Tag filter); switch on at /admin/settings/site > Features > Media tags

<a id="med-010"></a>
#### MED-010 · 19a Media tree view (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**19a Media tree view (built 16 Nov 2026).** The media page has a left-hand collapsible folder tree (above the gallery on narrow screens): "All files" plus nested folders with file counts, the current folder highlighted, a breadcrumb, and tree keys (Up and Down, Right to open, Left to close or go to the parent, Enter to show, F2 rename, Delete remove). Drag files from the gallery (the selected ones, or just the one you grab) onto a folder, or drag a folder onto another folder or onto "All files" to move it with everything inside. New, Rename and Delete folder buttons: delete never removes files, they move up one level. Only the `folder` text on each file changes, so file addresses and links stay valid; renames use exact prefix tests at a slash, so `a` never touches `ab` or `a_b`. No new table, so no migration. Code: `src/features/media/folderTree.ts` (pure), `/api/admin-media-folders` (GET counts, POST rename, move, delete), `src/views/media/MediaFolderTree.tsx`, `MediaGalleryView.tsx`, `MediaGalleryGrid.tsx` (drag source), `tests/int/media-folder-tree.int.spec.ts`.

**Where to find it:** /admin/content/media > left folder tree (All files and folders; drag files or folders; New, Rename, Delete folder)

#### MED-011 · Media share link password limit and rendition browser cache (29 Nov 2026)

_Date: 29 Nov 2026 · Original group: Task 41 leftovers (24f, 24g)_

**Share link password attempts are limited.** After 10 wrong passwords from one client on one link within 10 minutes the link answers "Too many tries" (429) until the window ends; counted in D1 through `hitShared`. **Rendition download** from the admin is now cached by the browser for 5 minutes (`private, max-age=300`).

**Where to find it:** `/api/media-share/<token>`, `/api/admin-media-rendition`

#### MED-012 · Media as a CMS asset library: closed, full DAM dropped (29 Nov 2026)

_Date: 29 Nov 2026 · Original group: Task 41_

**Scope decision (Matt, 29 Nov 2026):** Media should be an asset library for a CMS (easy navigation, find and view content), not a full digital asset manager. The built parts stay: folder tree, tags, search, versions and safe delete, rights and expiry, share links, private files, renditions, import, quotas. The remaining DAM-only leftovers are dropped, not planned: shareable and smart collections extras, IPTC and XMP, AI tagging on upload, dominant colour and used or unused filters, search-result bulk actions, duplicate reuse choice, age retention, approval workflow, rights badges, licence expiry email, brand portal page, PDF and audio thumbnails, Google Drive picker, stored renditions, documented assets API. Ask again if one is wanted later. The live checks for built parts stay in Live checks.

**Where to find it:** `/admin/content/media`

#### MED-013 · Advanced search without the Asset manager, AI tag suggestions to accept (29 Nov 2026)

_Date: 29 Nov 2026 · Original group: Matt request after Task 41_

**Advanced search is on by default.** The Advanced search link on the Media page always shows, and the page works with the Asset manager off: words (file name, alt, caption, credit, folder), type, folder, tag (when Media tags is on), dates, size, width, height and shape, newest, oldest, name or biggest. Status, licence, collection, custom details and saved searches still need the Asset manager. Route `/api/admin-media-search` (no rights table needed). **Suggest tags with AI** on a single file now lists the suggestions as buttons to add one at a time or all, instead of adding them at once. It still picks only from your existing tags.

**Where to find it:** `/admin/content/media` > Advanced search; a file page > Tags > Suggest tags with AI




#### MED-014 · Media leftovers closed: media tree, AI tagging, backup destinations (1 Dec 2026)

_Date: 1 Dec 2026 · Original group: media cleanup (Matt: cut open tasks)_

**Closed, not built, with reasons.** 14a leftovers (folder drag in the list view, touch drag, old folder dropdown beside the tree, 120 character folder path limit): minor polish, the tree works; the live check for 14a stays in Live checks. 14c WebDAV backup: skipped, S3-compatible endpoints (B2, Wasabi, R2) cover the need. 19c FTP and SFTP backups: a Worker cannot open raw TCP, the screen refuses them with a plain reason (decided 16 Nov 2026). 19d: no third-party image optimisers (Cloudflare Images already converts and compresses) and no KV cache (the Cache API is used); no code change. 14b: AI tagging stays pick-only, it never creates tags, so the tag tree stays yours. 14d follow-ups (tag on upload, more than 200 tags, review step on the bulk bar) are not built: tag on upload spends AI credit on every picture and the model sees only the first 200 tags today (`MAX_TAGS_IN_PROMPT` in `src/app/(engage)/api/admin-media-ai-tags/route.ts`). Raise it as a new task if wanted.

**Where to find it:** `/admin/content/media`

#### MED-015 · Task 7 company-protected downloads closed (1 Dec 2026)

_Date: 1 Dec 2026 · Original group: Task 26 (was Task 7)_

**Company-limited media files.** A media file can be limited to one company and narrowed to members or teams with the same grants as pages (collection `media`). `GET /api/media/file/:filename` checks the session (`src/features/organizations/mediaGate.ts`): signed out gets 401 (a browser is redirected to sign-in), a non member 403, a member or admin gets the file with `Cache-Control: private, no-store`. Links never change, so any existing file can be limited without breaking links for people allowed to see it. Unrestricted files cost one extra lookup. Nothing open; closed by Matt's call (1 Dec 2026).

**Where to find it:** /admin/content/media > edit a file > Visible to members of organisation

<a id="cat-i18n"></a>
### I18N: Languages and translations

<a id="i18n-001"></a>
#### I18N-001 · Task 3 languages (28 Oct)

_Date: 28 Oct 2026_

**Task 3 languages (28 Oct):** #35 routing; #36 translation overlay on 11 routes; #37 SEO (hreflang, canonical, sitemap, og:locale); #38 Translations page, reviewers and workflow; #39 publish rule; #40 builder language and translate panel; #41 machine translation (Google, DeepL, AI) with monthly limit; #42 machine drafts; #43 block text; #44 portal auto-language; #45 one row per page; #46 per-user admin language; #47 to #51 admin batches and portal strings in 12 languages; #52 admin labels; #53 and #55 to #113 builder, storefront, email and admin text; #115 to #121 and #134 admin leftovers.

**Where to find it:** /admin/settings/site > Language settings; translation overview at /admin/translations

<a id="i18n-002"></a>
#### I18N-002 · Task 3 languages, locale links (#54 merged 30 Oct)

_Date: 30 Oct 2026_

**Task 3 languages, locale links (#54 merged 30 Oct):** locale-prefixed links, rich-text links and translated slugs per locale (#59 and #139 folded in). Only its live check remains (Task 6).

**Where to find it:** Public: locale-prefixed URLs and translated slugs (languages on /admin/settings/site > Language settings; page slugs on /admin/content/pages)

<a id="i18n-003"></a>
#### I18N-003 · Task 3 and 4 leftovers (31 Oct, PR #181)

_Date: 31 Oct 2026_

**Task 3 and 4 leftovers (31 Oct, PR #181):** about 50 hard-coded admin aria-labels (fonts manager, email designer, theme styles, cookie consent, results tabs, shop settings, layout controls, ListView Trash link, ConditionsField) now read the reference table in all 12 dictionaries. Meta and TikTok pixel fields get their own labels per group (`label.field.metaPixel.*`, `label.field.tiktokPixel.*`). Left: template-literal aria-labels (Task 3).

**Where to find it:** Admin screens only (screen-reader labels, no setting); strings in src/features/uiStrings/dictionaries/

<a id="i18n-004"></a>
#### I18N-004 · Task 3 languages closed (PR #186, 31 Oct)

_Date: 31 Oct 2026_

**Task 3 languages closed (PR #186, 31 Oct):** the template-literal admin aria labels (ArrayField, PagesTree, theme styles, email designer, approval workflow steps) and the shop revenue chart text now read parameterised keys in the reference table (`aria.*`, `chart.*`, `theme.contrastAgainst`) in all 12 dictionaries. Decided by Matt: the portal is not part of the translation workflow; SubscriptionOfferBox and the header, footer and menu locale on portal paths stay English. Left: the chart period words (day, week, month) stay English.

**Where to find it:** Admin screens only (screen-reader labels, no setting); strings in src/features/uiStrings/dictionaries/; portal stays English

<a id="i18n-005"></a>
#### I18N-005 · Tasks 5 and 6, 15 Nov 2026, PR pending

_Date: 15 Nov 2026_

Tasks 5 and 6, 15 Nov 2026, PR pending: regions, language and domain audit in `the Regions audit appendix of `docs/remaining-work.md``; gaps are Tasks 41 and 42.

**Where to find it:** No UI (docs/process only)

<a id="i18n-006"></a>
#### I18N-006 · Task 3 (part), 15 Nov 2026, PR pending

_Date: 15 Nov 2026_

Task 3 (part), 15 Nov 2026, PR pending: 150 English-only admin strings translated into the twelve other languages. Left: promo badge field labels, template library text, ut/api/apiBuilder strings.

**Where to find it:** Admin screens only (150 translated labels, no setting); strings in src/features/uiStrings/dictionaries/

<a id="i18n-007"></a>
#### I18N-007 · 21k Languages (built 16 Nov 2026, the switcher style; the translations table already existed; language-specifi

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**21k Languages (built 16 Nov 2026, the switcher style; the translations table already existed; language-specific merge tags are not built).** Language switcher element: Show (own-language name, short code, flag and name, flag only), Layout (row or list), Hover effect (underline, background, none) and Align. No placement option: it is placed only in the visual editor and in header templates, as before. Flags come from the region of the code (en-AU is Australia) or a usual country for the language, are hidden from screen readers, and the language name stays as the accessible label and tooltip. The old look is the default. The Translations overview (`TranslationsOverview.tsx`, `translationOverview.ts`) already lists every item with one status per language and filters by type, language and status, so no change there. Code: `src/features/multilingual/switcherStyle.ts` (pure), `Wave65Server.tsx`, `wave65Defs.ts`, `wave65.css`, `tests/int/switcher-style.int.spec.ts`. No migration.

**Where to find it:** Visual editor (/admin/visual-editor/...) > Language switcher element: Show, Layout, Hover effect, Align; appears on the public site where placed

<a id="i18n-008"></a>
#### I18N-008 · Approval text in the other twelve languages (12e leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Approval text in the other twelve languages (12e leftover, built 17 Nov 2026).** The Hand over block and history labels in the Review box, the "handed to" note in the review queue, and the section and stand-in parts of the workflow editor now come from the admin string table (`approval.review.*`, `approval.queue.handedTo`, `approval.workflow.*` in `src/features/uiStrings/keys.ts` and all twelve dictionaries). Not translated: server messages (state machine errors, the review emails, history notes such as "Handed to Nia.") and the older author-route text of the workflow editor, which are English like the rest of the approval screens.

**Where to find it:** Admin approval screens: review box Hand over block, review queue 'handed to' note, workflow editor sections (strings in src/features/uiStrings/keys.ts)

<a id="i18n-009"></a>
#### I18N-009 · 16k Dropdown switcher and translation progress bars (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**16k Dropdown switcher and translation progress bars (built 17 Nov 2026).** The Language switcher Layout now has As a dropdown: a native details element (no script, opens by keyboard) whose button shows the current language in the chosen Show style, with the other languages listed under it; Hover and Align apply. The Translations header shows a progress bar beside each language's approved count. Language-specific merge tags are still open. Code: `switcherStyle.ts`, `Wave65Server.tsx`, `wave65Defs.ts`, `wave65.css`, `TranslationsView.tsx`, `tests/int/switcher-style.int.spec.ts`. No migration.

**Where to find it:** Visual editor > Language switcher element > Layout: As a dropdown; translation progress bars on /admin/translations

<a id="i18n-010"></a>
#### I18N-010 · Task 3 translations

_Date: 17 Nov 2026 · Original group: Tasks 1 to 3 leftovers (17 Nov 2026)_

Task 3 translations: promo badge field labels (`label.field.promoBadges.*`; `adminFieldLabel` now ignores array row numbers in the path); 74 `ut.*`, `api.*`, `apiBuilder.*` and `dns.*` strings translated into the twelve languages; template library manifests take an optional `languages` list (default English) and the Template libraries screen says when a library has no text in the admin language (`docs/template-libraries.md`).

**Where to find it:** /admin/translations (74 strings, promo badge labels); /admin/settings/template-libraries (language note per library)

<a id="i18n-011"></a>
#### I18N-011 · Hebrew admin and portal language (20 Nov 2026)

_Date: 20 Nov 2026_

**Hebrew admin and portal language (20 Nov 2026).** `he` joins the admin interface languages (`ADMIN_UI_LOCALES`, right to left via `RTL_ADMIN_UI_LOCALES`, so `dir="rtl"` on the admin and portal), with `dictionaries/he.ts` and `public/ui-strings/he.json` (static file, same as the others, nothing bundled in the Worker). The browser's old code `iw` maps to `he`. The public site already had Hebrew as a content language with `dir="rtl"`. Translations are machine written (live check). Tests: language suites extended.

**Where to find it:** /admin/settings/my-preferences (admin language: Hebrew, right to left); public Hebrew was already a content language

<a id="i18n-012"></a>
#### I18N-012 · 41a

_Date: 22 Nov 2026 · Original group: Task 4 leftovers 41a to 41c (built 22 Nov 2026)_

41a: the Permalinks group and Blog address field labels are in the UI strings (`label.field.permalinks`, `label.field.blogBase`) in all 13 languages. Hints and save errors stay English: the SEO screen is English only for descriptions, and there is no translation path for field descriptions. Raise with Matt if he wants descriptions translated everywhere.

**Where to find it:** /admin/settings/marketing-seo > Permalinks (Blog address and Permalinks labels translated; hints stay English)

<a id="i18n-013"></a>
#### I18N-013 · Promo badge field descriptions

_Date: 28 Nov 2026 · Original group: Task 2 (small gaps left by the old tasks 3 to 7)_

The tooltip text (`?`) of every field now looks up `desc.field.<config path>` (array row numbers ignored) and falls back to the English description (`TranslatedHelp` in `src/admin/fields/FieldRenderer.tsx`). The 19 promo badge descriptions are in the UI strings in all 13 languages; the labels were already done (I18N-010). Other fields get a translated tooltip by adding a `desc.field.<path>` key.

**Where to find it:** /admin/settings/shop-extra-settings > Promo badges (hover the ? beside a field, switch admin language)

<a id="i18n-014"></a>
#### I18N-014 · Regions: domain currency and region choice

_Date: 29 Nov 2026 · Original group: Task 16 (35a)_

Regions stay as domains plus currency (no separate region entity): a domain already carries its language, and its currency hint is now used. When the shopper has not picked a currency in the switcher, the domain's `currencyHint` is the display currency, if that currency is enabled under Display currencies. The shopper's own choice always wins.

**Where to find it:** /admin Domains > currency hint; storefront currency switcher

<a id="i18n-015"></a>
#### I18N-015 · More translatable text

_Date: 29 Nov 2026 · Original group: Task 16 (35b)_

On the Translations screen: event SEO title and description; site name and tagline; header menu and dropdown labels and the announcement bar; footer blurb, column titles, links, address and copyright line (listed as "Site text", shown in the visitor's language by the layout); form title, field labels, placeholders, help text, choice labels and messages (field names and choice values are never translated); post category and tag names, shop category names and product attribute names and values (listed as "Names", display only, so links, filters and variation matching keep using the stored name). A missing translation shows the original. Custom field text was already translatable.

**Where to find it:** /admin Translations (types Site text, Names, Forms; open one and add a language)

<a id="i18n-016"></a>
#### I18N-016 · Email wording per language

_Date: 29 Nov 2026 · Original group: Task 16 (35c)_

The Email designer lists each email once per active language ("Password reset (French)"), starting from the built-in translation. Saving stores the subject and design for that language; the email goes out in the recipient's language using it, and a language with no saved version keeps the built-in translation. Reset returns to the built-in translation. Stored in the `languageWording` column of `eg_email_templates` (migration 20270326_100000_email_language_wording).

**Where to find it:** /admin Email designer > Email to design (entries marked with a language)

<a id="i18n-017"></a>
#### I18N-017 · Hard-coded English check

_Date: 29 Nov 2026 · Original group: Task 16 (35d)_

`tests/int/hardcoded-english.int.spec.ts` counts literal English sentences in public components per file and fails when a file gains one beyond its baseline, so new visitor text has to go through the store text table. The existing sentences are the baseline; translate them and lower the counts over time.

**Where to find it:** tests/int/hardcoded-english.int.spec.ts (run with the unit tests)

<a id="i18n-018"></a>
#### I18N-018 · Wholesale, packaging and pickup field text in all languages

_Date: 29 Nov 2026 · Original group: Task 30 (commerce gaps)_

Labels and tooltips for the Wholesale mode fields in Shop switches, the Wholesale only product checkbox, the Packaging fields (units per carton, cartons per pallet, sell in multiples of, round up, minimum cartons) and the Ready for pickup order fields (`label.field.*`, `desc.field.*`) are now translated into the twelve other languages. `public/ui-strings/*.json` regenerated with `node scripts/gen-ui-strings.mjs`. The Ready for pickup filter on the Orders list already existed.

**Where to find it:** /admin/globals/shop-extra-settings (Wholesale mode), a product's Packaging group, an order's sidebar, with the admin language changed.
<a id="i18n-019"></a>
#### I18N-019 · Twenty more admin and portal languages (Task 53, built 2 Dec 2026)

_Date: 2 Dec 2026 · Original group: Task 53 (EmDash gap list)_

`id`, `tr`, `pl`, `vi`, `th`, `sv`, `uk`, `cs`, `el`, `da`, `fi`, `no`, `ro`, `hu`, `fa`, `ur`, `bn`, `ms`, `zh-Hant` and `ca` join the admin interface languages (34 in all). Each has `dictionaries/<code>.ts` and the static `public/ui-strings/<code>.json` (same pattern as Hebrew, nothing bundled in the Worker) and covers every admin and portal key. `fa` and `ur` are right to left (`RTL_ADMIN_UI_LOCALES`). The browser language match sends `nb` and `nn` to `no`, and Traditional Chinese (`zh-Hant`, `zh-TW`, `zh-HK`, `zh-MO`) to `zh-Hant` (it used to match nothing). The language picker and the Users language field list them from `ADMIN_UI_LOCALE_LABELS`. Translations are machine written (live check in Task 47, native review by Matt). Tests: coverage, direction, browser matching, portal and static file suites extended.

**Where to find it:** /admin/settings/my-preferences (admin language picker), /account (portal in the chosen language)

<a id="cat-aff"></a>
### AFF: Affiliates, agencies and franchising

<a id="aff-001"></a>
#### AFF-001 · 31d Linking to affiliate products (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**31d Linking to affiliate products (built 16 Nov 2026).** The Buy button of an external or affiliate product now points at a cloaked short link on the site, `/go/<product id>?s=<source>` (`src/app/(frontend)/go/[id]/route.ts`): it counts the click, then 302s to the product's own address. Only published external products with an http(s) address redirect (else not found); bots and callers over 60 a minute are redirected without being counted; no-store, noindex and no-referrer headers. Clicks are counters per product, source and day in `eg_outbound_clicks` (no visitor identifier; migration `20270317_100000_outbound_clicks`, baseline regenerated). Source is the `s` value, else the page it came from on the site, else direct. The product edit page shows clicks per source for the last 30 days (`OutboundClicksField`, `GET /api/admin-outbound-clicks`). Links keep rel noopener, noreferrer, nofollow and sponsored. A disclosure line sits under the button, text `store.affiliateDisclosure` (editable as site text, all dictionaries fall back to English). Decision: cloaking is always on and the disclosure is a site text, because `eg_shop_settings` is at the 100 column limit of D1. Code: `ecommerce/outbound.ts`, `outboundShared.ts`, `storefront.ts`, `components/ProductPurchase.tsx`. Live check in Task 14.

**Where to find it:** /admin/shop/products > product edit (external or affiliate product: Buy button, clicks by source); public Buy button /go/<product id>?s=<source>; report /admin/outbound-clicks

<a id="aff-002"></a>
#### AFF-002 · 31e Easy affiliate setup, first version (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**31e Easy affiliate setup, first version (built 16 Nov 2026).** Switch Affiliates on and the defaults already work (30 day cookie, last click, 10 percent, 30 days before payable, manual payouts). A public page `/affiliates` shows the commission, cookie length, program terms (your text, or a standard template) and a join form (honeypot, rate limited, duplicate email refused); Approve new sign-ups automatically is a setting (otherwise they wait as Pending). After joining, the person sees their private dashboard link on screen. Code: `src/app/(frontend)/affiliates/page.tsx`, `JoinForm.tsx`, `/api/affiliate-join`, settings in `AffiliatesPanel.tsx`.

**Where to find it:** /admin/affiliates (switch on at /admin/settings/site > Features > Affiliates); public join page /affiliates

<a id="aff-003"></a>
#### AFF-003 · 31c Affiliate dashboard, first version (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**31c Affiliate dashboard, first version (built 16 Nov 2026).** Each affiliate has a private dashboard link (`/affiliates/dashboard?token=...`, 48 character token, not indexed) showing their referral link, visits, orders, waiting, payable and paid amounts and each commission. There is no sign-in for affiliates yet: copy the link from the Affiliates screen (Copy dashboard link makes one for older affiliates) and send it. Code: `src/app/(frontend)/affiliates/dashboard/page.tsx`, migration `20270316_350000_affiliate_portal`.

**Where to find it:** Public: /affiliates/dashboard?token=... (private link); copy it from /admin/affiliates > Copy dashboard link

<a id="aff-004"></a>
#### AFF-004 · 31c emails (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**31c emails (built 16 Nov 2026).** Three plain-text emails to the affiliate's own address: approved (admin approves, or automatic approval on sign-up; carries link, rate and private results page), commission earned (when an attributed order is paid; amount and payable date) and payout recorded (amount and note). A switch on the Affiliates screen (on by default) turns them off. They are logged in the email log as `affiliate.approved`, `affiliate.commission`, `affiliate.payout`, need SITE_URL, never block approving, paying or an order, and are English only. Code: `src/features/affiliates/{emails,service}.ts` (`sendAffiliateEmail`), migration `20270316_420000_affiliate_emails`, `tests/int/affiliate-emails.int.spec.ts`.

**Where to find it:** /admin/affiliates (affiliate email switch, on by default); sent emails in the Email log (/admin/settings/communication > Email log)

<a id="aff-005"></a>
#### AFF-005 · 31a attribution (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**31a attribution (built 16 Nov 2026).** Coupon-code attribution: each affiliate can have a coupon code (button on the Affiliates table); an order that used it and carries no link cookie is credited to that affiliate (self-referral and first-order rules still apply). UTM values from the landing are kept in a small `eg_ref_utm` cookie and stored on the commission with the attribution source (link or coupon). Consent category: a setting files the referral cookie under Necessary (default, as before) or Preferences, Analytics or Marketing; for those the visit route stores and logs nothing until the visitor has switched that category on in the cookie banner, and the capture script retries when they choose. Code: `src/features/affiliates/{core,consentGate,service,store}.ts`, `/api/affiliate-visit`, `/api/admin-affiliates` (`coupon` action), `AffiliateCapture.tsx`, migration `20270316_410000_affiliate_attribution`, tests in `tests/int/affiliates-core.int.spec.ts`.

**Where to find it:** /admin/affiliates (coupon button per affiliate; cookie consent category setting: Necessary, Preferences, Analytics, Marketing); public /?ref=<code>

<a id="aff-006"></a>
#### AFF-006 · 31e Get started checklist and share kit (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**31e Get started checklist and share kit (built 16 Nov 2026).** The Affiliates page shows a five-step Get started list (choose rules, first affiliate, first visit, first commission, first payout) worked out from the data, hidden once all are done, and a Copy share kit button per affiliate that copies a ready message with their link, rate, cookie days and private dashboard link. Code: `setupSteps` and `shareKit` in `src/features/affiliates/core.ts`, `AffiliatesPanel.tsx`, `settingsConfigured` in `store.ts`, tests in `tests/int/affiliates-core.int.spec.ts`.

**Where to find it:** /admin/affiliates > Get started checklist (top) and Copy share kit per affiliate

<a id="aff-007"></a>
#### AFF-007 · 31b rules (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**31b rules (built 16 Nov 2026).** On the Affiliates screen: a per-affiliate commission rate button (blank uses the program rate; used when a commission starts waiting), a Minimum payout setting (Record payout refuses below it), a first-order-only switch (a buyer's later orders through the same affiliate earn nothing; buyer email is stored on the commission), and a Download payouts as CSV link (spreadsheet-formula safe). Code: `src/features/affiliates/{commission,service,store}.ts`, `/api/admin-affiliates` (`rate` action, `?export=payouts`), migration `20270316_400000_affiliate_rules`, tests in `tests/int/affiliate-commission.int.spec.ts`.

**Where to find it:** /admin/affiliates > per-affiliate Rate button, Minimum payout, first-order-only switch, Download payouts as CSV

<a id="aff-008"></a>
#### AFF-008 · 31b Commissions and manual payouts (built 16 Nov 2026, first version)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**31b Commissions and manual payouts (built 16 Nov 2026, first version).** On the Affiliates screen, set cookie days, which click counts (first or last), the default commission percent (10), and days before payable (30). When a buyer who carries an affiliate's `eg_ref` cookie creates an order, the order is attributed (not to the affiliate's own email). When it is paid (checkout, webhook or an admin moving it to Processing or Completed) a commission is worked out once on subtotal minus discounts and waits out the pending days; refunds reduce it in proportion and a full refund reverses it (a commission already paid is left for you to recover by hand). The table shows waiting, owed now and paid per affiliate, a Record payout button (you pay outside the site; it records the amount and note and marks those commissions paid), the recent commissions and the payouts log. An affiliate with commissions cannot be deleted, only suspended. Code: `src/features/affiliates/{commission,service,store}.ts`, hooks in `Orders.ts`, `OrderRefunds.ts` and `markOrderPaid` (`orders.ts`), `/api/admin-affiliates`, migration `20270316_330000_affiliate_commissions` (tables `affiliate_settings`, `affiliate_commissions`, `affiliate_payouts`), `tests/int/affiliate-commission.int.spec.ts`. The order hooks were not run against a real payment here.

**Where to find it:** /admin/affiliates > cookie days, first or last click, default commission percent, days before payable; Record payout button; commissions table

<a id="aff-009"></a>
#### AFF-009 · 31a Affiliate tracking, first slice (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**31a Affiliate tracking, first slice (built 16 Nov 2026).** Switch Affiliates on in Site Settings, under Features, then open Settings > Data and System > Affiliates (admin only). Add an affiliate (name, optional email and code; a code is made for you if left blank), approve or suspend, copy their link (`yoursite.com/?ref=code`) or delete. A visitor who arrives with a link for an active affiliate gets the first-party `eg_ref` cookie for 30 days (last click wins) and the landing is logged with the page and UTM source, medium and campaign. Crawlers and scripts are not logged, the route is rate limited and always answers ok so codes cannot be probed. English only. Code: `src/features/affiliates/{core,store}.ts`, `components/AffiliatesPanel.tsx`, `AffiliateCapture*.tsx` (mounted in the public layout), `/api/affiliate-visit`, `/api/admin-affiliates`, `src/admin/views/AffiliatesView.tsx`, feature `affiliates` (tables `affiliates`, `affiliate_visits`), migration `20270316_320000_affiliates`, `tests/int/affiliates-core.int.spec.ts`.

**Where to find it:** /admin/affiliates (switch on at /admin/settings/site > Features > Affiliates); public visit link /?ref=<code>

<a id="aff-010"></a>
#### AFF-010 · Outbound clicks report (26d, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Outbound clicks report (26d, built 17 Nov 2026).** Shop > Outbound clicks lists clicks on external and affiliate product buttons for all products over the last 30 days, by product and source. Code: `readAllClicks` in `src/features/ecommerce/outbound.ts`, `src/admin/views/OutboundClicksView.tsx`, nav entry in `navStructure.ts`. Live check: "Live check outbound clicks report (26d)".

**Where to find it:** /admin/outbound-clicks (Shop group, Outbound clicks report, last 30 days)

<a id="aff-012"></a>
#### AFF-012 · Cloak switch and per-product disclosure (26d leftovers, built 29 Nov 2026)

_Date: 29 Nov 2026 · Original group: Task 43 affiliate programs and referral tracking_

**Cloak switch and per-product disclosure (26d leftovers, built 29 Nov 2026).** Shop > Outbound clicks has a shop-wide switch for cloaked `/go/<id>` Buy links (admin only, on by default). Each external product has Cloaked link (shop setting, on, off) and its own Disclosure line under External product, saved with its own button; a blank line uses the site text `store.affiliateDisclosure`. With cloaking off the button goes straight to the address and the click is not counted. Stored as one JSON row in `eg_kv` (key `outbound-links`, read cached 30 seconds, read only for external products) because `eg_shop_settings` and `_eg_products_v` are at the D1 column limit, so no migration. Code: `outboundLinks.ts`, `outboundShared.ts` (`normaliseOutboundLinks`, `resolveOutbound`), `/api/admin-outbound-links`, `OutboundCloakSwitch.tsx`, `OutboundLinkSettingsField.tsx`, `tests/int/outbound-link-settings.int.spec.ts`. Live check in Task 47.

**Where to find it:** /admin/outbound-clicks (switch) and an external product's edit page (External product)

<a id="aff-011"></a>
#### AFF-011 · 22d Franchising, first version (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**22d Franchising, first version (built 17 Nov 2026).** Switch Franchising on in Site Settings. Admin > Franchising: add franchises (name, domain, optional owner email; one franchise per domain), pause or remove them, create the owner account (an editor limited to the franchise domain through Allowed domains, one-time password), and roll a page template out: one page per active franchise, shown only on its domain (Available on domains), with the template's blocks and section locks plus a chosen document lock (fixed layout where only text may change, fully locked, or none; unlock roles empty so only admins pass). Rolling out again updates the same pages, so head-office changes reach every franchise. The overview shows franchises, active ones and rolled-out pages. Uses the existing locks, domain scoping and Allowed domains. English only. Code: `src/features/franchising/`, `src/app/(engage)/api/admin-franchises/route.ts`, `src/admin/views/FranchisingView.tsx`, migration `20270317_120000_franchising` (tables `eg_franchises`, `eg_franchise_pages`).

**Where to find it:** /admin/franchising (switch on at /admin/settings/site > Features > Franchising)

<a id="aff-012"></a>
#### AFF-012 · 17f Client reports, PDF and logo (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**17f Client reports, PDF and logo (built 17 Nov 2026).** Each report can be downloaded as a PDF: the Admin > Client reports table has a PDF link, and the report link has "Download as PDF" (`/api/client-report?token=...&format=pdf`, also with `&from=&to=`). The PDF is written without a library by the shared writer in `src/features/apiBuilder/pdf.ts`, which now takes an optional logo. The logo is the brand logo chosen under Email settings. A JPEG (grey or colour, baseline) or a plain PNG (8-bit grey or colour, not interlaced, no transparency) is drawn above the title (`src/features/clientReports/logo.ts`); a transparent, palette, WebP or SVG logo is left out of the PDF. The emailed report shows the same logo at the top (any image type the email can show) and has a "Download as PDF" link. Emails carry the link, not an attachment, because the email sender has no attachments yet. Specs in `tests/int/agency-tools.int.spec.ts`.

**Where to find it:** /admin/client-reports > PDF link per report; public /client-report/<token> > Download as PDF; logo from /admin/settings/communication (Email settings)

<a id="aff-013"></a>
#### AFF-013 · 17f Client reports, sections, dates and Google numbers (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**17f Client reports, sections, dates and Google numbers (built 17 Nov 2026).** Each report now has chosen sections (sales, form entries, published pages and posts, website traffic, search, page speed; none ticked shows all, so older reports are unchanged) and the period can be fixed dates ("Fixed dates" with a start and end). Traffic comes from Google Analytics and search from Search Console, read through the stored Google connection on the server, so the client opens the link with no sign-in; each range is cached for five minutes per property and dates (`src/features/clientReports/google.ts`). Search Console dates are held back three days. When Google is not connected or no property is chosen, the report says so instead of leaving a gap. The top pages, channels and search queries show as tables on the page, in the email and in the CSV. A viewer can pick other dates on the report link (`?from=&to=`, also on the CSV link). Page speed is the average of the latest stored mobile test per page. Migration `20270318_250000_client_report_options` adds `sections`, `range_from` and `range_to` to `eg_client_reports`. Specs in `tests/int/agency-tools.int.spec.ts`.

**Where to find it:** /admin/client-reports (sections, fixed dates, Google numbers); public /client-report/<token>?from=&to=; Google connection: /admin/google-connection

<a id="aff-014"></a>
#### AFF-014 · 22f Client reports, first version (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**22f Client reports, first version (built 17 Nov 2026).** Switch Client reports on in Site Settings. Admin > Client reports: make a named report with a period (7, 30, 90 days or this month), copy its private read-only link (`/client-report/<token>`, 192-bit token, no sign-in, noindex, numbers only: orders, revenue, refunds, net, units, customers, form entries, published pages and posts; a section whose feature is off is left out), download the numbers as CSV (admin and public link), email the report now, and set a weekly or monthly email to up to ten addresses (new "Client report emails" cron job, one failed send is not retried every hour). A link can be switched off, restored or replaced with a new one. English only. Code: `src/features/clientReports/`, `src/app/(engage)/api/admin-client-reports/route.ts`, `src/app/(engage)/api/client-report/route.ts`, `src/app/(frontend)/client-report/[token]/page.tsx`, migration `20270317_110000_client_reports` (table `eg_client_reports`).

**Where to find it:** /admin/client-reports (make a report, copy its link, CSV, email now, weekly or monthly emails); public /client-report/<token>

<a id="aff-015"></a>
#### AFF-015 · 17g Agency demos leftovers (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**17g Agency demos leftovers (built 17 Nov 2026).** Reset now also deletes pages, posts and products (matched by slug) and pictures added after the copy; saving the copy keeps the picture files in the media bucket under `demo-copy/<file name>` (up to 500 files of 15 MB), and reset puts back lost pictures first so the import maps picture ids by file name. The banner text on the Agency demos screen shows to visitors as a strip above every public page (Shine classes, `DemoBanner` in the frontend layout). Start a demo from a starter: creates a switched-on site template from a chosen starter and saves the copy in one step (site templates are not part of the copy, so a reset leaves them). Export as static HTML: the browser crawls the sitemap pages without sign-in, fetches style sheets, fonts and pictures, drops scripts, rewrites links relative and downloads a zip (limits: 300 pages, 1500 files, 150 MB). Code: `src/features/demos/` (`pictures.ts`, `staticExport.ts`, `components/DemoBanner.tsx`, `components/StaticExportPanel.tsx`, `service.ts`), `tests/int/agency-tools.int.spec.ts`.

**Where to find it:** /admin/demos (Start a demo from a starter, Export as static HTML, reset leftovers); demo banner shows on public pages

<a id="aff-016"></a>
#### AFF-016 · 22g Agency demos, first version (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**22g Agency demos, first version (built 17 Nov 2026).** Switch Agency demos on in Site Settings, under Features. Admin > Agency demos: Save the site as the demo copy (settings, header and footer, redirects, page templates, field groups, pages, posts, products and picture details; never users, roles, customers or keys; capped at 1.5 MB, over that it says so), Reset to the saved copy now, a reset schedule (never, hourly, daily) run by the new "Demo reset" cron job, a view-only demo account (Viewer role, limited to the current domain, one-time password shown once), and Download as an importable package (the same file Settings, Export and import reads). English only. Code: `src/features/demos/` (`core.ts`, `store.ts`, `service.ts`, `components/DemosPanel.tsx`), `src/app/(engage)/api/admin-demos/route.ts`, `src/admin/views/DemosView.tsx`, migration `20270317_100000_demos` (tables `eg_demo_settings`, `eg_demo_snapshots`), cron job in `src/features/cron/jobs.ts`, `tests/int/agency-tools.int.spec.ts`.

**Where to find it:** /admin/demos (switch on at /admin/settings/site > Features > Agency demos): save demo copy, reset schedule, demo account, download package

<a id="aff-017"></a>
#### AFF-017 · 26b payout details and 26a bot count (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**26b payout details and 26a bot count (built 17 Nov 2026).** An affiliate can say how they want to be paid on their dashboard (plain text, 300 characters, saved with their private token); the owner sees it under their name on the Affiliates page and in a Payout details column of the payout CSV, then pays outside the site as before. Crawler and script hits on the visit route are still not logged as visits but are counted per day in `eg_affiliate_bot_hits`, and the Recent visits note shows the count for the last 7 days. Code: `src/app/(engage)/api/affiliate-payout-details/route.ts`, `PayoutDetailsForm.tsx`, `store.ts` (`setPayoutDetails`, `countBotHit`, `botHitsSince`), migration `20270317_200000_affiliate_payout_bots`.

**Where to find it:** /admin/affiliates (Payout details column in payout CSV; bot count in Recent visits); affiliate sets details on /affiliates/dashboard?token=...

<a id="aff-018"></a>
#### AFF-018 · 26c creatives kit (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**26c creatives kit (built 17 Nov 2026).** On the Affiliates page the owner ticks up to 20 images from the media library. Each active affiliate's dashboard then shows them with a Download link and a copy-ready HTML snippet (an image linking to the affiliate's own referral link with rel sponsored nofollow; values escaped). One shared kit for everyone; pending and suspended affiliates see none; private media files stay protected by the file route. Code: `parseCreativeIds` and `bannerSnippet` in `core.ts`, `imageChoices` and `creativesByIds` in `store.ts`, `AffiliateDashboardView.tsx`, `AffiliatesPanel.tsx`, migration `20270317_190000_affiliate_creatives`, tests in `tests/int/affiliates-core.int.spec.ts`.

**Where to find it:** /admin/affiliates (creatives kit: tick up to 20 images); affiliate sees them on /affiliates/dashboard?token=...

<a id="aff-019"></a>
#### AFF-019 · 26c member portal (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**26c member portal (built 17 Nov 2026).** A signed-in member with a verified email can open `/account/affiliate` and see their own affiliate dashboard. The affiliate is matched by email, so a member only sees results for their own verified address (the private-link page still works). A member who is not an affiliate sees the Join form, and the public Affiliates page links here. The dashboard body is shared in `AffiliateDashboardView.tsx`. Uses the site sign-in and email verification, so no new tables. Code: `src/app/(frontend)/account/affiliate/page.tsx`, `findByEmail` in `store.ts`.

**Where to find it:** Public: /account/affiliate (signed-in member with verified email; join form if not an affiliate)

<a id="aff-020"></a>
#### AFF-020 · 26a visit log (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**26a visit log (built 17 Nov 2026).** The Affiliates page lists the newest 50 tracked visits (time, affiliate, landing page, UTM values). Crawlers are still not logged. Code: `recentVisits` in `src/features/affiliates/store.ts`, `/api/admin-affiliates`, `AffiliatesPanel.tsx`. No new tables.

**Where to find it:** /admin/affiliates (Recent visits: newest 50 tracked visits)

<a id="aff-021"></a>
#### AFF-021 · 26c reports (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**26c reports (built 17 Nov 2026).** The Affiliates page shows Orders, commissioned sales and conversion (orders per visit, reversed commissions not counted) for each affiliate and a Top affiliates table (top ten by sales). No new tables. Code: `affiliateReport` in `src/features/affiliates/commission.ts`, `/api/admin-affiliates`, `AffiliatesPanel.tsx`, tests in `tests/int/affiliate-commission.int.spec.ts`.

**Where to find it:** /admin/affiliates (orders, commissioned sales and conversion per affiliate; Top affiliates table)

<a id="aff-022"></a>
#### AFF-022 · 26b product and tier rates (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**26b product and tier rates (built 17 Nov 2026).** The commission is now worked out line by line: the order discount is shared across lines in proportion to their value, a product with its own rate (Affiliates > Product rates, a product picker) earns that rate, other lines earn the program rate or the sales tier rate, and an affiliate's own rate beats both. Sales tiers are one per line ("sales in dollars, rate percent") in the settings; an affiliate's commissioned sales so far (waiting and paid) pick the tier. The blended percent is stored unrounded so refunds still reduce the commission in proportion. Code: `commissionForLines`, `parseTiers`, `tierRate` in `src/features/affiliates/commission.ts`, `service.ts`, `store.ts` (`eg_affiliate_product_rates`), migration `20270317_180000_affiliate_rates`, tests in `tests/int/affiliate-commission.int.spec.ts`.

**Where to find it:** /admin/affiliates > Product rates; sales tiers in the Affiliates settings on the same screen

<a id="aff-023"></a>
#### AFF-023 · 26b category (tag) commission rules (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**26b category (tag) commission rules (built 17 Nov 2026).** Choice: the shop already groups products with Product tags (a many-to-many on products; the old Digital/Physical `category` select is only a type flag), so category rates use tags. Affiliates screen has Tag rates (table `eg_affiliate_tag_rates`, migration `20270317_220000_affiliate_tag_rates`). Precedence per order line: the affiliate's own rate, the product's rate, the highest rate among the product's tags (`highestTagRate`, tag lookup in `productTagMap` reads `eg_products_rels`), then the tier or program rate.

**Where to find it:** /admin/affiliates > Tag rates

<a id="aff-024"></a>
#### AFF-024 · 26b renewals and recurring commission (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**26b renewals and recurring commission (built 17 Nov 2026).** Affiliates settings has Commission on subscription renewals and Stop after (months, 0 for no limit); migration `20270317_210000_affiliate_recurring`. A renewal order (made by the Stripe payment webhook, `subscriptions/webhooks.ts`, only for billing reason subscription_cycle) goes to `affiliateRenewalPaid` in `affiliates/service.ts`: it finds the affiliate who earned the buyer's first non-renewal commission (`originalCommissionForEmail`, matched by buyer email), checks they are still active and the window has not passed (`renewalWindowOpen`), stores a commission with source `renewal`, then works it out like any paid order (override, product rate, tier, waiting period, emails). Refunds work as before.

**Where to find it:** /admin/affiliates > settings > Commission on subscription renewals, Stop after (months)

<a id="aff-025"></a>
#### AFF-025 · 26c affiliate webhook events (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**26c affiliate webhook events (built 17 Nov 2026).** Four new events in `webhooks/events.ts`: `affiliate.joined`, `affiliate.approved`, `affiliate.commission.earned` (the commission starts its waiting period) and `affiliate.payout.recorded`, each with an allowlist of fields (no token or payout details) and a label in all thirteen languages (`webhooks.event.affiliate.*` in `uiStrings`). Emitted through `emitAffiliateEvent` and `emitAffiliateStatus` in `affiliates/service.ts` from the join route, the admin create, status and payout actions and the paid-order hook. They also work as Email > Notifications triggers' source events and appear in the generated webhook guide.

**Where to find it:** /admin/webhooks (affiliate.joined, affiliate.approved, affiliate.commission.earned, affiliate.payout.recorded events)

<a id="aff-026"></a>
#### AFF-026 · 26c translated affiliate emails and the now-payable email (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**26c translated affiliate emails and the now-payable email (built 17 Nov 2026).** The approved, commission and payout emails now take their wording from the interface strings (`affiliate.email.*` in `uiStrings`, all thirteen languages) and are sent in the site's default language when Languages is on, English otherwise (`emailStrings` in `affiliates/service.ts`; affiliates have no language of their own yet). A new hourly job `affiliate-payable` (`cron/registry.ts`, `cron/jobs.ts`) emails each affiliate once when a commission's waiting period ends (`sendPayableEmails`; flag column `payable_notified`, migration `20270317_230000_affiliate_payable_email`, which marks existing past-due commissions as sent so old ones are not emailed). With a waiting period of 0 days no second email is sent. The approved email is the automatic welcome email (26e).

**Where to find it:** No UI of its own: affiliate emails sent from /admin/affiliates actions; wording in src/features/uiStrings/keys.ts (affiliate.email.*)

<a id="aff-027"></a>
#### AFF-027 · 26e Affiliates page template and the welcome email (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**26e Affiliates page template and the welcome email (built 17 Nov 2026).** A new element `affiliate-join` (def `lib/elements/affiliateDefs.ts`, server renderer `components/blocks/elements/AffiliateServer.tsx`) shows the program summary, terms and join form, with switches for each part; it renders nothing while Affiliates is off. The visual editor page template Templates > Affiliates page (Shop) puts a hero, three explaining cards and that element on a page (`templatePresets.ts`; the design v1 corpus snapshot gained its entry). The automatic welcome email is the approved email, now translated (see 26c). The dashboard card idea was dropped: Matt chose the setup checklist on the Affiliates page only.

**Where to find it:** /admin/templates > Affiliates page (Shop) template; public /affiliates

<a id="aff-028"></a>
#### AFF-028 · 26a short links (vanity codes per product) (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**26a short links (vanity codes per product) (built 17 Nov 2026).** Choice: a vanity code is a short link, `/a/<code>`, that belongs to one affiliate and opens one product (or the home page) with that affiliate's referral code and any utm values attached, so the normal capture and attribution do the tracking. Affiliates screen, Short links adds and removes them; the affiliate's dashboard lists their own. Table `eg_affiliate_links` (migration `20270317_240000_affiliate_links`), route `app/(frontend)/a/[code]/route.ts`, store helpers `addShortLink`, `resolveShortLink`, `listShortLinks`. The destination is always a path on the site; a switched-off program, unknown code or draft product gives 404 or the home page.

**Where to find it:** /admin/affiliates > Short links (add, remove); affiliate lists theirs on /affiliates/dashboard?token=...; public /a/<code>

<a id="cat-seo"></a>
### SEO: SEO, blog and content

<a id="seo-001"></a>
#### SEO-001 · Task 2a blog builder, first slice (#154, 31 Oct)

_Date: 31 Oct 2026_

**Task 2a blog builder, first slice (#154, 31 Oct):** "Write with AI" on the Blog list: questions, five titles, outline edit, section-by-section writing, meta, slug, tags and category, then Create draft (saved as an unpublished post). Uses the AI plumbing and spend cap. Later slices: see Task 2a.

**Where to find it:** /admin/content/posts > Write with AI (blog list)

<a id="seo-002"></a>
#### SEO-002 · Task 2a and 2b, second PR (feat/task-2ab, commit d7510dc, 1 Nov)

_Date: 1 Nov 2026_

**Task 2a and 2b, second PR (feat/task-2ab, commit d7510dc, 1 Nov):** blog builder saved prompts and brand voice (migration 20270128), cited-only sources, per-post AI limit, featured image gallery match; template libraries Library tab filter, audit entries, version pinning; 40 new strings in all 12 dictionaries. Fresh-install order specs pass (146 tests). Live checks in Task 6.

**Where to find it:** /admin/content/posts > Write with AI (saved prompts, brand voice, sources); template libraries at /admin/settings/template-libraries

<a id="seo-003"></a>
#### SEO-003 · Task 2a and 2b, first PR (PR #189, 1 Nov)

_Date: 1 Nov 2026_

**Task 2a and 2b, first PR (PR #189, 1 Nov):** private library token with Test token button; migration 20270127 copies the old token; old "Template repositories" group, its fields and `/api/template-repos` routes removed; blog SaaS button disabled with a note; `site-templates-resolve` cold import moved to the preload; migration offsets in the fresh-install specs moved for the new migration. Decisions for the remaining 2a and 2b items are in their sections.

**Where to find it:** /admin/settings/template-libraries (private library token with Test token button)

<a id="seo-004"></a>
#### SEO-004 · Task 10 SEO (PR #200, 1 Nov)

_Date: 1 Nov 2026_

**Task 10 SEO (PR #200, 1 Nov):** cornerstone checkbox on pages and posts; the audit checks cornerstone items more strictly (900 words, keyphrase in a subheading, internal links and alt text) and filters to them. Bulk edit of SEO titles and meta descriptions in the audit list: one request, up to 100 rows, each row written as the signed-in user with access rules on. Sitemap image entries for posts (featured image), products (images, up to 10) and events (cover). Orphan check for pages (no published content links to them) and up to five link suggestions per page by title and keyphrase words; no AI, menus not counted. VideoObject for YouTube video elements (Vimeo and uploaded files get none: no thumbnail). FAQ questions on a non-FAQPage page now go in a separate FAQPage node (before, a WebPage with questions), and /faq emits FAQPage. A published post, product or event whose slug changes gets a 301 from the old path, skipped when one exists (as the tree does). Migration 20270131_100000_seo_cornerstone. Live checks in Task 6.

**Where to find it:** /admin/content/pages and /admin/content/posts (cornerstone checkbox); /admin/seo-audit (bulk SEO title and meta edit, orphan pages, link suggestions)

<a id="seo-005"></a>
#### SEO-005 · Known limits: SEO, redirects, consent, email, shop, ads (PR #205, 1 Nov)

_Date: 1 Nov 2026_

**Known limits: SEO, redirects, consent, email, shop, ads (PR #205, 1 Nov):** 17 fixed: ads in-feed and sidebar slots wired; shop coupon race closed by an atomic 30-minute hold; shop brand, tag and search filters in the database (no newest-200 scan); SES List-Unsubscribe header; suppression list admin screen; CSV quoted newlines; orphan check counts menu, header and footer; slug change redirects pages and their descendants, and courses; 404 log in Redirects > 404s; VideoObject for Vimeo and uploaded video, and a per-video upload date; consent log requests signed and rate limited; Meta and Clarity consent API on withdrawal; banner preview uses unsaved edits; banner logo from the media library; AdSense id format checked. Permanent: AdSense auto ads cannot be unloaded on client navigation; Prebid price floors need the vendor module; Cloudflare Email has no bounce feed; complaints and bounces suppress bulk mail only (deliberate); customer bulk actions and custom order statuses are not built; a YouTube playlist has no single video; GA4 or GTM without Consent Mode, TikTok and custom code are stopped only by reload. Live checks in Task 6 (Known limits sweep).

**Where to find it:** /admin/seo/redirects > 404s tab; Settings > Communication > Suppression list; /admin/seo-audit (orphan check)

<a id="seo-006"></a>
#### SEO-006 · 21l Site planner (built 16 Nov 2026, planning and draft pages; filling each page with the AI builder is not wi

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**21l Site planner (built 16 Nov 2026, planning and draft pages; filling each page with the AI builder is not wired).** Switch Site planner on in Site Settings, under Features, then open Settings > Site planner. Describe the site; optionally Ask me questions first (the AI asks 5 to 7, you answer); Make the page plan returns a tree of up to 40 pages, each with a brief and a list of sections. Edit titles, move pages under other pages, change status (Idea, Briefed, Draft page made, Done), edit briefs and sections, add or remove pages, or ask the AI to Suggest more pages (merged in, repeats skipped). Create draft pages makes a draft for every page that has none, with the right parent, and never publishes. Progress counts and the next page to fill show at the top. It uses the Claude or OpenAI key and the monthly spend cap from Integrations (usage is counted as planner), and replies are checked before use (bad JSON, loops and duplicate slugs are repaired or refused). Admin only. Code: `src/features/sitePlanner/plan.ts` (pure), `prompts.ts`, `store.ts`, `SitePlannerPanel.tsx`, `SitePlannerView.tsx`, `/api/admin-site-planner`, feature `siteplanner` (table `site_plans`), migration `20270316_290000_site_planner`, `tests/int/site-planner.int.spec.ts`. The AI calls were not run against a real key here.

**Where to find it:** /admin/site-planner (switch on at /admin/settings/site > Features > Site planner)

<a id="seo-007"></a>
#### SEO-007 · 21i Coming soon and staging (built 16 Nov 2026; signup form and the visual builder for the screen are not buil

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**21i Coming soon and staging (built 16 Nov 2026; signup form and the visual builder for the screen are not built).** Coming soon: under Site pages and maintenance the Screen choice is now Maintenance or Coming soon. Coming soon takes a launch date and time, shows a live countdown (days, hours, minutes, seconds) under the headline and message, and opens the site to everyone by itself when the date is reached (the page reloads at zero). Admins, the preview link, the search-engine noindex on the screen and the excluded paths work as before. Staging: set `SITE_ENV=staging` (or `STAGING=1`) in the host's environment (not in the database, so copying the live database cannot switch it on or off). On a staging site every response carries `X-Robots-Tag: noindex, nofollow, noarchive`, pages carry the matching meta tag, `/robots.txt` disallows everything, every admin page shows an orange Staging banner, email sending is refused and logged as turned off, and card payments, shop subscription checkout and membership checkout throw instead of starting. Code: `src/features/site/staging.ts`, `countdown.ts`, `LaunchCountdown.tsx`, `MaintenanceScreen.tsx`, `pagesShape.ts`, `SitePages.ts`, `StagingBanner.tsx`, middleware, robots route, `email/index.ts`, `stripeAdapter.ts`, migration `20270316_280000_coming_soon`, `tests/int/coming-soon-staging.int.spec.ts`.

**Where to find it:** /admin/settings/site > Site pages (Screen: Maintenance or Coming soon, launch date). Staging: env SITE_ENV=staging (no screen)

<a id="seo-008"></a>
#### SEO-008 · 21h SEO checks (built 16 Nov 2026, the broken link checker only)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**21h SEO checks (built 16 Nov 2026, the broken link checker only).** The SEO audit screen has a Broken links section: Check links reads every link in published pages, posts, products and events, checks them in batches of 20 (this site and other sites, HEAD then GET, 6 second limit, private and local addresses refused), and lists the broken ones (404 and 410) with the pages that hold them. Links to sites that refuse the check (401, 403, 429, 5xx, no answer) are listed as unsure, not broken. For a broken link on this site you type the new address and Add redirect creates a 301. Admin only. Code: `src/features/seo/linkCheck.ts`, `linkCheckSummary.ts`, `linkCheckRun.ts`, `/api/admin-seo-links`, `BrokenLinksPanel.tsx`, `tests/int/link-check.int.spec.ts`. No migration.

**Where to find it:** /admin/seo-audit > Broken links > Check links; Add redirect makes a 301

<a id="seo-009"></a>
#### SEO-009 · 21g Structured data (built 16 Nov 2026, the extra types)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**21g Structured data (built 16 Nov 2026, the extra types).** Pages and posts can now be typed Recipe, Job posting, How-to, Software application, Review, Person or Local business (posts: Recipe, How-to, Review). A "Page type facts (JSON)" box appears for those types, and the page's structured data gets the matching node as its main entity (ingredients, steps and times for a Recipe, company, place and pay for a job, rating for a review, and so on). Properties without data are left out, and a missing-facts list per type (Google's required and recommended properties) is available from `validateRich`. Event, Product offers, Course, VideoObject, FAQPage and breadcrumbs already existed. Code: `src/features/seo/richTypes.ts` (pure builders and validator), `schemaType.ts`, `pageSchema.ts`, `PageJsonLd.tsx`, `Pages.ts`, `Posts.ts`, migration `20270316_270000_schema_facts`, `tests/int/rich-schema.int.spec.ts`.

**Where to find it:** /admin/content/pages or /admin/content/posts > edit > Page type (Recipe, Job posting, How-to, Software application, Review, Person, Local business)

<a id="seo-010"></a>
#### SEO-010 · 21f Blog RSS (built 16 Nov 2026; the knowledgebase part is not built)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**21f Blog RSS (built 16 Nov 2026; the knowledgebase part is not built).** `/feed.xml` lists the newest 30 published posts as RSS 2.0 (title, link, date, author, categories, excerpt), `?category=<slug>` or `?tag=<slug>` narrows it (same slugs as the archive pages), and a Summary or Full text setting plus an on or off switch live in Blog settings. Full text converts the post's rich text to simple HTML; posts built only with page blocks fall back to the excerpt. The blog page advertises the feed so readers and browsers can find it. Code: `src/features/blog/rss.ts` (pure), `src/app/(frontend)/feed.xml/route.ts`, `BlogSettings.ts`, `blog/page.tsx`, migration `20270316_260000_blog_rss`, `tests/int/blog-rss.int.spec.ts`. Comments moved to Task 27, as before.

**Where to find it:** /admin/settings/content > Blog settings (RSS on or off, Summary or Full text); public /feed.xml

<a id="seo-011"></a>
#### SEO-011 · 21d Breadcrumb styling (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**21d Breadcrumb styling (built 16 Nov 2026).** New Breadcrumbs group in SEO settings: separator (/, >, a single angle, |, -, a bullet), Home label, make the current page a link, and structured data on or off. The automatic breadcrumb trail uses them, and the Auto breadcrumbs element can override the Home label and separator for one trail (block design controls cover colours and spacing as for any element). Structured data off removes the BreadcrumbList from the shop, blog, events and courses pages. The manual Breadcrumbs element gained the same separators. Code: `src/features/seo/breadcrumbSettings.ts` (pure), `src/globals/SeoSettings.ts`, `Wave63Server.tsx`, `wave63Defs.ts`, `wave36Defs.ts`, `Wave36Elements.tsx`, the four archive pages, migration `20270316_250000_breadcrumb_settings`, `tests/int/breadcrumb-settings.int.spec.ts`.

**Where to find it:** /admin/settings/marketing-seo > Breadcrumbs (separator, Home label, current page as link, structured data switch)

<a id="seo-012"></a>
#### SEO-012 · 16l Site planner extras (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**16l Site planner extras (built 17 Nov 2026).** Per plan: a brand voice (overrides the Build with AI one in every planner AI call) and a page template (Create draft pages starts every draft from its sections, with fresh row ids). Per page: Suggest sections (AI), drag to reorder (drop on the top or bottom half of another page; dropping on a page of another level moves it under that parent, never under its own child) with Move up and Move down buttons for the keyboard, and Fill this page with AI, which opens that page in the visual editor with the Build with AI dialog already open, set to whole page, with the page's brief and sections entered; Next planned page (in plan tree order, pages that have a draft) follows once the page is saved. A Plan diagram shows the tree as boxes and lines, the box edge showing the status. Plan settings are part of the saved plan JSON, so no migration. The planner and editor texts are in the shared UI strings (`planner.*`) in all 13 languages (built 23 Nov 2026). Code: `src/features/sitePlanner/plan.ts`, `prompts.ts`, `SitePlannerPanel.tsx`, `src/app/(engage)/api/admin-site-planner/route.ts`, `src/views/VisualEditor.tsx`, `visualEditor/AiBuilderPanel.tsx`, `EditorDock.tsx`, `tests/int/site-planner-extras.int.spec.ts`.

**Where to find it:** /admin/site-planner (brand voice, page template, Suggest sections, drag to reorder, Plan diagram, Fill this page with AI)

<a id="seo-013"></a>
#### SEO-013 · 16i Screen templates and staging blocks (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**16i Screen templates and staging blocks (built 17 Nov 2026).** Two new template kinds, Maintenance screen and Coming soon screen (Templates, tab Maintenance and coming soon), are built in the visual editor like any template. When one is in use it replaces the built-in screen; a template with a Template content element shows the built-in screen there. A Countdown element with a blank date counts down to the launch date set under Site pages and maintenance. A new Coming soon signup element draws the email box (the built-in Coming soon form; it draws nothing while that form is a Draft). Starters: Countdown and signup, Back soon. With no template the built-in screen is unchanged, and the kinds are optional so the coverage warnings do not list them. No migration. On a staging site (`SITE_ENV=staging`) text messages, web push and outgoing webhooks are now switched off too (a webhook delivery is logged as skipped). Code: `src/features/siteTemplates/kinds.ts`, `render.tsx` (`transformBlocks`, `replaceContent`), `starters.ts`, `src/features/site/screenContext.ts`, `screenCountdown.ts`, `src/lib/elements/comingSoonDefs.ts`, `ComingSoonServer.tsx`, `src/app/(frontend)/layout.tsx`, `sms/index.ts`, `push/send.ts`, `webhooks/delivery.ts`, `tests/int/screen-templates.int.spec.ts`.

**Where to find it:** /admin/templates > Maintenance and coming soon tab; Countdown and Coming soon signup elements in the visual editor

<a id="seo-014"></a>
#### SEO-014 · 16i Coming soon email signup (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**16i Coming soon email signup (built 17 Nov 2026).** While the coming soon screen is up, visitors see an email box. It posts to a built-in form called Coming soon (public key `comingsoon`, created the first time it is needed and published), so each signup is an ordinary form entry: it shows under the form's Submissions, goes out with its email forwarding rules, webhooks and data API. No new list or table. To turn the signup off, set the Coming soon form to Draft (it stays in place and the screen shows no box). The box is also hidden when Forms is switched off, and when a captcha is on for forms (the screen has no challenge widget, so every signup would fail). Its text (`comingSoon.signup.*`) is in the admin reference table and all 12 other dictionaries. No migration. Code: `src/features/forms/comingSoon.ts`, `comingSoonKey.ts`, `comingSoonSignup.ts`, the create hook in `configHooks.ts` (fixed key only for this form, read from the request context), `src/features/site/ComingSoonSignup.tsx`, `MaintenanceScreen.tsx`, `src/app/(frontend)/layout.tsx`, `tests/int/coming-soon-signup.int.spec.ts`.

**Where to find it:** Public: coming soon screen email box; signups are entries of the Coming soon form at /admin/content/forms (set it to Draft to hide)

<a id="seo-015"></a>
#### SEO-015 · 16d Breadcrumb schema on pages and posts follows the sitewide settings (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**16d Breadcrumb schema on pages and posts follows the sitewide settings (built 17 Nov 2026).** Ordinary pages, posts, products and events already emitted a BreadcrumbList inside the page script; it now respects the SEO settings Breadcrumbs switch (structured data off removes it) and uses the sitewide Home label. No migration. Code: `src/features/seo/PageJsonLd.tsx`, `schemaNodes.ts`; test `tests/int/seo-breadcrumb-pages-posts.int.spec.ts`.

18b and 18c leftovers: the Authentication overview has a Test button per method (provider configuration check for social providers, a test email to the signed-in admin for magic link, email code and email verification; `testAuthMethodAction`, `features/security/authMethodTest.ts`). The dashboard Sign-ins card has From and To date pickers (`?signinFrom=&signinTo=`, up to 365 days, `features/security/authRange.ts`) instead of a fixed 30 days. No migration; thirteen languages.

**Where to find it:** Public: pages and posts structured data (BreadcrumbList); follows /admin/settings/marketing-seo > Breadcrumbs

<a id="seo-016"></a>
#### SEO-016 · Blog address (16e, built 17 Nov 2026)

_Date: 17 Nov 2026_

**Blog address (16e, built 17 Nov 2026).** SEO settings > Permalinks has a Blog address (one segment, lowercase letters, digits and hyphens, 3 to 40 characters; empty or `blog` keeps `/blog`). A custom address is served from the `/blog` folder by rewrite, and a page view of `/blog` redirects (308) to it, keeping the rest of the path and query. The sitemap and the blog post, blog index, category, tag and author canonical tags use the new address at once. The save check refuses site words, the admin and sign-in addresses, and a top-level page with the same address. Migration `20270317_290000_blog_base` adds `permalinks_blog_base` to `eg_seo_settings` (baseline regenerated). Code: `src/features/seo/permalinks.ts` (pure rules), `permalinkStore.ts` (one cached D1 read, 60 seconds, dropped on save), `permalinkValidate.ts`, `src/middleware.ts`, `src/features/seo/sitemap.ts`, `src/features/siteTemplates/archiveQueries.ts`; test `tests/int/blog-base-permalinks.int.spec.ts`. Shop bases and the other leftovers are in `docs/remaining-work.md` under Task 16e.

**Where to find it:** /admin/settings/marketing-seo > Permalinks > Blog address; public /blog (or the custom address)

<a id="seo-017"></a>
#### SEO-017 · Task 16g facts editor (17 Nov 2026)

_Date: 17 Nov 2026_

**Task 16g facts editor (17 Nov 2026).** The page type facts are a form instead of JSON (`src/fields/schemaFacts/SchemaFactsField.tsx`, fields per type in `FACT_FIELDS` in `richTypes.ts`), shown for Recipe, Job posting, How-to, Software application, Review, Person and Local business, with a live list of missing required and recommended facts. The same list is a Page type facts check in the SEO analysis and the audit (`factsCheck` in `analysis/analyze.ts`). Stored value is the same JSON text, no migration. Tests in `tests/int/rich-schema.int.spec.ts`.

**Where to find it:** /admin/content/pages or /admin/content/posts > edit > Page type facts (form); missing-facts list in SEO analysis (/admin/seo-audit)

<a id="seo-018"></a>
#### SEO-018 · Task 16f feed addresses and images (17 Nov 2026)

_Date: 17 Nov 2026_

**Task 16f feed addresses and images (17 Nov 2026).** `<blog>/category/<slug>/feed` (a nested category uses its last slug) and `<blog>/tag/<slug>/feed` are rewritten in the middleware to `/feed.xml?category=` and `?tag=` (`src/features/blog/feedAddress.ts`); category and tag pages add their own feed link to the page head unless the feed is off (`feedLink.ts`); items carry the featured image as `enclosure` and `media:content`; item links use the configured blog address. No migration. Tests in `tests/int/feed-address.int.spec.ts`.

**Where to find it:** Public: /blog/category/<slug>/feed and /blog/tag/<slug>/feed; settings at /admin/settings/content > Blog settings

<a id="seo-019"></a>
#### SEO-019 · Task 16h site-wide traffic lights (17 Nov 2026)

_Date: 17 Nov 2026_

**Task 16h site-wide traffic lights (17 Nov 2026).** The SEO audit screen shows five lights above the summary for admins: robots.txt (blocks everything, no Sitemap line), sitemap (off, empty), HTTPS, canonical address (not set, trailing slash) and duplicate titles (`src/features/seo/sitewideChecks.ts`, gathered in `/api/admin-seo-audit`, shown by `SitewideLights` in `SeoAuditClient.tsx`). Computed on each visit, nothing stored, no migration. Tests in `tests/int/sitewide-checks.int.spec.ts`.

**Where to find it:** /admin/seo-audit (five traffic lights above the summary: robots.txt, sitemap, HTTPS, canonical address, duplicate titles)

<a id="seo-020"></a>
#### SEO-020 · 16p Audit columns: image file sizes and last modified (built 22 Nov 2026)

_Date: 22 Nov 2026 · Original group: Task 9, 28d Live review sources (built 22 Nov 2026)_

**16p Audit columns: image file sizes and last modified (built 22 Nov 2026).** The crawl stores the Last-Modified header and, for the first six same-site images of each page, a HEAD request's content-length (total and largest) in the existing page JSON column (no migration). The audit table has three new columns: Image files total (KB), Largest image (KB) and Last modified. External broken links stay in the broken link checker on the same screen. Code: `crawl/runner.ts` (`imageSizes`, `lastModifiedOf`), `crawl/model.ts`, `crawl/table.ts`.

**Where to find it:** /admin/seo-audit > site audit table, columns Image files total (KB), Largest image (KB), Last modified

<a id="seo-021"></a>
#### SEO-021 · 16e Visitor-facing blog links follow the blog address (built 22 Nov 2026)

_Date: 22 Nov 2026 · Original group: Task 9, 28d Live review sources (built 22 Nov 2026)_

**16e Visitor-facing blog links follow the blog address (built 22 Nov 2026).** Post list, post navigation, loop grid cards, archive cards, category, tag and author pages (post links, sub category links, breadcrumbs, pagination), blog index (pagination, collection JSON-LD), site search results and suggestions and the 404 page now build post and category links from the saved blog address (`blogPath` and `readBlogBase`, optional `blogBase` argument on `postArchiveItems`, `categoryUrl`, `categoryCrumbs`, `subCategoryLinks`, `loopItemsFromDocs`). No migration.

**Where to find it:** /admin/settings/marketing-seo > SEO settings > Permalinks > Blog address; public blog pages (/blog, post, category, tag, author, search, 404) follow it

<a id="seo-022"></a>
#### SEO-022 · 16d Manual Breadcrumbs follows the sitewide settings (built 22 Nov 2026)

_Date: 22 Nov 2026 · Original group: Task 9, 28d Live review sources (built 22 Nov 2026)_

**16d Manual Breadcrumbs follows the sitewide settings (built 22 Nov 2026).** The manual Breadcrumbs element now renders through a server wrapper (`ManualBreadcrumbsElement` in `Wave63Server.tsx`, reached from `BlockRenderer.tsx`). It takes the separator from SEO settings unless the element sets its own, relabels a first item called Home (address blank or /) with the Home label, and drops its BreadcrumbList JSON-LD when structured data is off. The editor canvas still draws the plain element.

**Where to find it:** /admin/settings/marketing-seo > SEO settings > Breadcrumbs (separator, Home label, JSON-LD); manual Breadcrumbs element in the visual editor on any page

<a id="seo-023"></a>
#### SEO-023 · Task 7 Add several pages on the Pages screen (22 Nov 2026)

_Date: 22 Nov 2026_

**Task 7 Add several pages on the Pages screen (22 Nov 2026).** Pages list header has an Add several pages button (`src/features/bulkCreate/AddSeveralPages.tsx`, loaded in the browser only). A dialog takes one title per line, an optional shared parent page, template, status (draft, or published for users with publish permission) and, when Languages is on, the language the titles are written in (saved as that language's title translation). Show the addresses runs the same plan as Bulk create (clashes, missing parents) and lists the slugs; Create makes the pages through the signed-in user's own access rules; Undo this batch works for a day while nothing is published. It reuses `/api/admin-bulk-create` (new `options` action and `defaults` field) and the Task 11g plan and run code; tests in `tests/int/bulk-create.int.spec.ts`. Live check in Live checks.

**Where to find it:** /admin/content/pages > Add several pages button in the page list header

<a id="seo-024"></a>
#### SEO-024 · Task 6 items 16m, 16n, 16o: accessibility in the SEO review, snippets and PageSpeed checklist, site audit dash

_Date: 22 Nov 2026_

**Task 6 items 16m, 16n, 16o: accessibility in the SEO review, snippets and PageSpeed checklist, site audit dashboard (22 Nov 2026).** Migration `20270322_100000_seo_site_audit` adds `eg_seo_crawl_runs`, `eg_seo_crawl_pages`, `eg_seo_crawl_config`, `eg_seo_snippet_targets` and `eg_pagespeed_results.audits` (all in `CORE_TABLE_BASES`, baseline regenerated). 16m: `analysis/accessibility.ts` adds heading order, empty headings and image alt checks to `analyze()` (new `accessibility` list and score; the editor SEO tab shows an Accessibility analysis section; audit rows carry `findings` marked SEO or Accessibility and the audit list shows a badge); the rendered-page checks (landmarks, link and button names, labels, frame titles, duplicate ids, tabindex, aria-hidden focus, ARIA roles, lang, skip link) are in the catalogue `crawl/issues.ts` and run in the site audit and the page card; contrast, tap size and focus order come from the PageSpeed accessibility audits. 16n: `src/features/seo/snippets.ts` is a data-driven catalogue of Google's gallery (paragraph, list and table are judged from the content; the rest from JSON-LD with required and recommended properties; FAQ and How-to are markup only); the edit screen has a Snippets and page checks card (`ui/PageChecksCard.tsx`, route `/api/admin-seo-page`) that loads the live page, shows ticked types and types the page has, an Add a type menu, suggestions from the collection, target types saved per page, the Rich Results Test link and our own SEO, accessibility and technical checklist (passing and Not applicable rows stay). `pagespeed/checklist.ts` parses every audit of every category in the PageSpeed response (so new groups such as Agentic browsing appear without a rebuild), stores it on the newest result of a page and device, and the PageSpeed card shows it as the Full checklist (Pass, Warning, Fail, Check by hand, Not applicable). 16o: `src/features/seo/crawl/` crawls the sitemap plus every published page over the site's own address a few pages per step (`/api/admin-seo-crawl`, admin only; the screen loops the steps, the `seo-crawl` cron job continues and starts scheduled crawls), parses each page (`htmlFacts.ts`), judges it with about 60 checks (`issues.ts`: titles, descriptions, headings, thin and duplicate content, status codes and redirect chains, canonical, hreflang return links, images, structured data, Open Graph, mixed content, speed, size, orphans, depth, broken internal links, accessibility), keeps the last three runs and compares with the previous one. The SEO audit screen has a Site audit panel: health score, Errors, Warnings, Notices with the change, issue cards that filter, a table of 30 chooseable columns with sort, search and filters, a detail panel with fix hints and an editor link, CSV export, Mark noindex, Add 301 redirects and a schedule (off, daily, weekly; off by default). Tests: `tests/int/seo-site-audit.int.spec.ts`, fresh-install spec extended. Left open under Task 6: image file sizes and last modified as columns, external broken links in the audit table, the Pages list row overview, rings from our own checks.

**Where to find it:** /admin/content/pages > edit a page > SEO card > Accessibility analysis; site-wide: /admin/seo-audit (Accessibility badge, rendered-page checks); PageSpeed checklist on the page edit screen

<a id="seo-025"></a>
#### SEO-025 · Task 8 blog builder editable question sets (built 22 Nov 2026, was 27b)

_Date: 22 Nov 2026_

**Editable question sets.** Write with AI asks the questions of the chosen set. Admins press Edit questions to add sets, reword and give hints, reorder, mark required, add up to 8 custom free-text questions, remove or add back standard questions, name the post type or brand, and mark one set to use first. The topic question always stays and is required. Custom answers reach every prompt as extra notes and are saved with saved prompts. With no saved sets the built-in standard questions are used; Reset to the standard questions deletes the saved sets. Table `eg_blog_question_sets` (migration 20270322_100000, core table), `/api/admin-blog-builder/question-sets` (anyone who can use Write with AI reads, admins change), code in `src/features/blogBuilder/questionSets.ts`, `questionSetStore.ts`, `admin/QuestionSetEditor.tsx`, `admin/BlogWizard.tsx`; thirteen languages. Test: `tests/int/blog-builder-question-sets.int.spec.ts`. Live check in Live checks.

**Where to find it:** /admin/content/posts > Write with AI (Blog list) > Edit questions

#### SEO-029 · Task 6 content and SEO gaps closed (28 Nov 2026)

_Date: 28 Nov 2026_

**16f helpful votes.** "Was this helpful?" Yes/No under every FAQ answer on `/faq` and type pages. `POST /api/faq-vote` (rate limited, stores a hash of visitor and question, one vote per visitor and question, a later vote replaces it) writes `eg_faq_votes` (migration `20270324_100000_faq_votes`, listed in `CORE_TABLE_BASES`). Totals for admins: `GET /api/admin-faq-votes`. Code: `src/features/faq/votes.ts`, `FaqVote.tsx`.
**16f per-language type names.** A type's address stays the same in every language (key = site-language name), while the shown name and chips use the translated Category (`keepTypeKeys`, `faqSlugOf` in `archive.ts`).
**16f feeds.** `/feed/events.xml` (Events on) and `/feed/products.xml` (shop on), 30 newest, protected items left out, cover image enclosures. Code: `src/features/blog/listFeeds.ts`, `src/app/(frontend)/feed/`.
**16d.** Sitewide breadcrumb settings now apply only while SEO is on (`resolveBreadcrumbsFor`); new text colour, link colour and size fields (migration `20270324_110000_breadcrumb_style`) styling the automatic trail; the manual Breadcrumbs element uses the block design panel. Tests: `faq-votes`, `list-feeds`, `faq-archive`, `breadcrumb-settings`.

#### SEO-028 · 16f FAQ related questions and site search (28 Nov 2026)

_Date: 28 Nov 2026_

**16f FAQ related questions and site search (28 Nov 2026).** Under each answer on `/faq` and the type pages, a "Related questions" list links up to three other questions of the same type (each link opens the overview filtered to that question). Site search (`/search`) and live suggestions (`/api/search-suggest`) now include FAQ entries (matched on question or type) when the FAQ feature is on, labelled FAQ. No migration. Code: `src/features/faq/archive.ts` (`relatedFaqs`, `faqQuestionPath`), `FaqList.tsx`, `src/features/search/suggest.ts`, `src/app/(frontend)/search/page.tsx`; tests in `tests/int/faq-archive.int.spec.ts`.

#### SEO-027 · Task 15 34h6 Releases (24 Nov 2026)

_Date: 26 Nov 2026_

**Task 15 34h6 (26 Nov 2026).** Releases: a named bundle of pages, posts, events, courses and products that go live together. On the Scheduled tasks screen, the Releases card creates a release (name, optional go-live time in UTC), adds documents by type and id, and has Publish now, Undo release and Delete. Publishing is all or nothing: if any item fails, the ones already published are put back and the release stays open with a note. Undo returns each item to how it was before (items already live stay live). A release with a time is published by the existing five-minute scheduled publishing job. Publishing goes through the engine, so the usual publish hooks and page snapshots run. Tables `eg_releases` and `eg_release_items` are created on first use. Code: `src/features/releases/{core,store,run}.ts`, `api/admin-releases/route.ts`, `ReleasesCard.tsx`, `ScheduledTasksView.tsx`, `cron/jobs.ts`; tests `tests/int/releases-34h6.int.spec.ts`. Not done: approval rules are not applied to release items yet.

**Approval gate and sidebar line (1 Dec 2026).** A release item cannot publish while its document still needs approval: the release stays open with the approval message and nothing changes. Each page, post, event, course or product edit screen shows a read-only "In release: <name> (<status>)" box to admins (13 languages); undone releases are left out. Live check: Task 47 (34h6b).

**Where to find it:** Admin > Scheduled tasks > Releases

#### SEO-026 · Redirect popup when an address changes (built 23 Nov 2026)

_Date: 23 Nov 2026_

**Redirect question on save.** Publishing a page, post, product, event or course whose slug changed asks "Create a redirect?" (Create redirect and save / Save without redirect / Cancel); the choice goes to the save as the `X-Skip-Slug-Redirect` header, which the slug hooks honour (no header, as from an API or import, still creates the 301). The popup also has a checked box "Also change links to this address on other pages": links to the old address (and below it, with query or fragment) in link fields of pages, posts, products, events, reusable sections, page and site templates, header and footer are rewritten to the new address (page slug changes cover sub-pages too; visible text and slugs are never touched; menu items that pick a page by id already follow). Saving SEO settings with a changed blog or shop address asks to confirm that the old address redirects to the new one (the middleware already does it). Code: `useDocumentSave.ts` (`confirmAddressChange`), `RedirectPromptDialog.tsx`, `slugChange.ts` (`SKIP_SLUG_REDIRECT_HEADER`), `linkRewrite.ts` (`rewriteLinksToNewAddresses`, header `X-Update-Links`), `tests/int/slug-redirect-decline.int.spec.ts`, `tests/int/link-rewrite.int.spec.ts`.

**Where to find it:** edit any page, post or product, change the slug, press Publish; /admin SEO settings > Permalinks.

<a id="seo-026"></a>
#### SEO-026 · Task 51 WordPress import from a live site, media and more (built 2 Dec 2026)

_Date: 2 Dec 2026 · Original group: Task 51 (EmDash gap list)_

Matt (2 Dec): wants WordPress import. Engage today reads a WXR file only (`src/features/importContent/wxr.ts`): title, slug, HTML to blocks, excerpt, status, date, parent page, categories. It skips attachments (images), menus, revisions, tags, authors and comments. EmDash's Import screen offers three ways: paste a migration key from its WordPress exporter plugin, enter a site URL (it checks what is available), or upload a file; then Connect, Review, Import.
- 51a Media (engine + route, `mediaRewrite.ts`; admin screen checkbox still open under 51g): download images and files named in the content (and featured images) into the media library and rewrite the URLs in the imported blocks (biggest win, do first).
- 51b Tags, authors (matched to site users by email from the export file's author list), menu (first WordPress menu appended to the header menu, admins only, skips labels already there), comments (approved and held ones imported as pending, replies kept). Admin ticks on the Import screen.
- 51c Connect by URL (`wordpressRest.ts`, route field `siteUrl`; admin screen field still open under 51g): read the site's public WordPress REST API (posts, pages, media, categories, tags, users) with no file; WordPress.com sites too. Review step shows counts and skipped items before importing.
- 51d Decided: no plugin or application password. Private content, drafts and menus come through an export file; a site address reads public content only (the review step says so).
- 51e Redirects (`redirects.ts`, route field `redirects`; preview list still open under 51g): create a 301 from each old WordPress address to the new one (uses the existing redirects feature), with a preview list.
- 51g Admin Import screen: site address field, Copy images, Create redirects, Import comments and Add menu checkboxes, redirect preview list, result counts, uiStrings in all 13 dictionaries.
- 51f Tests: `tests/int/import-content-wordpress-more.int.spec.ts`. Live check is in Task 47.
Done when: a WordPress site imports with posts, pages, images, categories, tags, authors and redirects, and the report says what was skipped.

**Where to find it:** Import screen (WordPress); live check in Task 47

<a id="seo-027"></a>
#### SEO-027 · Task 55 Live or Staging site status with hide from search engines (built 2 Dec 2026)

_Date: 2 Dec 2026 · Original group: Task 55 (EmDash gap list)_

Matt (2 Dec): likes EmDash's Live/Staging card on General settings ("Visible to search engines", "Switch back to staging" to hide the site during a relaunch). Engage already has staging, but only from the host environment (`SITE_ENV=staging`, built 16 Nov, SEO-007): noindex header and meta, robots.txt disallow all, orange Staging bar in admin. It is deliberately not in the database so copying the live database cannot flip it. Keep that rule.
- 55a Site status card on Site Settings, General: shows Live or Staging (read from the environment, read-only for Staging) with a plain sentence of what search engines see.
- 55b "Hide from search engines" switch for a live site, stored in the database and separate from Staging: adds the same noindex header, meta and robots.txt disallow all, an orange banner in admin, and turns off sitemap pings. Off by default; Matt confirms the copy-live-database risk is acceptable (a copied database would carry the switch over, which fails safe: hidden, not exposed).
- 55c Launch checklist line: when the switch is on, the SEO audit and Lighthouse screens warn "site is hidden from search engines".
- 55d Tests for the status rules (tests/int/site-visibility.int.spec.ts). Built on the existing Site Settings `seo.siteIndexable` value, so no migration. SEO audit shows the hidden warning; there is no Lighthouse screen yet. Live check still to do in Task 47: with the switch on, `/robots.txt` shows `Disallow: /`, a page has the `X-Robots-Tag: noindex, nofollow, noarchive` header and the robots meta, the admin shows the orange bar, and the SEO audit shows the warning; with it off all return to normal.
Done when: an admin can hide and show a live site to search engines in one click and the admin shows the state.

**Where to find it:** Site Settings, General (Site status card); live check in Task 47

<a id="seo-028"></a>
#### SEO-028 · Task 56 Disallow AI training switch in robots.txt (built 2 Dec 2026)

_Date: 2 Dec 2026 · Original group: Task 56 (EmDash gap list)_

Matt (2 Dec): likes it. EmDash adds rules to robots.txt that ask AI crawlers not to use the site for training while search engines can still index it. Engage builds robots.txt in `src/features/seo/robots.ts` (route `src/app/robots.txt/route.ts`), with a settings page in SEO and an optional hand-written file.
- 56a Switch in SEO settings, off by default: "Ask AI companies not to train on this site". Adds `User-agent` blocks with `Disallow: /` for training crawlers (GPTBot, ClaudeBot, anthropic-ai, Google-Extended, CCBot, PerplexityBot, Bytespider, Applebot-Extended, Meta-ExternalAgent, cohere-ai, Amazonbot, Diffbot). Keep the list in one file so it is easy to update.
- 56b Works with a custom robots file (appended, like the required admin and api lines) and with Staging (disallow all already covers it).
- 56c Say plainly in the setting that robots.txt is a request, not a block; optional second line: add a `noai, noimageai` robots meta tag option. Do not block search crawlers.
- 56d Tests (output with and without switch, custom file) and strings in all dictionaries.
Done 2 Dec 2026: switch `indexing.disallowAiTraining` (migration 20270408, baseline regenerated), crawler list in `src/features/seo/aiCrawlers.ts`, appended to custom files, tests in `tests/int/seo-ai-training.int.spec.ts`. The `noai` meta tag option was not added (optional). Live check goes in Task 47.
Done when: switching it on adds the AI crawler rules to /robots.txt and nothing for Googlebot or Bingbot changes.

**Where to find it:** SEO settings, Indexing; /robots.txt; live check in Task 47

<a id="cat-bld"></a>
### BLD: Visual builder, templates and elements

<a id="bld-001"></a>
#### BLD-001 · Waves 67-68 delivery

_Date not recorded_

**Waves 67-68 delivery:** Lottie via the embed provider; CSP frame-src allows embed, video and map hosts; React #418 hydration fixes.

**Where to find it:** Visual editor > Elements > Lottie animation, or Embed element with the Lottie provider

<a id="bld-002"></a>
#### BLD-002 · Export and assets

_Date not recorded_

**Export and assets:** Download HTML, asset collection and relinking, server template-asset insert, repo manifest refresh.

**Where to find it:** Visual editor > top bar > Import / Export > Download HTML (asset collection and relinking in the same export flow)

<a id="bld-003"></a>
#### BLD-003 · Build with AI

_Date not recorded_

**Build with AI:** Claude or OpenAI via Integrations keys; new section, whole page and edit selected modes; plan then build; refine by chat; media matching; monthly spend cap; SSE streaming.

**Where to find it:** Visual editor > Elements tab > Build with AI (needs a Claude or OpenAI key in /admin/settings/site > Integrations)

<a id="bld-004"></a>
#### BLD-004 · Editor usability

_Date not recorded_

**Editor usability:** selection breadcrumb, Checks, save status, shortcuts and first-use tour, navigator reorder, recents and favourites, style presets, inline heading editing, "/" quick-insert, upload and paste in the media picker, Global (reusable) sections, library category filter as a single dropdown.

**Where to find it:** Visual editor: Navigator and Elements tabs, Checks, keyboard shortcuts, first-use tour, "/" quick insert; reusable sections at /admin/content/reusable-sections

<a id="bld-005"></a>
#### BLD-005 · Page settings

_Date not recorded_

**Page settings:** title, slug, status, SEO title and description, social image, noindex.

**Where to find it:** Visual editor > Page settings (Finder) for title, slug, status, SEO title and description, social image, noindex

<a id="bld-006"></a>
#### BLD-006 · Templates

_Date not recorded_

**Templates:** template presets, form presets (live), shop presets, site-wide page effects, template display conditions and widgets, 9 template starters (edit screen). Site-template kinds (archive-category, archive-tag, archive-author, search-results, not-found and others) with starters, template import and export.

**Where to find it:** /admin/templates (presets, starters, site template kinds, conditions, import and export)

<a id="bld-007"></a>
#### BLD-007 · Wave 69

_Date not recorded_

**Wave 69:** `embed-code` element (third-party scripts and widgets run in a sandboxed iframe served from `/embed-frame/<hash>`, consent gated, published content only, snippet never in URL; renders where a page path exists). Elements tab one scroll with compact tiles and a Comfortable/Compact toggle. Blog tags and author displayName/slug with `/blog/tag/[slug]` and `/blog/author/[slug]` archives and sitemap; byline no longer shows email. hideNativeCursor admin toggle. Social accounts Test connection button. Page audio also on Posts. Admin menu "Posts" renamed "Blog". Duplicate breadcrumbs type fixed (template widget now `auto-breadcrumbs`).

**Where to find it:** Visual editor > Elements > Embed code; blog tags and author on /admin/content/posts; public /blog/tag/[slug] and /blog/author/[slug]

<a id="bld-008"></a>
#### BLD-008 · Wave 68 fixes

_Date not recorded_

**Wave 68 fixes:** hideNativeCursor option; fade-in on nested sections; installed fonts live in canvas; Preview-as picker always in top bar; product featured image in context; event dynamic tags and event block context; post.author falls back to business name.

**Where to find it:** /admin/settings/site > Site settings (hideNativeCursor option); visual editor top bar > Preview as picker

<a id="bld-009"></a>
#### BLD-009 · Wave 68 other

_Date not recorded_

**Wave 68 other:** per-page background audio in Page settings (pageAudio group; starts muted, plays on first interaction). Rich inline text for quote, button and list. Category archive route `/blog/category/[slug]`. Templates list screen has a starters panel and import.

**Where to find it:** Visual editor > Page settings (background audio, starts muted); /admin/templates > starters panel and import; public /blog/category/[slug]

<a id="bld-010"></a>
#### BLD-010 · Elements

_Date not recorded_

**Elements:** text, heading, list, quote, code (with highlighting), table, button, icon, image, image lightbox, image accordion, video, video playlist, audio, map, divider, html, embed (consent gated), anchor, card, gallery, image comparison, hotspots, counter, progress, star rating, countdown, chart, data view, social, breadcrumbs, toc, search box, nav-menu, pagination, notice, marquee, tooltip, content switcher, reviews, loop, site logo, form builder, business hours, slides, author box, post navigation, language switcher, add to cart, cart link, product rating.

**Where to find it:** Visual editor > Elements tab (element library: text, media, layout, interactive, commerce and other elements)

<a id="bld-011"></a>
#### BLD-011 · Section display modes

_Date not recorded_

**Section display modes:** columns, flex, tabs, accordion, carousel, grid, popup, stacked cards, horizontal scroll, sticky scroll story.

**Where to find it:** Visual editor > selected section settings (display modes: columns, flex, tabs, accordion, carousel, grid, popup, stacked cards, horizontal scroll, sticky scroll)

<a id="bld-012"></a>
#### BLD-012 · Design panel

_Date not recorded_

**Design panel:** backgrounds (colour, gradient, image, parallax, video, overlay, masks, slideshow, noise, blob), typography, spacing with units and link, border and shadow, hover and focus states, advanced (transform, position, filters, scoped CSS), effects (reveal, hover, glass, pointer, Ken Burns, animated border), visibility rules (applied in browser), theme tokens, reset and "only changed", search.

**Where to find it:** Visual editor > selected block > Design panel (backgrounds, typography, spacing, border, hover, advanced, effects, visibility rules, theme tokens)

<a id="bld-013"></a>
#### BLD-013 · Foundation

_Date not recorded_

**Foundation:** undo/redo, clipboard and duplicate, drag and drop, keyboard move, autosave, lock banner, unsaved-changes guard, device-aware editing with per-device overrides, navigator, sections with columns and inner sections, import/export, column resize, sidebar hidden while editing.

**Where to find it:** Visual editor (page edit > Edit in visual editor): undo and redo, clipboard, drag and drop, autosave, navigator, device overrides, Import / Export

<a id="bld-014"></a>
#### BLD-014 · Waves 43 to 48 (16 to 18 Oct) and waves 30 and 31

_Date: 18 Oct 2026_

**Waves 43 to 48 (16 to 18 Oct) and waves 30 and 31:** device-aware editing, undo/redo, shortcuts, context menu, structure picker, column panel; Theming global, colour resolver, repeater field, navigator, inline text editing, copy/paste style, and the colour, link, icon, range, dimensions, typography, shadow and gradient fields. All live.

**Where to find it:** Visual editor (page edit > Edit in visual editor): device-aware editing, undo and redo, context menu, column panel; Theming global at /admin/theme-styles

<a id="bld-015"></a>
#### BLD-015 · Waves 70-71 (deployed 23 Oct)

_Date: 23 Oct 2026_

**Waves 70-71 (deployed 23 Oct):** Settings > Blog switches `showAuthors`, `authorArchives` and `showTags`, all default ON; per-post `hideAuthor` checkbox; migration 20261111_100000_blog_author_tag_switches (columns added to prod D1 directly on 23 Oct; the idempotent migration will no-op later). Wave 71: admin shell hydration fix (ThemeContext and NavContext start with server-safe defaults and sync in a mount effect).

**Where to find it:** /admin/settings/content > Blog (showAuthors, authorArchives, showTags); per-post Hide author checkbox on /admin/content/posts

<a id="bld-016"></a>
#### BLD-016 · Visual editor closed 23 Oct 2026, except Task 1a

_Date: 23 Oct 2026_

**Visual editor closed 23 Oct 2026, except Task 1a:** fixed 23 Oct: embed ratio field shown only for providers that follow it; provider select uses real option groups; AI builder usage rows flagged estimated when no token counts; embed-code identical snippets verified harmless; 'Posts' renamed 'Blog' across admin; migration `20261111` registry row present in prod eg_migrations. Verified live earlier: wave 68 and 69 library UI, routes, CSP, migrations, blog-settings fields.

**Where to find it:** No UI (docs/process only)

<a id="bld-017"></a>
#### BLD-017 · Task 1a visual builder (18 to 23 Oct)

_Date: 23 Oct 2026_

**Task 1a visual builder (18 to 23 Oct):** waves 48 to 71 shipped and pushed (wave 68 embeds and social-feed, wave 69 embed-code and blog tags and authors, waves 70 and 71 blog switches); PR #2 (AI builder guide cap 17000 to 18000, 24 Oct).

**Where to find it:** No UI (docs/process only)

<a id="bld-018"></a>
#### BLD-018 · Task 2 templates (through 27 Oct)

_Date: 27 Oct 2026_

**Task 2 templates (through 27 Oct):** Theming DONE; site template kinds, resolver and 'Template content' element (waves 23, 62 to 68); conditions editor (wave 62); starters (waves 63, 68); PR #27 archive grid and pagination; PR #28 Templates dashboard, tabs and coverage panel; Preview-as and import/export (wave 67). Public pages return 200 without any template.

**Where to find it:** /admin/templates (site template kinds, Template content element, conditions, starters, Preview as, import and export)

<a id="bld-019"></a>
#### BLD-019 · Task 2b Templates hub (28 Oct)

_Date: 28 Oct 2026_

**Task 2b Templates hub (28 Oct):** PR #31 one Templates table with Suggested missing (phase 1); #32 reusable sections open in the visual builder; #33 loop templates, loop-grid and archive-filter; #34 archive filters, per-item merge tags, old list pages redirect to /admin/templates.

**Where to find it:** /admin/templates (one Templates table with Suggested missing, reusable sections, loop templates, archive filters)

<a id="bld-020"></a>
#### BLD-020 · Task 1a short links (#182, 31 Oct)

_Date: 31 Oct 2026_

**Task 1a short links (#182, 31 Oct):** vm.tiktok.com, vt.tiktok.com, pin.it and on.soundcloud.com resolve to their canonical address on save (SSRF-guarded resolver; 5 hops, 5 s), so the embed renders as an iframe. Admin route POST `/api/admin-embed-resolve` is ready. Left: editor paste field and other collections (Task 1a).

**Where to find it:** Visual editor > Embed element > paste field (TikTok, SoundCloud and Pinterest short links resolved on save)

<a id="bld-021"></a>
#### BLD-021 · Task 1a AI guide cap (#178)

_Date: 31 Oct 2026 (inferred from neighbouring entries)_

**Task 1a AI guide cap (#178):** fixes the `ai-builder-v2` guide text being over the 18000 cap (18080 failed on main). Live check in Task 6.

**Where to find it:** No UI (backend only): AI builder guide text length cap (ai-builder-v2), referenced in .github/workflows/ci.yml

<a id="bld-022"></a>
#### BLD-022 · Task 1a legacy breadcrumbs and flaky spec (#179)

_Date: 31 Oct 2026 (inferred from neighbouring entries)_

**Task 1a legacy breadcrumbs and flaky spec (#179):** saved templates with the old breadcrumbs type now render; one flaky spec fixed.

**Where to find it:** No UI (backend only): render of saved templates with the old breadcrumbs type, src/components/blocks/elements/Wave63Server.tsx

<a id="bld-023"></a>
#### BLD-023 · Task 1a leftovers (#155)

_Date: 31 Oct 2026 (inferred from neighbouring entries)_

**Task 1a leftovers (#155):** visual editor draft recovery after session expiry (unsaved tree offered back, never auto-applied); AI usage flags `ai_builder_usage.estimated` (set when the provider sends no token counts; column present since 23 Oct). Live check in Task 6.

**Where to find it:** Visual editor: draft offered back after session expiry (never auto-applied); the AI usage estimated flag is a database column with no separate screen

<a id="bld-024"></a>
#### BLD-024 · Task 2b templates hub (#153, #169, #161)

_Date: 31 Oct 2026 (inferred from neighbouring entries)_

**Task 2b templates hub (#153, #169, #161):** #153 blog post in Loop merge tags, tag and author archive routes, header and footer conditions; #169 templates consolidate (header and footer tab, audience, page picker); #161 template libraries slice 1 (Settings > Template libraries, Library tab, "Create page from this template", pictures to Media, old Integrations repo list copied across). Later slices: see Task 2b.

**Where to find it:** /admin/settings/template-libraries (Library tab, Create page from this template); /admin/templates (header and footer tab, audience, page picker)

<a id="bld-025"></a>
#### BLD-025 · Task 2 duplicate starters (#153)

_Date: 31 Oct 2026 (inferred from neighbouring entries)_

**Task 2 duplicate starters (#153):** `/admin/templates` shows one starters list (New site template and Import); site template edit screen shows only Export.

**Where to find it:** /admin/templates (one starters list with New site template and Import; site template edit screen shows Export only)

<a id="bld-026"></a>
#### BLD-026 · Task 2 template parts (#159, 31 Oct)

_Date: 31 Oct 2026_

**Task 2 template parts (#159, 31 Oct):** sidebar-left and sidebar-right templates in the Templates hub; a "Template part" element by template id (a part inside a part is dropped); domain and language conditions on header, footer and sidebar (priority, then specificity); hub "Where used" column.

**Where to find it:** /admin/templates (sidebar-left and sidebar-right templates, Where used column); visual editor > Template part element

<a id="bld-027"></a>
#### BLD-027 · Task 1a short-link coverage (PR #184, 31 Oct)

_Date: 31 Oct 2026_

**Task 1a short-link coverage (PR #184, 31 Oct):** the editor resolves a pasted or entered short link for its own provider (`POST /api/admin-embed-resolve`; silent on failure); the save-time hook covers page templates, reusable sections, site templates, products, lessons and the blog, FAQ and shop intro blocks.

**Where to find it:** Visual editor > Embed element paste field (short links resolved on save for page templates, reusable sections, products, lessons and blog, FAQ and shop intro blocks)

<a id="bld-028"></a>
#### BLD-028 · Task 2 page and section templates CLOSED 31 Oct (PR #185)

_Date: 31 Oct 2026_

**Task 2 page and section templates CLOSED 31 Oct (PR #185):** template part id is a picker of site templates (`/api/admin-site-templates`; saved numeric ids still work); Preview as has an audience choice (any visitor, guest, member) on every site template kind; archive templates (blog, shop, category, tag, author) and sidebars preview with a sample post or product. Single product add to cart already had a passing render test (no change). Live checks are in Task 6.

**Where to find it:** Visual editor > Template part element (picker of site templates); /admin/templates > site template > Preview as audience choice

<a id="bld-029"></a>
#### BLD-029 · Task 1a Visual builder CLOSED 31 Oct

_Date: 31 Oct 2026_

Task 1a Visual builder CLOSED 31 Oct: typed design emitter removed (#183, prod D1 had 0 typed rows); short-link resolver in editor paste and all block collections (#184). Decided: email designer and theme tokens stay separate models (different outputs: email HTML, site tokens). Accepted as known limits: React #418 logs once on editor load (harmless); engage-types.ts uses casts for Post.tags and User.displayName/slug; Pinterest stays link cards; Next 16 deferred to Task 4. PR #3 fresh-install specs live in Task 6.

Finished tasks (PR numbers) first, then the visual editor waves through 71.

**Where to find it:** No UI (docs/process only)

<a id="bld-030"></a>
#### BLD-030 · Task 6 clarity (PR #192, 1 Nov)

_Date: 1 Nov 2026_

**Task 6 clarity (PR #192, 1 Nov):** tree rows move focus with plain arrows, Home, End, Left and Right (Alt+Arrow still moves); Expand all and Collapse all; shared `Tooltip` (hover, keyboard and touch focus, aria-describedby) replaces about 180 intrinsic-element `title=` attributes across admin and visual editor screens, with 67 new keys translated into all 12 dictionaries; colour sweep: about 400 literal colours in 41 admin CSS files now use `--lit-*` tokens (light values identical, dark values derived: neutrals mirrored, coloured text lifted to 4.5:1); dark rules for password groups, visibility access, blog builder errors, visibility messages and pages-tree badges; base ramp fixed (light muted text 4.93:1, dark muted 5.63:1); SEO status dots get a shape as well as colour. Left on purpose: public-site CSS (blocks, storefront, consent, forms), coloured fills kept as they were, iframe titles (accessible names), two native `<option>` titles and one `<abbr>`, and one pre-existing light contrast miss (white on #f44336 danger button, 3.7:1, light values not changed). Live checks in Task 6.

**Where to find it:** /admin/content/pages tree: Expand all, Collapse all, arrow, Home and End keys; shared Tooltip on icon buttons across admin and visual editor

<a id="bld-031"></a>
#### BLD-031 · 8 Nov Task 3 Elementor gap review (PR #226, 8 Nov)

_Date: 8 Nov 2026_

**8 Nov Task 3 Elementor gap review (PR #226, 8 Nov):** `the Elementor gap review appendix of this file`; built: custom attributes with a strict allowlist, popup idle trigger and overlay/close/animation options (never impossible to close), visibility rules for weekday, time (visitor clock) and language. Left for later: dynamic link/image sources (needs a check and scope decision), scroll-linked motion (Firefox lacks view timelines).

**Where to find it:** Visual editor > section display mode popup (idle trigger, overlay and close options); Design panel > Visibility rules (weekday, time, language)

<a id="bld-032"></a>
#### BLD-032 · 8 Nov Task 2 drag from the Elements bar (PR #226, 8 Nov)

_Date: 8 Nov 2026_

**8 Nov Task 2 drag from the Elements bar (PR #226, 8 Nov):** root cause: the iframe pass-through flag was set in a capture-phase dragstart listener before React's setData, so dataTransfer.types was empty; now tracked in the bubble phase (`trackLibraryDrag`, `src/views/visualEditor/dropSlot.ts`).

**Where to find it:** Visual editor > Elements tab: drag an element from the Elements bar onto the canvas (iframe drag fix)

<a id="bld-033"></a>
#### BLD-033 · 8 Nov Task 1 visual editor Elementor-parity tweaks (PR #226, 8 Nov)

_Date: 8 Nov 2026_

**8 Nov Task 1 visual editor Elementor-parity tweaks (PR #226, 8 Nov):** VE-01 to VE-15 from `the Elementor tweaks appendix of this file`: paste style guarded and device-safe, CSS id de-duplication with warning, hidden blocks faded in the editor, edit lock and overwrite check, shortcuts (Mod+S/E/I/P, Mod+Shift+C/V/H/M), context menu Edit/Navigator/Reset style, History and Revisions panel, 13 more per-device style keys, preview button, unsaved-state save buttons, Finder, padding drag handles, multi-select, text style presets in Theme styles (JSON, no migration).

**Where to find it:** Visual editor: History tab, Preview page button, right-click context menu, Mod+S/E/I/P shortcuts; text style presets at /admin/theme-styles

<a id="bld-034"></a>
#### BLD-034 · 21c Sliders (built 16 Nov 2026, extends the existing Slides element)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**21c Sliders (built 16 Nov 2026, extends the existing Slides element).** Slides now take up to 10 slides, each with a background picture or video (.mp4 or .webm, muted and looped, picture shows first and for reduced motion) and an animated text layer (fade up, slide in, zoom or none). New element options: loop (off stops at the ends), arrows, dots, thumbnails under the slider, and a separate height on phones. Only the slide in view and its neighbours load their picture or video. Autoplay stays off by default and stops on hover, focus and reduced motion. Slides saved earlier look the same. `slides`, `gallery` and the hidden `image-carousel` are kept. Code: `src/lib/elements/slidesLogic.ts` (pure), `wave65Defs.ts`, `Wave65Elements.tsx`, `wave65.css`, `tests/int/slides-settings.int.spec.ts`.

**Where to find it:** Visual editor > Elements > Slides (up to 10 slides with background picture or video, text layer, loop, arrows, dots, thumbnails)

<a id="bld-035"></a>
#### BLD-035 · 21a A/B tests: suggestions and visual-editor editing (built 16 Nov 2026, partly; the on-canvas control and var

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**21a A/B tests: suggestions and visual-editor editing (built 16 Nov 2026, partly; the on-canvas control and variant switch is not built).** In the visual editor (Navigator tab, under Checks) a new A/B tests panel, shown when editing a saved page and A/B testing is switched on: (1) Ideas for this page, from the page itself: a second headline for the first headings, a clearer label than Submit, Learn more or Click here, a different top picture, a simpler layout for crowded sections, each with a plain reason and the kind of effect to expect (no invented numbers); (2) Create test: pick a goal (a button selector is clicked, or a page path is visited), and the section is copied into a new section template that becomes Variant B, with a draft block test (50/50, original as control) on the page; (3) the page's tests with Edit variant (opens the variant's template in this same editor), Start, Stop and Open (the results screen, unchanged). Start refuses a test with no goal or a variant with no section. Code: `src/features/abTesting/suggestions.ts` (pure), `/api/admin-ab-quick`, `src/views/visualEditor/AbIdeasPanel.tsx`, `EditorDock.tsx`, `VisualEditor.tsx`, `tests/int/ab-suggestions.int.spec.ts`.

**Where to find it:** Visual editor > Navigator tab > Checks > A/B tests panel (when A/B testing is on): Ideas, Create test, Edit variant, Start, Stop

<a id="bld-036"></a>
#### BLD-036 · 20c Visual editor design warnings (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**20c Visual editor design warnings (built 16 Nov 2026).** The Checks panel now also flags: low text contrast when a colour is a named theme token (`var(--sh-text)` and the other Shine tokens, checked in both the light and the dark theme, so dark-mode text on a fixed light block is caught); text over a gradient background, checked against both stops; text over a picture, video or slideshow with no overlay of at least 30 percent (it cannot sample the picture, so this is an info prompt to add an overlay); the hover colours (the one you did not set falls back to the normal colour) at 4.5:1; and the keyboard focus ring colour at 3:1 against the background. Contrast messages end with a fix: Try #000000 or #ffffff text, or change the background if neither works. Unknown names (`var(--ink)`) are not checked, as before. Code: `src/views/visualEditor/designWarnings.ts`, `tests/int/editor-warnings.int.spec.ts`.

**Where to find it:** Visual editor > Navigator tab > Checks (design warnings: text contrast, gradients, picture overlays, hover and focus colours)

<a id="bld-037"></a>
#### BLD-037 · 16h Convert text to list or table in the visual editor (built 22 Nov 2026)

_Date: 22 Nov 2026 · Original group: Task 9, 28d Live review sources (built 22 Nov 2026)_

**16h Convert text to list or table in the visual editor (built 22 Nov 2026).** Right-click a Text editor block of plain, unformatted text and choose Convert to bulleted list, Convert to numbered list (two or more lines; leading bullets or numbers are stripped) or Convert to table (every line has the same cells split by `|`, a tab or `;`; the first line becomes the header). The block keeps its place and id and the change is one undo step. Code: `visualEditor/convertText.ts`, menu in `VisualEditor.tsx`, tests in `tests/int/convert-text.int.spec.ts`. No migration.

**Where to find it:** Visual editor > right-click a plain Text block > Convert to bulleted list, Convert to numbered list or Convert to table

<a id="bld-038"></a>
#### BLD-038 · Task 10 widgets batch 1: world clock, progress tracker, dark mode toggle, bigger charts (22 Nov 2026)

_Date: 22 Nov 2026_

**Task 10 widgets batch 1: world clock, progress tracker, dark mode toggle, bigger charts (22 Nov 2026).** Three new client elements in `wave68Defs.ts` and `Wave68Elements.tsx` (styles `wave68.css`): World clock (up to 12 cities as `City | IANA zone` lines, analogue SVG or digital, 12 or 24 hour, seconds and date options, bad zones skipped), Progress tracker (steps, current step number, optional query parameter that overrides it, horizontal or vertical, `aria-current`), Dark mode toggle (switch that sets `data-theme` on the page, saves the choice in the browser, starts from the system setting). The Chart element now takes up to 100 values and accepts pasted CSV lines. Tests: `tests/int/wave68-elements.int.spec.ts`, `elements-wave48.int.spec.ts`.

**Where to find it:** Visual editor > Elements > World clock, Progress tracker, Dark mode toggle; Chart element (up to 100 values, pasted CSV lines)

<a id="bld-039"></a>
#### BLD-039 · Task 10 widgets batch 2: product images, stock, short description, meta (22 Nov 2026)

_Date: 22 Nov 2026_

**Task 10 widgets batch 2: product images, stock, short description, meta (22 Nov 2026).** Four server elements in `wave69Defs.ts` and `Wave69Server.tsx` (gallery island in `Wave69Elements.tsx`, styles `wave69.css`) reading the product from the block context, which now also carries sku, gtin, short description, category, all pictures (up to 20), low stock level and backorders (`blockContextFrom.ts`). Product stock shows in stock, low stock with the count (product level or the element's own), out of stock or backorder. Tests: `tests/int/wave69-elements.int.spec.ts`.

**Where to find it:** Visual editor on a product template (/admin/templates) > Elements > Product images, Product stock, Product short description, Product meta

<a id="bld-040"></a>
#### BLD-040 · Task 10 widgets batch 3: sitemap and age gate (22 Nov 2026)

_Date: 22 Nov 2026_

**Task 10 widgets batch 3: sitemap and age gate (22 Nov 2026).** Sitemap (`Wave70Server.tsx`, server): published pages as a tree by parent, depth 1 to 6, slug exclusions drop whole branches, members-only and no-index pages left out. Age gate (`Wave70Elements.tsx`, client): full-screen dialog, Yes/No buttons or date of birth with minimum age, answer remembered N days in the browser, skipped for crawler user agents, deny goes only to an https address or a same-site path, otherwise shows a message. Left from the age gate: per-country rules and a popup preset. Defs `wave70Defs.ts`, tests `tests/int/wave70-elements.int.spec.ts`.

**Where to find it:** Visual editor > Elements > Sitemap and Age gate

<a id="bld-041"></a>
#### BLD-041 · Task 10 display conditions batch 4: device, country, query parameter, cookie (22 Nov 2026)

_Date: 22 Nov 2026_

**Task 10 display conditions batch 4: device, country, query parameter, cookie (22 Nov 2026).** Four more rules next to sign-in, role, URL, schedule, weekday, time and language (`src/lib/visibilityRules.ts`, keys `showDevices`, `showParam`, `showCookie`, `showCountry` in `blockStyle.ts`, controls in `DesignPanel.tsx`). Device: mobile under 600 px, tablet 600 to 899 px, desktop 900 and up, read from the window width. Query parameter and cookie: `name` or `name=value`, read in the browser (no cached page split). Country: the `/api/visibility-state` answer now includes the edge country code (never cached); unknown country hides the block. All rules fail closed when their value is unknown. Tests: `tests/int/visibility-rules.int.spec.ts`.

**Where to find it:** Visual editor > selected block > Design panel > Visibility rules (device, country, query parameter, cookie)

<a id="bld-042"></a>
#### BLD-042 · Task 10 chat button batch 5 (22 Nov 2026)

_Date: 22 Nov 2026_

**Task 10 chat button batch 5 (22 Nov 2026).** `chat-button` element (`Wave70Elements.tsx`, def in `wave70Defs.ts`): WhatsApp (`wa.me`, digits checked, prefilled text), Messenger (`m.me`) and Telegram (`t.me`) links built only from validated numbers or usernames, optional hours window in the visitor's own time (overnight wraps), optional floating corner button, opens in a new tab with `noopener`. Tests in `tests/int/wave70-elements.int.spec.ts`.

**Where to find it:** Visual editor > Elements > Chat button (WhatsApp, Messenger, Telegram), optional floating corner button

<a id="bld-043"></a>
#### BLD-043 · Task 15 34a Timeline element (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 15 34a Timeline (23 Nov 2026).** The `timeline` element is now in the library (no longer hidden). Layouts vertical, alternating and horizontal (sideways scroll), per item icon, picture, link, colour and group heading, line and dot colours, Spark `spark-reveal` option, opt-in Event structured data for ISO dates. Three Examples in the presets (`timeline-vertical`, `timeline-alternating`, `timeline-horizontal`). Code: `wave36Defs.ts`, `Wave36Elements.tsx`, `wave36.css`, `templatePresets.ts`, test `tests/int/timeline-element.int.spec.ts`. Leftover: items filled from a collection (posts, events, course steps) stays in Task 15 as 34a2.

**Where to find it:** Visual editor > Elements > Timeline, and Templates > Timeline examples
<a id="bld-045"></a>
#### BLD-045 · Task 12 editor contrast and blue dark mode (31a, 31b) (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 12 31a and 31b (23 Nov 2026).** The canvas root (`.ve-frame-root`) now sets the site's page colours and `color-scheme: light`, so no editor token reaches canvas text. The admin dark theme maps the whole elevation ramp onto a new blue ramp (`--ac-navy-*` in `custom.css`, both the `data-theme` and the OS-dark blocks). `tests/int/editor-theme-contrast.int.spec.ts` checks every filled editor button pair (accent, danger, select, chrome) and the text pairs in both editor themes at 4.5:1, border and focus colours at 3:1, and the navy ramp steps. The editor Checks contrast warning (theme tokens, gradients, images, hover) already existed from Task 20c.

**Where to find it:** Visual editor and admin in dark mode; `tests/int/editor-theme-contrast.int.spec.ts`

<a id="bld-046"></a>
#### BLD-046 · Task 12 panels and mechanics (31c, 31d) (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 12 31c and 31d (23 Nov 2026).** Verified the docked Elements, Settings, Navigator and History panel (no popup in the add flow, Templates tab in the library, 820 px and 390 px previews, per-device badge) and added Arrow, Home and End keys to the dock tab list. Import now has an upgrade layer (`CLIPBOARD_UPGRADES`, `upgradeClipboardTree`) for older files; newer files still fail with a clear message, unknown elements stay as placeholders, section and element exports are tested. Decision: the inline text editor stays the hardened contentEditable, with the read-only guard for formatted content (`canEditAsPlainText`); a Lexical swap is not needed.

**Where to find it:** Visual editor > left dock tabs; top bar > Import / Export

<a id="bld-047"></a>
#### BLD-047 · Task 12 shared field kit and first design controls (31e, 31h part) (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 12 31e and 31h, first slice (23 Nov 2026).** `fieldKit.tsx`: `PopoverGroup` (non-modal, Escape and outside click close it), `LengthField` (number plus the six units px, %, em, rem, vw, vh, per device), `SizeLimitRows`, `FlipRows`, `TextShadowStrokePopover`. New design keys in `blockStyle.ts`: min width, max width, max height with units and per-device overrides (a 0 max clears an inherited limit), flip horizontal and vertical per device, justify alignment, text stroke (width and colour), custom text shadow (x, y, blur, colour). Emitted as scoped CSS with media queries; sanitised on read; mapped in `v1Groups.ts` and `designHelpers.ts`. Tests in `tests/int/design-size-limits-flip-stroke.int.spec.ts`.

**Where to find it:** Visual editor > selected block > Design > Spacing (size limits), Typography (text shadow and stroke), Advanced > Transform (flip)

<a id="bld-094"></a>
#### BLD-094 · Task 18 dynamic link and image sources (29 Nov 2026)

_Date: 29 Nov 2026 · Original group: Task 18 (was Task 37)_

Links and pictures can take their value from the item or page they sit on. Link fields already resolved merge tags on the public site (loops and single pages) and `linkHref` refuses `javascript:` and `data:` afterwards; the link field now shows the tag picker. Image fields on Image, Image box and Card (Image) have a "Use a tag" button: the picture is stored as `{ tag: '{{image}}', fallback: <media id> }`, the tag resolves with the other merge tags, `substituteMedia` (shared by the live site, the canvas and the HTML export) turns it into the picture address, and an empty or unsafe result (`javascript:`, `data:`, `mailto:`, `//host`) falls back to the chosen picture, else no image. Server resolution only; pages stay edge cached. Decisions taken (recommended in the task, no objection from Matt): fields are link fields everywhere plus the main image of Image, Image box and Card; empty value uses the fallback picture.

**Where to find it:** Visual editor, Image, Image box, Card, any Link field (Tags button), inside a loop item template or single template. Tests: `tests/int/dynamic-media.int.spec.ts`

<a id="bld-090"></a>
#### BLD-091 · Task 12 design panel parity, second slice (31e, 31h part) (28 Nov 2026)

_Date: 28 Nov 2026_

**Task 12 second slice (28 Nov 2026).** New design keys in `blockStyle.ts`: `hoverTextShadowX/Y/Blur/Color` (hover rule only), a third box shadow layer `bs3*`, per-device `borderColor`, `borderStyle` and `bgImageUrl`, and a `static` position option. The border sides popover has Link all sides. Strings in all 13 locales (`dp.fk.*`). Tests in `tests/int/design-panel-parity-slice.int.spec.ts`.

**Where to find it:** Visual editor > selected block > Design > Border, Background (image for this device), Typography and Hover, Advanced (position Static)

<a id="bld-091"></a>
#### BLD-092 · Task 12 motion, background, divider and transform controls (31e) (28 Nov 2026)

_Date: 28 Nov 2026_

**Task 12 third slice (28 Nov 2026).** Scrolling effects: `scrollY`, `scrollX`, `scrollRotate`, `scrollScale`, `scrollOpacity`, `scrollBlur`, `scrollStart`, `scrollEnd` drive a CSS scroll-driven animation on the block content (class `be-fx-scroll`, `effects.css`), and `scrollOff` and `revealOff` switch scrolling effects and the entrance animation off per device (tablet inherits desktop, mobile inherits tablet). Background: two more gradient stops (`bgGradientMid2`, `bgGradientMid3`, sorted by position) and `hoverBgImageUrl`, an image that fades in on hover over `hoverTransitionMs`. Dividers: a shape picker grid, per-device divider height and hide (`dividerTopHeight`, `dividerTopOff` and the bottom pair). Transform: per-device skew, `tfUnit` offset unit, `tfEase` curve. Sticky per device already works through the per-device position with offsets. Tests in `design-panel-parity-slice.int.spec.ts`.

**Where to find it:** Visual editor > selected block > Design > Effects (scrolling effects, entrance off), Background and Hover (gradient stops, image on hover), Dividers, Advanced (transform)

<a id="bld-098"></a>
#### BLD-098 · Task 15 34h3 Reusable section properties (1 Dec 2026)

Built on the section inputs from BLD-054 (no second system, no new column): a **Section properties** item in the editor's More menu on a reusable section opens a dialog where you pick a value that is in the section now, give it a key, label and type (text, link, picture, colour, number, choice), and it becomes `{{param:key}}` plus a declaration in the section's `section-params` element. Remove puts the default back. Each use (Reusable section with inputs) shows its inputs with the source default, per-input reset and a new **Reset all properties** button; the master is never changed and styles stay shared. Pure helpers `addParamsToBlocks`, `removeParamFromBlocks`, `resolveReusable`, `listExposableValues` in `src/lib/sectionParams.ts`; `ReusablePropertiesDialog.tsx`; 18 `reusable.props.*` strings in all 13 languages. Test: `tests/int/reusable-props.int.spec.ts`. Live check added to Task 47.

<a id="bld-092"></a>
#### BLD-097 · Task 23 site planner review: questions, connections, overview, themes, wireframes (29 Nov 2026)
Built: Site planner now asks five first questions (business, goals, audience, brand, pages) with or without an AI key; AI follow-up questions are added and repeats dropped. Connections step (AI key, Google Analytics, Search Console, email, payments, maps): each says what it unlocks, Connect opens the existing screen, connected or skipped is kept on the plan (the AI key shows from the live key check). Site overview with goal, audience, style direction (clean, bold, warm, elegant) and each page's purpose, editable in place. Apply colours to the site writes primary, background, text and muted to Theming after a confirm (other tokens untouched). Wireframe per page drawn from its sections in the plan's colours, with up, down, swap and add section. Plan JSON gained goal, audience, themeId and connections (no migration). Logic in `src/features/sitePlanner/overview.ts`, UI in `PlanOverview.tsx`, `apply-theme` action in `/api/admin-site-planner`, 41 strings in all 13 dictionaries, test `site-planner-overview.int.spec.ts`. Live check in Task 47.

#### BLD-098 · Task 15 34c2 Calendar leftovers: category, tags, time zone, embed, bookings source (1 Dec 2026)
Built: events have Category (select), Tags (array) and Time zone (select) fields (`Events.ts`); the calendar uses them first and keeps keyword rules and #hashtags only for empty fields (`resolveCategory`, `resolveTags` in `model.ts`); times show in the event's zone on the calendar and event page. `/embed/calendar` page with `frame-ancestors` only for websites listed in Site Settings > Calendar (`embedOrigins`, `decideCalendarEmbedFrame`), plus an Embed on another site panel on the Events screen (`CalendarEmbedPanel.tsx`). Bookings source: Show on the public calendar on a person or place (`is_public`) and Show bookings on the Calendar element; `bookingsToCalEvents` returns only booking name, time and person or place. Migration `20270405_100000_events_category_tags_zone`; 13 language strings. Not built: bookings in the timeline-feed element, Google Calendar as a source (waits on the 34j permission). Code: `src/features/calendar/{model,feed,embedProps}.ts`, `forms/embedFrame.ts`, `embedD1.ts`, `requestGuard.ts`; tests `tests/int/calendar-34c2.int.spec.ts`. Live check: Task 47.

#### BLD-093 · Task 12 field kit patterns: units, Normal | Hover tabs, breakpoints (31h) (28 Nov 2026)

_Date: 28 Nov 2026_

**Task 12 field kit (28 Nov 2026).** Border width and corner radius take the six units per device (`borderWidthUnit`, `radiusUnit`; border width uses `LengthField`). `NormalHoverTabs` (arrow keys, tab roles) is used on Border (hover border colour, width, radius, shadow) and on a new Text shadow and stroke popover (`TypographyEffectsPopover`) with hover text colour, shadow and stroke. Hover border width `hoverBorderWidth`. The panel states the tablet and mobile breakpoints. Last small items: Follow the pointer effect (`pointerFx` follow, moves the content against the pointer, desktop with a fine pointer only), Link all offsets on position, `shadowUnit` for every custom shadow distance, container gap in the six units, and Normal | Hover tabs on Background. Spacing has no hover state (Elementor has none either). The dynamic link source is Task 18. Tests: `tests/int/field-kit-patterns.int.spec.ts` (tabs, popover keyboard use, six units) and the CSS tests above.

**Where to find it:** Visual editor > selected block > Design > Border, Typography

<a id="bld-048"></a>
#### BLD-048 · Task 12 reference matrix and Font Awesome Pro (31f, 31g) (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 12 31f and 31g (23 Nov 2026).** `docs/visual-builder-reference-matrix.md` lists every builder capability against Elementor free and Pro and the ten add-on products (competitor cells marked uncertain until checked live). Font Awesome Pro: Admin > Front-end files > Font Awesome Pro takes a kit code or a Font Awesome Pro stylesheet address (only Font Awesome hosts, https), a Test button, CSP hosts added automatically; the icon picker then offers the Pro styles for this site only and falls back to solid free icons when the licence is removed. Nothing from Pro is bundled. Stored in the front-end files record (no new table). Tests: `tests/int/font-awesome-pro.int.spec.ts`.

**Where to find it:** Admin > Front-end files; icon picker style menu

<a id="bld-044"></a>
#### BLD-044 · Task 15 34b Social feeds, wall and embeds (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 15 34b (23 Nov 2026).** Social accounts gained Vimeo, Twitch (token `clientId:accessToken`), Spotify podcast, Google Business posts, and embed-only X and LinkedIn (account field holds post links; each shows as a consent-gated embed through `EmbedConsentFrame` and `resolveEmbed`). The Social feed element gained Masonry wall, Highlight and Slider layouts, moderation lists (hide, pin, only containing, hide containing: `src/features/socialFeeds/moderate.ts`), refresh time per element (`ttlFor`), Load more (CSS only, no script), popup (CSS `:target`, no script), Follow button and a marketing-cookie gate for pictures. Test button works for every provider through `fetchPosts`. Code: `adapters.ts`, `types.ts`, `service.ts`, `Wave67Server.tsx`, `wave67Defs.ts`, `social-feed.css`, `Integrations.ts`; tests `tests/int/social-feeds-34b.int.spec.ts`. Not built: LinkedIn and X posts as API feeds (no free API), a per-post Hide button in the admin (the lists take addresses), hashtag filter on providers whose posts carry no caption.

**Where to find it:** Settings > Integrations > Social accounts; Visual editor > Elements > Social feed

<a id="bld-049"></a>

## BLD-049 · Task 11 maps and weather connections (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 11 maps and weather connections (30a, 30b; 23 Nov 2026).** New admin screen Maps and weather (`/maps-weather`, `src/admin/views/MapsWeatherView.tsx`, API `admin-maps-weather`), settings kept in one `eg_kv` row (`src/features/mapsWeather/store.ts`, keys encrypted, never returned to the browser, admin only, no migration). Maps: default provider OpenStreetMap (no key), plus Google Maps, MapTiler and Mapbox with keys; a provider without a key falls back to OpenStreetMap. Per element override of provider and style (light, dark, grayscale, satellite, terrain), extra markers ("lat,lng | Label"), marker colour, directions link. The published Map element is now server rendered (`MapServer.tsx`): addresses are geocoded once through Nominatim and stored (`geocode.ts`), a picture placeholder (MapTiler, Mapbox, Google static) shows before the visitor presses Show map, the iframe loads only then (the consent gate), a pasted embed link still wins, and the editor canvas keeps the client preview. Weather: Open-Meteo (default, no key), OpenWeather, WeatherAPI and Tomorrow.io through one normalised shape (`src/features/weather/providers.ts`), units, language, cache minutes, Test button, monthly call counter, and the Weather element and Dynamic text tags `{{weather.temp}}`, `{{weather.condition}}`, `{{weather.place}}`, `{{weather.wind}}` (with a place field) use the chosen provider. Follow-up (23 Nov 2026): the Map element runs on MapLibre GL 4.7.1 loaded from jsDelivr with integrity hashes only after Show map (`MapEngine.tsx`, never bundled; the default CSP gained `worker-src 'self' blob:`): tiles from OpenStreetMap (dark and grayscale as a filter), MapTiler or Mapbox, markers with popups, clustering over 3 markers, ctrl or two-finger scroll zoom, custom marker picture (https only), a plain-embed fallback if the library is blocked, and an OpenStreetMap tile picture with scripts blocked. Google keeps its embed (the embed API ignores styles, so Google style JSON cannot apply; use MapTiler or Mapbox for custom styling). Weather element has a Current and next hours view (12 hours from every provider). Tests: `tests/int/maps-weather.int.spec.ts`.

**Where to find it:** Settings > General > Maps and weather; Map and Weather elements in the visual editor
<a id="bld-050"></a>
#### BLD-050 · Task 12 border sides, custom shadow, 20 dividers (31e part) (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 12 31e second slice (23 Nov 2026).** Per-side border widths and the double border style; a custom box shadow layer (x, y, blur, spread, colour, inset) for Normal and for Hover, replacing the preset when set; five new shape dividers (book, split, tilt with opacity, curve with opacity, fan) for 20 in total. Popovers in `fieldKit.tsx` (`BorderSidesPopover`, `BoxShadowPopover`); keys sanitised on read and mapped in `v1Groups.ts`. Tests: `tests/int/design-border-shadow-dividers.int.spec.ts`.

**Where to find it:** Visual editor > selected block > Design > Border; Design > Dividers

<a id="bld-051"></a>
#### BLD-051 · Task 14 templates, examples and theme builder (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 14 (33a to 33i), built 23 Nov 2026.** **33a** Templates hub: popups (a reusable section whose section shows as a popup) get their own type, reusable sections are marked global, the library tab is renamed Examples, and each missing site template has a one-click Create now (first starter, else blank, opens the visual builder) beside Choose starter (`rows.ts`, `SuggestedTemplates.tsx`). **33b** Example picker: items carry optional type, industry, colour style and light or dark; the hub tab and the editor panel filter by them, a Dark previews switch shows the dark picture, and the editor inserts at the chosen spot, at the end of the page or over the selected section, with a summary of pictures saved to Media (`templateLibraries/filter.ts`, `TemplateLibraryPanel.tsx`, `TemplateBrowser.tsx`, `VisualEditor.tsx`). **33c** Engage side of the templates repo draft: `library.json` and item files accept schemaVersion 2, kinds `site-template`, `loop` and `popup` (listed as sections with a type), `siteKind`, `pairWith`; a site template or loop item has Create template (starts off) and a popup item becomes a reusable section (`/api/template-libraries/create-template`); the author guide lists the fields (`docs/template-libraries.md` section 4). **33d** Items follow the theme: `var(--sh-id)` tokens and fixed colours listed in `requires.colours` become the site's `var(--eg-c-id)` on insert (`templateLibraries/themeMap.ts`), so dark values apply. **33e** Theme builder: a sample homepage preview (header, hero, cards, shop card, form, footer), a Domains tab (the primary domain is the master; other domains inherit it and override chosen colours, light and dark values, fonts and corner radii, saved per host in `eg_theme_domain_overrides`, applied in the public layout; `themeStyles/inherit.ts`, `domainStore.ts`, `/api/admin-theme-domains`), and a Clone a site tab (reads a public page and its stylesheets, proposes colours and radius to tick, `cloneSite.ts`, `/api/admin-theme-clone`). **33f** New loop in the Templates hub: name, source, filter, sort, count, columns, and Place on blog or shop archive (`siteTemplates/loops.ts`, `/api/admin-loops`). **33g** Header and footer starters: desktop and mobile header, members-only header (audience condition), footer with columns and socials. **33h** Buttons on the theme page open the header, footer, blog, post, shop, product, event, search and 404 templates in the visual builder, creating a draft first when none exists (`templatesHub/entryPoints.ts`). **33i** Theme guide: a six step walkthrough on the theme page, first visit of a new site and the Theme guide button (`AdminTour` now takes steps). Tests: `templates-hub-library-filters`, `template-theme-map`, `theme-builder-33e`, `loops-33f`, `template-entry-points`, `theme-tour-33i`, `template-starters`.

**Leftovers built 23 Nov 2026:** inserting a library item with a light or dark twin (`pairWith`) takes the twin that matches the Dark previews or Light or dark choice (`pickThemeVariant`, `/api/template-libraries/use` `prefer`); New loop now also adds the Archive filter above the Loop grid on the archive.

**Where to find it:** Templates > Examples; Templates (New loop, Create now); Theme styles (Domains, Clone a site, Theme guide, edit buttons, sample homepage)

##<a id="bld-052"></a>
- 29 Nov 2026: Load more option for the Loop grid and New loop archive (`loadMore` prop, no scripts, shows all cards up to the requested page). **Where to find it:** Templates > New loop, Load more checkbox; Loop grid options.

- 30 Nov 2026: engage-templates repo applied schema version 2 (templates repo PR 2): kinds `site-template`, `loop`, `popup`, `siteKind`, `$loop`, theme pairs, `colourSet`, `parameters`, bundled pictures, five examples. Engage reads `meta.parameters` and shows them as a small form before insert (`src/features/templateRepos/parameters.ts`, `/api/template-libraries/use` `values`, `TemplateBrowser.tsx`). **Where to find it:** visual editor Templates tab, a library item with inputs.

- 30 Nov 2026: Find a design (Templates hub > Suggested missing). Pick what to build (header, footer, shop or blog archive, single product, post or event, 404, search, loop, popup), say what you like and optionally give a site address; the assistant ranks up to three matching examples from your template libraries (it never writes markup; picks become switched-off drafts in the visual builder on your theme). Likes, notes and sites are remembered in `eg_design_taste` (migration `20270404_100000_design_taste`) and can be cleared. Code in `src/features/designAssist/`, route `/api/admin-design-assist`, UI `FindDesign.tsx`. Task 14 closed. **Where to find it:** Templates > Find a design.

#### BLD-052 · Task 13 container layout: gaps, unit widths, overflow, tag, block order (23 Nov 2026)

_Date: 23 Nov 2026_

**32a Container layout (built 23 Nov 2026).** `src/lib/sectionLayout.ts` and its generated CSS (`styles.css`, canvas) gain, per device: separate row gap and column gap (linked by default), boxed content width, container width and max width each with the six units (px, %, em, rem, vw, vh), overflow (visible, hidden, auto, scroll), align content, wrap reverse (desktop, tablet, mobile), baseline in align items, and the container HTML tag (div, section, header, footer, main, article, aside, nav, or a link with a checked address). Old pages render the same: every new key is optional and the legacy `boxedWidth` still works. Blocks get a per-device `order` (Position accordion); a column with ordered blocks turns into a flex column. Panel: Layout > Container layout. Tests: `tests/int/container-layout.int.spec.ts`. Grid, tabs and other display modes keep their own controls (the container extras apply to the flex layout).

**Where to find it:** Visual editor > select a section > Layout > Container layout; select a block > Design > Position > Order in the column

<a id="bld-053"></a>
#### BLD-053 · Task 13 legacy block conversion: report, bulk convert, undo (23 Nov 2026)

_Date: 23 Nov 2026_

**32b Legacy block conversion (built 23 Nov 2026).** Converters for rich text (text editor), table of contents (automatic mode on the Table of contents element), event grid, FAQ and product grid join hero, call to action, image and text and gallery. The grid blocks become the new `event-grid`, `faq-list` and `product-grid` elements that reuse the old components, so output is the same; FAQ structured data reads `faq-list` at any depth (`collectFaqBlocks`). `src/features/legacyBlocks`: pure whole-document converter (nested blocks included, idempotent), read-only report over pages, posts, products, page templates, templates and reusable sections, preview, convert all or one document, per-document report, backup of the old value in R2 (`legacy-block-backups/<batch>.json`) written before any change, and undo per batch. Route `/api/admin-legacy-blocks` (admin only). Starters, seeds, the importer and the shop presets now build the new elements. The library hides the five legacy blocks; renderers stay so old exports still import. Limit: older saved versions (version history) keep the legacy blocks and render as before; convert again after restoring one. Tests: `tests/int/legacy-blocks.int.spec.ts`.

**Where to find it:** Settings > Data and System > Legacy blocks (/admin/legacy-blocks); visual editor > Elements > Event grid, FAQ, Product grid

<a id="bld-054"></a>
#### BLD-054 · Task 13 reusable section inputs (23 Nov 2026)

_Date: 23 Nov 2026_

**32c Element parameters (built 23 Nov 2026).** A reusable section can hold a Section inputs element (`section-params`) declaring up to 12 inputs of type text, link, image, colour, number or choice; the section's content uses `{{param:key}}`. The Reusable section with inputs element (`section-instance`) picks a section and shows the inputs as a small form; only changed values are stored, so a change to the source layout or to a default reaches every use, except inputs a use overrides. Values are checked per type (links and colours are validated, choices must be listed); a token that is a whole value keeps its type, so an image id stays an image id. Save as template has "Save as a reusable section with inputs": each input names the value now in the section and every exact match becomes the token. No new table: declarations live in the section's content, values in the element's props. Instances carry the nesting chain so a section cannot contain itself. Code: `src/lib/sectionParams.ts`, `sectionParamDefs.ts`, `ReusableSectionBlock.tsx`, `/api/admin-section-params`. Tests: `tests/int/section-params.int.spec.ts`.

**Where to find it:** Visual editor > Save as template > Save as a reusable section with inputs; Elements > Reusable section with inputs and Section inputs

<a id="bld-055"></a>
#### BLD-055 · Task 12 image placement and overline (31e part) (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 12 31e third slice (23 Nov 2026).** Image background size (cover, contain, auto), position (nine), repeat and fixed attachment, and the overline text decoration. `BgImagePlacement` in `fieldKit.tsx`; keys sanitised on read and mapped in `v1Groups.ts`. Sticky with per-device switch and offsets already existed (per-device `position`, `posTop`, `posBottom`). Tests: `tests/int/design-bg-placement-overline.int.spec.ts`.

**Where to find it:** Visual editor > selected block > Design > Background (image) and Typography > Decoration

<a id="bld-056"></a>
#### BLD-056 · Task 15 34c Calendar element (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 15 34c (23 Nov 2026).** New `calendar` element backed by the Events collection (recurring events are already separate occurrences). Views month, week, day, agenda and list; category filter (keyword rules `keyword | Category | #colour`, no new database field) and tag filter (#hashtags in title or summary); colour by category; event popup with image, map link, Add to Google, Add to calendar (ICS) and details link; Subscribe link to the new `/api/events/feed` iCalendar feed (`buildEventsCalendar` in `ics.ts`); design options for accent, text and background colour, font family, density, first day of week, 12 or 24 hour, optional fixed time zone (day cells follow it). Events are read on the server and the views run in the browser, so a static page snapshot stays correct (today is read in the browser). Code: `src/features/calendar/{model,feed}.ts`, `CalendarServer.tsx`, `CalendarClient.tsx`, `calendar.css`, `calendarDefs.ts`; tests `tests/int/calendar-34c.int.spec.ts`. Leftovers are Task 15 item 34c2.

**Where to find it:** Visual editor > Elements > Calendar; /api/events/feed

<a id="bld-057"></a>
#### BLD-058 · Task 15 34f Slider options (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 15 34f (23 Nov 2026).** Checked: the `slides` element is the hero slider (one slide at a time, any heading, text, button, picture or video, autoplay, loop, arrows, dots, thumbnails) and the section "Slider" display mode takes any blocks per slide. Added to the section slider: dots (`carouselDots`), loop-around arrows (`carouselLoop`), autoplay in seconds (`carouselAutoplay`, a small script that pauses on hover and focus and stays off with reduced motion: `CarouselAutoplay.tsx`) and slides per view on tablets and phones (`carouselPerViewTablet`, `carouselPerViewMobile`). Options are in `sectionLayout.ts`, `FieldPanel.tsx`, `SectionBlock.tsx` and `tabs.css`; labels in all thirteen languages; the AI builder hint lists them. Three Examples: `slider-hero`, `slider-testimonials`, `slider-logos`. Test: `tests/int/section-slider-34f.int.spec.ts`. The Spark `spark-carousel` behaviour is still used by the Image carousel element; the section slider keeps its own scroll-snap track so every slide stays in the HTML.

**Where to find it:** Visual editor > a section > Display as > Slider; Templates > Slider examples
#### BLD-057 · Task 12 image mask and link rel options (31e part) (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 12 31e fourth slice (23 Nov 2026).** Image mask (SVG or PNG address, https or on this site, with size, position and repeat) and rel sponsored and ugc on the wrapper link. The heading element already offers h1 to h6. Tests: `tests/int/design-mask-image-link-rel.int.spec.ts`.

**Where to find it:** Visual editor > selected block > Design > Advanced > Mask; Design > Visibility > Wrapper link

<a id="bld-059"></a>
#### BLD-059 · Task 12 heading tag choice and per-device text styling (31e part) (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 12 31e fifth slice (23 Nov 2026).** The heading element's HTML tag now also offers p, div and span (effects always render a real heading; an unknown tag falls back to h2). Text transform, font style and text decoration can differ per device (new responsive keys, scoped media-query CSS, panel selects follow the device toggle). Tests: `tests/int/design-heading-tag-device-text.int.spec.ts`.

**Where to find it:** Visual editor > Heading > HTML tag; Design > Typography with the device toggle

<a id="bld-060"></a>
#### BLD-070 · Task 15 34g2 Floating action button (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 15 34g2 part (23 Nov 2026).** New `floating-action-button` element: a round button fixed to the bottom right or left that opens a menu of links (call, email, scroll to top, any page) using a native details element, so it works without JavaScript. Only safe web, tel, mailto and in-page addresses are kept, at most 8 items. Code: `utilityDefs.ts`, `UtilityElements.tsx`; test in `tests/int/utility-elements-34g.int.spec.ts`. Still open in 34g2: poll, social proof popups, Trustpilot and Tripadvisor sources.

**Where to find it:** Visual editor > Elements > Layout > Floating action button

#### BLD-069 · Task 15 34d 3D viewer and product configurator (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 15 34d part (23 Nov 2026).** Two new elements. **3D model viewer** (`model-viewer`): GLB or glTF from Media or an address (other file types are refused), poster picture, height, slow turn (off for reduced motion), AR button on phones; the open model-viewer component loads from unpkg only when scrolled near, like the Lottie player. **Product configurator** (`product-configurator`): built from pictures only. Option lines `Group | Option | picture | price change` become radio groups, the chosen option of each group is a stacked layer, the total updates from the base price, an Exploded view button spreads the layers apart and shows hotspot dots (`across % | down % | label`), and the chosen options are shown as a summary line. Unsafe picture addresses are dropped. Code: `threeDDefs.ts`, `ThreeDElements.tsx`, `ThreeDClient.tsx`, `wave36.css`, `registry.ts`, `elementComponents.tsx`, `elementUtil.ts` (media key); tests `tests/int/three-d-34d.int.spec.ts`. The other parts of 34d are tasked as 34d2.

**Where to find it:** Visual editor > Elements > Media > 3D model viewer, Product configurator

#### BLD-068 · Task 15 34h Oxygen and Storyblok parity check (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 15 34h (23 Nov 2026).** Checked each line against the code. **Oxygen.** Query loops with conditions: built (loop elements, Archive filter). Design sets and templates: built (Task 14). Code blocks for CSS and JS: built (`embed-code`, `html`, per block custom CSS). Dynamic data: built (dynamic link and image sources, loop context). Spark based effects and reveal: built; click, scroll and hover triggers that run chosen actions: partial, tasked as 34h2. Reusable components: built as reusable sections (`ReusableSections`), without per-instance properties, tasked as 34h3. Shared class and selector styles with CSS variables edited once: partial (theme colours and fonts become variables; no named shared style classes), tasked as 34h4. **Storyblok.** Nestable components with schema: built (sections and elements). Content types and fields: built (`customFields`). Workflow stages: built (`approval`). Version history with compare: built (`VersionsList`, `versionDiff`). Field level translation: built (`multilingual`). Roles, webhooks and REST API: built (`roles`, `webhooks`, `apiBuilder`). Preview links, tags and click-to-edit visual preview: built. Asset manager: built (Task 24). Scheduled publishing: built (`schedule`). **Gaps tasked:** datasources (shared option lists used by select fields) as 34h5, and releases (publish a bundle of changes together) as 34h6.

**Where to find it:** Task list items 34h2 to 34h6 in `docs/remaining-work.md`

#### BLD-100 · Task 15 34h4 Shared style classes (1 Dec 2026)

Named style classes saved once in the theme (`classes` in the theme styles document, no migration), emitted as `:root{--eg-cls-<id>-<prop>}` and a doubled `.eg-cls-<id>` rule, so editing a class changes every block using it. Blocks store `styleClass` (class id, validated; unknown ids have no rule so are ignored); the wrapper gets `eg-cls-<id>`. Editor: Style class dropdown and "Create class from this block" (moves the copied settings into the class) in the block's Visibility group. Theme styles has a Style classes tab with usage counts and delete (removes the class from blocks first, via `/api/admin-theme-class-usage`; bounded scan of 200 docs per collection). Properties are limited to a safe list (`CLASS_PROPS`). 13-language strings `themeClass.*`. Code: `src/features/themeStyles/{classFromBlock,classUsage}.ts`, `css.ts`, `sanitize.ts`, `ClassControls.tsx`; tests `tests/int/theme-classes.int.spec.ts`. Live check added to Task 47.

#### BLD-061 · Task 15 34e Archive filters (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 15 34e (23 Nov 2026).** Checked: the archive filter already had search, category, tag, price range and sort, and the shop page already had attribute and brand facets with shareable links. Added to the Archive filter element and the shop archive: In stock only (`?instock=1`), On sale (`?onsale=1`) and minimum rating (`?rating=1..5`, from the cached `ratingAverage`), removable chips for every active filter, and an update-without-reload mode (`ArchiveFilterForm.tsx`: a soft navigation on change, the plain GET form and Apply button remain the no-JavaScript path). Code: `archiveFilter.ts`, `blockContext.ts`, `ArchiveFilter.tsx`, `ArchiveFilterForm.tsx`, `loopDefs.ts`, `shop/page.tsx`; tests `tests/int/archive-filter-34e.int.spec.ts`. Tags on every content type with a tag cloud stay in Task 28c and gallery category filters in 33b, as the original item said.

**Where to find it:** Visual editor > Elements > Archive filter; /shop
#### BLD-060 · Task 12 gradient kinds and second shadow layer (31e part) (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 12 31e sixth slice (23 Nov 2026).** Background gradient type (linear, radial, conic) with an optional middle colour stop and position; a second custom box shadow layer (layers join with a comma). Also fixed a type error in `ArchiveFilterForm.tsx` that was failing the build on main. Tests: `tests/int/design-gradient-shadow-layers.int.spec.ts`.

**Where to find it:** Visual editor > selected block > Design > Background (gradient) and Border > Custom shadow

<a id="bld-062"></a>
#### BLD-063 · Task 15 34g Elfsight catalogue sweep (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 15 34g (23 Nov 2026).** Checked the Elfsight list against the element registry. **Already built:** announcement and notification bar (`sticky-bar`), before and after slider (`image-comparison`), cookie banner (consent settings), Google Calendar embed (`embed` provider), Spotify and SoundCloud players (`audio`, `embed`), news ticker (`text-ticker`), lead capture popups with triggers (popup sections), WhatsApp, Messenger and Telegram buttons (`chat-button`), back to top (`back-to-top`). **Built now:** QR code (`qr-code`, drawn locally with the sign-in QR encoder, no outside service) and PDF viewer (`pdf-viewer`, browser viewer in a lazy frame with a download link). **Tasked as 34g2:** Poll and survey with stored votes, sales and social proof popups, floating action button menu, Trustpilot and Tripadvisor review sources. Code: `utilityDefs.ts`, `UtilityElements.tsx`, `elementUtil.ts` (media key), `registry.ts`; tests `tests/int/utility-elements-34g.int.spec.ts`.

**Where to find it:** Visual editor > Elements > QR code, PDF viewer
#### BLD-062 · Transform controls as popover groups (23 Nov 2026)

_Date: 23 Nov 2026_

Rotate, Offset, Scale and Skew are now four popover groups in the Advanced tab. Each holds its Normal rows (per device) and its Hover rows, and every saved tf and tfh value is kept. Flip sits in the Scale group. A test covers the structure.

**Where to find it:** Visual editor, Design panel, Advanced, Transform

<a id="bld-064"></a>
#### BLD-064 · Line height and word spacing units per device (23 Nov 2026)

_Date: 23 Nov 2026_

Line height can be a multiplier or px, em or rem. Word spacing can be px, em or rem. Both units are saved per device, sanitised against the six-unit whitelist, and emitted in the desktop CSS and the tablet and mobile media queries. A test covers defaults, units, an unknown unit and the per-device output.

**Where to find it:** Visual editor, Design panel, Typography

<a id="bld-065"></a>
#### BLD-066 · Task 15 34i AI on any selected element (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 15 34i (23 Nov 2026).** The Build with AI edit mode now works on any selected element, nested section or column block, not only top-level sections. Non-section nodes are wrapped in a one-column section carrying their own id (`wrapForAi`), the reply is unwrapped to the replacing blocks (`unwrapAiReplacement`) and spliced into the owning column as one undo step; locked parts block the replace. The element settings panel has a new Edit with AI button (all 13 languages) that opens the dialog; with no provider the connect hint stays. Code: `src/features/ai/subtreeEdit.ts`, `VisualEditor.tsx` (`aiReplaceSelected`), `FieldPanel.tsx`, `EditorDock.tsx`; tests `tests/int/subtree-ai-34i.int.spec.ts`.

**Where to find it:** Visual editor > select any element > Edit with AI

#### BLD-065 · Blend mode per device (23 Nov 2026)

_Date: 23 Nov 2026_

Blend mode is now a per-device setting (Default, then tablet and mobile overrides, including a device set back to Normal). It is validated against the blend list and emitted in the tablet and mobile media queries. A test covers it.

**Where to find it:** Visual editor, Design panel, Advanced, Appearance

<a id="bld-067"></a>
#### BLD-067 · Position offsets with units per device (23 Nov 2026)

_Date: 23 Nov 2026_

Top, right, bottom and left offsets share a per-device unit (px, %, em, rem, vw, vh). A device that only changes the unit re-emits the inherited offsets in its media query. Unknown units are dropped. A test covers it.

**Where to find it:** Visual editor, Design panel, Advanced, Position

<a id="bld-068"></a>
#### BLD-068 · Border width per device (23 Nov 2026)

_Date: 23 Nov 2026_

Border width is now set per device. A tablet or mobile width re-emits the inherited style and colour in its media query, and 0 removes the border on that device. Width is clamped to 0 to 50 px. A test covers it.

**Where to find it:** Visual editor, Design panel, Border

<a id="bld-071"></a>
#### BLD-072 · Task 15 34g2 Poll element (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 15 34g2 part (23 Nov 2026).** New `poll` element (Elements > Media): a question with 2 to 12 options. Each browser votes once (an HttpOnly cookie id, stored with the vote in `eg_poll_votes`, created on first use), then sees the results as bars with percentages and its own choice marked. The page is fetched in the browser from `/api/polls`, so published static pages stay static; the vote route checks the origin and limits ids and choices. The poll id keeps or restarts the count. Code: `src/features/polls/core.ts` and `store.ts`, `api/polls/route.ts`, `PollClient.tsx`, `UtilityElements.tsx`, `utilityDefs.ts`; tests `tests/int/poll-34g2.int.spec.ts`. Still open in 34g2: social proof popups, Trustpilot and Tripadvisor sources.

**Where to find it:** Visual editor > Elements > Media > Poll

#### BLD-071 · Background colour per device (23 Nov 2026)

_Date: 23 Nov 2026_

The solid background colour can now be set per device. A tablet or mobile colour is validated and emitted in its media query. An unsafe colour string is dropped. A test covers it.

**Where to find it:** Visual editor, Design panel, Background

<a id="bld-073"></a>
#### BLD-073 · Font family per device (23 Nov 2026)

_Date: 23 Nov 2026_

The font family in the Typography group can be set per device (Default, then tablet and mobile). Built-in, token and installed families are accepted and anything else is dropped. The override is emitted in the device media query. A test covers it.

**Where to find it:** Visual editor, Design panel, Typography

#### BLD-075 · Task 10 29d Pay button (23 Nov 2026)

_Date: 23 Nov 2026_

A Pay button element (commerce group): puts one product in the cart and opens the checkout, which runs the normal payment methods (test mode until the shop goes live). Options: label, product ID, quantity, and an optional amount box for pay what you want or donation products with a suggested and a smallest amount (checked in the browser and again by the server). No payment code was added. Code: `wave72Defs.ts`, `Wave72Elements.tsx` (`payLine`, `toCents`), `wave72.css`, `tests/int/wave72-elements.int.spec.ts`.

**Where to find it:** Visual editor, Elements, Commerce, Pay button
<a id="bld-074"></a>
#### BLD-074 · Hover blend mode and hover text stroke (23 Nov 2026)

_Date: 23 Nov 2026_

The Hover group now has a blend mode and a text stroke (width and colour). Values are validated like the other hover keys and written into the scoped hover rule. A test covers the output and the sanitising.

**Where to find it:** Visual editor, Design panel, Hover

#### BLD-077 · Task 10 29e Cart and order display conditions (23 Nov 2026)

_Date: 23 Nov 2026_

Display conditions gain Cart (has items or is empty) and Customer orders (has ordered before or has not). The cart rule reads an item count the cart keeps in the browser, so it needs no request and updates when items are added or removed. The orders rule asks `/api/visibility-state?orders=1` (one small lookup, only on pages that use it, never cached); signed out or unknown hides the block. Code: `visibilityRules.ts` (`ca`, `o`), `VisibilityGate.tsx`, `EcommerceProvider` count mirror, `tests/int/visibility-rules.int.spec.ts`.

**Where to find it:** Visual editor, Design panel, Display conditions
<a id="bld-076"></a>
#### BLD-076 · Shape divider width, invert and bring to front (23 Nov 2026)

_Date: 23 Nov 2026_

Each shape divider (top and bottom) now has a width from 100 to 400 percent, centred on the block, an invert option that mirrors it vertically, and a bring to front option that draws it above the block content. The editor canvas and the live site share the same component. Width is clamped on save. A test covers the markup and the clamp.

**Where to find it:** Visual editor, Design panel, Dividers

<a id="bld-082"></a>
#### BLD-082 · Task 3 chart and table data, grid editor, Spark carousel, flip and typed text (23 Nov 2026)

_Date: 23 Nov 2026 · Original group: Task 3, 40b to 40d_

Chart and Table data has a grid editor (add and remove rows and columns, import a CSV file, edit as text). The image carousel and gallery carousel layout use Shine `carousel` plus `spark-carousel`, card flip uses `spark-flip`, and the rotating headline and Rotate heading effect use `spark-typed`. The Data view Table or chart element uses Shine `table` and `spark-table`; its own sort, search and paging script is gone. Form submissions on a form's Submissions tab sort by any column and filter by any answer (newest 2,000 entries). PRs 646, 654 and 662. Slides, tabs and breadcrumbs stay custom (no Spark equivalent). Form results as a chart source was dropped: submissions stay private and are viewed in the admin.

**Where to find it:** Visual editor, Chart, Table, Image carousel, Card; Forms, Submissions tab

<a id="bld-078"></a>
#### BLD-090 · Task 9 leftovers built in engage-templates (29 Nov 2026)

_Date: 29 Nov 2026 · Original group: Task 9_

Matt's rule (23 Nov): no new non-core elements, so the leftovers are sections in `asticore/engage-templates` (PR 1) made from existing elements and options: Snippet (`content-code-snippet-copy`), Text path (`hero-wave-headline`), Drawer (`header-drawer-menu`), inline SVG (`features-icon-art-row`), image scroller (`gallery-image-scroller`), image layers (`gallery-image-layers`), scroll navigation dots (`process-scroll-dots-steps`) and Load more (`blog-posts-load-more`, `commerce-products-load-more`). Examples (Hover card and others) are in Task 46. Live check: Task 47.

#### BLD-081 · Task 9 content, layout and marketing options and examples (23 Nov 2026)

_Date: 23 Nov 2026 · Original group: Task 9, 28a to 28c_

Built across 22 and 23 Nov: Wrapper link and Read more (height clamp) on any block, the `{{readingTime}}` merge tag, dismissible alert and toast, button hover effects, FAQ and How-To schema options, Lottie player, Video popup, Billing toggle, filterable gallery, the Categories and tags element (list, tag cloud, grid), Load more button and infinite scroll on the Loop element, and an Examples group in the Elements panel (Number box, Ticket and offer card, Promo box, Icon label, Blog sidebar). Live reviews (28d) are INT-018. Everything else in the old scope is built in `engage-templates` (see Task 9 leftovers) or in Task 46. Tests: wrap-collapse-reading-time, alert-dismiss-toast, button-fx, section-schema, video-popup, billing-toggle, gallery-filter, taxonomy-list, loop-load-more, example-presets.

#### BLD-079 · Task 15 34a2 Timeline from events or posts (23 Nov 2026)

_Date: 23 Nov 2026_

**Task 15 34a2 (23 Nov 2026).** New `timeline-feed` element (Elements > Media, Timeline from events or posts): fills a timeline on the server from upcoming Events, past Events or blog Posts (1 to 24, soonest or newest first), skipping drafts, trashed and protected items, with each item linking to its page (`/events/slug` or `/blog/slug`) and grouped by year. It draws with the normal Timeline (layout, line and dot colours, Spark reveal, optional Event structured data for events only). It is a separate element so the existing Timeline keeps working on the canvas. Code: `calendarDefs.ts`, `features/calendar/timelineFeed.ts`, `TimelineFeedServer.tsx`, `Wave38Elements.tsx`; tests `tests/int/timeline-feed-34a2.int.spec.ts`. Course steps are not a source yet.

**Where to find it:** Visual editor > Elements > Media > Timeline from events or posts

#### BLD-078 · Theme colour tokens on every design colour field (23 Nov 2026)

_Date: 23 Nov 2026_

Every colour field in the design panel already offered the Theme picker. The one that did not, the active tab colour on sections, now uses the same colour row and its sanitiser accepts var(--token) values. A test covers hex, token and unsafe values.

**Where to find it:** Visual editor, Section settings, Tabs

<a id="bld-080"></a>
#### BLD-080 · Hover gradient background (23 Nov 2026)

_Date: 23 Nov 2026_

The Hover group has a linear gradient background (from colour, to colour, angle). It is validated like the other hover keys and written into the scoped hover rule. A test covers the output, the defaults and the sanitising.

**Where to find it:** Visual editor, Design panel, Hover

#### BLD-083 · Task 10 29b My account element (23 Nov 2026)

_Date: 23 Nov 2026_

A My account element for any page. It asks `/api/visibility-state` who is signed in (so a cached page stays static): visitors see the sign-in form, customers see tabs for Orders, Addresses, Profile and Bookings (each can be turned off) that open the real account screens, so every rule stays on the server. Code: `wave73Defs.ts`, `Wave73Elements.tsx` (`accountTabs`), `wave73.css`, `tests/int/wave73-elements.int.spec.ts`.

**Where to find it:** Visual editor, Elements, Interactive, My account

#### BLD-084 · Task 10 29d Product meta brand and tags, variation images in the gallery (23 Nov 2026)

_Date: 23 Nov 2026_

Product meta has Show brand and Show tags options (off by default; rows appear only when the product has them). Product images moves the selected variation's image to the front, and the product page's variation provider now wraps template blocks too, so a Product images block in a template follows the choice. Code: `wave69Defs.ts`, `Wave69Server.tsx`, `Wave69Elements.tsx`, `blockContext.ts`, `blockContextFrom.ts`, `shop/[slug]/page.tsx`, `tests/int/wave69-elements.int.spec.ts`.

**Where to find it:** Visual editor, single product template, Product meta and Product images

#### BLD-085 · Task 10 29d Cart, Checkout and Mini cart elements (23 Nov 2026)

_Date: 23 Nov 2026_

Three commerce elements in the Shop group: Cart contents (the cart page body), Checkout form (the checkout page body with its currency note) and Mini cart (the cart button that opens the drawer or dropdown from Shop settings, or the cart page). They embed the existing client components (CartPageClient, CheckoutForm, MiniCart's cart link) and add no payment or cart code. Code: `wave74Defs.ts`, `Wave74Elements.tsx`, `registry.ts`, `elementComponents.tsx`, `tests/int/wave74-elements.int.spec.ts`.

**Where to find it:** Visual editor, Elements, Shop

#### BLD-086 - Task 10 29a Chart screen reader summary (23 Nov 2026)

_Date: 23 Nov 2026_

The chart's Spark container now has role=img with a text summary for screen readers: the chart kind, the series names, stacked or horizontal, then up to 12 rows of values. `chartSummary` in `Wave48Elements.tsx` builds it, and the visually hidden data table stays for the full data. Checked the existing options rather than adding new ones: stacked bar, line and combo charts, mixed bars and line (combo series types), several CSV series and per-series colours already reach Spark, and the Table element's sort, search, CSV download and sticky header come from Spark too, so nothing was added there. Tests: `tests/int/wave75-charts.int.spec.ts`. Left open: chart tooltips, and Weather with a keyed provider.

**Where to find it:** Visual editor, Elements, Chart

#### BLD-087 - Task 10 29e and 29c Template author and date conditions, age gate per country (23 Nov 2026)

_Date: 23 Nov 2026_

Site template conditions gain Post author (matches the author's slug, display name or id) and Post date (`before:YYYY-MM-DD`, `after:YYYY-MM-DD` or `within:N` for the last N days, with Include or Exclude). They are offered in the conditions editor and checked by the sanitiser, which fails closed on a bad date. The single post template gets both, because its route passes the post's author and published date; archive pages do not, so these rules never match there. The age gate gains Countries and Minimum age by country (`US:21,GB:18`). The visitor's country comes from `/api/visibility-state` after the page loads on the client, so the page stays cacheable; a visitor from a country with no age, or an unknown country, gets the default minimum age, and while the country is unknown or the lookup fails the strictest age applies. Code: `src/features/customFields/location.ts`, `siteTemplates/conditions.ts`, `conditionsSummary.ts`, `archiveQueries.ts`, `blog/[slug]/page.tsx`, `Wave70Elements.tsx` (`parseCountryAges`, `countryAgeTable`, `minAgeFor`), `wave70Defs.ts`. Tests: `tests/int/wave70-elements.int.spec.ts`, `tests/int/site-template-author-date.int.spec.ts`. Left open: the live check (batch 17 in Task 47), and a country list on the age gate only filters the table (it does not decide where the gate shows).

**Where to find it:** Admin, Site templates, a single post template's Conditions (Post author, Post date); Visual editor, Elements, Age gate (Countries, Minimum age by country)

#### BLD-088 - Task 10 29b Form styling options (23 Nov 2026)

_Date: 23 Nov 2026_

The form block's look gains per-form colour options in the form's settings (Look section): field background, field text, field border, focus border, label, button background, button text, error message and success message. Each is a hex colour checked by the existing colour cleaner (`cleanColour` in `src/features/forms/config.ts`), kept under `style.colours` in the form's config, drawn as `--eg-form-*` custom properties on the form root, and read by `forms.css` with the current look as fallback, so a form with no overrides draws exactly as before. The site-wide label and focus colours are exposed on the form root too (`--eg-site-label`, `--eg-site-focus`, in `themeStyles/css.ts`) so the per-form fallback keeps the site colours when no override is set. Presets stay as they were; the form style presets as Examples are still to move to engage-templates. Code: `src/features/forms/formColours.ts`, `config.ts` (`cleanFormColours`), `types.ts`, `settings.ts`, `components/FormRenderer.tsx`, `components/forms.css`, `src/features/themeStyles/css.ts`, `src/views/visualEditor/FormSettingsPanel.tsx`. Tests: `tests/int/forms-builder.int.spec.ts`. Left open: the live check (batch 18 in Task 47), and the other colours in the site theme (for example the success colour outside a form) are not changed.

**Where to find it:** Visual editor, Form settings, Look (Focus border, Label, Button background, and the other colour boxes)
<a id="bld-090"></a>
#### BLD-096 · Task 20 Talk to a selected element in the visual builder (29 Nov 2026)

_Date: 29 Nov 2026 · Original group: Task 20, merged with Task 15 34i_

Reviewed what existed: Build with AI already edited any selected element (BLD-066), refined by chat, showed progress, and inserted as one undo step. Merged into one design with three additions. **Explain with an example:** a new `explain` action on `/api/admin-ai-builder`; the answer is plain text (tags, code fences and length stripped by `cleanExplainReply`), shown in the panel and never inserted, so nothing on the page changes. **Where new sections go:** with an element selected, the section mode asks End of page, After the selection or Inside the selection (a section only); `placementTarget` picks the spot and `aiInsertNear` in `VisualEditor.tsx` inserts it as one undo step with the same lock rules. **Rules:** the same permission check as the rest of the builder (admins or pages update; 401 and 403 refuse before any call), the monthly spend cap, usage and audit counts, and draft-only (the editor holds changes until saved). Effects stay inside the Spark and Shine elements and settings the guide lists; the validator drops anything else. Tests: `tests/int/ai-selection-chat-task20.int.spec.ts`.

**Where to find it:** Visual editor > Build with AI (or select an element > Edit with AI) > Explain with an example, and Where should the new section go?

**Live check:** select a Heading with an AI key connected, ask "What does Align do? Give an example" and see text only; choose After the selection and build a section: it lands below the heading's section; Undo removes it.

#### BLD-090 · Task 3 Before and after and Popup elements, Spark and Shine audit closed (28 Nov 2026)

_Date: 28 Nov 2026 · Original group: Task 3, 40d_

Two elements on the Spark features that were still missing from the builder. **Before and after** (Elements > Media): two pictures with a drag handle on `spark-compare`, keyboard slider, start position, top and bottom split, follow the mouse. **Popup** (Elements > Marketing): a Shine `modal` opened by a button or by Spark `spark-popup` on a delay, after scrolling or on exit intent, shown every visit, once per session, every few days or once. Text is escaped, the link is checked, nothing loads until opened. The page-level section popup stays as it was. With this, every builder element that has a Spark or Shine equivalent uses it; slides, tabs and breadcrumbs stay custom (no equivalent, see the Upstream issues live check). Code: `wave64Defs.ts`, `Wave64Elements.tsx`; tests `tests/int/spark-compare-popup.int.spec.ts`.

**Audit of builder elements against Spark and Shine (23 Nov 2026, closed 28 Nov):**

**Audit table (23 Nov 2026).**

| Element | Now | Reason |
| --- | --- | --- |
| chart | Spark (`spark-chart-*`, every chart, diagram and viz type) | |
| table | Shine `table` classes + Spark `spark-table` | |
| counter (animate) | Spark `spark-counter` | static counter is plain text |
| countdown | Spark `spark-countdown` | |
| progress-bar | Shine `progress` | ring shape stays custom SVG (circle-progress) |
| accordion, toggle | Shine `accordion` + Spark `spark-collapse` | |
| back-to-top | Spark `spark-totop` + Shine `btn` | |
| tabs | custom (CSS radio buttons) | Spark has no tabs behaviour; see 40e |
| breadcrumbs | custom | Shine `breadcrumb` has fixed "/" separator and no JSON-LD; see 40e |
| image carousel | Shine `carousel` + Spark `spark-carousel` (autoplay, fade, dots, arrows options) | |
| gallery and image lightbox | Spark `spark-lightbox` (carousel layout uses `spark-carousel`) | |
| text ticker | Spark `spark-marquee` | |
| pagination | Shine `pagination` | |
| count-up | Spark `spark-counter` | hidden legacy element |
| flip box | Spark `spark-flip` | hidden legacy element |
| tooltip | Shine `data-tooltip` | |
| card flip | Spark `spark-flip` | |
| rotating headline, Rotate heading effect | Spark `spark-typed` | |
| slides | custom | layered hero slider, no Spark equivalent |
| bar-chart, pie-chart (hidden, old pages) | custom SVG | hidden legacy elements; convert to Chart on edit, or remove after a migration |

**Where to find it:** Visual editor > Elements > Media > Before and after; Elements > Marketing > Popup

<a id="bld-089"></a>
#### BLD-089 · Map options and editor gear menu (23 Nov 2026)

_Date: 23 Nov 2026_

Map element: new "How the map appears" choice (behind a Show map button, the default and fastest, or shown automatically), plus Show markers and Show the place name on the button next to the existing directions link. Code: `wave26Defs.ts`, `MapServer.tsx`, `MapFacade.tsx`. Visual editor top bar: the More button is now a gear at the right end holding Preview, Clear cache (calls `/api/admin-cache-clear`, shows a toast), Keyboard shortcuts, Import / Export and Save as example; the separate Preview, Import / Export, Save as example and Shortcuts buttons are gone. Code: `TopBarMore.tsx`, `ShortcutsHelp.tsx`, `VisualEditor.tsx`, `ve.top.*` strings in all dictionaries.
Google maps use the keyless embed unless Settings > Maps and weather says the Google key has the Embed API enabled.

**Where to find it:** Visual editor > Map element > Settings; visual editor top bar > gear icon

<a id="bld-095"></a>
#### BLD-098 · Task 15 34d2 Custom elements, product templates, configurator cart hand-off (1 Dec 2026)

_Date: 1 Dec 2026_

Built: (1) **Custom elements.** Settings > Custom elements (administrators only; the engine has no separate owner role) saves Name, HTML, CSS, JavaScript, Props (`key | label | type | default`) and Icon, with a risk notice that must be ticked before JavaScript is saved, JSON Export and Import. The page element `custom-element` (`customElementDefs.ts`, in the library, inert until one is saved) picks one, takes `name = value` lines, and runs in the same sandbox as Embed code (`allow-scripts`, no `allow-same-origin`): the page carries only a hash, and `/embed-frame/<hash>` re-reads the published page and composes the saved code, so a draft or unpublished page never serves the custom JavaScript. Consent is selectable (None for your own code, or marketing, analytics, preferences). (2) **Embed anything** was already in place: `embed-code` accepts a script src, inline script or form snippet with a consent category, and Settings > Front-end files and the consent settings (`headScriptCategory`, `bodyScriptCategory`, `GatedScript`) cover head and footer scripts with a category; no new code was needed. (3) **Product templates.** Settings > Product templates: a name, a condition (one product by id or slug, a category or a tag), a page that holds the layout, CSS (scoped by `scopeCustomCss`) and a sort order; the first enabled match replaces the product page's own blocks (published pages only). A template's scripts come from the Embed code and Custom element elements on its page, not a separate list. The list is a table, `eg_product_templates`, and costs one extra D1 read on the product page (the speed spec cap is now 11). (4) **Configurator cart hand-off.** Product configurator has Add the configured product to the cart and a Product. The button adds the product with each chosen option as a product add-on answer named by its group (`label:Case`), so the server prices it from the product's own drop-down add-on choices (new syntax `Armour = 15` in an add-on's Choices) and stores the accepted answers as the line's notes; the browser never sets the price. The option picture (a `/media` path or https address) is kept on the stored answer as `image`. (5) **3D try-on slot.** A custom element with Receive the product configurator choice reads `window.egSlot.selection` and `egSlot.onChange(fn)`; the configurator fires `eg-configurator-selection` and the frame forwards it by postMessage.

**Code:** `src/lib/customElement.ts`, `src/features/customElements/` (`store.ts`, `compose.ts`, `components/CustomElementsPanel.tsx`), `src/components/blocks/elements/CustomElementServer.tsx`, `EmbedCodeFrame.tsx` (category `necessary`, slot), `src/lib/embedCode.ts` (`findEmbedSnippet` resolver), `src/app/(embed)/embed-frame/[hash]/route.ts`, `src/app/(engage)/api/admin-custom-elements/route.ts`, `admin-product-templates/route.ts`, `src/features/productTemplates/` (`conditions.ts`, `resolve.ts`, `store.ts`, `load.ts`), `src/features/ecommerce/lib/addOns.ts` and `configuratorHandoff.ts`, `ThreeDClient.tsx`, `threeDDefs.ts`, migration `20270406_100000_custom_elements_product_templates`, 20 `customElement.*` and `productTemplate.*` UI string keys in all 13 dictionaries. Tests `tests/int/custom-elements-34d2.int.spec.ts`, `tests/int/configurator-cart-handoff.int.spec.ts`.

**Where to find it:** Admin > Settings > Custom elements; Admin > Settings > Product templates; visual editor > Elements > Custom element and Product configurator. Live check is in Task 47.

#### BLD-095 · Task 19 Scroll-linked motion and page loading screen (29 Nov 2026)

_Date: 29 Nov 2026_

Scroll-linked motion was already built as Scrolling effects in Task 12 (see BLD-091: `scrollY`, `scrollX`, `scrollRotate`, `scrollScale`, `scrollOpacity`, `scrollBlur`, `scrollStart`, `scrollEnd`, per-device off, class `be-fx-scroll` in `effects.css`, CSS `animation-timeline: view()` only, so no effect in browsers without it, and none under reduced motion). The one-effect `scrollFx` design in the old Task 19 text is replaced by that built version, and the Firefox question is closed: no effect there, page stays normal, no script fallback.

New in this task (19z): the Preloader is now also a site-wide page effect. Settings > General > Effects has "Loading screen until the page has loaded" and "Loading screen style" (Ring, Dots, Bars, Pulse, Orbit, Wave, Square, Spark spinners). It shows a full-screen cover that fades out after load, is skipped for search engines and for visitors who ask for less motion, and needs no element on the page. The Preloader element stays for per-page use. Off by default.

**Code:** `src/components/site/siteEffectsConfig.ts` (`preloader`, `PRELOADER_SPINNERS`), `SiteEffects.tsx` (renders `PreloaderElement`), `src/globals/SiteSettings.ts`, `src/cms/db/globals/siteSettings.ts`, migration `20270326_100000_page_preloader` (`page_effects_preloader`, `page_effects_preloader_spinner`), baseline regenerated, tests in `tests/int/site-effects.int.spec.ts`.

**Where to find it:** Admin > Settings > General > Effects. Live check is in Task 47.

<a id="bld-100"></a>
#### BLD-100 · Task 46 examples built from core elements (built 2 Dec 2026)

_Date: 2 Dec 2026 · Original group: Task 46_

Matt (23 Nov): stop adding elements. Anything that is not a core element belongs in `engage-templates`, not in Engage. This task builds ready-made examples (pricing comparison, schedule, leaderboard, and others such as team, FAQ, feature grid, testimonials) by combining the existing core elements (Chart, Table, Card, Heading, Accordion, Counter and the like) on a page, saved as templates or examples. No new element types. Done when: each example inserts from the Examples picker, renders on a phone and on desktop in light and dark, and uses only core elements. Code: the Examples picker and `engage-templates`. **Built 2 Dec 2026:** eight new examples in `libraryExamplePresets.ts` (pricing comparison, schedule, leaderboard, team, FAQ, feature grid, testimonials, stats row), core elements only, with a test that every element type exists. Examples still to add only if Matt asks.

**Where to find it:** visual editor Examples picker; live check in Task 47

<a id="bld-101"></a>
#### BLD-101 · Task 62 visual builder usability review (built 19 to 21 Dec 2026; leftovers closed in BLD-103)

_Date: 21 Dec 2026 · Original group: Task 62_

Deep review of the whole platform with the visual builder first, for function and ease of use. Nothing was changed. Sources: a live check on gracengatsby.com in Matt's signed-in Mac Chrome (1408 px wide window, nothing saved; one accidental hide was undone before any save), the code on main at `d06d8ad`, and Google's Modern Web Guidance (`developer.chrome.com/docs/modern-web-guidance`: HTML, accessibility, forms, performance, user experience, dialog, toolbar, tabs, drag and drop guides). Severity: High (wrong result or lost work), Medium (confusing or slow), Low (polish). Overlaps Task 3 (manual admin review); items found here can be ticked off there too.

- 62a (High) "Save draft" in the builder is not a draft for pages, posts and other collections with drafts. The builder PATCHes `/api/<collection>/<id>` with no `?draft=true` (`src/views/VisualEditor.tsx`, save code near the `apiUrl` PATCH), so on a published page the edit is written to the live row and `publishAfterChange` purges the public cache: visitors see it at once. The page edit screen's "Save draft" (`src/admin/views/useDocumentSave.ts`) does send `?draft=true`, so the same button means two things. The builder also loads the live row, not the latest draft, so a draft saved on the edit screen does not show in the builder. Found in code, not tried live (it would change a live page). Recommend: builder Save draft sends `?draft=true` with `_status: 'draft'`, loads with `?draft=true`, and the top bar says "Published, with unpublished changes" when the latest version is ahead of the live one. If saving straight to live is wanted, rename the button "Save" and say "Changes go live now". Done: Builder saves pages, posts and products as drafts (`?draft=true`); the live page changes only on Publish. Title shows "unpublished changes", Preview opens the signed draft link.
- 62b (High) The editor jumps while you work. Seen live: the "Live editing restarted" banner pushed the whole editor 38 px down, and the next click landed on the Navigator "Hide on all devices" button and hid the section (Undo fixed it). The "Unsaved changes" chip pushes the language, Undo and device buttons sideways, and "Build with AI" appears only when the page is selected, which moves the panel tabs. Recommend: banners as an overlay or a reserved strip that never moves content (Modern Web Guidance: persistent toasts with `popover="manual"`; avoid layout shift), a fixed slot for the save chip, and "Build with AI" kept in one place. Done: Notices float at the bottom centre; the save chip has a fixed slot; nothing pushes the editor. Follow-up: the title area has a fixed width so "unpublished changes" no longer slides the tools.
- 62c (High) Live editing gives false alarms. "Live editing restarted. Save your work, then reload" showed with nobody else editing and no edits made. The co-editing room lives only in Durable Object memory (`src/features/coEditing/CoEditRoom.ts`); when Cloudflare evicts it the epoch changes and every editor is told to reload. "Also editing: matthewpeterman92@gmail.com" also showed Matt's own account (the page edit screen he came from had joined the room with its own client id), as an email, not a name. Recommend: rejoin silently when nothing is unsaved and nobody else is in the room, warn only when someone else pushed edits, show your own other tabs as "You (another tab)" or not at all, and show display names. Done: Reload notice only when someone else is in the room; your own account no longer shows in "Also editing"; names use the display name.
- 62d (Medium) Each open editor polls `/api/admin-co-edit` every 2.5 seconds (`POLL_MS` in `useCoEditing.ts`), even when the tab is hidden or the editor is alone: about 1,440 Worker and Durable Object requests per hour per open tab (the Free plan allows 100,000 Worker requests a day). Recommend: pause while `document.visibilityState` is hidden, poll every 15 to 30 seconds when alone, 2.5 seconds only while someone else is in the room (Modern Web Guidance: efficient background processing). Done: Polls every 2.5 s with others, 8 s alone, 30 s in a hidden tab, and once on return.
- 62e (Medium) Hide or show on all devices is one click on a small eye icon in each Navigator row, right next to the name, with no message after it. Recommend: move it into a row menu, or show a toast "Section hidden on all devices. Undo". Done: Hiding or showing now shows a notice with Undo.
- 62f (Medium) The Navigator and the canvas show different levels. The Navigator shows Section > Heading (a single column is left out) while the canvas and breadcrumb show Section > Column 1 > Heading. Recommend: the same levels in both, or a "1 column" note on the section row. Done: a section with one column shows "1 column" on its Navigator row.
- 62g (Low) Escape closes the editor menu and also clears the selected element. Recommend: Escape closes only the top layer (menu, then dialog, then selection). Done: Escape closes the menu only.
- 62h (Medium) The Design tab has the same order for every element, with Background open first. For a heading, Typography is what people need; Shape dividers are offered on a heading. Recommend: order and default-open group per element type (text elements open Typography, sections open Background and Layout, images open Size), and hide groups that do nothing for that element (dividers only on sections). Done: Text elements open Typography first; dividers only on sections.
- 62i (Medium) Three overlapping groups at the bottom of Design: "Advanced", "Visibility rules" and "Visibility & advanced" (`src/views/visualEditor/DesignPanel.tsx`), plus a "Hover & focus" group and a Normal/Hover switch inside Background. Recommend: one "Visibility" group (devices, rules, schedule) and one "Advanced" group (anchor, classes, custom CSS, interactions); one hover place. Done: one "Visibility" group (hide on this device, then the rules) and an "Advanced" group (anchor, extra classes, style classes); Transform & filters and Interactions keep their own groups. Then: hover background, border, radius and shadow now live only in the Background and Border Hover tabs; Hover & focus keeps text colour, transform, opacity, blend, stroke, text shadow and transition, with a note pointing to the other two.
- 62j (Medium) The Lock select sits at the top of every element's Settings for admins, above the content fields. Most edits never need it. Recommend: a lock icon in the panel header, or move it into Advanced. Done: Lock controls folded into a "Lock: ..." disclosure.
- 62k (Low) "Effect" is a select in the Content tab and "Effects" is a group in Design: two places for effects. Recommend: one place, Design > Effects. Done: Renamed "Text effect", help points to Design > Effects.
- 62l (Low) The "{ }" buttons beside Text and Link have no visible label (they insert dynamic data). Recommend: label them "Insert data" or show the label on hover and focus. Done: Button reads "{ } Insert data".
- 62m (Low) "Copy desktop to tablet" and "Copy desktop to mobile" buttons and the breakpoint note sit at the top of Design even while editing desktop; the note touches the left panel edge (no padding). Normal and Hover look like plain text, not a switch. Recommend: show the copy tools only in tablet and mobile preview (or in a small menu), fix the padding, style Normal/Hover as a segmented switch. Done: Copy tools and note only off desktop; Normal/Hover is a segmented switch.
- 62n (Medium) The Blocks tab lists Recently used, Forms, Shop and Examples before Layout and the basic elements. Shop shows twice (pinned group and category), Forms has no entry in the category select, and "Basic (1)" holds one element while Heading sits in Text. Recommend: Layout, Basic (heading, text, image, button, spacer, divider), Media, Forms, Shop and the rest; drop the second Shop; keep examples only in the Examples tab. Done: Order: Layout, Text, Media, Interactive (Form first), Marketing, Shop, Site, Dynamic; ready-made groups after.
- 62o (Medium) The Examples tab shows 4 scope tabs, 5 selects, a checkbox and a category select (638 examples) before the first card. Thumbnails are grey wireframes that look alike and are cut off on the left. Recommend: one search box with a "Filters" disclosure (`<details>`, Modern Web Guidance: content-first noise reduction), rendered previews or at least uncropped wider cards, industry and style as chips on the card. Done: Search and category first; the rest under "More filters"; thumbnails uncropped.
- 62p (Low) Two back-looking controls side by side: the "Back" link and "«" (which collapses the panel). Recommend: a sidebar icon for collapse, placed on the panel edge. Done: Collapse uses a panel icon.
- 62q (Low) A gear icon opens the editor menu (Preview page, Clear cache, Keyboard shortcuts, Import / Export, Save as example); a gear reads as settings. Recommend: a "More" (three dots) button; move Clear cache to System tools. Done: Three-dots "More" button. Clear cache kept in the menu (no replacement place yet).
- 62r (Low) The language select is cut off ("English (Austral...") at 1408 px. Recommend: short labels (EN-AU) with the full name in the list. Done: the closed control shows the code (EN-AU) with a chevron; the list keeps full names.
- 62s (Medium) Small targets: canvas element toolbar buttons are 22 x 22 px, the panel close button 11 x 21 px, breadcrumb items 22 px high. Modern Web Guidance and WCAG 2.5.8 ask for at least 24 x 24, and 44 x 44 on touch (`pointer: coarse`). Recommend: 24 px minimum, 44 px on touch. Done: Toolbar, column and breadcrumb targets at least 24 px, 44 px on touch.
- 62t (Medium) Native browser pop-ups: about 49 `confirm()`, 3 `alert()` and 7 `prompt()` calls across the admin and builder (leave without saving, overwrite another person's save, new and rename media folder, copy media address, agent access limits). They block the page, cannot be styled or translated, and "leave without saving" offers only Leave or Cancel. No native `<dialog>` or `popover` is used today (19 hand-made `role="dialog"` panels). Recommend: one shared confirm and prompt built on `<dialog>` with `showModal()` (focus returns to the trigger, Escape closes), with a "Save and leave" choice; move menus and tooltips to `popover`. Done: shared in-app `<dialog>` (`src/admin/components/AppDialog.tsx`) replaces confirm, alert and prompt in 39 admin screens; leaving the builder offers Save and leave, Leave without saving or Stay. Four customer-facing screens (account, organisation, subscription, passkeys) keep the browser pop-up.
- 62u (Medium) About 200 English strings in the builder skip translation (about 45 in `DesignPanel.tsx` alone), for example "Copy desktop to tablet", "Overrides", "Clear overrides for this device", "Hide on desktop", "Column 1", "Also editing", "Live editing restarted", "You have unsaved changes. Leave without saving?". Hebrew, French and Italian admins see English. Recommend: move them to i18n keys and add a lint check for literal JSX text under `src/views/visualEditor`. Done (batch 9): 398 builder strings moved to `ve.lit.*` keys and translated in all 33 languages. Follow-up: module-level English constants (WEEKDAYS, DEVICE_LABEL, TYPE_LABELS, OPERATORS, option arrays) still skip translation; the lint check is not added yet.
- 62v (Low) Emoji are used as icons (tabs "⚙ Settings", "📄 Navigator", "🕒 History", "✨ Build with AI", and the Navigator eye, pencil and link buttons). They look different on each system and are read out oddly by screen readers. Recommend: one SVG icon set, hidden from screen readers next to a text label. Done: one SVG set (`src/views/visualEditor/icons.tsx`) for the dock tabs, Navigator eye, rename and anchor buttons, and lock marks. The old eye was also cut to a wrong character.
- 62w (Low) Dragging works by mouse or touch only: `CanvasFrame.tsx` uses only dnd-kit's `PointerSensor`, with its default English announcements. Move up and down buttons exist (good). Recommend: add the keyboard sensor with translated announcements, and list the move shortcuts in Keyboard shortcuts (Modern Web Guidance: never make drag the only way). Done (checked): Move up and Move down buttons and the arrow-key move shortcuts already give a full keyboard path. A dnd-kit keyboard sensor was not added: it would take over Space and Enter on the drag handle.
- 62x (Low, measure first) On long pages every edit runs a full-tree co-editing diff (`diffBlocks`) and re-renders the canvas. Recommend: measure typing delay (INP) on a long page; if over 200 ms, diff only the edited block and yield with `scheduler.yield()`. Measured (19 Dec): `diffBlocks` on a synthetic page takes 1 ms at 240 blocks, 2 ms at 720 and 4 ms at 1,440 (one edit, one op), far under the 200 ms budget, so no change. Canvas re-render delay still to confirm live (live-checks Batch 10).
- 62y (Low) Set a Baseline target for future work, for example "Baseline widely available", in `docs/agent-reference.md`, so new screens use `<dialog>`, `popover`, `:has()` and container queries instead of hand-made versions. The Modern Web Guidance install (`npx modern-web-guidance@latest install`) was not run here; the rules came from the published guides. Done: Target written in `docs/agent-reference.md` section 5.
- 62zb (Low) The dashboard greets "Good evening, matthewpeterman92" (the email name) while the sidebar says "Matt". It also shows "17 active sessions right now" on a one-admin site. Recommend: the display name everywhere; check that ended sessions are cleared and link the number to the sessions list. Done: Greeting uses the display name; sessions line says "signed-in sessions that have not expired yet".
- 62zm (two-tab live check) Live edits inside sections never reached the other editor: element ids were random per session (and not saved), so the other editor could not find the element. Done: ids come from the element's place under its saved section (`withLoadedIds` in `treeOps.ts`), the same in every session. Limit: after one person saves new elements, others should reload before editing those new elements.
- 62zq (live check 3) The Navigator's hidden and locked badges used cut emoji (a wrong glyph showed). Done: SVG icons with labels. A remote undo that puts the page back to its saved state no longer leaves "Unsaved changes" in the other tab.
- 62zr (live check 3) Builder element tiles still use emoji icons (Section, Divider, Timeline). Recommend: SVG set to match the dock and Navigator. Done: `elementIcons.tsx` SVG set for library tiles, quick insert and the field panel header; unmatched elements fall back to a category icon.
- 62zs (live check 4) A selected section was hard to see. Done: a thick bright green dashed frame drawn as an overlay (`ve-node--section`). A selected section's panel now starts with a purple "Edit this section with AI" button and a "Save section" button (tooltip: reuse on other pages; popup asks for a name and saves a reusable section that shows under Blocks).
- 62zt (live check 4) Examples tab did not use the live library's pictures, dark pictures or its filters. Done: `catalog.json` from engage-examples adds dark pictures, effects and descriptions; the built-in sketches only show when the library is empty; pills for Sections, Pages, Full websites, Loops, Popups and My examples; Sort, Animated only and Effects like the demo page; the colour filter is replaced by Light and Dark chips taken from the site's theme (one chip for a black or white only site, both when the theme has both). Not copied: the demo's "Preview as" industry text swap (needs the demo's live renderer).
- 62zu (live check 5) Builder polish. Done: the "+" add button sat on the left (its tooltip wrapper had no width), now centred; hover frame bright blue and selected frame bright green on sections, columns and elements, bright red when the block itself is blue or green; Light and Dark chips show a green border and tick when active; Save popups say they save for reuse on other pages; Width has "Fit to content (sit side by side)" and new text boxes use it; examples now land one after another in pick order, library examples list before the site's own, and form blocks in examples get a real form.
- 62zv (live check 6) Full websites from examples. Done: the 30 whole-site examples in the engage-examples repo now list as "Full websites" in the Templates hub Library tab; "View pages and build website" shows every page as a wireframe, lets you pick one of the 8 colour schemes, and builds draft pages (placeholder text, pictures copied to the media library) and optionally writes the scheme into Theme styles. A link to it sits on the Theme styles page. Limits: only exact Shine Light colours are swapped; header and footer are not created.
- 62zw (live check 7) Builder round 3. Done: selection frames thinner (hover 1px blue, selected 2px green); headings, buttons, icons and badges start as wide as their content like text boxes; admins can remove a person from a page (kept out 10 minutes) and set an idle timeout (5/15/30/60 minutes) from the gear next to the editor badges, removed windows can no longer save; examples now follow the site theme on insert (their Shine Light colours become the site's theme colours) and the whole-website build no longer recolours pages, the chosen scheme only changes the theme; building a website also adds the library's header and footer as site templates (switched on only if the site has none); Theme styles shows an "or" and an "Insert from one of our examples" button under Start from. Limit: a removed person can still save through the plain form editor until the edit lock covers it.
- 62zx (live check 8) Live-tested the website build on gracengatsby (5 draft pages, pages use theme colours, header and footer made; the two new templates were then switched off). Done: whole websites no longer show in the builder's Examples list; every list row (pages, blog overview and other templates, and all collections the builder opens) has an "Edit in visual editor" action; the Pages tree now loads as the signed-in person, so draft pages show (before it only listed published pages), and each row has Edit and Visual editor links.
- 62zy (live check 9) Builder round 5. Done: "My examples" is now "Saved"; clicking the grey area around the page lets go of the selection; library examples can be dragged onto the page (fetched when dropped); dragging the handle between two columns now shows the change live (the gap-adjusted width variable was not updated); the canvas chrome (section and column padding, column border) no longer adds height or width, so the editor is the size of the live page (dashed boxes are now outlines); blocks set to Fit to content now really sit side by side inside a column (the column flows in a wrapping row, live page and editor).
- 62zz (live check 10) Builder round 6. Done: new elements default to Fit to content (full-width kinds like divider, form, gallery excepted); named menus (Templates > Header and footer > Menus tab) and a Menu element picker; Site logo and Menu show the real logo and links in the editor so section heights match the preview; the + insert button sits above the grey resize handles; extra logos in Theme styles with a Site logo picker. Known: MenusEditor and LogosPanel use English text only. To check live: page 13 section heights versus preview.
- 62zza (live check 10 follow-up) Editor height: insert slots inside flowing columns no longer add the column gap, so sections match the preview height. To check live: page 13 section 2 height (was 282, preview 234).
- 62zzb (live check 10 follow-up 2) Menus page. Done: Templates tab is now "Menus" only (no header/footer there); WordPress style editor with menu picker, create menu, searchable page list, custom link, anchor link, tree with expand, move, indent, remove, optional icon per item; icon and anchor render in the Menu element. Header and footer settings moved back to /admin/header-footer (listed in Settings hub and Getting started). To check live: build a menu with an anchor and an icon, pick it in a Menu element. Known: Menus screen text is English only.
- 62zzc (live check 10 follow-up 3) Menus drag. Done: drag items by the handle to reorder, sideways to change level (menuTree.ts, tested); Add to menu is a primary button and a draggable chip for pages, custom link and anchor. Open: decision on whether /admin/header-footer can go (needs replacements for announcement bar, socials, layout switches). To check live: drag an item and a chip.
- 62zzd (live check 10 follow-up 4) No built-in header or footer. Done: new elements Announcement bar, Header behaviour (sticky, transparent at top, shadow, shrink, hide on scroll down), Copyright line, Built with Engage; one-time conversion (chromeSeed.ts, flag chrome_converted) turns old Header/Footer settings into the named menu main-menu, footer-N menus and enabled Header/Footer templates (only when the site has none enabled); layout draws only templates; /admin/header-footer, Header.tsx and Footer.tsx removed; header/footer globals redirect to Templates. Kept: header and footer globals still hold the old data (settings export, conversion source). To check live: header and footer render from the new templates, sticky works, Header behaviour transparent mode. Known: old look (colours) is not copied, style the new templates in the visual editor.
- 62zzb (Medium) Locking in the visual builder (Matt, 21 Dec 2026): a new lock level "Only saved sections can be added" (page or section; everything inside stays editable, only saved sections can be added) and, under "Structure fixed, text editable", Delete (key, menu, Navigator multi-select) hides the element on every device instead of removing it, so people who can only edit text or images can still drop what they do not need. Server check `src/features/roles/locks.ts` allows the hide flags and refuses everything else; spec `tests/int/lock-saved-hide.int.spec.ts`. Done: PR 1022. Live check is in `docs/live-checks.md` section 39.

**Where to find it:** the visual editor (Edit in visual editor on any page); menus at `/admin/menus`; live checks in `live-checks.md`

<a id="cat-adm"></a>
### ADM: Admin and settings

<a id="adm-001"></a>
#### ADM-001 · Task 2c (27 Oct)

_Date: 27 Oct 2026_

**Task 2c (27 Oct):** collections under their menu groups (for example /admin/content/pages, /admin/shop/orders); old /admin/collections links 308-redirect. PRs #29, #30.

**Where to find it:** Admin sidebar menu groups, e.g. /admin/content/pages and /admin/shop/orders (old /admin/collections links redirect)

<a id="adm-002"></a>
#### ADM-002 · Accessibility and admin text

_Date: 31 Oct 2026 (inferred from neighbouring entries)_

**Accessibility and admin text:** #181 (above); #134 admin text in all dictionaries.

**Where to find it:** /admin/translations (admin text in every dictionary; accessibility fixes across admin screens)

<a id="adm-003"></a>
#### ADM-003 · Task 16 and 3 polish (#180)

_Date: 31 Oct 2026 (inferred from neighbouring entries)_

**Task 16 and 3 polish (#180):** README deploy checklist; blog wizard placeholder. Live check in Task 6.

**Where to find it:** /admin/content/posts > Write with AI (blog wizard placeholder); README deploy checklist is docs only

<a id="adm-004"></a>
#### ADM-004 · Task 5 tables and charts, slice 2 (PRs #173 and #174, 31 Oct)

_Date: 31 Oct 2026_

**Task 5 tables and charts, slice 2 (PRs #173 and #174, 31 Oct):** Export CSV on generic lists (visible columns, every filtered row, up to 5000); one sortable admin table (`SortableTable`) on five admin screens; one shared admin bar chart (`AdminBarChart`) with the shop revenue chart on it; lightweight table structure spec. Decisions taken: no new bulk actions; products and redirects keep their own export.

**Where to find it:** Export CSV in list toolbars (e.g. /admin/content/pages); sortable tables and shared bar chart on list screens such as /admin/shop-reports

<a id="adm-005"></a>
#### ADM-005 · Task 5 tables and charts, slice 1 (PR #171, 31 Oct)

_Date: 31 Oct 2026_

**Task 5 tables and charts, slice 1 (PR #171, 31 Oct):** shop revenue chart value axis with grid; audit and PageSpeed empty and error text translated (12 dictionaries). #172 empty-state text on the review queue, API keys, email testing screens.

**Where to find it:** /admin/shop-reports (shop revenue chart value axis and grid)

<a id="adm-006"></a>
#### ADM-006 · Task 4 tables and charts (PR #188, 1 Nov)

_Date: 1 Nov 2026_

**Task 4 tables and charts (PR #188, 1 Nov):** consent acceptance chart and PageSpeed trend moved onto the shared admin charts (`AdminBarChart` with a new `axisMax`; new `AdminLineChart`), both with axis text. Dashboard 30-day trend for orders and form submissions, shown only while the Shop or Forms feature is on. CSV export shows an exporting state and says when the 5000-row cap truncates (cap unchanged). axe-core 4.14.0 added; `tests/int/admin-lists-axe.int.spec.ts` runs WCAG 2.0 A and AA on ten admin lists and found one real fault (rows-per-page select had no name; fixed). Decisions: the data-views `ChartSvg` stays on its own renderer (public embeds; it draws pie and scatter, which the shared bar chart cannot, and it already prints axis text); the Ads report has no chart (a by-day table only), so nothing to move. Ten lists = pages, posts, products, orders, forms, form submissions, events, RSVPs, redirects, coupons. New text in all 12 dictionaries. Live checks in Task 6.

**Where to find it:** /admin (Last 30 days orders and form submissions trend); /cookie-consent (consent chart); page edit > PageSpeed card (trend chart)

<a id="adm-007"></a>
#### ADM-007 · Task 9b settings UX (PR #196, 1 Nov)

_Date: 1 Nov 2026_

**Task 9b settings UX (PR #196, 1 Nov):** hub at /settings ("All settings" in nav) lists the nine settings pages, Theming, Roles, Interface languages, Translations, Cookie consent, Ads settings, Shop switches and the other settings screens, with search over every visible setting (label and help text) that links to its page and section. Decided: no global moved (the hub lists them). Reset this section per section: confirm, then the config defaults go into the form; nothing is saved until Save; fields with no default and secret-looking names are never reset. "Last changed by X on DATE" on each settings page (admins only) from the audit log; every global save now writes a settings.update row. English help text for every settings field that lacked it, in settingsDescriptions.ts (SETTINGS_FIELD_HELP); other languages come from the normal translation flow. The hub, search, reset and last-changed text is English only for now, outside the 12 dictionaries. Live checks in Task 6.

**Where to find it:** /admin/settings (hub with search over every setting; Reset this section and Last changed by on each settings page)

<a id="adm-008"></a>
#### ADM-008 · Task 9a settings safety (PR #197)

_Date: 1 Nov 2026 (inferred from neighbouring entries)_

**Task 9a settings safety (PR #197):** every form-based global save sends the version it loaded and is refused with 409 and a "reload the page" message when the global changed in another tab or by another admin (shared in `useDocumentSave`). Custom CSP is merged into the default policy, not a replacement, and is validated on save (unknown directive or bad source gets a field error); a directive whose only source is 'none' still replaces the default for that directive. Admin URL, two-factor rules, admin passwordless and passkey access and the domain list email every admin the old and new values, who and when; decided: no second-admin confirm (single-admin sites would lock out), the audit row comes from the settings audit hook (9b). Integrations gets Check ID format (offline), Check AI keys and Check Cloudflare zone (read-only). Live checks in Task 6.

**Where to find it:** Any /admin/settings/<tab> save (409 on version clash); /admin/security/csp (custom CSP merge and validation); /admin/settings/site > Integrations (Check buttons)

<a id="adm-009"></a>
#### ADM-009 · Task 9c settings checks (PR #198, 1 Nov)

_Date: 1 Nov 2026_

**Task 9c settings checks (PR #198, 1 Nov):** Integrations has Check Maps key (shape only: a website-restricted key is never called from the server), Check PageSpeed key (one call with no page address, so no test runs), Check reCAPTCHA keys (site key shape; secret key by siteverify with a made-up token) and Check code format for the Search Console verification code (offline). Tracking connections and Google connection send the versions they loaded (`X-Expected-Versions`); every write route refuses with 409 and the Settings sentence when tracking-connections, google-connection or integrations moved on, before revoking or writing. Decided: Stripe and shipping carriers were already checked on Payments and Shipping (Task 8) and are unchanged; carriers without a live API (StarTrack, Couriers Please, Shippit) are labelled "Keys only" and only their keys are checked; Clarity, Meta and TikTok IDs stay format checks (Meta and TikTok sign-in is their connect check). Known limit: the version a screen keeps comes from a read just after its write, so a change in another tab within the same few milliseconds is not caught. Live checks in Task 6.

**Where to find it:** /admin/settings/site > Integrations: Check Maps key, Check PageSpeed key, Check reCAPTCHA keys, Check code format for Search Console

<a id="adm-010"></a>
#### ADM-010 · Task 11 operations (PR #199, 1 Nov)

_Date: 1 Nov 2026_

**Task 11 operations (PR #199, 1 Nov):** error spike alert (admin email when 10 or more new errors are first seen in 15 minutes, at most one an hour; threshold and on/off in Speed settings > Error alerts; cron job `error-alert`). Restore round-trip spec now covers the approval-workflows tables (the backup table list is discovered from sqlite_master, so none is hand-kept). Privacy export adds store credit, its movements, carts and product reviews (no cart secret); erase deletes carts and clears the reviewer name and email on reviews; account menu links to `/account/privacy`. Dashboard notice "Review your privacy policy and cookie notice" (dismissed per browser; hides once the linked policy page is edited after creation). CI: 7 excluded specs now run; the rest keep a reason in `ci.yml`. Migration `20270201_100000_error_alert_settings`. Decisions: (1) gate is merges to main only with green CI; deploy path and `scripts/build.mjs` unchanged; `test` as a required status check is a Task 6 step. (2) Alert goes by email to all admins, counting new error-log entries (first seen), not repeats of an old error. (3) Restore: round trip in CI; a live drill on a copy is a monthly Task 6 step. (4) Privacy: form entries and booking entries are kept on erase and stay access-controlled (staff with permission only); payment transactions untouched; store credit kept with the accounting records; overdue requests are shown in the list only; emails English only. (5) The site admin owns the policy and cookie text; the dashboard notice reminds them. Task numbers are not renumbered yet (Task 12 onward keep their numbers).

**Where to find it:** /admin/settings/speed > Error alerts (threshold, on or off); /account/privacy (account menu, privacy export and erase); dashboard notice on /admin

<a id="adm-011"></a>
#### ADM-011 · Task 1 multisite (PR #203, 1 Nov)

_Date: 1 Nov 2026_

**Task 1 multisite (PR #203, 1 Nov):** admin site switcher in the sidebar (shown with two or more sites; per-person choice in preferences, checked on the server; only sites the account may use; All sites only for an account with no domain limit; default is the primary site). Admin lists for pages, posts and products show the chosen site plus shared content; new content takes the chosen site when "Available on domains" is empty. Connect domain on Settings > Domains attaches a domain to the Worker through the Workers custom-domains API when account ID, Worker name, zone and token are saved in Integrations > Cloudflare; otherwise the manual steps stay. Menu links to a page scoped only to another domain output its absolute address. Migration `20270220_100000_cloudflare_worker_domains` (two columns). Migration `20270220_110000_domain_scoped_content`: one-time rewrite of older scope lists (replaces the manual re-save), unique index on (scope, slug) for posts and products, duplicate slugs get `-<id>`. Already in place, checked in code: Sites screen with per-domain name, language, primary, status and overrides (Settings > Domains), lockdown by Allowed domains, uiStrings for the picker and DNS checklist (13 dictionaries), page hreflang across domains, admin noindex (meta, X-Robots-Tag, robots.txt with the custom admin path). Decisions: switcher sits in the sidebar (the admin has no top bar); Connect domain uses the zone set in Integrations, so a domain in another zone needs its own zone (not built); other dictionaries use English for the new switcher and Connect domain strings until translated. Permanent: none. Left: Products mirror in the ecommerce plugin (vendor code). Matt's live checks in Task 6.

**Where to find it:** Admin sidebar site switcher (two or more sites); /admin/settings/domains > Connect domain; Integrations > Cloudflare on /admin/settings/site

<a id="adm-012"></a>
#### ADM-012 · Known limits: specs, schema, small leftovers (PR #204, 1 Nov)

_Date: 1 Nov 2026_

**Known limits: specs, schema, small leftovers (PR #204, 1 Nov):** version-delete-real-engine and schedule-publish-due build their own D1 and are back in CI, with AdminNavClient, nav-structure and heading-effects (stale expectations fixed, `server-only` alias in vitest); `scripts/checkDevD1.mts` rebuilds a local D1 stub (runs before `test:int`); migration 20270224_100000_block_form_id adds `form_id` to the twelve Form block tables (fixes "no such column"), rels legacy names media_id/faqs_id in the shadow schema, KNOWN_UNMIGRATED empty; getting-started ticks now save (the list-prefs sanitiser dropped them); blog and events listings emit an ItemList; two unused CSS rules removed; README cron line. Permanent: none in this area. Left: cookie-consent spec (still excluded), shop listing stays a plain CollectionPage.

**Where to find it:** No UI (backend only): tests/int specs and CI config; getting-started ticks on the /admin dashboard

<a id="adm-013"></a>
#### ADM-013 · Known limits: editing, approval and roles, custom fields, admin, locks (PR #206, 1 Nov)

_Date: 1 Nov 2026_

**Known limits: editing, approval and roles, custom fields, admin, locks (PR #206, 1 Nov):** 18 fixed: non-publisher saves of a published page become drafts; text-only editing keeps element styling props; every publish purges the page cache; approval hash matches form and database values; custom role matrices reach the publish guards; approval writes are claimed with a conditional update; one person may approve two steps by workflow setting (off by default); edits that reset a review write a history row; a workflow change offers to move documents in review; post tags match tag rules; shared field names warn; picture and file fields checked on the server; card state saved per card and merged; a failed save opens its card; old RSVP and submission lists redirect to their tabs; old collapse rows deleted; SEO settings clear the rules cache; template locks copy to pages made from a template. Checked, no change: backup covers approval tables; template parts are lockable through site templates. Moved to Task 1: options page location rules. Permanent: RSVP rights, Openverse host list, per-isolate rules cache up to 60 s.

**Where to find it:** No UI (backend only): approval, publish guard and page cache fixes in src/features/approval; workflow settings at /admin/roles > Approval workflows

<a id="adm-014"></a>
#### ADM-014 · 8 Nov Task 5 fresh-install questionnaire (PR #226, 8 Nov)

_Date: 8 Nov 2026_

**8 Nov Task 5 fresh-install questionnaire (PR #226, 8 Nov):** dashboard dialog for admins, suggestions only turn sections on, summary before applying; migration `20270311_100000_setup_questionnaire` (existing installs marked skipped), baseline regenerated, fresh-install specs extended; translated.

**Where to find it:** /admin dashboard: setup questionnaire dialog (admins only; suggestions only turn sections on)

<a id="adm-015"></a>
#### ADM-015 · 8 Nov Task 4 admin walkthrough (PR #226, 8 Nov)

_Date: 8 Nov 2026_

**8 Nov Task 4 admin walkthrough (PR #226, 8 Nov):** once per user account (`eg_preferences` key `admin-tour`), Help button in the sidebar replays it, focus trap, 12 languages.

**Where to find it:** Admin sidebar > Help button (replays the admin walkthrough; shown once per account automatically)

<a id="adm-016"></a>
#### ADM-016 · repo renamed to `asticore/engage` (closed Task 21). Repo-slug links updated (README Deploy

_Date: 9 Nov 2026_

9 Nov 2026: repo renamed to `asticore/engage` (closed Task 21). Repo-slug links updated (README Deploy button, Stripe appInfo URL, template library guide URL, docs). Worker, D1, R2 names, localStorage cart key, export app id and gracengatsby.com left unchanged on purpose (renaming would break the live deploy and saved data).

**Where to find it:** No UI (docs/process only)

<a id="adm-017"></a>
#### ADM-017 · admin menu polish (Home label, no theme toggle or tooltips in the menu, name and photo in 

_Date: 9 Nov 2026_

9 Nov 2026: admin menu polish (Home label, no theme toggle or tooltips in the menu, name and photo in My preferences and the side menu, mobile menu slides in from the right with visible items). Better Auth: not used in this repo, so no equivalent was built.

**Where to find it:** Admin sidebar menu and /admin/settings/my-preferences (name and photo)

<a id="adm-018"></a>
#### ADM-018 · 9 Nov Task 17 feedback button for super admins (PR pending)

_Date: 9 Nov 2026_

**9 Nov Task 17 feedback button for super admins (PR pending):** sidebar Feedback button (admin role only, next to Help) opens the new issue page of asticore/engage in a new tab, pre-filled with portal version (package.json), admin page path and admin language; `src/admin/ui/FeedbackButton.tsx`, `feedbackUrl.ts`, strings in 13 languages, test `tests/int/feedback-url.int.spec.ts`. No tables, so no migration. Live click check goes into the live checklist (Task 20).

**Where to find it:** Admin sidebar > Feedback button (admin role only, next to Help); opens the project's new-issue page in a new tab

<a id="adm-019"></a>
#### ADM-019 · 9 Nov Task 17 feedback popup (follow-up)

_Date: 9 Nov 2026_

**9 Nov Task 17 feedback popup (follow-up):** the Feedback button now opens a modal (focus trapped, Esc/backdrop closes) with Report a bug / Request a feature; each opens the matching new issue page (`template=bug_report.md` + label `bug`, or `feature_request.md` + label `enhancement`) with version, admin page and language pre-filled. Issue templates now carry labels. New strings (feedback.title/bug/feature/hint/cancel) in 13 languages; test extended.

**Where to find it:** Admin sidebar > Feedback button > dialog with Report a bug and Request a feature

<a id="adm-020"></a>
#### ADM-020 · Task 18 activity log with clear (9 Nov, PR pending)

_Date: 9 Nov 2026_

**Task 18 activity log with clear (9 Nov, PR pending):** the audit log already held account-security events only; creates, edits, publishes, unpublishes and deletes on content, templates, forms, roles, shop settings records and similar collections (list in `ACTIVITY_LOGGED`, `src/localapi/registry.ts`; users log creates and deletes only; products hooked directly) now write to it, plus an `export` event on the activity, products, redirects and list CSV downloads. New screen `/security/activity` (`ActivityLogView`): filter by person (email or id; names link to that person's rows), event, collection and dates; CSV download; Clear panel (older than N days, one person, or all) that shows the count, needs the word CLEAR, and writes an `activity.cleared` record. Consent, privacy and clear records are never removed (`PROTECTED_AUDIT_ACTIONS`). Retention stays on the Security settings (`auditLog.retentionDays`, existing prune). Privacy erase now blanks email, address and browser on the customer's log rows. Spec `tests/int/activity-log.int.spec.ts`. No new table, so no migration.

**Where to find it:** /admin/security/activity (filters by person, event, collection and date; CSV download; Clear panel)

<a id="adm-021"></a>
#### ADM-021 · Task 7, 15 Nov 2026, PR pending

_Date: 15 Nov 2026_

Task 7, 15 Nov 2026, PR pending: Scheduled tasks screen has Next run, Run now, turn off and on per job (`JobControls`, `/api/admin-cron-job`, audit logged) and a 50 run history; one runner per job in `src/features/cron/jobs.ts`; state in `eg_cron_job_state` (migration `20270315_200000_cron_job_state`); the `schedules` heartbeat job cannot be turned off. Tests: `tests/int/cron-job-state.int.spec.ts`.

**Where to find it:** /admin/scheduled-tasks (Next run, Run now, on and off per job, 50-run history)

<a id="adm-022"></a>
#### ADM-022 · 32a Remove the Asticore SaaS button (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**32a Remove the Asticore SaaS button (built 16 Nov 2026).** The permanently disabled "Get suggestions from Asticore SaaS" button and its note are gone from the blog builder, with the two string keys in all thirteen dictionaries and the `.blog-ai__saas` style. Code: `BlogWizard.tsx`, `uiStrings/keys.ts`, dictionaries, `blog-builder.css`.

**Where to find it:** /admin/content/posts > Write with AI (Asticore SaaS suggestions button removed)

<a id="adm-023"></a>
#### ADM-023 · 21j Em dashes (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**21j Em dashes (built 16 Nov 2026).** All em dashes are gone from user-facing text: the select placeholder (now `Select`), the empty column hint, the divider icon, the empty option in custom fields (now `None`), and the translate banner in the English keys and all eleven dictionaries (a colon now), plus the Russian strings (a colon, or a comma where the sentence read better, for example in the renewal and event reminder emails). New `tests/int/no-em-dashes.int.spec.ts` fails if one appears in any `.ts` or `.tsx` file under `src` (the only exception is the page title separator pattern in `seo/resolve.ts`, which matches the character without showing it).

**Where to find it:** No UI (backend only): tests/int/no-em-dashes.int.spec.ts; em dashes removed from UI text across admin and emails

<a id="adm-024"></a>
#### ADM-024 · 17e Approval assigned to a named person (built 16 Nov 2026; reassign, due date and reminders still open)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**17e Approval assigned to a named person (built 16 Nov 2026; reassign, due date and reminders still open).** Settings, Roles, Approval workflows: each step can now name people as well as roles. Naming anyone means only they (and admins) can approve or send back that step; a tick box keeps the roles as a fallback. A workflow can also name a different approver for an author: that author's work is approved by the person named, at every step, whatever the step says, and nobody else (except admins) can approve it. A step may be named people only (no role). Saving checks the people exist and an author is not their own approver. The submit email and the next-step email go to the named people (and the roles too when the fallback is on), the waiting text and the refusal message name the person, and the history already records who approved. Per content type is the existing one active workflow per type. Code: `src/features/approval/{workflows,stateMachine,notify,handlers,workflowCollection,workflowForm}.ts`, `src/admin/views/{ApprovalWorkflowsPanel,RolesView,RolesViewClient}.tsx`, migration `20270316_200000_approval_named_approvers` (columns `approver_users`, `also_roles`, `author_routes`), `tests/int/approval-named-approvers.int.spec.ts`.

**Where to find it:** /admin/roles > Approval workflows > workflow step (named people and roles; author-specific approver)

<a id="adm-025"></a>
#### ADM-025 · 16g Bulk creation of pages, posts and products (built 16 Nov 2026)

_Date: 16 Nov 2026 · Original group: Built in the 15 to 32 run (16 Nov 2026), moved from remaining-work.md_

**16g Bulk creation of pages, posts and products (built 16 Nov 2026).** Settings, Bulk create: pick pages, posts or products, paste one title per line or a CSV (title, slug, parent, template; or upload a file), press Check the list for a table showing every row, its address and its problem (address already used or repeated in the list, parent or template not found, parents pointing at each other, duplicate product title), then Create makes drafts for every clean row, parents first, through the signed-in user's own access rules. Up to 200 rows per batch. The result report lists created, skipped and failed rows, with Undo this batch, which removes the drafts that are still unpublished and under a day old. One audit entry per batch (`bulk.created`, `bulk.undone`). No migration. Code: `src/features/bulkCreate/{plan,run}.ts`, `BulkCreatePanel.tsx`, `/api/admin-bulk-create`, `tests/int/bulk-create.int.spec.ts`.

**Where to find it:** /admin/bulk-create (Settings > Data and System > Bulk create): Check the list, Create, Undo this batch

<a id="adm-026"></a>
#### ADM-026 · 18j taskboard company scope (built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**18j taskboard company scope (built 17 Nov 2026).** A taskboard board can belong to a company and optionally one of its teams (`organization_id`, `team_id` on `eg_task_boards`, migration `20270319_100000_taskboard_org_scope`). Board settings show Company and Team pickers when Companies exist. `canAccessBoard` in `src/features/taskboard/logic.ts` follows the access helper for scoped boards (creator, company owners and admins, team members, or company members when no team); admins always open every board; unscoped boards keep the member-list rule. `src/app/(engage)/api/admin-taskboard/route.ts` loads the person's access. Test: `tests/int/taskboard.int.spec.ts`.

**Where to find it:** /admin/taskboard > board settings (Company and Team pickers, shown when Companies exist)

<a id="adm-027"></a>
#### ADM-027 · Task 14b leftovers (tag chips)

_Date: 17 Nov 2026 (inferred from neighbouring entries) · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

Task 14b leftovers (tag chips): coloured tag chips on each media tile (also in the media picker, same grid) and a Tags column in the list view; a Tags box on the file edit screen with a tick per tag that saves at once (`MediaTagsEdit`, GET `/api/admin-media-tags?media=ID`); all hidden when Media tags is off. New admin strings in all 13 dictionaries. Tests: `tests/int/media-tags.int.spec.ts` (chipsFor).

**Where to find it:** /admin/content/media (tag chips on tiles, Tags column in list view, Tags box on file edit); tags screen /admin/media-tags

<a id="adm-028"></a>
#### ADM-028 · Task 14c (S3-compatible backup target)

_Date: 17 Nov 2026 (inferred from neighbouring entries) · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

Task 14c (S3-compatible backup target): the S3 backup destination has an optional Endpoint field (`destination_s3_endpoint`, migration 20270318_110000, idempotent). Empty means Amazon S3; an https origin (Backblaze B2, Wasabi, MinIO, Spaces) is used path-style with the same signer; plain http is refused. WebDAV not built. Tests: `tests/int/backup-s3-endpoint.int.spec.ts`, fresh-install spec, baseline regenerated.

**Where to find it:** /admin/settings/data-system > Backups > Destination > Amazon S3 > Endpoint field

<a id="adm-029"></a>
#### ADM-029 · A person per section (12e leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**A person per section (12e leftover, built 17 Nov 2026).** No section field exists, so a section is derived (`src/features/approval/sections.ts`): for pages, the top-level page a page sits under (keyed by its id, the page itself when it has no parent); for posts, the first category (trimmed, lower case). Events, courses and products have none. A workflow has `sectionRoutes` (`{ "<section>": [user ids] }`, migration `20270318_220000_approval_section_routes`, `section_routes`); the editor shows "A different approver for a section" for Pages and Posts workflows (`loadSectionChoices` feeds the pickers: up to 200 top-level pages, distinct first categories of up to 1000 posts). Priority at a step: the author's route, then the section route, then the step's own named people or roles (`namedApprovers`). The review box, the step block message and the emails say "the approver named for this section". The section is worked out per request (not stored), so moving a page under another top-level page changes who approves it; admins and stand-ins work as before. Tests in `tests/int/approval-reassign.int.spec.ts`.

**Where to find it:** /admin/roles > Approval workflows > Pages or Posts workflow > A different approver for a section

<a id="adm-030"></a>
#### ADM-030 · Approver picker for non-staff people (12e leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Approver picker for non-staff people (12e leftover, built 17 Nov 2026).** The people lists on the Roles page (named approvers, per-author approvers, stand-ins) now include anyone with a custom role, not only built-in staff roles, and read users in pages of 500 up to 5000 instead of stopping at 500 (`approverCandidates` in `workflowForm.ts`, `RolesView.tsx`). Plain customers stay out. A named person still needs review permission to approve. Test in `tests/int/approval-reassign.int.spec.ts`.

**Where to find it:** /admin/roles > Approval workflows: named approver and per-author approver pickers (includes custom roles)

<a id="adm-031"></a>
#### ADM-031 · Reassigning a review and stand-ins (12e leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Reassigning a review and stand-ins (12e leftover, built 17 Nov 2026).** Reassign: on a document in review, an approver of the current step (or an admin) picks someone in the Review box and presses Hand over (`reassign` action in `src/features/approval/stateMachine.ts` and `handlers.ts`; GET returns `assignee`, `allowed.reassign` and `reviewerChoices`, names only). The person may then approve or send back that step besides the usual approvers, gets an email (`notifyReassigned`), and the queue row shows "handed to". It is stored inside the existing `reviewApprovals` JSON (no column on content tables) and cleared when the review moves to the next step, is sent back, withdrawn or restarted by an edit; a partial approval keeps it. Hand back to the usual approvers clears it. History row `reassigned` (no migration; `action` is plain text). Stand-ins: in the workflow editor (Roles page), Stand-ins for reviewers who are away lists a reviewer, who covers, and an optional last day away (`standIns` JSON on the workflow, migration `20270318_210000_approval_stand_ins`, `stand_ins`). While away, the stand-in may act wherever that reviewer could (their roles, or their name on a named step), still needs review permission of their own, sees those reviews in the queue and gets the step and overdue emails (`withStandIns` in `notify.ts`). Admins are not affected. English only. Tests in `tests/int/approval-reassign.int.spec.ts`.

**Where to find it:** Page edit screen, Review box > Hand over (for approvers of the current step); /admin/review-queue shows handed to

<a id="adm-032"></a>
#### ADM-032 · Overdue tag in the review queue (12e leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Overdue tag in the review queue (12e leftover, built 17 Nov 2026).** Queue rows carry `overdue` (`loadReviewQueue` in `src/features/approval/handlers.ts`, using `isOverdue` and the workflow's review due days); `ReviewQueueTable.tsx` shows an Overdue tag beside the waiting time, in the queue page and the dashboard card. English only.

**Where to find it:** /admin/review-queue (Overdue tag beside waiting time); also the review card on the /admin dashboard

<a id="adm-033"></a>
#### ADM-033 · Review due days and overdue reminder (12e leftover, built 17 Nov 2026)

_Date: 17 Nov 2026 · Original group: Task 23 last leftovers (holds, countdown, header dropdown)_

**Review due days and overdue reminder (12e leftover, built 17 Nov 2026).** Each approval workflow has Days a review may wait (0 for none; migration `20270318_120000_approval_review_due_days`, column `review_due_days`). `runOverdueReviewReminders` in `src/features/approval/overdue.ts` runs inside the Scheduled publishing cron job: for reviews past the due date it emails the approvers of the waiting step once and writes an `Overdue reminder sent` comment on the review history so the next run skips it. Tests in `tests/int/approval-overdue.int.spec.ts`.

**Where to find it:** /admin/roles > Approval workflows > Days a review may wait; reminder sent by /admin/scheduled-tasks (Scheduled publishing job)

<a id="adm-034"></a>
#### ADM-034 · Tasks 4, 5, 6 leftovers (17 Nov)

_Date: 17 Nov 2026_

**Tasks 4, 5, 6 leftovers (17 Nov):** Task 4: `{{category_path}}` and `{{category_url}}` now fill on tag and author archives (they get the category tree), and a single post has `{{post.category_path}}` and `{{post.category_url}}` dynamic tags (`categoryTrail` and `categoryHref` in the post context); promo badge tag and category rules use a picker (`BadgeSlugField`: Product tags from `/api/product-tags`, categories Digital and Physical; typed slugs from before are kept and flagged when unknown). Task 5: five new events for webhooks and notification rules: `stock.low` (raised from `sendStockAlerts`, low and out, whatever the stock email setting says), `course.enrolled` (Enrolments afterChange), `subscription.started`, `subscription.cancelled`, `subscription.payment_failed` (Stripe subscription handler); each has an allowlist of fields, merge tags, labels in 12 languages. Task 6: style card names, descriptions and the section text are translated into the twelve languages (keys `themeStyle.*`); the generator picks a heading font and body font from the fonts installed in Site fonts (by the picks' heading kind, deterministic by seed; says so when none match and keeps the theme fonts) and suggests an effect from the Effects picker, each with a reason line. `/api/editor-fonts` now also returns each font's id and category.

**Where to find it:** /admin/settings/commerce > Shop switches > Promo badges (tag and category pickers); /admin/webhooks and /admin/notifications for the new events

<a id="adm-035"></a>
#### ADM-035 · Tasks 7 to 10 leftovers (17 Nov 2026)

_Date: 17 Nov 2026_

**Tasks 7 to 10 leftovers (17 Nov 2026).** Task 7: a browser opening a company-limited download while signed out is redirected to `/account/sign-in?redirect=` (`isBrowserNavigation`, `mediaSignInRedirect` in `src/features/organizations/mediaGate.ts`, used by `handleGetMediaFile`); Cloudflare Images work stays inside R2 through the binding, and the only public copy was the temporary Stream copy, so a company-limited or private video is now never sent to Stream (`isRestricted` in `optimiseStoredVideo`, `admin-media-optimise` route). Task 8: Empty the data has an optional "restart the numbering" step (`resetCounters`, clears `sqlite_sequence`), and the download is paged in parts of 5000 rows a table (`exportFeatureData(db, flags, feature, page)`, the panel downloads every part). Task 9: update popup text through `useAdminT` (`update.*` keys, twelve languages). Task 10: all Taskboard text through `useAdminT` (`tb.*` keys, twelve languages) and activity lines name the assignee instead of a user number. Tests: `media-company-gate`, `section-empty-data`, admin UI string suites.

**Where to find it:** /admin/database > Empty the data (optional restart of numbering); company-limited download rules are backend only

<a id="adm-036"></a>
#### ADM-036 · Tasks 8 to 10 second batch (17 Nov 2026)

_Date: 17 Nov 2026_

**Tasks 8 to 10 second batch (17 Nov 2026).** Task 10: `task.assigned`, `task.commented` and `task.due` are webhook events and notification triggers (`src/features/webhooks/events.ts`, `src/features/notifications/triggers.ts`, "customer" means the assignee); a switched-on rule owns the email, otherwise the built-in plain email goes out (`hasRule` in `src/features/taskboard/actions.ts`). Card archive and restore (`archived_at` on `eg_task_cards`, migration `20270318_100000_taskboard_archive_due`, activity `card.archived`, `card.restored`, Show archived toggle). Due reminders: hourly job `taskboard-due` (`src/features/taskboard/dueReminders.ts`, column `due_notified`: once per due date, skips archived cards and the board's last column). My tasks page `/admin/my-tasks` (`MyTasksPanel`, `GET /api/admin-taskboard?mine=1`). Task 9: one click update for a fork (`src/features/updates/oneClick.ts`, `POST /api/admin-update-apply`, Worker secrets `UPDATE_REPO` and `UPDATE_GITHUB_TOKEN`, fine-grained token with Contents read and write on the fork only; no database column because `eg_integrations` is full); version bumped to 1.1.0. Task 8: Empty the data on Media can also delete the uploaded files from R2 (`src/features/cleanup/emptyFiles.ts`; backups go to their own destination so are not touched). Tests: `taskboard`, `section-empty-files`, `update-one-click`.

**Where to find it:** /admin/notifications and /admin/webhooks (task events); /admin/taskboard > Show archived; due reminders in /admin/scheduled-tasks (taskboard-due)

<a id="adm-037"></a>
#### ADM-037 · Tasks 5 and 6 follow-ups (17 Nov)

_Date: 17 Nov 2026_

**Tasks 5 and 6 follow-ups (17 Nov):** notification rules have a look (stored as channel `email_brand` in `eg_notification_rules`, so no schema change): plain, or designed (wrapped in the Email design brand with the tags filled; stays plain until the brand is switched on). Email designer: undo and redo (`designerHistory.ts`, bursts of typing count as one step, 50 steps, Ctrl or Cmd + Z / Y), preview at Gmail, Outlook and Apple Mail content widths beside Computer and Phone, and dark mode colour checks in the lint (low text contrast, pure black text or panel, logo in dark mode, dim accent links). Style cards: drawn preview thumbnails (`StyleThumb`), the explanation lines are structured (`reasonItems`, keys `themeStyle.r.*`) and translated in the twelve languages, and the suggested effect is remembered in the browser and offered with an Apply button in the visual editor's Effects picker (never applied automatically).

**Where to find it:** /admin/notifications (rule look: plain or designed); /admin/email-designer (undo, redo, Gmail, Outlook and Apple Mail widths); style cards in /admin/settings/communication > Email design

<a id="adm-038"></a>
#### ADM-038 · Task 10 activity log feed and release notes (17 Nov 2026)

_Date: 17 Nov 2026_

**Task 10 activity log feed and release notes (17 Nov 2026).** Every taskboard write adds its entries to the main Activity log under collection `taskboard` (`src/features/taskboard/activityLog.ts`, written by the `admin-taskboard` route from the new rows in `eg_task_activity`; created maps to create, deleted to delete, the rest to update). `CHANGELOG.md` holds the release notes (1.1.0 and 1.0.0); tagging is left for Matt's decision. Test: `taskboard`.

**Where to find it:** /admin/security/activity (taskboard rows under collection taskboard); release notes in CHANGELOG.md (docs)

<a id="adm-039"></a>
#### ADM-039 · 41b

_Date: 22 Nov 2026 · Original group: Task 4 leftovers 41a to 41c (built 22 Nov 2026)_

41b: `tests/int/bid-terms-field.int.spec.ts` covers `BidTermsField`; every message from the Authentication overview actions (switch, allow or block, Test button and provider checks) now reads from `auth.msg.*` strings in the admin's language, in all 13 languages (`authMethodActions.ts`, `authMethodTest.ts`).

**Where to find it:** /admin/authentication (switch, allow or block, Test button and provider checks; messages in the admin language)

---

<a id="adm-040"></a>
#### ADM-040 · Home page AI assistant

_Date: 29 Nov 2026 · Original group: Task 22_

Signed-in people who may create or edit pages or posts get an Assistant panel on the account home page (`AssistantPanel`, shown only when an AI provider key is set). Start suggestions (Create a page, Write a post, Review a page or post, Check my SEO, How do I) fill the chat. The assistant reads a site guide (`buildSiteGuide`: pages, posts, products, forms, features on, how-tos), generated from the site and editable by administrators in the panel (saved in `eg_kv`, key `assistant-guide`; clearing restores the generated one). Permissions reuse the roles `can` check with the user's custom role matrix (`authorizeAction`), and the engine runs as the user so collection access applies too; a refusal shows the reason. Only four draft actions exist (create or edit page or post); every write passes `draft: true`, nothing publishes, deletes or changes settings. Each action writes an activity log entry naming the user and "through the assistant". Reuses the AI provider keys, model, monthly cap and usage log (mode `assistant`). Code: `src/features/assistant/`, `/api/assistant`, test `tests/int/assistant.int.spec.ts` (refusal without page rights, no publish path, drafts only).

**Where to find it:** account home page (/account), Assistant panel; guide editor under Site guide (administrators)

<a id="adm-045"></a>
#### ADM-045 · Task 17 multi domain gaps: domain scope, sender and status check (1 Dec 2026)

_Date: 1 Dec 2026 · Original group: Task 17 (was Task 36)_

**36a Available on domains on more content.** Events, FAQs, reusable sections and forms now have the same Available on domains picker as pages (empty = every domain, one host = specific, several = shared). Public reads answer for the request's domain: event page (not found elsewhere), events list, event grid block, calendar feed, FAQ page, FAQ category page, FAQ block, reusable section block and form block. An unregistered host (workers.dev, preview) is never narrowed. No slug check was added: these collections have no per-domain slugs (events keep one unique slug). Media is not scoped (files are addressed by URL). Code: `src/features/domains/field.ts`, `request.ts` (`filterAvailableHere`), the four collections, migration `20270407_100000_domains_more_content`. The event grid filters after its limit, so a grid may show fewer cards than its count on a domain that hides some events.

**36b Per-domain email sender and reply-to.** Each domain row has Email sender and Email reply-to (validated as addresses, blank = site value). Mail sent while serving a registered domain uses them (`withDomainSender` in `src/features/domains/sender.ts`, applied in `src/features/email/index.ts`); jobs and webhooks with no request keep the site sender. The address must be allowed by the email provider. Same migration (two columns on `eg_domain_settings_domains`).

**36f Domain status check.** Settings > Domains > checklist has a Check status button per domain: DNS through Cloudflare's DNS-over-HTTPS (A, AAAA), then an HTTPS request; the answer is a plain next step (ready, add DNS, certificate still being issued, check the Worker attachment). Code: `src/features/domains/status.ts`, `/api/admin-domain-status`, `DnsChecklist.tsx`, strings `domainStatus.*` in all 13 dictionaries (English text). Needs the Domain access permission, read only.

**Parked (not built):** 36c per-domain menus, 36d shared sign-in across subdomains, 36e per-domain tracking IDs, consent text and cache purge. Reasons in Future ideas in `remaining-work.md`.

**Where to find it:** Settings > Domains (picker in each content sidebar, Email sender fields, Check status button)

---


<a id="adm-041"></a>
#### ADM-041 · Admin settings clean tables and lazy install (1 Dec 2026)

_Date: 1 Dec 2026 · Original group: Task 27 (was Task 8), built 16 Nov 2026_

Built: each section card on Database (`/database`) has "Download a copy of the data" and "Empty the data (keep the tables)". Emptying works for sections that are on or off, deletes rows only (children first), needs the phrase `empty <section>`, is audited (`database.section-emptied`), and never touches payment records, shared content, engine bookkeeping or a table another section that is on also uses (`src/features/cleanup/emptyData.ts`). Dropping tables of an off section and the per table Unused tables screen already existed. Lazy install tests now check that every table on a fresh install is core or belongs to a section on by default, and that each section gets exactly its declared tables when provisioned and nothing changes on a second switch on.

**Where to find it:** /database (Download a copy of the data, Empty the data); Settings > Data and System > Unused tables. Live checks are in Task 47 (Task 8 lines).

---


<a id="adm-042"></a>
#### ADM-042 · Task 48 Claude footer stripped from merged PR bodies

_Date: 1 Dec 2026 · Original group: Task 48_

The "Generated by Claude Code" footer is removed from the bodies of merged PRs 752, 754, 756, 757 and 772 (commits on main were already clean). The GitHub MCP `update_pull_request` tool removes it; `gh api` PATCH re-adds it. Use the MCP tool for body edits in cloud sessions.

**Where to find it:** the five PRs on GitHub

<a id="adm-070"></a>
#### ADM-070 · Templates hub boxes off Tailwind (24 Dec 2026)

Task 63ai. The dashboard moved with 63ae. The other hubs already used named classes, except three boxes on the Templates hub (Suggested missing, New loop, Find a design), which now use `.eg-hub-panel` in `module-styles.css` with the admin's border colour. Same look. PageSpeed check skipped: admin only.

---

<a id="bld-099"></a>
#### BLD-099 · Task 15 34h2 Interaction triggers with actions (1 Dec 2026)
Built: every element has Design > Interactions. Rows pick a Trigger (click, hover, scrolls into view, page scrolled past N px), an Action (show, hide, toggle class, open popup, open tab, scroll to, play effect) and a Target chosen from the page's Anchor IDs (empty = this element). Rows are stored in the design JSON as `interactions` (group `meta`), cleaned by `sanitizeInteractions` in `src/lib/interactions.ts`, which also holds the pure `resolveInteraction`. `StyledBlock` writes `data-eg-ix` and loads `InteractionsRuntimeLazy` only for blocks that have rows, so other pages ship no script; the runtime is `src/components/site/interactions.client.ts`. Targets of Show rows start hidden (class `eg-ix-hidden`); effects are small keyframes in `visibility.css` (off under reduced motion). Popups use the existing popup checkbox, tabs and accordions the existing radios and details. 30 `interactions.*` strings in all 13 dictionaries. Tests: `tests/int/interactions-34h2.int.spec.ts` (sanitiser, resolver, markup, Chromium click hides A and shows B). Live check is in Task 47.

#### ADM-043 · Taskboard (Kanban) with assignees (closed 1 Dec 2026)

_Date: 1 Dec 2026 · Original group: Task 29 (was Task 10)_

**Taskboard (Kanban) closed 1 Dec 2026, nothing left to build.** Built: a feature section `taskboard` (Site Settings, Features; off by default) at `/admin/taskboard`, with a link in Data and System settings. Boards with editable columns (default To do, In progress, Review, Done; removing a column moves its cards to the first column), cards with title, description, assignee, due date, labels and priority, drag between and within columns (the card editor also has a Column picker for touch screens), a My tasks filter, comments, per-board member lists (empty means every admin and staff user; admins always get in; only admins add or change boards), a recent activity list (created, moved, assigned, commented, deleted), and an email to the new assignee through the email feature (none when a person assigns to themselves). Five lazy tables (`eg_task_boards`, `eg_task_columns`, `eg_task_cards`, `eg_task_comments`, `eg_task_activity`) from migration `20270316_100000_taskboard`, created when the section is switched on. Code: `src/features/taskboard/` (`logic.ts`, `store.ts`, `actions.ts`, `TaskboardPanel.tsx`), `/api/admin-taskboard`, test `tests/int/taskboard.int.spec.ts`.

**Where to find it:** /admin/taskboard (switch on Taskboard in Site Settings, Features). Live checks stay in Live checks (Task 10 taskboard, activity log, 18j company scope).

<a id="adm-045"></a>
#### ADM-047 · Task 50 real-time co-editing (2 Dec 2026)
Model chosen (50a): presence plus live block sync (models 1 and 2); full text merge inside one text field with Yjs (model 3) is not built, the same field is last write wins. Built: feature switch `coedit` (Site Settings, Features, off by default). One Durable Object room per document (`CoEditRoom`, `src/features/coEditing/CoEditRoom.ts`, binding `CO_EDIT_ROOMS`, migration `co-edit-v1` in both wrangler files, exported from `cloudflare-worker.ts`). Editors talk to it over plain HTTP polling every 2.5 seconds through `/api/admin-co-edit` (join, poll, leave, ops, saved; admin and document access checked; returns `available:false` when the feature is off or the binding is missing). Room state is pure (`roomState.ts`: members with 45 second timeout, event log of 500, epoch so an evicted room tells editors to reload). Live block sync (`blockSync.ts`): the tree is diffed into small ops keyed by the saved block id (set field, set column field, insert, remove, move, reorder) and applied to the other editors' trees; collaborator edits are also carried into undo and redo history (`historySync.ts`). Presence: the Navigator shows a coloured name chip on the block each person has selected and the canvas outlines it with a name tag (`presenceMap.ts`). Saving is unchanged (one writer, approval, versions, schedule): after a save the room sends a saved notice so the other editors' overwrite check does not trigger. Lock behaviour (50d): `EditLockBanner` shows "Also editing: X" and does not take a lock when co-editing is on; with it off or unavailable the lock works as before. Tests: `tests/int/co-editing.int.spec.ts` (join, leave, timeout, resync, merge of edits to different blocks and fields, last write wins, insert, remove, reorder, move) and `edit-lock-banner.int.spec.ts` (lock fallback). Live check in Task 47.
- Leftovers: blocks without a saved id (added since the last save) sync under their editor id; two editors adding blocks in the same millisecond could clash (rare). Presence and sync use polling, not WebSockets. Unsaved-id blocks, columns added or removed replace the whole section field (last write wins).

#### ADM-045 · Task 52 content calendar (2 Dec 2026)

_Date: 2 Dec 2026 · Original group: Task 52_

**Built (live check in Task 47).** Posts, Pages, Courses and Products lists have a List / Calendar toggle (`?view=calendar`); Events keep their existing Calendar tab. Content > Content calendar (`/admin/content-calendar`) mixes all five with a type filter and colours. Month grid (Monday first) and Agenda (default under 700px), previous / next / Today, filters for kind (published, scheduled, unpublish, release), type and post category. Days are computed in the site time zone. Published items sit on their publish date (posts `publishedDate`, events `startDate`, others `updatedAt`); scheduled publishes and unpublishes come from `eg_scheduled_publishes`; open releases with a time show as one marker. Drag a scheduled or unpublish marker to another day (mouse, touch or keyboard through dnd-kit): `PATCH /api/admin-calendar` keeps the time of day, refuses past times, unpublish before publish, and documents held for review (lock shown, not draggable). Strings `cal.*` in all dictionaries (English text for now, same as other new keys). Code: `src/features/schedule/{calendarCore.ts,ContentCalendar.tsx,ContentCalendar.nossr.tsx,content-calendar.css}`, `api/admin-calendar/route.ts`, `admin/views/ContentCalendarView.tsx`, `listSchedulesInRange` in `cms/db/scheduledPublishes.ts`; tests `tests/int/CalendarCore.int.spec.ts`. Not done: pages, courses and products use `updatedAt` for published markers; no side panel.

**Where to find it:** Posts > Calendar; Content > Content calendar

<a id="adm-044"></a>
#### ADM-044 · Task 49 EmDash gap list (1 Dec 2026)

_Date: 1 Dec 2026 · Original group: Task 49_

Research only, no code. `docs/emdash-gap-list.md` compares EmDash (`emdash-cms/emdash`) with Engage row by row (Have, Partly, Missing, size, Engage place to build on). Read from source; the live demo could not be opened from the cloud (proxy), so the demo walk-through is a live check in Task 47. Real gaps: third-party sandboxed plugins with a registry, real-time co-editing, per-entry editorial threads with mentions, a command line tool, an admin-wide command palette, WordPress REST and WordPress.com import. Matt picks which become tasks.

## ADM-048 · Plugins declined (2 Dec 2026)

**Third-party plugins not allowed (2 Dec 2026).** Matt decided against a plugin system (EmDash-style registry, sandbox or no-code recipes). He will integrate extensions himself for security reasons. Nothing built; 54b to 54f dropped. Use custom elements, webhooks, the API builder and agent access, or ask for a first-party feature. Reopen only if Matt asks.

<a id="adm-049"></a>
#### ADM-049 · Task 58 Cmd+K command palette in the admin (built 2 Dec 2026)

_Date: 2 Dec 2026 · Original group: Task 58 (EmDash gap list)_

Matt (2 Dec): wants it. EmDash has `AdminCommandPalette.tsx`. Engage has no admin-wide palette: only Ctrl+B (sidebar) in `src/admin/context/NavContext.tsx`, and in the visual editor "/" quick insert (`QuickInsertPalette.tsx`) and Ctrl+E Finder (`FinderPalette`). Reuse the visual editor palette's ranking and styling.
- 58a Palette opens on Cmd+K or Ctrl+K anywhere in the admin (not inside the visual editor where Ctrl+K is the link button; there Ctrl+E stays) and from a Search button in the sidebar header. Focus trap, Escape closes, works on touch via the button.
- 58b Sources: every admin screen and setting from the nav registry (names and descriptions, in the admin language), recent screens, and documents by title (pages, posts, products, events, courses, members, orders) from a fast search endpoint with the caller's permissions only.
- 58c Actions: New page, New post, New product, Switch site, Toggle theme, Log out, Open preferences; results grouped with keyboard up, down, Enter, and a hint row.
- 58d Tests done (`tests/int/command-palette.int.spec.ts`); live check is in Task 47.
Done when: Cmd+K opens a palette that jumps to any screen or document the person may open.

**Where to find it:** Ctrl+K or Cmd+K anywhere in the admin; sidebar Search button; live check in Task 47

<a id="adm-050"></a>
#### ADM-050 · Task 59 per-person admin sidebar (built 2 Dec 2026; dock tabs 59c still open)

_Date: 2 Dec 2026 · Original group: Task 59 (EmDash gap list)_

Matt (2 Dec): wants it. EmDash has Settings > Personal > Sidebars: each person chooses what the navigation and the editor sidebars show and in which order. Engage has per-person preferences (`src/admin/ui/MyPreferencesLink.tsx`, My preferences) and a fixed nav built from the registry (`src/admin/ui/NavGroup.tsx`, `src/admin/context/NavContext.tsx`); no nav order or hiding. Not stored on the site, only per person, so one admin's layout never changes another's. Matt: Cloudflare D1 Time Travel note is not needed (restore stays an approval flow someone can build).
- 59a (2 Dec 2026) My preferences > Sidebar: list of nav groups and items with a switch to hide and drag (and up/down buttons for touch and keyboard) to reorder; Reset to default. Items a person has no permission for never appear.
- 59b (2 Dec 2026) Store per person (user preferences, like the site switcher choice), applied on the server so there is no flash; new screens added later show at the end of their group until the person moves them; hidden items stay reachable by Cmd+K (Task 58) and direct link.
- 59d (2 Dec 2026) Tests in `tests/int/adminNavLayout.int.spec.ts`; live check is in Task 47.
Built 2 Dec 2026: layout saved per person in `preferences` key `admin-nav-layout` (`src/features/adminNav/`), applied in `AdminNav` on the server, saved by `POST /api/admin-nav-layout`, edited in My preferences > Sidebar (`SidebarLayoutEditor.tsx`). New UI strings are held in English in every dictionary until translated.
Done when: an admin can hide and reorder their own left menu and it persists across sessions without affecting anyone else.

**Where to find it:** My preferences > Sidebar; live check in Task 47

<a id="adm-051"></a>
#### ADM-051 · Task 61 settings redesign: six tabbed pages (built 14 and 15 Dec 2026; leftovers closed in ADM-057)

_Date: 15 Dec 2026 · Original group: Task 61_

Matt (13 Dec): make settings easy to understand, well structured, modern but themed, and stop jumping between pages. Built in PR 952 and PR 958.
- Six pages (Site, Design, Content and commerce, Marketing and messages, Security and access, System), each with tabs; every tab holds collapsible section cards (one per settings form) and link cards. Tab and open section are in the URL (`#tab/section`); old page addresses and old `#slug` hashes redirect. Model and helpers in `src/admin/settingsPages.ts`; page in `SettingsPageClient.tsx` and `SettingsPageView.tsx`.
- Search box on each page (tabs, sections, link cards, field labels and help), sticky Save bar in open sections, unsaved dot on tabs.
- Two-step sign-in, Signed-in devices, Passkeys and Connected accounts moved to My preferences.
- Feature work screens (bookings, quotes, live chat, chatbot, taskboard, franchising, site planner, media tags and others) moved to a sidebar Tools group, shown only while their feature is on (`feature` on a nav view entry); Find and replace, Bulk create, Import and Legacy blocks moved to System > Advanced.
- 15 Dec 2026 follow-up: Features tab on Site (feature switches split out of the Site settings form with `onlyGroups` and `excludeGroups`); Customer portal and Effects tabs on Design (the portal colours leave Site Identity); the Shop tab embeds the full Shop settings screen for admins (payments, shipping, invoices, checkout in one place, no duplicate Payments and Shipping tabs; non-admins keep the plain forms); Cookie consent, Roles, CSP builder, Design locks and Maps and weather open inside their tab (admins only) via `embed` on a link card; page names translated again in all languages.
- Status chips (On, Off, "2 tracking on") on section headers and link cards, worked out on the server from plain switches only (`src/admin/settings/sectionStatus.ts`): backups, payments, tracking, email brand, cookie consent. Keys are never read.
- 16 Dec 2026 follow-up: Theming is a tab on Design (embedded theme editor) with a Template libraries tab; Interface languages is embedded in Site > Languages; Tracking and Google connections embedded in Marketing > Tracking, Email testing and Suppression list in Marketing > Delivery; Categories embedded in Content; Display currencies, Price tiers, Wholesale, Product feeds, Pricing preview and Bulk members, Past due members embedded in their tabs. Sidebar Settings group is now All settings plus the six pages (Theming, Roles, Interface languages entries removed; their direct URLs still work). Hub "Other settings screens" cut to Translations and Email design.
- Embeds load one tab at a time: the page renders the first tab's screens, opening another tab asks the server for it with `?tabs=a,b` (router.replace keeps the hash), each embed sits in an error boundary (`SettingsEmbedBoundary`).
- 17 Dec 2026: every settings link screen that takes no search params is embedded in its tab (cache tools, front-end files, custom elements, API and security screens, database, site health and the rest). Still links: Translations, Options pages, Suppression list, Interface languages, Activity log, Security audit, More sign-in providers (they use search or paging in the URL, which would send the page back to its first tab), Google connection (duplicate of Tracking connections), Site updates, collection lists (Redirects, Tracking events, Email log, Users, Audit log, Error log) and the two globals (Shop switches, Ads settings).

**Where to find it:** Settings in the sidebar; live checks in `live-checks.md`

<a id="adm-052"></a>
#### ADM-052 · One Users screen: members, tiers, bulk tools and user details (built 21 Dec 2026)

_Date: 21 Dec 2026 · Original group: Task 61 follow-up_

Matt (21 Dec): consolidate pages. No All settings overview, Bulk members as a popup plus a dropdown on the membership page, Membership tiers as a tab, lesson progress shown only on a user's page, Membership renamed Users, and the admin must appear in the list.
- Sidebar group "Users" (was Members) has one entry, Users (`/admin/users/users`, the real Users collection, so admins and customers both show). The Membership tiers, Memberships and Lesson progress collections stay in their groups as hidden nav entries (edit pages and URLs work; the old admin URLs `/admin/other/users` and `/admin/members/...` are a clean break, no redirects, per Matt 19 Dec).
- Users list: tab bar Users | Membership tiers (tab only while Members is on, `SECTION_TABS.users`), a Membership column ("Tier (status)") with Members on, an "Add members in bulk" button that opens a native `<dialog>` with the CSV import and plan (`MemberImportDialog`), and the bulk bar gets Set membership tier and Set membership status (new `admin-member-bulk` actions `setTierForUsers`, `setStatusForUsers`: newest membership changes, a user with none gets one for a tier).
- A user's own page shows Membership and, with Courses on, Lesson progress cards (per course: enrolment, lessons done of total, last ticked), each only when the viewer may read it (`userDetailCards`).
- Removed: sidebar All settings (the `/settings` hub still opens by address), Bulk members screen and Settings link, Lesson progress and Bulk members sidebar entries. Tour steps for settings now point at Site.
- Process step 10 security check: no new public endpoint; `admin-member-bulk` keeps the admin and origin guard. Step 11 PageSpeed skipped (admin only).

**Where to find it:** Users in the sidebar; live check in `live-checks.md`

<a id="adm-053"></a>
#### ADM-053 · Task 62 admin usability review: settings, forms, media and sidebar (built 19 Dec 2026; leftovers closed in BLD-103)

_Date: 19 Dec 2026 · Original group: Task 62_

- 62z (Medium) Admin screens scroll sideways: a hidden tooltip bubble (`.admin-tip__bubble`) sits past the right edge (Forms: 1459 px of content in a 1408 px window; the scrollbar shows on Pages too). Recommend: position tips with `popover` and anchor positioning, or keep the hidden bubble inside the window; do not hide overflow on `body`. Done: Hidden tips are out of layout (`display: none`).
- 62za (Medium) The sidebar is long and mixed. Shop has 25 flat items (Store credit balances, Add or deduct credit and Credit ledger are three items; Carts, Addresses, Transactions and Order refunds are raw tables). Tools mixes features (Bookings, Quotes, Affiliates) with media tools (Media tags, Asset manager, Media search). Other holds Email design and Template libraries. Some names use Title Case ("Membership Tiers", "Lesson Progress"). Recommend: sub-groups in Shop (Orders, Catalogue, Payments, Credit), media tools under Content > Media, Email design under Marketing, sentence case everywhere. Ties into Task 3 (44c, sidebar). Done: Shop has sub-headings (Orders, Catalogue, Discounts and credit, Shipping and tax, Reports); Media tags, Asset manager and Media search sit under Content with Media; Email design, Template libraries, Theming and Tracking connections leave the Other group (each is a Settings tab); sentence case for Page templates, Site templates, Lesson progress, Membership tiers, Form submissions. No collection changed group, so no admin address changed (no redirects needed). Still open: Tools mixes features; raw tables (Carts, Addresses, Transactions) stay listed.
- 62zc (Low) Forms screen: no "New form" button and no hint that forms are made in the visual builder; "Where each form is used" is a small unstyled table above the list that repeats the same forms; two forms are both called "Newsletter signup". Recommend: a "New form" button that opens the builder in form mode, a "Used on" column in the list instead of the extra table, a warning on duplicate names. Partly done: the Forms list has a "New form" button (blank draft opened in the builder). Done: the extra table is replaced by a "Pages using it" column in the Forms list, and forms that share a name show "Same name as another form".
- 62zd (Low) Settings shows an empty "Other settings screens" heading with nothing under it, and a large gap under "Settings pages". Recommend: hide the heading when empty, tighten the gap. Done: Heading hidden when empty.
- 62ze (Low) Media has both "Create new" and "Upload files" for the same job; SM, MD and LG have no label. Recommend: one Upload button with the drop zone, label the size switch "Thumbnail size". Done: Gallery view drops the extra "Create new"; size switch labelled "Thumbnail size".
- 62zf (Low) The page edit screen opens with a blank strip at the top of the fields card and every group closed. Recommend: remove the empty strip and open "Content" by default. Partly done: the Content card starts open (closing it is remembered), and a Content card holding only hidden fields is no longer drawn. Done: the first card no longer draws a divider and gap at the top of the form box (the blank strip).
- 62zg (from Matt's review) Integrations had dropdowns inside a dropdown. Done: one dropdown per platform under headings (Analytics and ads, AI and translation, Email and text, Social feeds, Security and speed, Sign-in, Developers). Each saves only its own fields.
- 62zh (from Matt's review) Every settings page with a multi-part setting (SEO, Shop, Payments, Shipping, Members, Email templates, Email schedule, Speed, Media, Forms, Security, Backups, Site details) showed sub-dropdowns. Done: split into one dropdown per part under the setting's heading (`src/admin/settings/splitGlobal.ts`); old `#tab/section` links still land on the first part.
- 62zi (from Matt's review) Checkboxes and radios were small browser defaults. Done: one modern style in `custom.css` (18 px, rounded, brand fill, tick, focus ring, disabled and mixed states, forced-colors fallback).
- 62zj (portal review 2) Text boxes and radio groups were not linked to their labels (label `for` pointed at a missing id). Done: ids match; radios are a labelled `radiogroup`.
- 62zk (portal review 2) Long dropdowns with no groups: time zone (31), default language (134), active languages (133), quiet hours (25 each). Recommend: group time zones and languages by region with `<optgroup>`, or a searchable picker. Time zones now grouped by region (done). Done: any multi-pick list over 12 options (active languages) is now a filterable checkbox list with chosen chips; the single default-language select keeps native type-ahead.
- 62zl (portal review 2) Upload drop zones use a visually hidden file input with no label (Site identity logo and icons, Marketing). Recommend: label each input with its field name. Done: the hidden input is named "Upload a file: <field>" and left out of the tab order (its button opens it); the media Replace file input is labelled.
- 62zn (live check 3) 31 custom setting widgets named in field configs were missing from the client registry (`src/admin/componentRegistry.ts`), so they showed raw JSON ("Interface Overrides: null" on Languages) or nothing (the Integrations "Check" buttons, sign-in provider setup, machine translation, translation rules, site status, maintenance bypass, badge fields, order and subscription panels). Done: all registered; `tests/int/component-registry-coverage.int.spec.ts` fails if a config names a widget the registry lacks.
- 62zo (live check 3) Media and relationship pickers showed developer text ("Search-select picker (first 100 docs, client-filtered)"), the chosen item as "Selected: 1", ids in every result, and an always-open result list. Done: chosen items as chips with name and thumbnail and a labelled remove button; results open only while the search box is in use; a note only when the list is cut at 100.
- 62zp (live check 3) Auto-made field labels ("Fallback To Default", "Machine Enabled", "Active Locales", "Default Og Image", "Title Template"). Done: plain labels on the Languages and SEO default fields.

**Where to find it:** Settings and the sidebar; Forms (`/admin/content/forms`); Media; live checks in `live-checks.md`

<a id="adm-054"></a>
#### ADM-054 · Homepage task list: setup steps as assignable tasks (built 23 Dec 2026)

_Date: 23 Dec 2026 · Original group: Taskboard_

Matt (23 Dec): put the setup to-dos in a database table made at the outset, give them to the admin, let people complete and assign them.
- The five taskboard tables existed but were made only when the Taskboard section was switched on. They are core tables now (`CORE_TABLE_BASES`), on every install. Migration `20270416_100000_home_tasks` adds `system_key` to boards and `task_key`, `kind`, `href`, `meta` to cards.
- The list is one board with `system_key = 'home'`. A task is open until it is in the board's last column. Store: `src/features/taskboard/homeTasks.ts` (`addHomeTask`, `setTaskDone`, `closeHomeTasksByPrefix`); a used `task_key` is never added twice.
- Setup tasks: `src/features/gettingStarted/items.ts`. They are added when an admin opens the homepage, because no admin exists while the tables are made, and are given to the first admin. An item with `feature` (the three shop tasks) is added and shown only while that section is on. Links are read from the file, not the database.
- `/api/admin-taskboard` takes `complete-task`, `reopen-task` and `assign-task` with the Taskboard section off. Only the assignee or an admin can complete; only an admin can assign. `approval` tasks refuse all three.
- Removed: the Getting started card, its `/api/admin-getting-started` route and the privacy policy notice. Old ticks carry over.
- Security: no new endpoint, the route keeps the admin panel and origin guards, no dependency changes. PageSpeed skipped (admin only).

**Where to find it:** the admin homepage, Tasks; live check in `live-checks.md`

<a id="adm-055"></a>
#### ADM-055 · Settings > Automations: flows, approval requests and approving from the task list (built 23 Dec 2026)

_Date: 23 Dec 2026 · Original group: Task 63k, 63l and 63m (first parts)_

Matt (23 Dec): build out an Automations section in the settings, like Microsoft Flow. Recurring tasks such as writing a blog article and having it checked, requesting approval of a draft from a chosen person, and approving from the task list so it goes live.
- New Settings page Automations with tabs Automations, Approvals (moved from Security, with the Content approval rules) and Alerts and jobs (notifications, webhooks, scheduled tasks).
- An automation is one trigger (daily, weekly or monthly in the site's time zone, nine events, or by hand) and up to 10 steps: write a blog article with AI, ask someone to approve, create a task, send an email, publish. Merge tags carry the title, link, requester, approver and note between steps. Four ready-made recipes. Code: `src/features/automations/` (rules in `model.ts`, runs in `runner.ts`); tables `eg_automations` and `eg_automation_runs`.
- Runs use the 5-minute timer behind an SQL gate, so idle ticks cost nothing. Each run holds a lease and saves after every piece. A run waiting for approval is woken by the answer. Articles share the AI spend cap. An automation switches itself off after three failures in a row and its owner gets a task. Runs act with the rights of the admin who last saved it. Runs are kept for 90 days.
- Request approval on a draft now has a picker of the people who may approve it, plus a note. The approver gets a task on Home with Approve and publish, and Request changes. Asking for changes gives the writer a task.
- "Set up your first approval" is one form (what needs approval, who approves). It switches the Content approval feature on, so it works on a fresh install.
- Fixed on the way: work after the response (webhooks, notification rules, IndexNow, A/B counts, automatic translation drafts) was not kept alive on Workers because `waitUntil` was called without its context; approval screens showed no names because they read `name` instead of `displayName`; courses now send content events.
- Process step 10 security check: new `/api/admin-automations` is admin only with the origin guard and audit entries; a picked approver must be allowed to approve; bound SQL only; no new packages. Step 11 PageSpeed skipped (admin only).

**Where to find it:** `/admin/settings/automations`; approval tasks on Home; live checks in `live-checks.md`

## ADM-056 · Task list filters, details popup and reassigning with approval (24 Dec 2026)

Home > Tasks filters by Open, To do, Started by me and Completed. Each task has a details popup. A change of person waits until an admin or the starter approves it; a content approval is handed over through the review, which asks the new person. Content waiting for approval shows in Tasks instead of a separate table. PageSpeed check skipped: admin only.

<a id="bld-102"></a>
#### BLD-102 · Live check page fixes (built 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 2b_

Task 2b, the fixes the 8 Dec live checks asked for. Matt chose toggle switches for on/off settings (24 Dec).
- Settings pages show single on/off settings as toggle switches (`eg-switch` in `custom.css`, `CheckboxField.tsx`, `ArrayField.tsx`). Edit forms and lists where several items are ticked keep checkboxes.
- Product templates read the legacy `inventory` column, so one page could say "Out of stock" and "In stock". They now use the real stock fields (`contextStock` in `blockContextFrom.ts`); backorder and pre-order products can be added, and a refused add to cart shows the reason.
- `/shop` stayed at 200 after an address change because a server copy with the old address stored the page under the new cache version. The saved blog and shop addresses now follow the page cache version (`permalinkStore.ts`).
- A page with no translation keeps serving under its language prefix, and its canonical is now the default language address.
- Media gallery: folder tree, tag and collection filters, Advanced search and paging show again (they were hidden when the gallery moved into the list page).
- Reference sources read GitHub's commits feed first, because the API allows 60 anonymous calls an hour per shared address. Errors say what went wrong.
- Builder: new sections get their permanent id on first save (Lock panel), an old error clears on the next save, "Preview as" is kept per template, long titles no longer sit under it, new templates can be named, and the Promo box example uses a real element.
- Already fixed or by design when checked: form delete, form panel loading, forms usage labels, duplicate Anchor IDs, template saving, the badge product picker, admin confirm dialogs, sidebars on the maintenance screen (blog archive is by design), bookings (off by default), external embeds (under Settings). Five browser confirm boxes remain on public account pages, accepted.

Security: the diff was read by hand; the only server input added is the template name (admins only, control characters removed, 120 characters). No packages changed. Live re-checks and PageSpeed for a product page are at the top of `live-checks.md`.

<a id="adm-057"></a>
#### ADM-057 · Task 61 leftovers: embedded lists, one Google connect card and a separate customer portal look (built 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 61_

Matt (24 Dec): finish the Task 61 leftovers, and keep the customer portal customisable separately from the website theme.
- Search, filters, forms and paging inside a tab keep their query in one address parameter per screen (`embed-<screen>`, `src/admin/settings/embedQuery.ts` and `EmbedFrame.tsx`), so the page stays on its tab. Now embedded: Translations, Options pages, Suppression list, Interface languages, Activity log, Security audit, More sign-in providers, Google connection, and the Redirects, Tracking events, Email log, Users, Audit log and Error log lists. Shop switches are a form in the Shop tab.
- Ctrl+K lists every embedded screen from `SETTINGS_PAGES` and opens its tab.
- Google is connected in one place: the Tracking connections card links to the Google connection section when both are on the page.
- Status chips added for API keys, Sign in as customer, Organizations, Password groups and Abandoned cart emails.
- Design > Customer portal is a separate look (colours for light and dark, heading and body font, button and field corners). Blank fields follow the website theme. It applies to `/account` and lesson pages, header and footer included, and never to the rest of the site. Stored as the row `portal` in `eg_theme_domain_overrides`; saved through `/api/admin-portal-look` (admins only). Fonts and basic look moved to Design > Theme, and the three old colours hide once a theme is saved.
- Kept as links on purpose: Google Analytics, Site updates, Email and text connections and Abandoned cart emails.

**Where to find it:** Settings > Design > Customer portal; Settings > Security and access; live check in `live-checks.md`

<a id="adm-058"></a>
#### ADM-058 · AI skills (24 Dec 2026)

Settings > System > AI writing has an AI skills list: up to 10 named instructions with an on/off box, saved in `eg_engage_meta` key `ai_skills` through `/api/admin-ai-skills` (admin only, rate limited). They join every prompt that already carries the writing rules (`src/features/ai/writing/skills.ts`), 6000 characters at most. PageSpeed check skipped: admin only.

<a id="adm-065"></a>
#### ADM-068 · Rounder, warmer admin cards (24 Dec 2026)
Admin 3px and 4px corners now use `--style-radius-m`. Cards get a soft shadow on hover only and more space between sections (`src/app/(engage)/cards.css`). Hub title area icons were already added by ADM-064. PageSpeed skipped (admin only).

#### ADM-065 · Home in colour (24 Dec 2026)

Task 63ae. Home opens with a gradient band (greeting, View site), then one "Your next step" card, then the number tiles, Create, Tasks, Recent activity and the charts.
- The next step is the first open task this person can do: an approval someone waits on, then overdue work, then the setup steps in order (`src/views/dashboard/nextStep.ts`).
- Each tile has a chip in its area colour, a 7-day line and the change in words. Orders show the last 7 days against the 7 before; the others show the total and what was added, because deleted items are not counted. A drop is never red (guard rails, agent-reference section 7).
- Weeks are counted in 24-hour steps back from now, so a half-finished day does not look like a drop. A tile whose dates cannot be read, or with 300 or more new items in two weeks (bulk import), shows its total alone.
- The band shows the weekly streak (63s) to people who have the game layer on. Site score, time saved and weekly goals have empty places in `homeSlots.tsx` that draw nothing until filled.
- Fixed: the numbers, recent activity and 30-day charts were read as an anonymous visitor, so drafts were left out and the orders tile and both charts never showed. They are now read with the signed-in person's access.
- The greeting follows the site's time zone (Site details), not the server's UTC.
- Dashboard styles moved from Tailwind classes to `home.css` with the palette colours. Tests: `tests/int/admin-home.int.spec.ts`. PageSpeed check skipped: admin only.

<a id="adm-064"></a>
#### ADM-064 · Colour on admin headers, sidebar, buttons and progress (24 Dec 2026)

Task 63al. `src/app/(engage)/bold-chrome.css` holds the styles. Every screen in the sidebar (lists, Settings, Templates, SEO, Monetize, reports and tools) opens with a solid band in its area colour with a large icon (`AreaHeader`). The band shows one key number where one is cheap to read: orders today on Orders, the size of an unfiltered list, templates, items waiting in the review queue, and clicks in 30 days. The sidebar has a coloured icon chip per group and a coloured pill on the open item. Primary buttons are at least 44 px high with 12 px corners and a darker bottom edge that presses in on click; smaller primary buttons in lists, the Site planner, Theming and the tour share the colour and edge. `ProgressBar` and `ProgressRing` (`src/admin/ui/ProgressMeter.tsx`) are 9 to 10 px thick in Leaf, with Sun sparkles at 100%. Score rings keep amber and red for low scores. No gradients. The visual builder and the thin page-loading line are unchanged. The hubs from 63a to 63f are not built yet; they use `AreaHeader` when they are. `tests/int/bold-chrome.int.spec.tsx` checks contrast in both themes. PageSpeed check skipped: admin only.

<a id="adm-072"></a>
#### ADM-072 · Admin colour from the brand colour (24 Dec 2026)

Task 63ak. Settings > Design > Theme > Admin colour: the owner picks primary, secondary, accent or a custom theme colour as the admin accent, or the default (navy). `src/features/themeStyles/adminAccent.ts` checks the pick per theme: 4.5:1 against the card, the page ground and a 12% tint of the accent on the card, and white or `#0f0f14` text on it. A theme that fails keeps the built-in navy (light) or cyan (dark). The pick is key `admin_accent` in `eg_engage_meta`; the admin layout (`src/app/(engage)/layout.tsx`) emits the CSS only when a pick is saved, and never throws. Without a saved theme, primary and accent read the site settings colours. Selectors are (0,3,0) so they beat `custom.css`, and a light pick never reaches dark. `tests/int/admin-accent.int.spec.ts` covers the check, non-hex input, the light and dark split and the selectors. The admin area tint behind each screen is not part of the check. PageSpeed check skipped: admin only.

<a id="adm-062"></a>
#### ADM-062 · Bold admin colour system (24 Dec 2026)

Task 63ac. `src/app/(engage)/palette.css` holds Sky, Leaf, Sun, Flame, Berry, Coral and Navy, each with a base, a darker bottom-edge shade, a strong fill for white text, a text colour for the base, a coloured text shade, a page tint and a chip background. `data-area` on the admin shell (from `src/admin/adminArea.ts`) tints the page behind each area; the sidebar stays neutral. Dark surfaces moved to a `#131f24` ramp. Coral is for errors only; a streak at risk uses Flame (63ab). `tests/int/admin-palette.int.spec.ts` checks every pair in both themes. PageSpeed check skipped: admin only.

<a id="adm-061"></a>
#### ADM-061 · Admin colour roles (24 Dec 2026)

Task 63ad. `--ac-gold` is now `--ac-accent` everywhere (PR 1052). `src/app/(engage)/tokens.css` names what each colour is for: primary (the brand accent), reward (Sun), success (Leaf) and one set per area (Create Sky, Shop Leaf, People Coral, Grow Sun, Automate Berry), each with a fill, text on the fill, a darker shade, a tint and a text colour. All point at `palette.css`. Chart series are `--ac-chart-1` to `--ac-chart-4` (Sky, Flame, Berry, Leaf); Coral is left out because it cannot be told from Leaf with red-green colour blindness and means an error. Tab underlines and single-series charts take the colour of the area the page is in. In Forced Colors only the selected tab shows an underline, and chart bars stay visible. `tests/int/admin-role-tokens.int.spec.ts` checks every pair in both themes. PageSpeed check skipped: admin only.

<a id="adm-066"></a>
#### ADM-066 · Values written on admin charts (24 Dec 2026)

Task 63aj. Series already take the area colours (ADM-061). Bar charts now write the value on the bar: every non-zero bar up to 8 bars, otherwise only the highest and the latest. The line chart writes its latest value. Labels use the text colour, and CanvasText in Forced Colors. PageSpeed check skipped: admin only.

<a id="bld-103"></a>
#### BLD-103 · Task 62 leftovers: translated builder and menus, removed people locked out, clearer sidebar (built 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 62_

Matt (24 Dec): finish the Task 62 leftovers.
- The visual builder panels, the Menus screen and the Logos panel take their text from the interface language: 450 new strings in all 33 languages. An ESLint rule in `eslint.config.mjs` now refuses text typed straight into those screens.
- A person removed from a page, or timed out of it, can no longer save it from the plain form editor. The save buttons lock and a message says why. Typing in the form counts as being active, at most one report a minute, so a person who is working is not timed out.
- Tools in the sidebar has four headings: Sales, Conversations, Agency, and Planning and tasks. Transactions, Carts and Addresses left the sidebar; links above the Orders list open them, for people allowed to read them. Their addresses did not change.
- Account, organisation, subscription and passkey screens ask in a page dialog instead of a browser pop-up.
- Security: the new `active` action on `/api/admin-co-edit` runs the same access checks as the others, no dependency changes. PageSpeed skipped: the change is admin only apart from the dialogs.

**Where to find it:** the visual builder in any admin language; admin sidebar > Tools; Shop > Orders; live check in `live-checks.md`

<a id="adm-059"></a>
#### ADM-059 · 63ab Guard rails for the admin game layer (written 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63_

Rules for streaks, points, badges and celebrations, written before any of them is built: what earns, no loss shown for a missed week, which roles see it, and one switch for all of it. Text only, no code. Security scan and PageSpeed skipped: docs only.

**Where to find it:** No UI (backend only), `docs/agent-reference.md` section 7

<a id="adm-060"></a>
#### ADM-060 · Rewards event table (built 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63 (63ay)_

Storage for points and streaks. Nothing writes to it yet; the points (63ap) and streak (63s) items do.
- No tables of its own (Matt, 24 Dec: use existing tables). An award is a row in the audit log `eg_audit_log`, action `reward.<action>`, with `reward_day` and `reward_points` filled in. A partial unique index means the same action on the same item counts once a day. A "first" award (`once`) is stored a single time per user, and an optional daily cap limits one action. All three are decided inside one INSERT, so two requests at once cannot both earn.
- `eg_users.reward_points` caches the points total and is worked out again from the awards after each one.
- The audit log's retention, scheduled cleanup and "Clear" never remove award rows, and the log screens do not list them. A privacy erasure deletes them.
- Migration `20270419_100000_rewards_in_existing_tables` adds the columns on every site, moves the awards of a site that already had `eg_rewards_events` and `eg_rewards_totals`, and drops both.
- Other SQL that reads awards uses `REWARD_EVENTS` from the store, which gives them as `id, user_id, action, item_id, points, day`.
- Code: `src/features/rewards/store.ts` (`recordReward`, `totalPoints`, `pointsBetween`, `activeDays`). The day comes from the caller, in the site's time zone.
- The shared gate `rewardsOn(user)` in `src/features/rewards/gate.ts` answers "is the game layer on for this person?": site switch, then role, then their own choice (`setOwnRewards`; the switch in My preferences comes with 63ax). On for Admin and Editor by default, off for Viewer and custom roles, never for customers, and off when the setting cannot be read. The switch and roles are saved in `eg_engage_meta` key `rewards_settings` through `/api/admin-rewards-settings`.
- Security: the only endpoint is admin only and its POST is rate limited; no dependency changes; every value is a bound parameter. PageSpeed skipped: admin only.

**Where to find it:** Settings > System > Rewards

<a id="adm-063"></a>
#### ADM-063 · Weekly creation streak (built 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63 (63s)_

Counts the weeks (Monday to Sunday, site time zone) in which a person did at least one real action. It reads the reward events; the points item (63ap) records them, so the flame stays at "Start a streak" until that is live.
- A flame with the week count sits above the person's name in the sidebar and in the phone top bar (the admin has no desktop top bar). Filled: done this week. Outline: still open. Flame-coloured pill: Friday or later, nothing done and no free pause left. After a missed week it says "Start a new streak" in a neutral colour.
- One missed week a month is paused automatically. A week that touches a holiday, or time when rewards were off (site switch, role list or own switch), never breaks the streak and does not use the free pause.
- My preferences > Points and streak: the personal on/off switch, and holidays set ahead (today or later, up to 60 days each, 20 at most).
- Automation runs and first-sale awards do not count (`PASSIVE_ACTIONS`).
- Finished weeks are settled once into a saved state, so a long streak does not re-read its history. Personal data is in `eg_engage_meta` keys `rewards_streak:<id>` and `rewards_breaks:<id>`, deleted by a privacy erasure. Changes of the site switch are in `rewards_settings_log`.
- Code: `src/features/rewards/{streak,streakStore,breaks}.ts`, `src/admin/ui/{StreakSlot,StreakChip,RewardsPreferences}.tsx`, `/api/admin-rewards-streak`. Other screens use `loadStreak(user)` with `StreakChip`, or `StreakSlot`.
- Text is translated into all admin languages. Security: the endpoint needs a signed-in admin panel user, only touches that person's own data, its POST is rate limited, and every value is a bound parameter. PageSpeed skipped: admin only.

**Where to find it:** the sidebar above your name; My preferences > Points and streak

<a id="adm-066"></a>
#### ADM-066 · Points for real actions (built 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63 (63ap)_

People earn points for finished work. The name is "Points" (Matt, 24 Dec 2026), held in the `rewards.*` UI strings.
- The table is `src/features/rewards/rewardActions.ts`: publish a page 20, publish a post 15, add a product 10, update a page or post 5 (25 a day), turn on an automation 30 (60 a day), an automation run 1 (10 a day), reply to a comment 5, approve a review 5, fill in a missing search title or description 5, describe a picture 5, fix a broken link 10 (each 50 a day), publish or import several items at once 20 for the whole batch, first sale 100 for each admin.
- Publishing, adding, turning on and fixing earn once ever per item. Updates earn once a day per item and only when the content changed. Drafts, blank pages, an unchanged starter template, settings, version restores, imports row by row, AI agents, API keys and timers earn nothing.
- Awards are given on the server after the save, after the response, and cannot fail or slow it. A page or post published through approval earns for the person who asked for the review.
- The counter sits after the streak flame above the person's name in the sidebar and in the phone top bar. A press opens the table. "+20" flies from the button to the counter; with reduced motion it only shows. Each award sends the `engage:celebrate` browser event.
- Not included: "send a campaign" (Engage has no campaign sender yet: add a key to `actions.ts` and call `award` when it does), and a post that goes live on a schedule or in a release.
- Code: `src/features/rewards/{actions,award,contentHook,state}.ts`, `src/features/rewards/ui/`, `/api/admin-rewards`. To award something new, add a row to `actions.ts` and call `award(user, { action, itemId })` after the save.
- Security: the endpoint only reads the signed-in person's own points, the browser never sends a value, and every query value is a bound parameter. PageSpeed skipped: admin only.

**Where to find it:** the sidebar above your name; press the star

<a id="adm-067"></a>
#### ADM-067 · Celebrations use only our own art (built 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63 (63as)_

No copyrighted memes in points, streaks or celebrations. The rule is in `docs/agent-reference.md` section 7, and `tests/int/rewards-own-art.int.spec.ts` enforces it in CI: every picture in `public/` (outside `vendor/`) and in the rewards code needs a line naming its owner, and the rewards code may not name a famous meme, use a GIF site, load anything from another site or embed a picture. Kira's layers (63ar) are already on the list. The test cannot recognise a meme picture saved under another name, so the owner line is a person's promise.
- Security: a test and docs only, no endpoint, data or package. PageSpeed skipped: nothing shipped to a page.

**Where to find it:** No UI (backend only)

<a id="adm-068"></a>
#### ADM-068 · Weekly team board (built 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63 (63y)_

Home lists who published or improved the most since Monday. Off until the owner ticks Settings > System > Rewards > "Show a weekly team board on Home".
- Counts reward events worth points: published counts page, post, product and bulk awards; improved counts page and post updates, search text, picture descriptions and broken links. Automation runs, replies, approvals and sales do not count.
- People on equal totals share a place. At most 10 rows. Nobody is listed with zero.
- Only people who have the game layer on appear or see it, so switching points off in My preferences leaves the board. No board until two people take part.
- Names are the display name, or the part of the email before @.
- Code: `src/features/rewards/teamBoard.ts`, `src/views/dashboard/TeamBoard.tsx`. Tests: `tests/int/rewards-team-board.int.spec.ts`.
- Security: no new endpoint or package; the setting is saved by the existing admin-only route; every value is a bound parameter. PageSpeed skipped: admin only.

**Where to find it:** Settings > System > Rewards; Home, below Tasks
#### ADM-068 · Site path on Home (built 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63 (63t)_

The setup steps on Home are now five stages: Launch, Get found, Sell or sign up, Run itself, Grow. One step is open at a time with a Start button and Mark done. A stage unlocks when the ones before it are finished. Steps for switched-off sections are left out.
- Stages and order: `src/features/gettingStarted/items.ts` (also the order of "Your next step"). Rules: `path.ts`. Screen: `SitePath.tsx`.
- Steps ticked by themselves when the site has done them (first post, product, form, membership, order, A/B test, three automations, backups, review emails). Sitemap, first email and a few others are ticked by hand.
- A finished stage records `stage.finish` (0 points, once per person) for the celebration and badge work.
- Admins see the path; staff keep the task list. A step handed to someone else also stays in the task list.
- "Send a campaign" became "Design your first email", because Engage has no campaign sender yet.
- Security: no new endpoint or package; the award runs only after the existing admin task route succeeds. PageSpeed skipped: admin only.

**Where to find it:** admin Home, above Tasks

<a id="adm-069"></a>
#### ADM-071 · Friendly empty states (built 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63 (63af)_

Empty lists and hubs show a small drawing in the area colour, one sentence and, where there is a next step, one action (`src/admin/ui/EmptyState.tsx`). Collection lists tell apart nothing added yet, no search match and an empty trash. Products mention CSV import. Admin only, so no PageSpeed check.

#### ADM-075 · Reward chest (built 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63 (63at)_

Finishing a site-path stage, or all of a week's goals, opens a chest once: 25 or 50 bonus points, an admin colour theme not yet owned, or an extra streak pause week (`src/features/rewards/chest.ts`). The result is a `chest.open` reward event and shows as a celebration. No new tables. Admin only, so no PageSpeed check.

#### ADM-069 · Milestone celebrations (built 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63 (63w)_

A small card in the corner with a burst of the accent colours for: a page first published, the site's first paid order, a site path stage finished, a weekly streak of 4, 12, 26 or 52 weeks, and a site score of 80 or 90.
- Never a dialog, takes no focus, closes after 6 seconds (waits while the pointer or focus is on it) or with the close button. Only transform and opacity move; with reduced motion the card shows still, with no burst.
- Milestones that happen while the person is away (first order, stage, score, streak) show on their next admin page, within 14 days. "Your page is live" shows only at the time.
- My preferences > Points and streak > "Celebrations" (63ax) has three choices: All (milestone cards and the "+N" points flying to the counter), Milestones only (cards, no flight) and Off (neither; the points total still updates). The choice is one `eg_engage_meta` row, no new table; an earlier "off" stays off. Random meme cards (63ar) belong under All when they are merged. With reduced motion the card and the "+N" show still. The game layer switch and roles also apply.
- Milestones are 0 point rows in the rewards events table (`streak.reach`, `stage.finish`, `score.reach`), so each shows once. The streak rows are written by `award.ts`. Stage and score rows are written when 63t and 63u call `award`.
- Code: `src/features/rewards/{milestones,cheers}.ts`, `ui/MilestoneHost.tsx`, `ui/MilestoneToast.tsx` (the mascot replaces the star there when 63ar lands), `POST /api/admin-rewards`.
- Security: the new writes need a signed-in person and only touch their own record; the browser sends only an event id. Privacy erasure deletes both new keys. PageSpeed skipped: admin only.

**Where to find it:** any admin page at the moment of a milestone; My preferences > Points and streak

<a id="adm-071"></a>
#### ADM-071 · Badges and milestones (built 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63 (63x)_

Eight badges: first page, 10 posts, first sale, 100 orders, 1,000 visitors, 5 automations, a perfect SEO audit, a full year streak.
- Home shows the earned badges in colour and the one closest to done, greyed, with a progress line. My preferences ("See all badges") shows all eight. My preferences stands in for "the profile": the admin has no other profile page.
- Pages, posts, automations and the year streak count the person's own work. Sales, visitors, automations and the SEO audit are shown to admins only, because only admins see those numbers. Sales badges need the shop on. An earned badge is never taken away.
- A badge is a 0-point reward event (`badge.<id>`, stored once) and does not count for the streak. A new badge sends `engage:celebrate` as a milestone when it is given right after a save.
- Visitors come from Google Analytics (30-day total) and are noted when an admin opens Home. The SEO badge is noted when an admin opens the SEO audit; pages set to noindex do not count. Badges never start a slow request of their own.
- Code: `src/features/rewards/{badges,badgeStore}.ts`, `src/features/rewards/ui/BadgeSection.tsx`. Personal data is in `eg_engage_meta` key `rewards_badges:<id>`, deleted by a privacy erasure. Site results are in key `rewards_facts`.
- Security: no new endpoint or package; values are bound parameters; site results are written only from admin requests. PageSpeed skipped: admin only.

**Where to find it:** Home, under Tasks; My preferences > Badges

<a id="adm-073"></a>
#### ADM-073 · Motion with purpose (built 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63 (63ah)_

Settings, product and Edit/Results tabs cross-fade with a same-document view transition (`src/admin/ui/viewTransition.ts`). Server-rendered tabs (list sections, SEO, ads, Templates hub) fade the new panel in instead, because their content arrives after the navigation. Home's stat tiles and recent activity, and settings screens still loading, show skeletons (`src/admin/ui/Skeleton.tsx`). Progress bars and rings fill when the page opens. All off under `prefers-reduced-motion`. Ring fill animates the SVG stroke (paint only, not compositor). Security: no new endpoint or package. PageSpeed skipped: admin only.

**Where to find it:** admin Home; any Settings page with tabs

<a id="adm-074"></a>
#### ADM-074 · Site health score (63u, built 24 Dec 2026)

- One 0 to 100 score from stored facts only (SEO audit, broken links, PageSpeed, security, site health, alt text, page freshness, automations). A part whose feature is off is left out; a check never run earns nothing until it is run.
- Screen `/admin/site-score` lists each point lost with the fix; Home shows the score. Worked out hourly by the `site-score` job and when the screen is opened with a score over an hour old.
- Others read it with `loadSiteScore()` (`src/features/siteScore/store.ts`) and `scoreDaysAgo`.
- PageSpeed check skipped: admin only.

<a id="adm-076"></a>
#### ADM-076 · Rewards shop (built 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63 (63au)_

Points buy admin palettes (Sunset, Ocean, Neon, Forest; each passes the admin accent contrast check), bronze, silver and gold photo frames, and streak pause weeks (up to 4 saved). Spending never lowers the points total.
- A palette changes the accent colour for that person only, over the owner's accent. A pause week is used only for a missed week that the free monthly pause does not cover.
- No new table: `eg_engage_meta` key `rewards_inventory:<id>`, deleted by a privacy erasure. The reward chest (63at) writes to the same record.
- Code: `src/features/rewards/{catalogue,inventory,shop,themes}.ts`, `src/admin/ui/RewardsShop.tsx`, `POST /api/admin-rewards-shop`.
- Security: signed-in person only, rate limited, prices held on the server. PageSpeed skipped: admin only.
- Left out: mascot outfits (parked with 63ar).

**Where to find it:** My preferences > Rewards shop

<a id="adm-075"></a>
#### ADM-075 · Weekly goals (built 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63 (63v)_

Three small goals each Monday (site time zone), picked from the largest gaps in the site score. Finishing all three fills a ring on Home.
- Publishing a post, improving a page or post, and publishing a page fill a week with fewer than three score gaps the person can close. People only get goals their role can do, and no post goal while the blog is off.
- Progress is the larger of the person's own actions and how much the gap has shrunk. It never goes down, and a missed week costs nothing. A goal left open goes behind the others next week.
- Each goal is a built-in automation, switched on to begin with (Matt, 24 Dec 2026). Turning one off or deleting it stops that goal being offered; a deleted one is not added again. These runs earn no points.
- Each picked goal is also a task on the person's homepage task list, ticked off when the goal is finished. Last week's goal tasks are put away, with no due date and nothing marked overdue.
- Code: `src/features/rewards/{goals,goalStore,goalAutomations}.ts`, `src/views/dashboard/WeeklyGoals.tsx`. Saved picks are in `eg_engage_meta` key `rewards_goals:<id>`, deleted by a privacy erasure.
- Security: no new endpoint or dependency; every value is a bound parameter; the game layer gate is asked before anything is read or written. PageSpeed skipped: admin only.

**Where to find it:** Home, "This week's goals"; Settings > Automations; the homepage task list

<a id="adm-077"></a>
#### ADM-077 · Site-owner levels (built 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63 (63aq)_

Points add up to seven levels: Spark (0), Builder (100), Maker (300), Launcher (600), Grower (1,000), Automator (1,750), Legend (3,000).
- The level is worked out from the points total, so there is no new table or column. Code: `src/features/rewards/levels.ts` (`levelOf`).
- A level-up writes one 0 point `level.reach` reward event and shows the biggest milestone card, with "Download card" (a picture drawn in the browser, `ui/levelCard.ts`).
- The points popover shows the level, the points to the next one and the same download.
- Security: no new request or input; the server decides the level. PageSpeed skipped: admin only.

**Where to find it:** the points number in the admin sidebar; the card at the moment of a level-up

<a id="adm-078"></a>
#### ADM-078 · Trophy room (63av, built 24 Dec 2026)

- The Badges section is now the trophy room: level and points, points this week, longest streak, earned badges, and the next badge with its progress. My preferences also lists the badges still open.
- Earned badges are the sticker wall. There are no separate stickers, and meme cards wait for 63ar.
- No new table or endpoint. Security: only the signed-in person's own figures are read. PageSpeed skipped: admin only.

**Where to find it:** Home, under Tasks; My preferences

#### ADM-090 · Weekly note "Your site this week" (built 24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63 (63z)_

On Thursday at 9:00 (site time) each person with points and streaks on gets one note: streak, site score and its change over 7 days, one next step (first Home task, else the biggest site-score gap they can fix) and a "Commit to my next step" button.
- Email by default. A person can choose a notification on their device instead, or off, in My preferences. Never both, never more than one a week: the week is claimed before sending, so a failed send is skipped, not repeated.
- One click to stop: a signed link (`/api/site-nudge-stop`, GET only asks, POST stops), the mail app's unsubscribe button and a "Stop" action on the notification.
- A built-in automation, "Weekly note: Your site this week", on by default (Settings > Automations): turn it off or change its day and time there. Each note also adds a task with the next step. Sends nothing on staging, with the rewards switch off, or without `SITE_URL` and `ENGAGE_SECRET`.
- Code: `src/features/rewards/{nudge,nudgeSend,nudgeStore,streakWords}.ts`. Data: `eg_engage_meta` keys `nudge_choice:<id>` and `nudge_sent:<id>`, deleted by a privacy erasure.
- Not included: time saved (63n is not built).
- Security: the stop token is an HMAC with its own purpose and names one person, task text is never parsed as a link, the preference POST needs a signed-in panel user and is rate limited. PageSpeed skipped: admin and email only.

**Where to find it:** My preferences > Points and streak > Your site this week

#### ADM-091 · Recipe gallery (built 24 Dec 2026)

- [x] 63m Twenty recipes on Settings > Automations in four groups (Sell more, Save time, Stay safe, Grow), each with an on/off switch, off until switched on. Code: `src/features/automations/recipes.ts`, `recipeState.ts`, `checks.ts`; new `site_check` step; emails can go to the paying customer or new member. No new tables. Admin-only, so PageSpeed was skipped.
<a id="adm-092"></a>
#### ADM-092 · Automation health (24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63q_

- [x] 63q A failed automation shows a red mark on its card, on the Automations menu entry and on Home, with Retry and Turn off. Ten failures in a row (was three) switches it off and says so. Retry continues the same run at the failed step, so finished steps are not repeated. Code: `src/features/automations/health.ts`, `store.ts`, `runner.ts`. No new tables. Admin only, so PageSpeed was skipped.

**Where to find it:** `/admin/settings/automations`, admin Home

<a id="adm-093"></a>
## ADM-093 · Draft with AI on copy fields (63p, 24 Dec 2026)

Empty summary, short product description, search title and description, and automation email subject and message fields have a Draft with AI button. It uses the shared writing rules, AI key and monthly cap, and saves nothing by itself. Home has "Make a whole section" for admins. New recipe "Draft missing descriptions" (off until switched on). No new tables or packages. Security: signed-in editors only, origin check, shared hourly limit, capped input. PageSpeed skipped: admin only.

<a id="adm-094"></a>
## ADM-094 · Time saved counter (24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63n_

- Automation steps, alt texts written and items created in bulk are counted per month in `eg_engage_meta` (`time_saved:<YYYY-MM>:<kind>`, UTC month). No table or migration.
- Home and the weekly note show "Engage saved you 6 h 40 min this month" once there is something to show.
- Settings > Automations shows the total and lets an admin change the minutes per kind. Counts are stored, so a change re-works the total.
- Counting starts with this release; earlier runs are not counted.
- Security: same admin-only route with the origin guard, bound SQL only, no new packages. PageSpeed skipped (admin only).

#### ADM-095 · Automation tips from behaviour (built 24 Dec 2026)

- [x] 63o From the third manual CSV export, shipment or email resend, admins see one "Do this automatically?" line on Home and Settings > Automations, switching the matching recipe on or dismissing it for good. Counts and dismissals are `eg_engage_meta` rows: no new table or migration. Code: `src/features/automations/tips.ts`, `ui/TipLine.tsx`. Security: admin-only route with the origin guard, bound SQL only, no new packages. PageSpeed skipped (admin only).

<a id="adm-097"></a>
#### ADM-097 · Sixteen AI providers with keys on Settings, AI writing (30 Dec 2026)

Gemini plus 13 OpenAI compatible providers (`src/features/ai/compatible.ts`; Copilot means an Azure AI Foundry key, it has no API of its own) join Claude and OpenAI. Keys are encrypted in `eg_engage_meta`; model, address and default provider are editable. Default addresses and models for Meta, Tencent and Perplexity were not confirmed against vendor docs. PageSpeed check skipped: admin only.

## Part 2: Log by date

### 30 Dec 2026

- [ADM-097](#adm-097) Sixteen AI providers

### 24 Dec 2026

- [ADM-096](#adm-096) Built-in writing checker (64)
- [ADM-095](#adm-095) Automation tips from behaviour (63o)
- [ADM-093](#adm-093) Draft with AI (63p)
- [ADM-092](#adm-092) Automation health (63q)
- [ADM-094](#adm-094) Time saved counter (63n)

- [ADM-091](#adm-091) Automation recipe gallery (63m)
- [ADM-078](#adm-078) Trophy room (63av)
- [ADM-079](#adm-079) Automations conditions and new steps (63l)
- [ADM-076](#adm-076) Rewards shop (63au)
- [ADM-075](#adm-075) Weekly goals (63v)
- [ADM-090](#adm-090) Weekly note "Your site this week" (63z)
- [SPD-023](#spd-023) Home paints before its heavy parts (63an)
- [ADM-073](#adm-073) Motion with purpose (63ah)
- [ADM-072](#adm-072) Admin colour from the brand colour (63ak)
- [ADM-068](#adm-068) Weekly team board (63y)
- [ADM-075](#adm-075) Reward chest (63at)
- [ADM-069](#adm-069) Milestone celebrations (63w)
- [ADM-071](#adm-071) Friendly empty states (63af)
- [ADM-070](#adm-070) Site path on Home (63t)
- [ADM-071](#adm-071) Badges and milestones (63x)
- [ADM-074](#adm-074) Site health score (63u)
- [ADM-066](#adm-066) Points for real actions (63ap)
- [ADM-077](#adm-077) Site-owner levels (63aq)
- [ADM-068](#adm-068) Rounder, warmer admin cards (63ag)
- [ADM-067](#adm-067) Celebrations use only our own art (63as)
- [ADM-064](#adm-064) Colour on admin headers, sidebar, buttons and progress (63al)
- [ADM-063](#adm-063) Weekly creation streak (63s)
- [ADM-061](#adm-061) Admin colour roles (63ad)
- [ADM-060](#adm-060) Rewards event table
- [ADM-059](#adm-059) 63ab Guard rails for the admin game layer
- [BLD-103](#bld-103) Task 62 leftovers: translated builder and menus, removed people locked out, clearer sidebar
- [BLD-102](#bld-102) Live check page fixes
- [ADM-070](#adm-070) Templates hub boxes off Tailwind (63ai)
- [ADM-065](#adm-065) Home in colour (63ae)
- [ADM-066](#adm-066) Values written on admin charts (63aj)
- [ADM-062](#adm-062) Bold admin colour system (63ac)
- [ADM-058](#adm-058) AI skills
- [COM-064](#com-064) Coupon limits and verified buyers fixed, failing int specs back in CI
- [ADM-057](#adm-057) Task 61 leftovers: embedded lists, one Google connect card and a separate customer portal look
- [STY-023](#sty-023) Email colours follow Theming, with an override per colour
- [ADM-056](#adm-056) Task list filters, details popup and reassigning with approval

### 23 Dec 2026

- [ADM-054](#adm-054) Homepage task list: setup steps as assignable tasks
- [ADM-055](#adm-055) Settings > Automations: flows, approval requests and approving from the task list

### 21 Dec 2026

- [BLD-101](#bld-101) Task 62 visual builder usability review
- [ADM-052](#adm-052) One Users screen: tiers tab, bulk add popup and bulk change dropdown, user detail cards

### 19 Dec 2026

- [ADM-053](#adm-053) Task 62 admin usability review: settings, forms, media and sidebar

### 15 Dec 2026

- [SPD-022](#spd-022) Automatic updates for lean installs: on by default, waits 3 days, small updates only, emails admins
- [ADM-051](#adm-051) Task 61 settings redesign: six tabbed pages, search, Tools menu group

### 14 Dec 2026

- [STY-022](#sty-022) Task 60 theme builder: calendar, charts and components themeable, kitchen-sink live preview, quick start, saved themes, export and import, site and style guide import

### 8 Dec 2026

- Template live checks on gracengatsby (8 Dec 2026, Claude): preview as on a sample post works in the template editor; site template save, form delete and saving a page with a duplicated block pass after the fixes; loops open in the builder and show date and category on the blog archive. Remaining findings are in Task 2b.
- Form live checks passed on gracengatsby (8 Dec 2026, Claude): "Where each form is used" lists the page using a form, and a Form block saves with a chosen form (no "no such column: form_id" error). Findings are in Task 2b.
- Visual editor live checks passed on gracengatsby (8 Dec 2026, Claude): editor keyboard shortcuts, history and revisions, and custom attributes with onclick dropped; mobile-only styles, device visibility and display rules (language, time window, weekday) checked live. Findings are in Task 2b.
- Live check fixes: Loop element no longer crashes the visual editor (tree walkers iterated the numeric `columns` setting as a column list); a refused save in the visual editor now shows the server reason (for example a Form element with no form); carton quantity rounds on blur; affiliate visit is re-sent when the UTM values change in the same tab (the per tab guard hid UTM on repeat visits). Booking admin is `/admin/bookings`; event trash is a soft trash (`trashedAt`), so the row staying in D1 is by design (PR 909, Claude, 8 Dec 2026).
- Live check fixes: admin checkbox wrapping and Is Homepage overlap fixed (Shine rule hit the wrapper div); media tag form labels; tag, affiliate and taskboard dialogs are in-page; Workers fetch used `redirect: "error"` (unsupported on Workers, threw on every call), which broke template libraries, reference sources and the webhook address check, now `manual`; added `/api/health`; post tags now saved (tags array was never wired to `eg_posts_tags`); post body no longer required (layout-only posts; this also stops trash failing); settings search no longer lists fields of hidden groups (PR 908, Claude, 8 Dec 2026).
- Live checks on gracengatsby passed (8 Dec 2026, Claude): the passkey skip two-step migration and the privacy requests migration are in `eg_migrations` once. Sections 2 to 13 re-run with seeded ZZ-LC-TEST data: API-needed items moved to section 38, Matt-only items to section 39; editor items still open.
- Group C live checks on gracengatsby passed in part (8 Dec 2026, Claude, test data removed): conditional blocks by weekday, language and time window, aria-label kept and onclick dropped on blocks, free event capacity and Sold out, calendar feed with private key, booking move to a new time, nested shop and blog category pages, chart and table elements. Partly passed items stay open in docs/live-checks.md.
- Live checks 5.1, 5.3 and 5.8 passed on gracengatsby (inbound webhook signed POST creates a page, wrong secret refused with 401, rotated secret works; Claude, 8 Dec 2026, test data removed). Also passed (Claude, 8 Dec 2026): dashboard sign-in cards (18c), session location and self-service delete (18h), Google Analytics card link (17h), affiliate tracking cookie and visit (26a), affiliate dashboard (26c), easy affiliate setup (26e); and: structured data on home (16g), SEO audit site-wide lights (16h), no em dashes on /faq (16j), Google Analytics link on Tracking (17h), media tag parent and child (14b); and: CI green on main (section 19), SMS switch column on live D1 and Postmark webhook with no key returns 401 (section 22). Also passed on live D1 (Claude, SELECT only): `20270201_100000_error_alert_settings` (section 8), `20270128` blog builder settings (section 12), `20270304_100000_webhook_redaction_inbound` (section 5). Items removed from `docs/live-checks.md`; no code change.
- [SEC-063](#sec-063) Access control and IDOR audit: High, Medium and most Low findings fixed
- [SEC-059](#sec-059) Auth and sessions audit: four High and four Medium findings fixed

### 7 Dec 2026

- [SEC-062](#sec-062) Cryptography and secrets audit fixes
- [SEC-060](#sec-060) AI and LLM audit fixes
- [SEC-061](#sec-061) Audit 4 API and business logic fixes (cart read, booking hold race, refund permissions, order money fields, SES topic, REST limit, unlock)
- [SEC-059](#sec-059) Audit 3 injection and input validation fixes (15 findings)
- [SEC-058](#sec-058) Task 1 closed: whole-app security audit, six rounds

### 5 Dec 2026

- [SPD-021](#spd-021) Task 2 closed: static admin, R2 data and cold-start fixes

### 3 Dec 2026

- [SPD-020](#spd-020) Task 3 update popup release notes closed (releases published up to v1.5.10)

### 2 Dec 2026

- [ADM-050](#adm-050) Task 59 per-person admin sidebar (59c dock tabs open; live check in Task 47)
- [ADM-049](#adm-049) Task 58 Cmd+K command palette (live check in Task 47)
- [SEO-028](#seo-028) Task 56 disallow AI training in robots.txt (live check in Task 47)
- [SEO-027](#seo-027) Task 55 Live or Staging status and hide from search engines (live check in Task 47)
- [SEO-026](#seo-026) Task 51 WordPress import from a live site (live check in Task 47)
- [BLD-100](#bld-100) Task 46 examples from core elements (live check in Task 47)
- [SPD-019](#spd-019) Task 1 closed speed items moved here

- Plugin system declined by Matt, nothing built (ADM-048).

- [ADM-047](#adm-047) Task 50 real-time co-editing (live check in Task 47)
- [ADM-045](#adm-045) Task 52 content calendar (live check in Task 47)
- [SEC-057](#sec-057) Task 57 sign-up by email domain (live check in Task 47)

### 1 Dec 2026

- [ADM-044](#adm-044) Task 49 EmDash gap list (decision pending: which gaps to build)
- [ADM-041](#adm-041) Task 27 admin settings clean tables closed (live checks in Task 47)
- [ADM-042](#adm-042) Task 48 Claude footer stripped from merged PR bodies
- [ADM-043](#adm-043) Task 29 Taskboard (Kanban) closed
- [BLD-100](#bld-100) Task 15 34h4 Shared style classes
- [BLD-098](#bld-098) Task 15 34h3 Reusable section properties
- [BLD-099](#bld-099) Task 15 34h2 Interactions: trigger and action rows on every element
- [BLD-098](#bld-098) Task 15 34d2 custom elements, product templates, configurator cart hand-off
- [SEC-056](#sec-056) Task 37 CSP script nonces and Reporting API; Task 37 closed
- [MED-014](#med-014) Media leftovers closed: media tree, AI tagging, backup destinations
- [MED-015](#med-015) Task 7 company-protected downloads closed
- [ADM-045](#adm-045) Task 17 multi domain gaps: 36a, 36b, 36f built; 36c to 36e parked

### 30 Nov 2026
- Task 4 leftovers closed (1 Dec 2026): items 41a to 41c built earlier (see above); access helper wiring moved to Task 31 (needs org columns first); bid migration check moved to Task 47; WebDAV backups dropped (not requested); facts editor and permalinks note was stale (queued under the old number).

- [STY-020](#sty-020) Task 25 style picks and site defaults for charts, maps and effects
- [COM-061](#com-061) Task 30 donation extras: monthly toggle, campaign total, tax receipt
- [COM-062](#com-062) Task 30 bulk create batch history and 30 day undo
- [COM-063](#com-063) Task 30 bulk create screen translated, template choice settled

- [COM-060](#com-060) Task 30 product editor tabs and first-product checklist

- [COM-059](#com-059) Task 30 carton and pallet packaging per variation

- [COM-058](#com-058) Task 30 carton wording in cart, account, refund panel and manifest

- [FRM-013](#frm-013) Task 39 comments closed: pages, products, element, own edit, report, paging, notices, ban list

### 29 Nov 2026

- [BLD-098](#bld-098) Task 15 34c2 Calendar leftovers: category, tags, time zone, embed, bookings source
- [BLD-097](#bld-097) Task 23 site planner review: questions, connections, overview, themes, wireframes
- [ADM-040](#adm-040) Task 22 home page AI assistant
- [MED-013](#med-013) Advanced search without the Asset manager, AI tag suggestions to accept
- [STY-019](#sty-019) Task 21 Shine and Spark review, widgets add-on, Skeleton picker
- [MED-012](#med-012) Task 41 closed: Media stays a CMS asset library, full DAM dropped
- [MED-011](#med-011) Media share link password limit and rendition browser cache
- [INT-020](#int-020) Task 11 11x Weather element uses the saved weather connection
- [I18N-019](#i18n-019) Twenty more admin and portal languages (Task 53, built 2 Dec 2026)
- [I18N-018](#i18n-018) Task 30 wholesale, packaging and pickup field text in all languages
- [I18N-014](#i18n-014) Task 16 regions: domain currency, region choice
- [I18N-015](#i18n-015) Task 16 more translatable text
- [I18N-016](#i18n-016) Task 16 email wording per language
- [I18N-017](#i18n-017) Task 16 hard-coded English check
- [FRM-012](#frm-012) Task 39 comments privacy export and erase, sort, schema.org markup

### 28 Nov 2026

- [I18N-013](#i18n-013) Task 2 promo badge field descriptions
- [BLD-096](#bld-096) Task 20 Talk to a selected element: explain, placement, rules
- [BLD-094](#bld-094) Task 18 dynamic link and image sources
- [BLD-095](#bld-095) Task 19 Scroll-linked motion and page loading screen
- [BLD-090](#bld-090) Task 3 Before and after and Popup elements, Spark and Shine audit closed
- [BLD-093](#bld-093) Task 12 field kit patterns: units, Normal | Hover tabs, breakpoints
- [BLD-092](#bld-092) Task 12 motion, background, divider and transform controls
- [BLD-091](#bld-091) Task 12 design panel parity, second slice

### 29 Nov 2026

- [COM-052](#com-052) Task 32 tracking emails editable, order completes, Delayed filter
- [COM-053](#com-053) Task 32 shop subscription dunning
- [COM-054](#com-054) Task 32 round 2 translations, first part
- [COM-055](#com-055) Task 32 round 2 translations, second part
- [COM-056](#com-056) Task 32 carrier tracking polling (Australia Post, DHL, UPS, FedEx)
- [COM-057](#com-057) Account Quotes section in other languages (12c leftover, built 29 Nov 2026)

### 23 Nov 2026

- [BLD-088](#bld-088) Task 10 29b Form styling options
- [BLD-087](#bld-087) Task 10 29e and 29c Template author and date conditions, age gate per country
- [SEO-027](#seo-027) Task 15 34h6 Releases
- [SEO-029](#seo-029) Task 6 content and SEO gaps closed
- [SEO-028](#seo-028) 16f FAQ related questions and site search
- [SEO-026](#seo-026) Redirect popup when an address changes
- [BLD-086](#bld-086) Task 10 29a Chart screen reader summary
- [BLD-085](#bld-085) Task 10 29d Cart, Checkout and Mini cart elements
- [BLD-089](#bld-089) Map options (button or auto, markers, label) and editor gear menu with Clear cache
- [BLD-084](#bld-084) Task 10 29d Product meta brand and tags, variation images
- [BLD-083](#bld-083) Task 10 29b My account element
- [BLD-082](#bld-082) Task 3 chart and table data, grid editor, Spark carousel, flip and typed text
- [BLD-090](#bld-090) Task 9 leftovers built in engage-templates
- [BLD-081](#bld-081) Task 9 content, layout and marketing options and examples
- [BLD-080](#bld-080) Hover gradient background
- [BLD-079](#bld-079) Task 15 34a2 Timeline from events or posts
- [BLD-078](#bld-078) Theme colour tokens on every design colour field
- [BLD-077](#bld-077) Task 10 29e Cart and order display conditions
- [BLD-076](#bld-076) Shape divider width, invert and bring to front
- [BLD-075](#bld-075) Task 10 29d Pay button
- [BLD-074](#bld-074) Hover blend mode and hover text stroke
- [BLD-073](#bld-073) Font family per device
- [BLD-072](#bld-072) Task 15 34g2 Poll element
- [BLD-071](#bld-071) Background colour per device
- [BLD-070](#bld-070) Task 15 34g2 Floating action button
- [BLD-069](#bld-069) Task 15 34d 3D viewer and product configurator
- [BLD-068](#bld-068) Border width per device
- [BLD-067](#bld-067) Position offsets with units per device
- [BLD-066](#bld-066) Task 15 34i AI on any selected element
- [BLD-065](#bld-065) Blend mode per device
- [BLD-064](#bld-064) Line height and word spacing units per device
- [BLD-068](#bld-068) Task 15 34h Oxygen and Storyblok parity check
- [BLD-063](#bld-063) Task 15 34g Elfsight catalogue sweep
- [BLD-062](#bld-062) Transform controls as popover groups
- [BLD-100](#bld-100) Task 15 34h4 Shared style classes
- [BLD-061](#bld-061) Task 15 34e Archive filters
- [BLD-060](#bld-060) Task 12 gradient kinds and second shadow layer (31e part)
- [BLD-059](#bld-059) Task 12 heading tag choice and per-device text styling (31e part)
- [BLD-058](#bld-058) Task 15 34f Slider options
- [BLD-045](#bld-045) Task 15 34c Calendar element
- [BLD-057](#bld-057) Task 12 image mask and link rel options (31e part)
- [BLD-056](#bld-056) Task 15 34c Calendar element
- [BLD-055](#bld-055) Task 12 image placement and overline
- [BLD-049](#bld-049) Task 11 maps and weather connections (23 Nov 2026)
- [BLD-050](#bld-050) Task 12 border sides, custom shadow, 20 dividers
- [BLD-052](#bld-052) Task 13 container layout (32a)
- [BLD-053](#bld-053) Task 13 legacy block conversion (32b)
- [BLD-054](#bld-054) Task 13 reusable section inputs (32c)
- [BLD-044](#bld-044) Task 15 34b Social feeds, wall and embeds
- [BLD-043](#bld-043) Task 15 34a Timeline element
- [BLD-045](#bld-045) Task 12 editor contrast and blue dark mode
- [BLD-046](#bld-046) Task 12 panels and mechanics
- [BLD-047](#bld-047) Task 12 field kit and first design controls
- [BLD-048](#bld-048) Task 12 reference matrix and Font Awesome Pro
- [BLD-051](#bld-051) Task 14 templates, examples and theme builder (33a to 33i)
- [STY-014](#sty-014) 40d third batch and data source (23 Nov 2026)
- [STY-015](#sty-015) 40d second batch (23 Nov 2026)
- [STY-016](#sty-016) 40d (part)
- [STY-017](#sty-017) 40c Tables
- [STY-018](#sty-018) 40b Charts

### 22 Nov 2026

- [SEO-025](#seo-025) Task 8 blog builder editable question sets
- [ADM-039](#adm-039) 41b
- [BLD-037](#bld-037) 16h Convert text to list or table in the visual editor (built 22 Nov 2026)
- [BLD-038](#bld-038) Task 10 widgets batch 1: world clock, progress tracker, dark mode toggle, bigger charts (22 Nov 2026)
- [BLD-039](#bld-039) Task 10 widgets batch 2: product images, stock, short description, meta (22 Nov 2026)
- [BLD-040](#bld-040) Task 10 widgets batch 3: sitemap and age gate (22 Nov 2026)
- [BLD-041](#bld-041) Task 10 display conditions batch 4: device, country, query parameter, cookie (22 Nov 2026)
- [BLD-042](#bld-042) Task 10 chat button batch 5 (22 Nov 2026)
- [EVT-011](#evt-011) 16g Event page type on posts (built 22 Nov 2026)
- [FRM-008](#frm-008) Site-wide CAPTCHA keys, test and look (Task 5, 21a, built 22 Nov 2026)
- [FRM-011](#frm-011) Task 15 34h5b Shared lists on custom fields
- [FRM-010](#frm-010) Task 15 34h5 Datasources: shared option lists
- [FRM-009](#frm-009) Spam folder, rule actions and Akismet (Task 5, 21b, built 22 Nov 2026)
- [I18N-012](#i18n-012) 41a
- [INT-019](#int-019) Task 15 34j Two-way Google Calendar sync
- [INT-018](#int-018) Task 9, 28d Live review sources (built 22 Nov 2026)
- [SEO-020](#seo-020) 16p Audit columns: image file sizes and last modified (built 22 Nov 2026)
- [SEO-021](#seo-021) 16e Visitor-facing blog links follow the blog address (built 22 Nov 2026)
- [SEO-022](#seo-022) 16d Manual Breadcrumbs follows the sitewide settings (built 22 Nov 2026)
- [SEO-023](#seo-023) Task 7 Add several pages on the Pages screen (22 Nov 2026)
- [SEO-024](#seo-024) Task 6 items 16m, 16n, 16o: accessibility in the SEO review, snippets and PageSpeed checklist, site audit dash
- [SPD-018](#spd-018) 41c

### 21 Nov 2026

- [SEC-053](#sec-053) Admin two-step on by default and 30-day sign-ins (21 Nov 2026)
- [SEC-054](#sec-054) Step-up confirmation for adding administrators (21 Nov 2026)
- [SPD-015](#spd-015) One-click updates, tables and code separate (built 21 Nov 2026)
- [SPD-016](#spd-016) Update popup live check (21 Nov 2026, PRs 531, 532)
- [SPD-017](#spd-017) One update popup, stable Shine/Spark URLs (built 21 Nov 2026)

### 20 Nov 2026

- [I18N-011](#i18n-011) Hebrew admin and portal language (20 Nov 2026)
- [STY-012](#sty-012) Shine and Spark from their releases, plus Front-end files (20 Nov 2026)
- [STY-013](#sty-013) Fonts never bundled; Open Sans is the default (20 Nov 2026)

### 18 Nov 2026

- [SPD-014](#spd-014) Lean installer with remote updates (built 18 Nov 2026, v1.2.0)

### 17 Nov 2026

- [ADM-026](#adm-026) 18j taskboard company scope (built 17 Nov 2026)
- [ADM-027](#adm-027) Task 14b leftovers (tag chips)
- [ADM-028](#adm-028) Task 14c (S3-compatible backup target)
- [ADM-029](#adm-029) A person per section (12e leftover, built 17 Nov 2026)
- [ADM-030](#adm-030) Approver picker for non-staff people (12e leftover, built 17 Nov 2026)
- [ADM-031](#adm-031) Reassigning a review and stand-ins (12e leftover, built 17 Nov 2026)
- [ADM-032](#adm-032) Overdue tag in the review queue (12e leftover, built 17 Nov 2026)
- [ADM-033](#adm-033) Review due days and overdue reminder (12e leftover, built 17 Nov 2026)
- [ADM-034](#adm-034) Tasks 4, 5, 6 leftovers (17 Nov)
- [ADM-035](#adm-035) Tasks 7 to 10 leftovers (17 Nov 2026)
- [ADM-036](#adm-036) Tasks 8 to 10 second batch (17 Nov 2026)
- [ADM-037](#adm-037) Tasks 5 and 6 follow-ups (17 Nov)
- [ADM-038](#adm-038) Task 10 activity log feed and release notes (17 Nov 2026)
- [AFF-010](#aff-010) Outbound clicks report (26d, built 17 Nov 2026)
- [AFF-012](#aff-012) Cloak switch and per-product disclosure (26d leftovers, built 29 Nov 2026)
- [AFF-011](#aff-011) 22d Franchising, first version (built 17 Nov 2026)
- [AFF-012](#aff-012) 17f Client reports, PDF and logo (built 17 Nov 2026)
- [AFF-013](#aff-013) 17f Client reports, sections, dates and Google numbers (built 17 Nov 2026)
- [AFF-014](#aff-014) 22f Client reports, first version (built 17 Nov 2026)
- [AFF-015](#aff-015) 17g Agency demos leftovers (built 17 Nov 2026)
- [AFF-016](#aff-016) 22g Agency demos, first version (built 17 Nov 2026)
- [AFF-017](#aff-017) 26b payout details and 26a bot count (built 17 Nov 2026)
- [AFF-018](#aff-018) 26c creatives kit (built 17 Nov 2026)
- [AFF-019](#aff-019) 26c member portal (built 17 Nov 2026)
- [AFF-020](#aff-020) 26a visit log (built 17 Nov 2026)
- [AFF-021](#aff-021) 26c reports (built 17 Nov 2026)
- [AFF-022](#aff-022) 26b product and tier rates (built 17 Nov 2026)
- [AFF-023](#aff-023) 26b category (tag) commission rules (built 17 Nov 2026)
- [AFF-024](#aff-024) 26b renewals and recurring commission (built 17 Nov 2026)
- [AFF-025](#aff-025) 26c affiliate webhook events (built 17 Nov 2026)
- [AFF-026](#aff-026) 26c translated affiliate emails and the now-payable email (built 17 Nov 2026)
- [AFF-027](#aff-027) 26e Affiliates page template and the welcome email (built 17 Nov 2026)
- [AFF-028](#aff-028) 26a short links (vanity codes per product) (built 17 Nov 2026)
- [COM-018](#com-018) Quote text in other languages (12c leftover, built 17 Nov 2026)
- [COM-019](#com-019) Editable quote emails (12c leftover, built 17 Nov 2026)
- [COM-020](#com-020) Quote link in the account portal (12c leftover, built 17 Nov 2026)
- [COM-021](#com-021) Files on a request (12c leftover, built 17 Nov 2026)
- [COM-022](#com-022) Request buttons (12c leftover, built 17 Nov 2026)
- [COM-023](#com-023) Form-fed requests (12c leftover, built 17 Nov 2026)
- [COM-024](#com-024) Bid mode (12c leftover, built 17 Nov 2026)
- [COM-025](#com-025) Waiting list with held places (12d leftover, built 17 Nov 2026)
- [COM-026](#com-026) Card fingerprint match for purchase limits (12d leftover, built 17 Nov 2026)
- [COM-027](#com-027) Atomic last place for purchase limits (12d leftover, built 17 Nov 2026)
- [COM-028](#com-028) Quote expiry reminder and sweep (12c leftover, built 17 Nov 2026)
- [COM-029](#com-029) Card expiry warning (13a leftover, built 17 Nov 2026)
- [COM-030](#com-030) Order bump (11h leftover, built 17 Nov 2026)
- [COM-031](#com-031) Failed payment email wording (13a leftover, built 17 Nov 2026)
- [COM-032](#com-032) Pay a quote by card (12c leftover, built 17 Nov 2026)
- [COM-033](#com-033) Purchase limit message and trusted customers (12d leftovers, built 17 Nov 2026)
- [COM-034](#com-034) Composite products (11b, built 17 Nov 2026)
- [COM-035](#com-035) Local pickup leftovers (11c, built 17 Nov 2026)
- [COM-036](#com-036) Header cart dropdown (23d)
- [COM-037](#com-037) Pre-checkout hold and countdown (23e)
- [COM-038](#com-038) Bundle holds (23e)
- [COM-039](#com-039) Elements and /cart (23d)
- [COM-040](#com-040) Cart expiry reminder (23e)
- [COM-041](#com-041) Free-shipping bar per zone (23c)
- [COM-042](#com-042) Empty cart suggestions (23c)
- [COM-043](#com-043) 23e Cart lifetime setting (built 17 Nov 2026, part)
- [COM-044](#com-044) 23c Per-line stock warnings (built 17 Nov 2026)
- [COM-045](#com-045) 23d Cart elements for the visual editor (built 17 Nov 2026, part)
- [COM-046](#com-046) 23c Gift wrap flat fee (built 17 Nov 2026, part)
- [COM-047](#com-047) 23c Cart note and gift message (built 17 Nov 2026, part)
- [COM-048](#com-048) 23c Save for later (built 17 Nov 2026, part)
- [COM-049](#com-049) 11e field mapping and update schedule (built 17 Nov 2026)
- [COM-050](#com-050) 11e feed cache (built 17 Nov 2026)
- [COM-051](#com-051) Task 11d wholesale mode (17 Nov)
- [COM-052](#com-052) Checkout order summary element (23d leftover, 29 Nov 2026)
- [EVT-005](#evt-005) Paid bookings (12b leftover, built 17 Nov 2026)
- [EVT-006](#evt-006) Event places per person (12d leftover, built 17 Nov 2026)
- [EVT-007](#evt-007) Appointments in the account portal (12b leftover, built 17 Nov 2026)
- [EVT-008](#evt-008) Booking reminder email (12b leftover, built 17 Nov 2026)
- [EVT-009](#evt-009) Service staff field and card badge (12a leftovers, built 17 Nov 2026)
- [EVT-010](#evt-010) Task 1 ticket tier pricing
- [FRM-006](#frm-006) Moderator email for new comments (22, built 17 Nov 2026, first slice)
- [FRM-007](#frm-007) Spam rules on comments and reviews (21b, built 17 Nov 2026, first slice)
- [I18N-008](#i18n-008) Approval text in the other twelve languages (12e leftover, built 17 Nov 2026)
- [I18N-009](#i18n-009) 16k Dropdown switcher and translation progress bars (built 17 Nov 2026)
- [I18N-010](#i18n-010) Task 3 translations
- [MEM-010](#mem-010) Member past-due banner (13a leftover, built 17 Nov 2026)
- [MEM-011](#mem-011) 23c Saved for later follows the account (built 17 Nov 2026)
- [SEC-034](#sec-034) Bot challenge on the PayPal buy step (12d leftover, built 17 Nov 2026)
- [SEC-035](#sec-035) Customer and member sign-in URL (19l, built 17 Nov 2026)
- [SEC-036](#sec-036) Audit drain filter and redaction (19i, built 17 Nov 2026)
- [SEC-037](#sec-037) Customer and member sign-in URL (19l, built 17 Nov 2026)
- [SEC-038](#sec-038) Guided CSP builder (19j, built 17 Nov 2026)
- [SEC-039](#sec-039) Customer and member sign-in URL (19l, built 17 Nov 2026)
- [SEC-040](#sec-040) Last sign-in on the admin user screen (18e leftover, built 17 Nov 2026)
- [SEC-041](#sec-041) IP and country blocking leftovers (19c, 19d, built 17 Nov 2026)
- [SEC-042](#sec-042) Audit log drain (19i, built 17 Nov 2026, first slice)
- [SEC-043](#sec-043) Per-route rate limit rules (19b, built 17 Nov 2026, first slice)
- [SEC-044](#sec-044) Bot detection (19k and 21c, built 17 Nov 2026)
- [SEC-045](#sec-045) Sign-in alerts (19g, built 17 Nov 2026, first slice)
- [SEC-046](#sec-046) Bulk user actions (19f, built 17 Nov 2026, first slice)
- [SEC-047](#sec-047) Ban and unban users (19e, built 17 Nov 2026, first slice)
- [SEC-048](#sec-048) Country blocking (19d, built 17 Nov 2026)
- [SEC-049](#sec-049) IP allow and block lists (19c, built 17 Nov 2026)
- [SEC-050](#sec-050) 19a CAPTCHA modes (built 17 Nov 2026)
- [SEC-051](#sec-051) 19a and 19k follow-ups (built 17 Nov 2026)
- [SEC-052](#sec-052) 19k Cloudflare signal rules (built 17 Nov 2026)
- [SEO-012](#seo-012) 16l Site planner extras (built 17 Nov 2026)
- [SEO-013](#seo-013) 16i Screen templates and staging blocks (built 17 Nov 2026)
- [SEO-014](#seo-014) 16i Coming soon email signup (built 17 Nov 2026)
- [SEO-015](#seo-015) 16d Breadcrumb schema on pages and posts follows the sitewide settings (built 17 Nov 2026)
- [SEO-016](#seo-016) Blog address (16e, built 17 Nov 2026)
- [SEO-017](#seo-017) Task 16g facts editor (17 Nov 2026)
- [SEO-018](#seo-018) Task 16f feed addresses and images (17 Nov 2026)
- [SEO-019](#seo-019) Task 16h site-wide traffic lights (17 Nov 2026)
- [SPD-013](#spd-013) Fresh install fix (PR)
- [STY-008](#sty-008) CSS modules removed (17 Nov 2026)
- [STY-009](#sty-009) Tailwind audit
- [STY-010](#sty-010) Repo renamed `asticore/effix` to `asticore/spark` (v0.4.0, `efx-` became `spark-`, `data-e
- [STY-011](#sty-011) Task 2 effects

### 16 Nov 2026

- [ADM-022](#adm-022) 32a Remove the Asticore SaaS button (built 16 Nov 2026)
- [ADM-023](#adm-023) 21j Em dashes (built 16 Nov 2026)
- [ADM-024](#adm-024) 17e Approval assigned to a named person (built 16 Nov 2026; reassign, due date and reminders still open)
- [ADM-025](#adm-025) 16g Bulk creation of pages, posts and products (built 16 Nov 2026)
- [AFF-001](#aff-001) 31d Linking to affiliate products (built 16 Nov 2026)
- [AFF-002](#aff-002) 31e Easy affiliate setup, first version (built 16 Nov 2026)
- [AFF-003](#aff-003) 31c Affiliate dashboard, first version (built 16 Nov 2026)
- [AFF-004](#aff-004) 31c emails (built 16 Nov 2026)
- [AFF-005](#aff-005) 31a attribution (built 16 Nov 2026)
- [AFF-006](#aff-006) 31e Get started checklist and share kit (built 16 Nov 2026)
- [AFF-007](#aff-007) 31b rules (built 16 Nov 2026)
- [AFF-008](#aff-008) 31b Commissions and manual payouts (built 16 Nov 2026, first version)
- [AFF-009](#aff-009) 31a Affiliate tracking, first slice (built 16 Nov 2026)
- [BLD-034](#bld-034) 21c Sliders (built 16 Nov 2026, extends the existing Slides element)
- [BLD-035](#bld-035) 21a A/B tests: suggestions and visual-editor editing (built 16 Nov 2026, partly; the on-canvas control and var
- [BLD-036](#bld-036) 20c Visual editor design warnings (built 16 Nov 2026)
- [COM-003](#com-003) 23e Stock hold at checkout (built 16 Nov 2026, part)
- [COM-004](#com-004) 23f Cart accessibility (built 16 Nov 2026)
- [COM-005](#com-005) 23c Coupon, shipping estimate and tax on the cart (built 16 Nov 2026, part)
- [COM-006](#com-006) 23b Mini cart drawer or dropdown (built 16 Nov 2026)
- [COM-007](#com-007) 28c Free-shipping progress bar (built 16 Nov 2026, part)
- [COM-008](#com-008) 17d Purchase limits against hoarders and bots (built 16 Nov 2026; waiting list, card fingerprint and bot chall
- [COM-009](#com-009) 17c Quote, bid and item requests (built 16 Nov 2026; card payment, bid auctions and form feed still open)
- [COM-010](#com-010) 16j Storefront currency sweep (built 16 Nov 2026; product screen redesign still open)
- [COM-011](#com-011) 16i Donations (built 16 Nov 2026; recurring and goal bar still open)
- [COM-012](#com-012) 16h Checkout handoff from forms (built 16 Nov 2026; order bump and upsell still open)
- [COM-013](#com-013) 16f Pay-later messaging (already built, verified 16 Nov 2026)
- [COM-014](#com-014) 16e Product feeds per channel and Pinterest (built 16 Nov 2026)
- [COM-015](#com-015) 16d Pricing rules by customer variables and preview (built 16 Nov 2026; wholesale mode still open)
- [COM-016](#com-016) 16c Local pickup method (built 16 Nov 2026)
- [COM-017](#com-017) 16a Carton and pallet quantity (built 16 Nov 2026)
- [EVT-003](#evt-003) 17b Booking pages, phase 1 (built 16 Nov 2026 on the proposed defaults in `the Bookings plan appendix of `docs
- [EVT-004](#evt-004) 17a Service products (built 16 Nov 2026; deposit and booking still open)
- [FRM-003](#frm-003) 26b Spam rules for forms (built 16 Nov 2026, forms only)
- [FRM-004](#frm-004) 27b Moderation (built 16 Nov 2026, first slice)
- [FRM-005](#frm-005) 27a Comments on blog posts (built 16 Nov 2026, first slice)
- [I18N-007](#i18n-007) 21k Languages (built 16 Nov 2026, the switcher style; the translations table already existed; language-specifi
- [INT-012](#int-012) 25b Native live chat, first version (built 16 Nov 2026)
- [INT-013](#int-013) 30a AI site chatbot, first version (built 16 Nov 2026)
- [INT-014](#int-014) 17h Google Analytics link (built 16 Nov 2026)
- [INT-015](#int-015) 22h Google Analytics user_id (built 16 Nov 2026)
- [INT-016](#int-016) 21b Ads and Pinterest (built 16 Nov 2026, partly)
- [INT-017](#int-017) 18b Live order tracking (built 16 Nov 2026; Sendle polling and a webhook built, other carriers need live check
- [MED-005](#med-005) 29g Previews, renditions, import, quotas (built 16 Nov 2026)
- [MED-006](#med-006) 29c Search and filters (built 16 Nov 2026; part of the Asset manager, switch on under Site Settings, Features)
- [MED-007](#med-007) 29d Versions and safe delete (built 16 Nov 2026; part of the Asset manager, switch on under Site Settings, Fea
- [MED-008](#med-008) 29b and 29e Asset manager, first slice (built 16 Nov 2026; switch on under Site Settings, Features, Asset mana
- [MED-009](#med-009) 19b Media tags and sub-tags (built 16 Nov 2026; switch on under Site Settings, Features, Media tags)
- [MED-010](#med-010) 19a Media tree view (built 16 Nov 2026)
- [MED-013](#med-013) Advanced search without the Asset manager, AI tag suggestions to accept (29 Nov 2026)
- [MED-012](#med-012) Media as a CMS asset library, full DAM dropped (29 Nov 2026)
- [MED-011](#med-011) Media share link password limit and rendition browser cache (29 Nov 2026)
- [MEM-005](#mem-005) 18j Organisation access helper (built 16 Nov 2026)
- [MEM-006](#mem-006) 18a Dunning and retry for failed membership payments (built 16 Nov 2026; card-expiring warning and live Stripe
- [MEM-007](#mem-007) Task 22c company theming and portal layout (16 Nov)
- [MEM-008](#mem-008) Task 22a ownership transfer and delegation (16 Nov)
- [MEM-009](#mem-009) Task 22a (now 17a) ownership transfer and delegation (16 Nov)
- [SEC-006](#sec-006) 18l leftovers (built 16 Nov 2026)
- [SEC-007](#sec-007) 18g Username sign-in (built 16 Nov 2026)
- [SEC-008](#sec-008) Task 20a SAML 2.0, sign-in button and self-service setup (16 Nov 2026)
- [SEC-009](#sec-009) 25c Device authorisation and 25d MCP endpoint (built 16 Nov 2026; part of AI agent access)
- [SEC-010](#sec-010) 25b SCIM provisioning (built 16 Nov 2026; part of Single sign-on)
- [SEC-011](#sec-011) 25a Single sign-on per organisation, OpenID Connect (built 16 Nov 2026; also covers the OIDC part of 22b)
- [SEC-012](#sec-012) 23a1 Pending two-step token bound to the browser (built 16 Nov 2026; completes 23a1)
- [SEC-013](#sec-013) 23h Account switcher (built 16 Nov 2026; shows on the customer account screens and the sign-in screens once so
- [SEC-014](#sec-014) 25d AI agent access, first slice (built 16 Nov 2026)
- [SEC-015](#sec-015) 23k OpenAPI for auth endpoints (built 16 Nov 2026)
- [SEC-016](#sec-016) 23a2 Google connection reuses the sign-in client (built 16 Nov 2026)
- [SEC-017](#sec-017) 23a1 Pending two-step token single use (built 16 Nov 2026, part)
- [SEC-018](#sec-018) 23g Guest accounts and 28a Account cart with merge on sign-in (built 16 Nov 2026; live check in Live checks)
- [SEC-019](#sec-019) 23g Passkey as a second sign-in step (built 16 Nov 2026; live check in Live checks)
- [SEC-020](#sec-020) 23d More social providers, generic OpenID Connect and Google One Tap (built 16 Nov 2026; every provider is off
- [SEC-021](#sec-021) 23i Access tokens, signing keys and one-time tokens (built 16 Nov 2026; needs API keys switched on in Settings
- [SEC-022](#sec-022) 23h Session location and self-service delete (built 16 Nov 2026, part)
- [SEC-023](#sec-023) 23l Who can sign in with what (built 16 Nov 2026, part)
- [SEC-024](#sec-024) 29a Folders as records (built 16 Nov 2026)
- [SEC-025](#sec-025) 23a Verify auth behaviours (checked 16 Nov 2026)
- [SEC-026](#sec-026) 23c new sign-ups and active sessions (built 16 Nov 2026)
- [SEC-027](#sec-027) 23b switches on the Authentication overview (built 16 Nov 2026)
- [SEC-028](#sec-028) 24h Disposable email blocking (built 16 Nov 2026, member sign-up)
- [SEC-029](#sec-029) 24a Challenge on sign-in, register and forgot password (built 16 Nov 2026, member screens)
- [SEC-030](#sec-030) 18e leftovers built (16 Nov 2026)
- [SEC-031](#sec-031) 23e Last used badge (built 16 Nov 2026)
- [SEC-032](#sec-032) 23c Dashboard sign-in cards (built 16 Nov 2026, part)
- [SEC-033](#sec-033) 23b Authentication overview (built 16 Nov 2026, read only)
- [SEO-006](#seo-006) 21l Site planner (built 16 Nov 2026, planning and draft pages; filling each page with the AI builder is not wi
- [SEO-007](#seo-007) 21i Coming soon and staging (built 16 Nov 2026; signup form and the visual builder for the screen are not buil
- [SEO-008](#seo-008) 21h SEO checks (built 16 Nov 2026, the broken link checker only)
- [SEO-009](#seo-009) 21g Structured data (built 16 Nov 2026, the extra types)
- [SEO-010](#seo-010) 21f Blog RSS (built 16 Nov 2026; the knowledgebase part is not built)
- [SEO-011](#seo-011) 21d Breadcrumb styling (built 16 Nov 2026)
- [SPD-012](#spd-012) Next.js security patch (16 Nov)
- [STY-006](#sty-006) 20b Size checks (built 16 Nov 2026)
- [STY-007](#sty-007) 20a State contrast tests (built 16 Nov 2026)

### 15 Nov 2026

- [ADM-021](#adm-021) Task 7, 15 Nov 2026, PR pending
- [COM-002](#com-002) Task 4 (part), 15 Nov 2026, PR pending
- [EVT-002](#evt-002) Task 1 (events and tickets), 15 Nov 2026, PR pending
- [I18N-005](#i18n-005) Tasks 5 and 6, 15 Nov 2026, PR pending
- [I18N-006](#i18n-006) Task 3 (part), 15 Nov 2026, PR pending
- [STY-005](#sty-005) Task 2 (part), 15 Nov 2026, PR pending

### 9 Nov 2026

- [ADM-016](#adm-016) repo renamed to `asticore/engage` (closed Task 21). Repo-slug links updated (README Deploy
- [ADM-017](#adm-017) admin menu polish (Home label, no theme toggle or tooltips in the menu, name and photo in 
- [ADM-018](#adm-018) 9 Nov Task 17 feedback button for super admins (PR pending)
- [ADM-019](#adm-019) 9 Nov Task 17 feedback popup (follow-up)
- [ADM-020](#adm-020) Task 18 activity log with clear (9 Nov, PR pending)
- [INT-011](#int-011) 9 Nov Task 10 easy API creation, keys and feeds (PR pending)
- [MEM-004](#mem-004) Task 14 member groups and companies (9 Nov)
- [STY-004](#sty-004) closed Task 1 (reference file `reference/references.json` with shine, spark and engage-tem

### 8 Nov 2026

- [ADM-014](#adm-014) 8 Nov Task 5 fresh-install questionnaire (PR #226, 8 Nov)
- [ADM-015](#adm-015) 8 Nov Task 4 admin walkthrough (PR #226, 8 Nov)
- [BLD-031](#bld-031) 8 Nov Task 3 Elementor gap review (PR #226, 8 Nov)
- [BLD-032](#bld-032) 8 Nov Task 2 drag from the Elements bar (PR #226, 8 Nov)
- [BLD-033](#bld-033) 8 Nov Task 1 visual editor Elementor-parity tweaks (PR #226, 8 Nov)
- [EVT-001](#evt-001) 8 Nov Task 6 bookings research and plan (PR #226, 8 Nov)

### 2 Nov 2026

- [FRM-002](#frm-002) Task 3 forms and external embeds (PR #213, 2 Nov)
- [INT-008](#int-008) Task 1 leftovers: relation fields on import and export, options page rules (PR #211, 2 Nov)
- [INT-009](#int-009) Task 2 API gaps: DELETE, custom fields, messages, PDF, send to developer (PR #212, 2 Nov)
- [INT-010](#int-010) Task 2 webhooks: log redaction, retention, DNS guard, booking event, inbound webhooks (PR #214, 2 Nov)
- [MED-004](#med-004) Known limits: SVG, Openverse hosts, RSVP guest details (PR #210, 2 Nov)
- [MEM-003](#mem-003) Task 5 portal review (PR #216, 2 Nov)
- [SPD-005](#spd-005) Task 4 (architecture) closed 2 Nov 2026 (PRs #215, #218, #219, #220, #222)
- [SPD-006](#spd-006) Tasks 1 and 5 closed 2 Nov 2026 (PR #221 type debt 83 to 9 any, 43 to 15 eslint-disable)
- [SPD-007](#spd-007) Task 4 architecture (PR #215, 2 Nov)
- [SPD-008](#spd-008) Task 4 speed and Task 5 type debt (PR #217, 2 Nov)
- [SPD-009](#spd-009) Task 4 lazy sections and Unused tables (PR #218, 2 Nov)
- [SPD-010](#spd-010) Task 4 Next 16 upgrade (PR #220, 2 Nov)
- [SPD-011](#spd-011) Task 4 fresh-install speed (PR #222, 2 Nov)

### 1 Nov 2026

- [ADM-006](#adm-006) Task 4 tables and charts (PR #188, 1 Nov)
- [ADM-007](#adm-007) Task 9b settings UX (PR #196, 1 Nov)
- [ADM-008](#adm-008) Task 9a settings safety (PR #197)
- [ADM-009](#adm-009) Task 9c settings checks (PR #198, 1 Nov)
- [ADM-010](#adm-010) Task 11 operations (PR #199, 1 Nov)
- [ADM-011](#adm-011) Task 1 multisite (PR #203, 1 Nov)
- [ADM-012](#adm-012) Known limits: specs, schema, small leftovers (PR #204, 1 Nov)
- [ADM-013](#adm-013) Known limits: editing, approval and roles, custom fields, admin, locks (PR #206, 1 Nov)
- [BLD-030](#bld-030) Task 6 clarity (PR #192, 1 Nov)
- [COM-001](#com-001) Task 8 shop (PR #194, 1 Nov)
- [INT-005](#int-005) Task 3 tracking connections code (PR #187, 1 Nov)
- [INT-006](#int-006) Task 7 integrations leftovers (PR #193, 1 Nov)
- [INT-007](#int-007) Task 7 integrations, what was left (PR #195, 1 Nov)
- [MED-001](#med-001) Task 12b media formats and admin progress bar (PR #202, 1 Nov)
- [MED-002](#med-002) Known limits sweep: Media, Import and export, Fonts, Speed (PR #207, 1 Nov)
- [MED-003](#med-003) Task 5 srcset and account colours (PR #208, 1 Nov)
- [MEM-002](#mem-002) Task 5 portal search, later slices (PR #191, 1 Nov)
- [SEC-004](#sec-004) Password protection implementation notes folded in (1 Nov)
- [SEC-005](#sec-005) Task 17b password leftovers (PR #190, 1 Nov)
- [SEO-002](#seo-002) Task 2a and 2b, second PR (feat/task-2ab, commit d7510dc, 1 Nov)
- [SEO-003](#seo-003) Task 2a and 2b, first PR (PR #189, 1 Nov)
- [SEO-004](#seo-004) Task 10 SEO (PR #200, 1 Nov)
- [SEO-005](#seo-005) Known limits: SEO, redirects, consent, email, shop, ads (PR #205, 1 Nov)
- [SPD-004](#spd-004) Task 12 speed (PR #201, 1 Nov)
- [STY-003](#sty-003) Known limits sweep: Fonts (PR #209, 1 Nov)

### 31 Oct 2026

- [ADM-002](#adm-002) Accessibility and admin text
- [ADM-003](#adm-003) Task 16 and 3 polish (#180)
- [ADM-004](#adm-004) Task 5 tables and charts, slice 2 (PRs #173 and #174, 31 Oct)
- [ADM-005](#adm-005) Task 5 tables and charts, slice 1 (PR #171, 31 Oct)
- [BLD-020](#bld-020) Task 1a short links (#182, 31 Oct)
- [BLD-021](#bld-021) Task 1a AI guide cap (#178)
- [BLD-022](#bld-022) Task 1a legacy breadcrumbs and flaky spec (#179)
- [BLD-023](#bld-023) Task 1a leftovers (#155)
- [BLD-024](#bld-024) Task 2b templates hub (#153, #169, #161)
- [BLD-025](#bld-025) Task 2 duplicate starters (#153)
- [BLD-026](#bld-026) Task 2 template parts (#159, 31 Oct)
- [BLD-027](#bld-027) Task 1a short-link coverage (PR #184, 31 Oct)
- [BLD-028](#bld-028) Task 2 page and section templates CLOSED 31 Oct (PR #185)
- [BLD-029](#bld-029) Task 1a Visual builder CLOSED 31 Oct
- [FRM-001](#frm-001) Task 20 forms and embeds (31 Oct)
- [I18N-003](#i18n-003) Task 3 and 4 leftovers (31 Oct, PR #181)
- [I18N-004](#i18n-004) Task 3 languages closed (PR #186, 31 Oct)
- [MEM-001](#mem-001) Task 6 portal search, slice 1 (#152)
- [SEC-003](#sec-003) Task 13 privacy requests (#160, #164)
- [SEO-001](#seo-001) Task 2a blog builder, first slice (#154, 31 Oct)
- [SPD-002](#spd-002) Task 15 SITE_URL fallback removed (#158)
- [SPD-003](#spd-003) Task 13 CI workflow (#162)
- [STY-002](#sty-002) Design model step 4c, typed emitter removed (PR #183, 31 Oct)

### 30 Oct 2026

- [I18N-002](#i18n-002) Task 3 languages, locale links (#54 merged 30 Oct)
- [INT-003](#int-003) Task 19 API and webhooks (30 Oct)
- [INT-004](#int-004) Task 4 tracking (29 and 30 Oct)

### 29 Oct 2026

- [SEC-002](#sec-002) Task 6 admin hardening and multi-domain (29 Oct)

### 28 Oct 2026

- [BLD-019](#bld-019) Task 2b Templates hub (28 Oct)
- [I18N-001](#i18n-001) Task 3 languages (28 Oct)

### 27 Oct 2026

- [ADM-001](#adm-001) Task 2c (27 Oct)
- [BLD-018](#bld-018) Task 2 templates (through 27 Oct)

### 24 Oct 2026

- [SEC-001](#sec-001) Password protection and authentication

### 23 Oct 2026

- [BLD-015](#bld-015) Waves 70-71 (deployed 23 Oct)
- [BLD-016](#bld-016) Visual editor closed 23 Oct 2026, except Task 1a
- [BLD-017](#bld-017) Task 1a visual builder (18 to 23 Oct)

### 18 Oct 2026

- [BLD-014](#bld-014) Waves 43 to 48 (16 to 18 Oct) and waves 30 and 31

### Date not recorded

- [BLD-001](#bld-001) Waves 67-68 delivery
- [BLD-002](#bld-002) Export and assets
- [BLD-003](#bld-003) Build with AI
- [BLD-004](#bld-004) Editor usability
- [BLD-005](#bld-005) Page settings
- [BLD-006](#bld-006) Templates
- [BLD-007](#bld-007) Wave 69
- [BLD-008](#bld-008) Wave 68 fixes
- [BLD-009](#bld-009) Wave 68 other
- [BLD-010](#bld-010) Elements
- [BLD-011](#bld-011) Section display modes
- [BLD-012](#bld-012) Design panel
- [BLD-013](#bld-013) Foundation
- [INT-001](#int-001) Wave 68 social-feed
- [INT-002](#int-002) Wave 68 embeds
- [SPD-001](#spd-001) Fresh-install rules
- [STY-001](#sty-001) Design model steps 1 to 3 (#165, #166, #168); step 4 data side (#177)

---

## Appendices (unchanged)

## Appendix: Elementor-parity tweaks task list (closed, VE-01 to VE-15 built, PR #226)
### Visual editor – Elementor-parity tweaks (task list)

Review of `src/views/VisualEditor.tsx` + `src/views/visualEditor/*` against how Elementor's editor behaves.
The editor already covers most of Elementor's surface (section/column tree, responsive overrides, hover/focus
states, navigator with drag/rename/hide/anchor, element library with search/favourites/recents, "/" quick
insert, inline text editing, copy/paste + copy/paste style, undo/redo, context menu, templates, locks,
local draft recovery, translate mode). The tasks below are the gaps and bugs found. Each task is self-contained.

#### Conventions for every task

- Tree mutations go through `applyBlocks(change, key?)` in `src/views/VisualEditor.tsx`. It enforces the
  translate-mode guard, pushes undo history and sets `dirty`. Do not call `setBlocks` + `pushHistory` by hand.
- Lock checks: `lockedOut(path)` before editing a node, `insertBlocked(containerPath)` before inserting.
- Style edits require `userPermissions?.canEditStyle`.
- Paths: `NodePath` = number[]. Odd length = node, even length = column (`isColumnPath`).
- New UI text: add an English key to `src/features/uiStrings/keys.ts` and read it with `t('key')`
  (`useAdminT()`). Other locale dictionaries fall back to English; do not edit them.
- Keyboard shortcuts: `resolveShortcut()` in `src/views/visualEditor/useEditorShortcuts.ts`. Any key it
  resolves is automatically forwarded from the canvas iframe (`CanvasFrame.tsx` line ~156), so no frame change
  is needed for new shortcuts.
- Tests: vitest, `tests/int/*.int.spec.ts` (see `tests/int/visual-editor-history-clipboard.int.spec.ts`,
  `tests/int/responsive-editing.int.spec.ts`). Run one file: `pnpm vitest run --config ./vitest.config.mts tests/int/<file>`.
  Put pure logic in a pure helper module so it can be unit-tested without React.
- Before finishing: `pnpm lint` and the touched test files must pass.

Model hint per task: **Haiku** = mechanical, fully specified. **Sonnet** = needs reading surrounding code / design choices.

---

#### P0 – bugs

##### VE-01 · Paste style bypasses locks/translate/permissions and corrupts cross-device pastes — Haiku

**Elementor behaviour:** Right-click → Paste Style copies all style settings (every breakpoint) onto the target; it is one undo step and respects permissions.

**Problem** (`src/views/VisualEditor.tsx`, `pasteStyle`, ~line 905):
1. Calls `setBlocks` + `pushHistory` directly → skips `applyBlocks` (translate-mode guard), skips `lockedOut(path)`, skips `canEditStyle`.
2. When copy device ≠ current device it writes `design[sourceDevice] = sourceDesign` — e.g. copied on desktop, pasted while previewing mobile → stores a junk `design.desktop` key; copied on mobile, pasted on desktop → nests the *whole* design (incl. its own `tablet`/`mobile`) under `design.mobile`. `DeviceOverride` only accepts `RESPONSIVE_KEYS`.
3. History key `'pasteStyle'` coalesces two pastes on different nodes within 800 ms into one undo step.
4. Copies the source's `anchorId` → duplicate HTML ids.

**Do:**
1. Create pure helper `applyPastedStyle(target: BlockStyle | undefined, source: BlockStyle): BlockStyle` in `src/views/visualEditor/editorClipboard.ts`: returns `{ ...source, anchorId: target?.anchorId }` with `anchorId` removed when undefined. Ignore the clipboard `device` field entirely (the copied design already holds all breakpoints, same as Elementor).
2. Rewrite `pasteStyle`:
   ```ts
   if (!path || path.length === 0) return
   if (!userPermissions?.canEditStyle) { flashNotice('Your role cannot edit styles.'); return }
   if (lockedOut(path)) return
   const result = await readStyleClipboard(); if (result.ok === false) { flashNotice(result.error); return }
   const changed = applyBlocks((prev) => updateNode(prev, path, (node) => ({ ...node, design: applyPastedStyle(node.design, result.design as BlockStyle) })))
   if (changed) flashNotice('Style pasted')
   ```
   No history key (each paste = own undo step). Remove `device` from the deps if unused; add `userPermissions`, `lockedOut`, `applyBlocks`.
3. Keep `serializeStyle(design, device)` signature as is (backward-compatible clipboard format).

**Accept:** paste on locked node shows lock notice and changes nothing; paste in translate mode does nothing; paste across devices produces `design` equal to source design (plus target anchorId); two quick pastes = two undo steps.
**Tests:** add cases for `applyPastedStyle` to `tests/int/visual-editor-history-clipboard.int.spec.ts`.

##### VE-02 · Duplicate / paste / template insert duplicate `anchorId` (CSS ID) — Haiku

**Elementor behaviour:** CSS ID must be unique; Elementor warns. Duplicating here silently creates two elements with the same `id`, which breaks anchor links (`#contact`) and the scoped CSS that uses `#id`.

**Do:**
1. In `src/views/visualEditor/treeOps.ts` add pure `uniquifyAnchors(existing: SectionNode[], incoming: SectionNode[]): SectionNode[]`:
   - Collect every `design.anchorId` in `existing` (walk nodes, `columns[].blocks`, and column `design.anchorId`).
   - Walk `incoming` (deep, same shape); for any anchor already taken, rename to `${id}-2`, `-3`, … first free; add each final id to the taken set (so two incoming nodes don't collide either).
   - Return new objects; never mutate.
2. Apply it in `VisualEditor.tsx`: `duplicateBlock` (wrap the cloned node), `pasteAt` (the nodes from `withFreshIds`), `insertTemplateAt`, `importAppend`, `aiInsertAtEnd`. Pass the current tree (`prev`) as `existing`. Do **not** apply to `cutNode`→paste of the same node after it was removed (it is no longer in the tree, so it keeps its id naturally) or to `moveBlockTo`.
3. In `src/views/visualEditor/designWarnings.ts` add a warning "Duplicate CSS ID “x”" for any anchor used more than once (follow existing warning shape in that file).

**Accept:** duplicate a block with anchor `contact` → copy has `contact-2`; original unchanged; warnings list flags a hand-made duplicate.
**Tests:** `uniquifyAnchors` cases (nested section, column-level anchor, two incoming collide).

##### VE-03 · Legacy "hide on desktop / hide on mobile" makes blocks vanish in the editor — Haiku

**Elementor behaviour:** a widget hidden on the current device is shown faded in the editor so it can still be selected.

**Problem:** `blockStyleCss()` in `src/lib/blockStyle.ts` (~line 1291) honours `options.editor` (opacity 0.3) only for `tablet.hide` / `mobile.hide`. Legacy `hideOnMobile` and `hideOnDesktop` always emit `display:none`, so on the canvas the block disappears and cannot be clicked.

**Do:** compute `const hidden = options.editor ? 'opacity:0.3 !important' : 'display:none !important'` at the top of the function, and use it for both legacy rules (`hideOnMobile` inside `mobileDecls` → push `hidden` instead of `'display:none'`; `hideOnDesktop` rule → `${sel}{${hidden}}`). Leave non-editor output byte-identical except `!important` — check existing tests in `tests/int/responsive-editing.int.spec.ts`; if a test asserts the exact old string for the non-editor case, keep `display:none` (no `!important`) for the non-editor branch of the legacy rules.

**Accept:** in the editor at desktop width a block with `hideOnDesktop: true` is visible at 30 % opacity and selectable; live site still hides it.
**Tests:** `blockStyleCss({hideOnDesktop:true}, 'x', {editor:true})` contains `opacity:0.3`; without `editor` contains `display:none`.

##### VE-04 · No concurrent-edit protection in the visual editor — Sonnet

**Elementor behaviour:** "X is currently editing this page" takeover lock with heartbeat; prevents silent overwrites.

**Problem:** the normal admin edit form mounts `EditLockBanner` (`src/admin/views/EditLockBanner.tsx`, API `src/app/(engage)/api/admin-edit-lock/route.ts`), but the visual editor does not. `save()` (~line 1216) PATCHes blindly: two tabs/users overwrite each other.

**Do:**
1. Read `EditLockBanner.tsx` and the route to understand acquire/heartbeat/release/takeover. Mount `<EditLockBanner collectionSlug={surface.slug} id={route.id} … />` in the VE top area for `surface.kind === 'collection'` (match the props `DocumentPanel.tsx` passes). If the banner reports the doc is locked by someone else and not taken over, disable Save/Publish buttons and show the banner.
2. Optimistic check in `save()`: store `doc.updatedAt` on load in a ref (`loadedUpdatedAtRef`). Before the PATCH, `GET ${apiUrl}?depth=0` and compare `updatedAt`. If newer than the ref → `window.confirm('This page was changed by someone else since you opened it. Overwrite their changes?')`; cancel aborts the save with `setSaving('idle')`. After a successful PATCH set the ref from the response (`(await res.json()).doc?.updatedAt`) — note the form-mode branch already reads `res.json()`; read the body once and reuse it.
3. Globals (`surface.kind === 'global'`): only do step 2.

**Accept:** open same page in two tabs, save in tab A, save in tab B → B asks before overwriting. Second user sees lock banner.

---

#### P1 – Elementor parity

##### VE-05 · Missing Elementor keyboard shortcuts — Haiku

**Elementor:** Ctrl/Cmd+S save, Ctrl+Shift+C / Ctrl+Shift+V copy/paste style, Ctrl+I navigator, Ctrl+Shift+M responsive mode, Ctrl+P toggle panel. Today Ctrl+S opens the browser's "Save page as" dialog.

**Do** (`src/views/visualEditor/useEditorShortcuts.ts`):
1. Extend `ShortcutAction` with `'save' | 'copyStyle' | 'pasteStyle' | 'navigator' | 'cycleDevice' | 'togglePanel'`.
2. In `resolveShortcut`, inside `if (mod && !k.alt)`: before the `if (k.shift) return null` line add
   `if (key === 's' && !k.shift) return 'save'`, `if (k.shift && key === 'c') return 'copyStyle'`, `if (k.shift && key === 'v') return 'pasteStyle'`, `if (k.shift && key === 'm') return 'cycleDevice'`; after it add `if (key === 'i') return 'navigator'`, `if (key === 'p') return 'togglePanel'`.
3. Add `'copyStyle','pasteStyle'` to `NEEDS_SELECTION`.
4. In `handleKey`, `save` must work even while typing in an input: move the `isEditableTarget` check below `resolveShortcut` and skip it when `action === 'save'`.
5. Add rows to `SHORTCUT_LIST` + keys in `keys.ts` (`ve.shortcut.save`, `ve.shortcut.copyStyle`, `ve.shortcut.pasteStyle`, `ve.shortcut.navigator`, `ve.shortcut.device`, `ve.shortcut.panel`).
6. Wire handlers in `VisualEditor.tsx` (`useEditorShortcuts({... handlers})`, ~line 1056):
   `save: () => void save(false)`, `copyStyle: () => selectedPath && void copyStyle(selectedPath)`, `pasteStyle: () => void pasteStyle(selectedPath)`, `navigator: () => setDockTab((t) => (t === 'navigator' ? 'elements' : 'navigator'))`, `cycleDevice: () => setDevice((d) => (d === 'desktop' ? 'tablet' : d === 'tablet' ? 'mobile' : 'desktop'))`, `togglePanel: () => setDockCollapsed((c) => !c)`. `save` is declared after the hook — move the hook call below `save` or call through a ref (`saveRef.current = save`).
7. Context-menu hints: add `hint: \`${modLabel}+Shift+C\`` / `+Shift+V` to copy/paste style items (~line 1339).

**Accept:** each shortcut works from the parent page and from inside the canvas iframe; Ctrl+S in a text field saves and does not open browser dialog.
**Tests:** extend `resolveShortcut` tests for every new combo, and that Ctrl+Shift+Z still = redo.

##### VE-06 · Context menu: add Edit, Navigator, Reset style — Haiku

**Elementor:** right-click menu has Edit, Duplicate, Copy, Paste, Paste Style, Reset Style, Navigator, Save as Global, Delete.

**Do** (`VisualEditor.tsx`, items array ~line 1335 and the `onSelect` handler of `<ContextMenu>` ~line 1705):
- `{ id: 'edit', label: 'Edit' }` first → `setSelectedPath(path); setDockTab('settings')`.
- `{ id: 'navigator', label: 'Show in Navigator' }` → `setSelectedPath(path); setDockTab('navigator')`; ensure ancestors expanded via `setNavigatorExpandedState` (check `NavigatorPanel` key format, usually `pathKey(ancestorPath)` → `true`).
- `{ id: 'reset-style', label: 'Reset style', disabled: locked || !userPermissions?.canEditStyle }` after paste-style → `applyBlocks((prev) => updateNode(prev, path, (n) => ({ ...n, design: n.design?.anchorId ? { anchorId: n.design.anchorId } : undefined })))` after `lockedOut(path)` check. Then remove `design` key entirely when undefined (spread without it).
- Disable `paste-style` also when `!userPermissions?.canEditStyle`.

**Accept:** menu shows new items; Reset style is one undo step and keeps the CSS ID.

##### VE-07 · History panel (Actions) — Sonnet

**Elementor:** History panel (Ctrl+Shift+H) lists every action ("Heading – Edited", "Section – Added") and jumps to any point.

**Do:**
1. `src/views/visualEditor/history.ts`: add optional `label?: string` to `Snapshot`; `pushHistory(h, before, { key, label })` stores label on the pushed entry (and on coalesce, keep the existing entry). Export pure `jumpHistory(h, current, steps: number)` that applies undo (negative) / redo (positive) `|steps|` times and returns `{history, snapshot}` or null.
2. `applyBlocks(change, key?, label?)`: pass label. Give labels at call sites: Added <Type>, Deleted <Type>, Duplicated, Moved, Edited <Type> (in `updateSelected` – use `selectedDef?.label`), Pasted, Style pasted, Column change, Template inserted, Imported, AI insert. Type label: `getBlockDef(node.blockType)?.label` or element def label.
3. New `src/views/visualEditor/HistoryPanel.tsx`: list `past` (oldest → newest), a "Current" row, then `future` reversed; click row → `restoreSnapshot` from `jumpHistory`. Re-render on `historyFlags` change (add a counter to force refresh).
4. Add `'history'` to `DockTab` (`EditorDock.tsx`), tab button with clock icon, shortcut Ctrl+Shift+H (`resolveShortcut` → `'history'`).

**Accept:** 5 edits → 5 labelled rows; clicking row 2 restores that state; redo rows remain clickable.
**Tests:** `jumpHistory` and label storage in history tests.

##### VE-08 · Revisions tab (server versions) — Sonnet. Depends on VE-07 (shares the History panel).

**Elementor:** History → Revisions lists saved revisions with author/time; preview and Apply.

**Do:**
1. Second tab "Revisions" inside `HistoryPanel`. Load `GET /api/${surface.slug}/versions?where[parent][equals]=${route.id}&limit=50&sort=-updatedAt&depth=0` (globals: `/api/globals/${slug}/versions?limit=50&sort=-updatedAt&depth=0`), `credentials: 'include'`. Reference implementation: `src/admin/views/VersionsList.tsx` (author resolution, error handling). Hide the tab when the endpoint 404s (collection without versions).
2. Each row: relative time, author, status (draft/published).
3. "Apply" → `const raw = version.version[surface.blocksField]`; `applyBlocks(() => withIds(raw), undefined, 'Revision restored')`. It becomes an undoable edit; nothing is saved until the user saves (same as Elementor).
4. Refresh the list after each successful `save()`.

**Accept:** apply a revision → canvas shows old content, Undo returns to current, Save persists.

##### VE-09 · More properties responsive — Sonnet

**Elementor:** nearly every style control has per-device values. Here `RESPONSIVE_KEYS` (`src/lib/blockStyle.ts` line 57) omits position offsets, z-index, opacity, word spacing, transforms, font weight.

**Do:**
1. Add to `RESPONSIVE_KEYS`: `'position','posTop','posRight','posBottom','posLeft','zIndex','opacity','fontWeight','wordSpacing','tfRotate','tfScale','tfTranslateX','tfTranslateY'`.
2. `deviceOverrideDecls()` (~line 1230): emit `position`, `top/right/bottom/left` (same units logic as the base in `selfPositionCss`/`advancedCss` — read them first), `z-index`, `opacity`, `font-weight`, `word-spacing`, and `transform` built with the existing `transformValue()` over the merged style (`mergedU`) when any `tf*` key is in `own`. All with `!important` like the others.
3. Check sanitizers that whitelist override keys (`src/lib/design/storeDesign.ts`, `upgrade.ts`, `resolveDeviceOverride`) and extend them.
4. `DesignPanel.tsx`: switch the corresponding controls in Position / Typography / Effects-transform / Advanced groups to the responsive components (`RespNumber`, `RespSelect`, `ctl = makeResponsive(...)`) so they show the device icon + inherited value, exactly like padding does.
5. `designHelpers.ts` group reset must also clear these keys from `tablet`/`mobile`.

**Accept:** set z-index 5 desktop, 10 mobile → mobile canvas uses 10, desktop 5; reset group clears both.
**Tests:** add to `tests/int/responsive-editing.int.spec.ts`.

---

#### P2 – workflow polish

##### VE-10 · Preview / view page button — Haiku

**Elementor:** "Preview changes" eye icon in the top bar.

**Do:** in the top bar (`VisualEditor.tsx` ~line 1490, before Save) add an eye-icon button, collection pages only (`pageSettings` present). URL: `/${pageSettings.slug}` (`/` when slug is `home` — check how `src/app/(frontend)/[...slug]` resolves home and reuse its rule). On click: if `dirty`, `await save(false)` first; then `window.open(url, '_blank', 'noopener')`. Tooltip: if `status !== 'published'` say "Draft changes are only visible after publishing". Key `ve.top.preview`.

##### VE-11 · Save buttons reflect state — Haiku

**Elementor:** "Update" button is greyed when there are no changes and shows a dot when there are.

**Do:** "Save draft" button: `disabled={saving === 'saving' || !dirty}`. Publish button: add class `ve-btn--dirty` (small dot via `::after`, add CSS in `visualEditor.styles.ts`) when `dirty || status !== 'published'`. Keep `title`/tooltip explaining.

##### VE-12 · Finder (Ctrl+E) — Sonnet

**Elementor:** Finder jumps to pages, settings and commands.

**Do:** new `FinderPalette.tsx` modelled on `QuickInsertPalette.tsx` (reuse its CSS + `filterQuickInsert`-style ranking from `quickInsert.ts`). Sources: (a) every node in the tree by navigator name (`label` or type label) → select + scroll into view (send `selected` to frame); (b) commands: Save, Publish, Page settings (`setDockTab('settings')` with no selection), Navigator, History, Desktop/Tablet/Mobile, Import/Export, Keyboard shortcuts; (c) other pages: `GET /api/pages?limit=20&where[title][like]=<q>&depth=0` → navigate to `/admin/visual-editor/collection/pages/<id>` (confirm if `dirty`). Shortcut Ctrl+E (`'finder'` action).

##### VE-13 · Drag padding handles on canvas — Sonnet

**Elementor:** hover a section → drag top/bottom padding bars on canvas.

**Do:** in `Canvas.tsx` section render, add two thin handles (top/bottom edge, visible on hover/selected). Pointer-drag changes padding live (local preview state), on pointerup post a new bridge message `{ type: 'padding', path, side: 'top'|'bottom', value }` (add type + guard in `canvasBridge.ts`). Parent handler: `lockedOut` + `canEditStyle`, then `applyBlocks(...)` writing `design.paddingTop` on desktop or `design[device].paddingTop` on tablet/mobile (reuse logic in `makeResponsive` from `DesignPanel.tsx`), key `pad:${pathKey}`. Show px tooltip while dragging. Respect `paddingUnit`: only allow drag when unit is px/undefined.

##### VE-14 · Multi-select — Sonnet (largest)

**Elementor (Pro 3.x)** supports selecting several elements for delete/duplicate/copy.

**Do:** `selectedPaths: NodePath[]` alongside `selectedPath` (primary). Ctrl/Cmd-click (canvas: add `additive` flag to the `select` bridge message; navigator: same) toggles; Shift-click in navigator selects range within the same container. Bulk ops: delete (delete deepest/last index first so paths stay valid), duplicate, copy (serialize as multi-node clipboard – `serializeSelection` already handles a list? check; else extend), paste style to all. Settings panel shows "N elements selected" with only the bulk actions. All bulk ops = one `applyBlocks` call (one undo step). Locked nodes are skipped with a notice.

##### VE-15 · Global typography presets — Sonnet (needs product decision on data model)

**Elementor:** Site Settings → Global Fonts (Primary/Secondary/Text/Accent) selectable from any typography control, updates everywhere when changed.

**Today:** colours have theme tokens (`ColorRow` "Theme" button → `var(--…)`); typography has no global presets.

**Do:** add `typePresets: { id, name, fontFamily, fontSize, fontSizeUnit, fontWeight, lineHeight, letterSpacing, textTransform }[]` to theme settings (see `src/admin/views/ThemeStylesView.tsx` and the theme global), emitted as CSS classes `.tp-<id>` + custom properties in the site theme CSS. `BlockStyle.typePreset?: string` → wrapper gets class `tp-<id>`; per-block typography values still override. DesignPanel Typography group: preset dropdown at top ("Custom" = none). Admin UI to edit presets on Theme styles page.

## Appendix: Visual editor vs Elementor gap review (closed; items 3 and 4 moved to Tasks in `docs/remaining-work.md`)
### Visual editor vs Elementor: gap list (Task 3)

Task: evaluate Elementor (free + Pro, from general knowledge, not re-verified online) against the visual editor and list gaps, then build the agreed ones. Matt's clarifications (7 Nov 2026): no extra widget list; drag and drop of Elements panel items is a separate task (Task 2). Rule: the Catalogue principle in `docs/remaining-work.md` (one HTML primitive = one element; variations are options, Design effects, section display modes or templates; a new widget only for new markup, behaviour or data).

Already covered elsewhere, excluded here: the Elementor tweaks appendix above VE-01..VE-15 (paste style, CSS id duplicates, hidden blocks, edit lock, shortcuts, context menu, history/revisions, more responsive keys, preview, save state, finder, padding drag, multi-select, global fonts). Where a gap below touches one of those it is marked "see VE-xx" and not planned again.

Legend: exists / partial / missing. Effort S (under a day) / M (1-3 days) / L (a week or more). Value H/M/L. "Build now" = yes / later / no.

Scope of what was read: `src/lib/elements/registry.ts` and `wave*Defs.ts` (about 120 element types, 33 hidden legacy), `src/lib/sectionLayout.ts` (section display modes and flow), `src/lib/blockStyle.ts` (style keys), `src/views/visualEditor/DesignPanel.tsx` and `FieldPanel.tsx`, `src/lib/mergeTags.ts`, `src/features/siteTemplates/*`, `src/features/forms/*`, `src/lib/popupTriggers.ts`, `src/lib/visibilityRules.ts`.

---

#### 1. Widgets (catalogue)

Registry categories (`src/lib/elements/registry.ts` ELEMENT_CATEGORIES): text, media, interactive, marketing, layout, commerce, siteMeta, formFields. Deliberately not split Free/Pro. Per the clarification there is no new-widget wish list; only a coverage check against the Catalogue principle.

| Elementor capability | Here | Gap | Effort | Value | Build now? |
|---|---|---|---|---|---|
| Basic: heading, image, text editor, video, button, divider, spacer, icon, icon box, image box, star rating, counter, progress bar, tabs, accordion, toggle, alert, social icons, testimonial, HTML, anchor, shortcode, read more | exists: `heading`, `image`, `text-editor`, `video`, `divider`, `icon`, `icon-box`, `image-box`, `star-rating`, `counter`/`count-up`, `progress-bar`, `alert`, `social-icons`, `testimonial`, `html`, `anchor` (registry.ts, wave26Defs.ts, wave36Defs.ts); tabs, accordion, toggle as section display modes `tabs`/`accordion` (sectionLayout.ts SectionDisplay) with legacy `tabs`/`accordion`/`spacer`/`flip-box` hidden | none structural. Button is the `link` element (registry.ts) | - | - | no, covered |
| Pro: posts, portfolio, slides, form, login, nav menu, price list, price table, flip box, call to action, media carousel, testimonial carousel, countdown, share buttons, blockquote, Lottie, hotspot, progress tracker | exists: `post-list`, `slides`, `nav-menu`, `price-list`, `pricing-table`, `call-to-action`, `image-carousel`, `countdown`, `share-buttons`, `quote`, `hotspots`, `reading-progress` (wave*Defs.ts); carousel is also a section mode; forms via `src/features/forms/elementDefs.ts` | missing: Lottie / animated SVG player; login form element (accounts exist in `src/features/accounts`, not placed as an element) | M | L | later: Lottie needs a third-party player; login is a feature decision |
| Theme elements: site logo, site title, page title, post title, post excerpt, featured image, post content, author box, post navigation, post info, breadcrumbs, archive title, search form, nav menu, sitemap | exists: `site-logo`, `site-title`, `post-title`, `post-excerpt`, `post-featured-image`, `author-box`, `post-navigation`, `post-meta`, `auto-breadcrumbs`, `search-box`, `content-slot` (wave*Defs.ts) | missing: archive title/description element (archive template likely uses `dynamic-text`); sitemap | S | L | later |
| Woo: product title/price/image/add to cart/rating, cart, checkout, my account, product grid | exists: `product-price`, `product-rating`, `add-to-cart`, `cart-link`, `product-grid` block (src/blocks), `coupon-code` | checkout / my-account placement is page based, not an element | - | L | no (shop has its own pages) |
| Loop builder: loop grid, loop carousel, loop item template | exists: `loop-grid`, `archive-filter` (src/lib/elements/loopDefs.ts), site template kind `loop` (src/features/siteTemplates/kinds.ts) | missing: loop carousel (carousel is a section mode but a loop cannot render into it) | M | M | later |
| Marquee / scrolling text, animated headline, motion text | exists: `text-ticker`, `animated-headline`, `split-text`, `gradient-text`, `outline-text`, `highlight-text`, heading `effect` options | none | - | - | no |

Catalogue check: nothing in the registry duplicates a primitive in a way that needs merging; legacy duplicates are already hidden.

---

#### 2. Controls per widget (content / style / advanced)

Editor structure: per-element Content fields from `ElementDef.fields` (rendered in `FieldPanel.tsx`), Design panel accordions in `DesignPanel.tsx`: background, hover, spacing, border, layout, typography, position, dividers, effects, advanced, visibility rules, visibility (lines 135-456).

| Elementor capability | Here | Gap | Effort | Value | Build now? |
|---|---|---|---|---|---|
| Background: classic colour/image/video, gradient, slideshow, overlay | exists: `BlockStyle.bgType` none/color/gradient/image/video/slideshow, overlay type/blend (src/lib/blockStyle.ts 18, 119-128) | gradient has two stops and an angle only (no multi-stop, radial); no hover/per-device background (see VE "more responsive keys") | M | L | later |
| Border, radius per corner, box shadow | exists: borderWidth/Style/Color, radiusTl..Bl, boxShadow presets (blockStyle.ts 141-154) | shadow is 4 presets only: no custom offset/blur/spread/colour, no inset | S | M | later |
| Typography (family, size, weight, line height, letter/word spacing, transform, style, decoration, shadow) | exists (blockStyle.ts 158-177); text FX gradient/outline/glow (textFx) | global fonts see VE-15; no `text-stroke` colour per element beyond textFx; no columns/drop cap | S | L | no |
| CSS filters, blend mode, opacity, transform (rotate/scale/translate/skew), hover transform | exists: filterBlur/Brightness/Contrast/Saturate/Grayscale/Hue, blendMode, opacity, `tf*` and `tfh*` keys (blockStyle.ts 348-394) | no backdrop-filter except `glass`; no transform origin; no mask image (only `maskShape` presets) | S | L | later |
| Hover/focus states | exists: hoverBgColor/TextColor/BorderColor/BoxShadow/Radius/Opacity/Transform, hoverTransitionMs, focusRing (blockStyle.ts 364-378) | no active/pressed state; hover overrides do not cover typography | S | L | later |
| Position: absolute/fixed/sticky, offsets, z-index | exists: position/posTop..posLeft/zIndex (blockStyle.ts 379-384) | offsets not per device | S | M | later (fold into VE responsive keys) |
| Custom CSS per element (Pro) | exists: `customCss`, `cssClasses`, `customClass`, `anchorId` (blockStyle.ts 343-398) | CSS id duplicates see VE-02 | - | - | covered |
| Custom attributes (Pro: `key|value` pairs on the wrapper; data-*, aria-*, role) | missing: no key in BlockStyle (grep for customAttr/attributes: none) | no way to set aria-label, role, data-* hooks for analytics, tabindex, title | S | H | **yes** (build item 1) |
| Custom width / flex child controls (align self, order, grow, basis) | exists: selfAlign/selfWidth/selfWidthPercent (blockStyle.ts 310-315), ColumnLayout grow/shrink/alignSelf/order/minWidth (sectionLayout.ts) | none significant | - | - | no |
| Element-level motion | see section 5 | | | | |
| Element tooltips / help text | exists: Tooltip + `helpText` on fields | none | - | - | no |

---

#### 3. Responsive options

| Elementor capability | Here | Gap | Effort | Value | Build now? |
|---|---|---|---|---|---|
| Breakpoints: up to 6 custom (mobile, mobile extra, tablet, tablet extra, laptop, widescreen) | partial: two site breakpoints, tablet and mobile, editable in Theme styles (src/admin/views/themeStyles/LayoutControls.tsx 113-116; defaults 900/600 in src/lib/sectionLayout.ts 142); desktop first, cascading | no laptop / widescreen / extra breakpoints | L | L | no: the three-device model is simple and consistent; extra breakpoints multiply every override |
| Every control per device | partial: `RESPONSIVE_KEYS` is a fixed list of 25 (padding, margin, textAlign, minHeight, self width/align, fontSize, lineHeight, letterSpacing, corner radii) (blockStyle.ts 57-84) | wide gap: colours, backgrounds, borders, position offsets, reveal, hover not per device | M | M | see VE "more responsive keys" (do not duplicate) |
| Hide per device | exists: desktop `hideOnDesktop`, tablet `tablet.hide`, mobile `mobile.hide`/legacy `hideOnMobile` (blockStyle.ts 88, 339-340, 1298-1315; DesignPanel.tsx 456-460) | none | - | - | no |
| Reverse columns / flow per device | exists: `SectionLayout.direction` per device incl. `row-reverse`/`column-reverse`, per-device gap, wrap/justify/align (sectionLayout.ts 26-31); column `order` per device | none | - | - | no |
| Grid per device | exists: gridColumns / Tablet / Mobile, gaps per device, gridMinWidth auto-fit, dense flow (sectionLayout.ts 74-90) | none | - | - | no |
| Preview per device in editor | exists (top bar device switch, `EditDevice` in DesignPanel.tsx 784) | custom preview width see VE preview task | - | - | covered |
| Container query / min-max width per device | partial: `minHeight` per device, `boxedWidth` single value (sectionLayout.ts) | boxed width and max width not per device | S | L | later |

---

#### 4. Flexbox / grid containers (section model)

The section is the container: a column tree with display modes. `SectionDisplay = 'columns' | 'tabs' | 'accordion' | 'carousel' | 'grid' | 'flex' | 'modal' | 'stack' | 'hscroll' | 'sticky-steps'` (src/lib/sectionLayout.ts line 24), edited in `FieldPanel.tsx` (modes list near line 458).

| Elementor capability | Here | Gap | Effort | Value | Build now? |
|---|---|---|---|---|---|
| Flexbox container: direction, justify, align, wrap, gap, boxed width, min height | exists (sectionLayout.ts 35-60) | none | - | - | no |
| Grid container: columns/rows, gaps, auto flow, justify/align | exists (sectionLayout.ts 74-90); no explicit row count/row template | explicit rows and spanning cells (grid area) | M | L | no (columns + auto flow cover real use) |
| Nested containers | exists: sections nest (docs/remaining-work.md design model: "sections nest") | none | - | - | no |
| Carousel / tabs / accordion / popup / scroll story as modes | exists as `display` modes (variations are options, matches the Catalogue principle) | carousel lacks autoplay, loop, dots (only perView, gap, arrows: sectionLayout.ts 62-67) | S | M | later: see section 5 |
| Container shape dividers, background effects | exists: `dividerTop/Bottom` shapes + animation, `bgEffect`, particles, `maskShape` (blockStyle.ts 188-230) | none | - | - | no |

---

#### 5. Motion effects

| Elementor capability | Here | Gap | Effort | Value | Build now? |
|---|---|---|---|---|---|
| Entrance animation (fade, slide, zoom, bounce...) with duration, delay | exists: `reveal` fade/fade-up/fade-down/slide-left/slide-right/zoom/blur with distance, duration, delay, easing (blockStyle.ts 31, 268-273) | no repeat-on-scroll-out; presets fewer than Elementor (no rotate, flip, bounce) | S | L | no (Catalogue: add options only if asked) |
| Scrolling effects (vertical/horizontal scroll, transparency, blur, rotate, scale tied to scroll position) | partial: `parallax` background / float-up / float-down with strength, distance, direction (blockStyle.ts 211-232); element `draw-line`, `count-up` are scroll triggered | no scroll-linked opacity/scale/rotate/translate-X; no viewport range | M | M-H | **yes** (build item 4), product decision on browser support |
| Mouse effects (track, 3D tilt) | exists: `pointerFx` spotlight/tilt/magnetic with strength (blockStyle.ts 217, 283-285; src/components/blocks/PointerFx.tsx), custom cursor ring in `page-effects` (wave44Defs.ts 25) | no "mouse track" (element moves opposite/toward cursor) | S | L | later |
| Sticky (top/bottom, offset, per device, effects on scroll) | partial: `position: sticky` + offsets (blockStyle.ts 379-384), `sticky-bar` element (wave37Defs.ts 39), `sticky-steps` mode | no "sticky only on desktop", no shrink/transparent-on-scroll header | M | M | later |
| Hover animations | exists: `hover` lift/glow/zoom, `hoverTransform`, `kenBurns`, `borderFx` (blockStyle.ts 215-221) | none | - | - | no |
| Reduced motion | exists: `prefers-reduced-motion` handled in `src/components/blocks/effects.css` | none | - | - | no |

---

#### 6. Templates and kits

| Elementor capability | Here | Gap | Effort | Value | Build now? |
|---|---|---|---|---|---|
| Template library (blocks, pages), save as template | exists: TemplateBrowser.tsx, SaveAsTemplate.tsx, page_templates, template libraries/repos (src/features/templateLibraries, templateRepos), suggested templates hub (src/features/templatesHub) | none | - | - | no |
| Global widgets (edit once, update everywhere) | exists: `reusable-section` block (src/components/blocks/ReusableSectionBlock.tsx) and `template-part` element (src/lib/elements/templatePartDefs.ts) | none | - | - | no |
| Kit import/export (whole site: templates, global styles, settings) | exists: `engage-template` export (src/features/siteTemplates/templateIo.ts), settings transfer (src/features/settingsTransfer), starters (src/features/siteTemplates/starters.ts, src/features/starters.ts) | no single "kit" that bundles theme tokens + templates + pages in one file; not verified end to end | L | M | later (needs product decision) |
| Import/export JSON of a page | exists: ImportExportModal.tsx | none | - | - | no |
| Theme style presets | exists: StylePresets.tsx; theme tokens in src/features/themeStyles | style presets (not tokens) are per block only | - | - | no |

---

#### 7. Dynamic data

Mechanism: merge tags `{{title}}`, `{{field:name}}`, `{{option:site.phone}}` resolved by `src/lib/mergeTags.ts`; fields flagged `supportsMergeTags` get the `MergeTagPicker` (src/views/visualEditor/MergeTagPicker.tsx, lists custom field groups via `fetchFieldGroups`); dynamic widgets on templates (post-title, post-excerpt, post-featured-image, post-meta, `dynamic-text` in wave60Defs.ts with `{{post.title}} {{post.date}} {{page.title}} {{site.name}} {{product.price}}`); Loop grid + loop item templates (src/lib/elements/loopDefs.ts, src/features/siteTemplates/loopMergeTags.ts).

| Elementor capability | Here | Gap | Effort | Value | Build now? |
|---|---|---|---|---|---|
| Dynamic tags on text (post title, date, excerpt, author, site title) | exists (above) | none | - | - | no |
| Custom fields (ACF-like) in tags | exists: `{{field:...}}` incl. repeater, gallery, group, link, map sub-keys (MergeTagPicker.tsx TYPE_HINT; src/features/customFields) | none | - | - | no |
| Dynamic links (post URL, custom field URL, author page, contact URL) on buttons/headings | partial: merge tags are allowed in text fields; the `link` field type (FieldPanel.tsx 1451, registry heading `link`) has no dynamic picker; `safeUrl` exists in mergeTags.ts for safe URLs | verify in the brief: whether `link` values already pass through merge-tag resolution on the public render | M | H | **yes, as build item 3** (needs a check first and a product decision) |
| Dynamic images (featured image, custom field image, site logo) on any image / background | partial: `post-featured-image` and `site-logo` elements, `{{image}}` tag for the loop item; generic `image` element and background image take a media pick only | image src / background from a tag | M | M | included in build item 3 |
| Dynamic visibility / conditions on dynamic values | partial: custom field value conditions exist for template location (`fieldValue` rule param, src/fields/customFields/types.ts) | not on element visibility | M | L | later |
| Request/URL parameters, cookies, user info as tags | missing: `{{...}}` tags are server-resolved and pages are edge cached for all visitors (docs/remaining-work.md Catalogue principle), so per-visitor tags need a browser resolver | `{{param:utm_source}}`, `{{user.name}}` with fallback text | M | M | later (needs product decision: privacy and flicker) |
| Archive tags (title, description, count) | partial: archive templates exist (below) and the loop uses the archive; no archive title/description tag in `dynamic-text` list | add `{{archive.title}}`, `{{archive.description}}` | S | M | later |

---

#### 8. Theme builder

| Elementor capability | Here | Gap | Effort | Value | Build now? |
|---|---|---|---|---|---|
| Template types: header, footer, single (post, page, custom post type), archive (posts, category, tag, author, CPT), search results, 404, loop item, sidebar | exists: `SITE_TEMPLATE_KINDS` header, footer, single-post, single-product, single-event, archive-blog, archive-shop, not-found, search-results, archive-category, archive-tag, archive-author, loop, sidebar-left, sidebar-right (src/features/siteTemplates/kinds.ts); dashboard tabs mirror Elementor (kinds.ts TEMPLATE_TYPE_TABS) | missing kinds: single-page (pages use their own content), archive-event, archive-faq, single-faq | M | M | later: each kind needs a route and resolver; no demand shown |
| Display conditions: include/exclude, all pages, specific pages, post type, category, author, date, etc. | exists: OR-of-AND groups, params templateKind, path, page, audience (members/guests/everyone), productCategory, productType, eventType, domain, language, postCategory, postTag; priority and specificity tie break (src/features/siteTemplates/conditions.ts 1-60, src/fields/customFields/types.ts 110) | include only: rules are equals / notEquals so exclude is expressible by notEquals; no "author" or "date" param | S | L | no |
| Template coverage checking | exists: src/features/siteTemplates/coverage.ts | none | - | - | no |
| Preview with sample item | exists: PreviewAsPicker.tsx | none | - | - | no |
| Sticky header, transparent header over hero | partial: position/sticky keys on a header section | no "scroll behaviour" preset; see section 5 sticky | M | M | later |
| Template export/import | exists: ExportTemplateLink.tsx, TemplateImport.tsx, templateIo.ts | none | - | - | no |

---

#### 9. Forms

Source: `src/features/forms` (types.ts, conditions.ts, submit.ts, notify.ts, webhooks.ts, layout.ts, spam.ts, upload.ts, pricing.ts, slots.ts) and the form block/field panels (FormBlockFieldsPanel.tsx, FormSettingsPanel.tsx).

| Elementor capability | Here | Gap | Effort | Value | Build now? |
|---|---|---|---|---|---|
| Field types (text, email, textarea, url, tel, radio, select, checkbox, acceptance, number, date, time, file, password, html, hidden, recaptcha, step) | exists: FormFieldType text, textarea, email, phone, number, select, radio, checkbox, date, file, hidden, html, section, page (step), calculation, time, datetime, rating, nps, signature, matrix, appointment, address, consent, payment (src/features/forms/types.ts 16-41) | no `url` or `password` type (a `text` with a pattern covers url) | S | L | no |
| Multi-step with progress | exists: `page` field + `FormConfig.steps` progress bar/steps/text, back/next labels (types.ts 63-67) | none | - | - | no |
| Conditional logic (show/hide fields, all/any) | exists: ConditionalLogic with eight operators, evaluated on client and server (src/features/forms/conditions.ts) | notifications also conditional (FormNotificationRule.conditions, types.ts 97) | - | - | no |
| Actions after submit: email, email 2, redirect, webhook, Mailchimp, Slack, Zapier, etc. | exists: notification rules with conditions (notify.ts), auto-confirmation email, success message or redirect (types.ts 69-72), webhooks with secret (webhooks.ts), CSV export (csv.ts, exportEndpoint.ts), data retention | no named integrations (Mailchimp/Slack: webhook covers); redirect cannot depend on an answer | S-M | M | later (conditional redirect, product decision) |
| Spam: honeypot, reCAPTCHA | exists: src/features/forms/spam.ts | not verified which captcha providers | - | - | no |
| Submissions list, export | exists: collections/FormSubmissions.ts, submissionsApi.ts | none | - | - | no |
| Payments, appointments, calculation, save for later, prefill, embeds | exists (beyond Elementor: pricing.ts, slots.ts, expression.ts, saveForLater, prefill.ts, embeds.ts) | none | - | - | no |
| Form style (field/button/label typography, per field) | partial: presets theme/minimal/rounded/underline/card/dark, accent, custom CSS (types.ts 53-61) | no per-element style controls on fields | M | L | no |

---

#### 10. Popups

Popup = a section with display `modal` (src/lib/sectionLayout.ts 92-108; renderer src/components/blocks/PopupController.tsx; pure triggers src/lib/popupTriggers.ts; editor FieldPanel.tsx 606-681).

| Elementor capability | Here | Gap | Effort | Value | Build now? |
|---|---|---|---|---|---|
| Trigger: on page load (delay) | exists: `popupDelay` 0..600 s | none | - | - | no |
| Trigger: on scroll depth | exists: `popupScroll` 1..100 % | none | - | - | no |
| Trigger: on click | exists: any link/button to `#popup-<anchorId>` (popupTriggers.ts `popupHref`, PopupController.tsx 132-142), plus the section's own trigger button/link (`modalLabel`, `modalStyle`) | none | - | - | no |
| Trigger: exit intent | exists: `popupExit` (popupTriggers.ts `isExitIntent`) | none | - | - | no |
| Trigger: inactivity / user idle | missing | no idle timer | S | M | **yes** (build item 2) |
| Trigger: scroll to element, after N page views | missing | | M | L | no |
| Frequency (once per session / N days / always) | exists: `popupFrequency` always/session/days + `popupDays` (sectionLayout.ts 28-30, popupTriggers.ts `frequencyAllows`) | no "never show again after interacting/submitting" | S | M | later |
| Bots never auto-open | exists: `isLikelyBot` (popupTriggers.ts) | none | - | - | no |
| Display conditions (which pages, audience, devices) | partial: popup lives in the page tree, so it appears where its section is; site-wide popup = a section in a header/footer template with its own conditions (kinds.ts, conditions.ts); element visibility rules `showAuth/showRoles/showUrl/showFrom/showUntil` apply (blockStyle.ts 330-336) | no dedicated popup template kind; fine under the Catalogue principle | - | - | no |
| Popup settings: overlay colour/opacity, close button position/style, close on overlay click/Esc, entrance and exit animation, prevent scroll, width/height/position | partial: `modalWidth` only (sectionLayout.ts 100-101); focus trap and scroll lock exist (PopupController.tsx header comment) | no overlay, close, animation, position options | S-M | M | **yes** (build item 2, same section) |
| Advanced rules (cookie, referrer, device) | missing | | M | L | no |

---

#### 11. Admin-level Elementor features

| Elementor capability | Here | Gap | Effort | Value | Build now? |
|---|---|---|---|---|---|
| Role manager (who can edit content / design) | exists: roles permissions + custom roles (src/features/roles/permissions.ts, resolve.ts), `canEditStyle` and per-element style key limits (roles/elementStyleKeys.ts), content edit guard, locks (roles/lockGuard.ts) | none | - | - | no |
| Maintenance / coming soon mode | exists: bypass field (src/admin/components/MaintenanceBypassField.tsx), `internalRouteGuard`, site health (src/admin/views/SiteHealthView.tsx), form maintenance (src/features/forms/maintenance.ts) | no visually built maintenance page (template kind) - not verified; check before planning | S | L | later |
| Custom fonts | exists: src/features/fonts (install.ts, selfHost.ts, catalog.ts, css.ts) | global fonts see VE-15 | - | - | no |
| Custom icons (icon library upload) | partial: SVG upload sanitising (src/features/media/svgSanitise.ts); `icon` element and `icon-list` use a fixed glyph set (registry.ts, wave*Defs.ts) | no custom icon set picker; media-SVG as icon is possible via `image` | M | L | later |
| Element caching / performance | exists: page edge cache and purge (src/features/speed: edgeCache.ts, pageCache.ts, purge.ts), prefetch rules, lazy-loaded controllers (`PopupControllerLazy`, `PointerFxLazy`, `ParticlesLazy`) | none | - | - | no |
| Accessibility | partial: heading tag independent of size (registry.ts heading), `focusRing`, reduced-motion CSS, popup focus trap, form labels | missing: aria-label / role / tabindex controls (see build item 1), alt text enforcement is a media concern | S | M-H | build item 1 |
| Global colours | exists: `globalColorId` tokens (src/lib/elements/colorResolver.ts), theme tokens (src/features/themeStyles) | global fonts see VE-15 | - | - | no |
| Navigator, finder, history, shortcuts, responsive preview | see VE-04..VE-14 | | | | covered |
| Display conditions on elements (Pro) | partial: showFrom/showUntil (dates), showAuth, showRoles, showUrl (blockStyle.ts 330-336, src/lib/visibilityRules.ts); decided in the browser | no weekday / time-of-day window, no language, no device-type | S | M | **yes** (build item 5) |

---

#### 12. Summary of confirmed gaps

High value: custom attributes (aria/data), dynamic links and images on non-text controls, scroll-linked motion, popup idle trigger and presentation options, extra visibility rules.
Medium/later: loop carousel, conditional redirect after form submit, archive tags, per-device background and position offsets (VE "more responsive keys"), custom icon library, sticky header behaviour, URL-param/user tags, kit bundle, extra template kinds.
No: extra breakpoints beyond tablet/mobile, Lottie, grid areas, new widgets (per Matt).

---

#### Recommended build set

Order is by value over effort. None overlaps VE-01..VE-15. All follow the Catalogue principle: no new element, only options on existing blocks. Common rules (from `docs/remaining-work.md`): additive JSON keys inside the stored `design` or `layout` (no column, so no migration unless stated); a new key goes into the style normaliser in `src/lib/blockStyle.ts` so unknown/unsafe values are dropped on read; ASCII source; English UI text keys in `src/features/uiStrings/keys.ts`; tests in `tests/int/*.int.spec.ts`; gates `pnpm exec tsc --noEmit`, related specs, `pnpm run build`. Design values are stored grouped (see "Design model" in remaining-work.md): check how `toStoredDesign` / `readFlatDesign` (src/lib/design) treat a new key, and add it to the group map if one exists.

##### 1. Custom attributes and ARIA (effort S, value H, no product decision)

- Stored key: `BlockStyle.customAttrs?: string` (one `name|value` pair per line, mirrors Elementor, max 10 lines, value max 200 chars). Keep it a string so it fits the flat/grouped design codec.
- Files: `src/lib/blockStyle.ts` (type, normaliser with a pure `sanitizeCustomAttrs(text): {name,value}[]`, and wherever the wrapper props are produced from a style, e.g. the function that returns `id`/`className`/style for `anchorId` and `customClass`); `src/components/blocks/StyledBlock.tsx` and the element wrapper path in `src/components/blocks/elements/elementUtil.ts` to spread the attributes; the editor canvas wrapper (`src/views/visualEditor/CanvasBlockPreview.tsx`) so the canvas matches; `src/views/visualEditor/DesignPanel.tsx` in the Advanced accordion (line ~448) add a textarea with a one-line help.
- Rules for `sanitizeCustomAttrs` (security, server and client use the same function): names must match `^[a-z][a-z0-9-]{0,39}$`; allow only `data-*`, `aria-*`, `role`, `title`, `tabindex` (-1/0 only), `lang`, `rel`, `target` is NOT allowed; reject anything starting with `on`, and `style`, `class`, `id`, `href`, `src`, `srcdoc`, `formaction`; values stripped of control characters and quotes handled by React (never use dangerouslySetInnerHTML); `role` limited to an allow list.
- Also add the key to `src/features/roles/elementStyleKeys.ts` so roles without full style access are handled consistently (check that file for how keys are grouped).
- Tests: unit tests for the sanitiser (accepts `aria-label|Open menu`, `data-track|cta`; rejects `onclick|x`, `style|x`, `href|javascript:x`, bad names, caps); a render test that the attribute reaches the wrapper; a round trip through readFlatDesign/toStoredDesign.
- Product decision: none. Note for the brief: duplicates with VE-02 (CSS id) are separate; do not touch `anchorId`.

##### 2. Popup: idle trigger and presentation options (effort S-M, value M)

- Stored keys (inside `SectionLayout`, src/lib/sectionLayout.ts, next to `popupDelay`): `popupIdle?: number` (seconds of no pointer/key/scroll/touch input, 5..600); `popupOverlay?: number` (overlay darkness 0..90, default today's value); `popupCloseOnOverlay?: boolean` (unset = true); `popupShowClose?: boolean` (unset = true); `popupAnim?: 'none' | 'fade' | 'slide-up' | 'zoom'` (unset = current behaviour); `popupPosition?: 'center' | 'top' | 'bottom' | 'right'`.
- Files: `src/lib/sectionLayout.ts` (types, sanitiser for the layout, `sectionLayoutProps` attributes/custom properties, and the static CSS in `sectionLayoutCss` which a test keeps in sync with styles.css: update both); `src/lib/popupTriggers.ts` add a pure `idleElapsed(lastActivityMs, nowMs, seconds)` helper; `src/components/blocks/PopupController.tsx` register the idle timer (reset on pointermove/keydown/scroll/touchstart, passive listeners, honour `frequencyAllows` and `isLikelyBot`, clear on unmount, do not auto-open if already open); `src/views/visualEditor/FieldPanel.tsx` (after line ~681, same pattern as `popupDelay`, clamp values like the neighbours); canvas preview must not auto-open in the editor (check how the existing triggers are suppressed there).
- Accessibility: keep focus trap and Esc to close; Esc must still close when "close on overlay" is off; the close button hidden only when `popupShowClose === false` AND Esc still works (decide with product whether to forbid hiding both overlay close and close button, recommended: when the close button is hidden, Esc and overlay close stay on).
- Tests: `tests/int` for `idleElapsed`, layout sanitiser clamps, CSS sync test (existing one for sectionLayoutCss), and a controller test if one exists for the delay trigger (search `popupTriggers` in tests/).
- Product decision: whether a popup may be made impossible to close by mouse (recommend no; keep Esc and one visible close path).

##### 3. Dynamic link and image sources (effort M, value H; needs a check and a product decision first)

- Step 0 (30 minutes): confirm whether `link`-type element fields and `button` links already resolve merge tags on the public render (`resolveMergeTags` and `safeUrl` in `src/lib/mergeTags.ts`; renderer helpers in `src/components/blocks/elements/elementUtil.ts`; the `link` field control at `src/views/visualEditor/FieldPanel.tsx` line ~1451). If they do, the work is only the picker; if not, the resolver too.
- Scope (recommended): allow merge tags in link URL and in image/background source on elements that appear in loop item templates, single templates and `template-part`. Tags offered: `{{url}}`, `{{image}}`, `{{field:name}}` (link subkeys `.url`), `{{option:...}}` (already defined in `src/lib/mergeTags.ts` lines 113-135 and `loopMergeTags.ts`).
- Files: `src/lib/elements/fieldTypes.ts` (`supportsMergeTags` flag already exists, line 59: set it on `link` and image fields in `registry.ts`/wave defs and make the editor honour it for those types); `FieldPanel.tsx` (show `MergeTagPicker` beside the `link` and `media` controls; for media allow a "use tag" toggle storing `{ tag: '{{image}}' }` or a plain string, decide shape in the brief before coding); renderers for `image`, `link`, `image-box`, `icon-box` etc. through one shared helper so each element does not re-implement it; `safeUrl` must be applied after resolution (block `javascript:` and `data:` except images); empty result falls back to the stored fallback (no broken link/image).
- Tests: resolver unit tests (tag resolves, unknown tag left as is or empty per mergeTags.ts convention, `javascript:` rejected after resolution, fallback image used), a snapshot render of a loop item with a dynamic link.
- Product decision: (a) which element fields get it (recommend: link and main image of image, image-box, hero/cta backgrounds); (b) fallback behaviour for empty values; (c) server resolution only (pages are edge cached, so no per-visitor tags here).

##### 4. Scroll-linked motion effects (effort M, value M-H; product decision)

- Stored keys (flat BlockStyle, Effects accordion): `scrollFx?: 'none' | 'fade' | 'scale' | 'rotate' | 'translate-x' | 'translate-y' | 'blur'` as a list is better but keep it simple: `scrollFx?: ScrollFx` (one effect, like `parallax`), `scrollFxStrength?: number` (0..100), `scrollFxStart?: number` and `scrollFxEnd?: number` (viewport range in percent, 0..100, default 0 and 60), `scrollFxDir?: 'in' | 'out'`.
- Renderer: progressive enhancement with CSS `animation-timeline: view()` and `animation-range` behind `@supports (animation-timeline: view())`, only transform/opacity/filter animate, off under `prefers-reduced-motion: reduce`. Browsers without support show the element in its normal state (no JS fallback; decide with product whether a small IntersectionObserver fallback is wanted: recommended no).
- Files: `src/lib/blockStyle.ts` (type, normaliser with clamps, a CSS emitter next to the `parallax`/`reveal` code that outputs a class plus custom properties, no inline keyframe strings from user data), `src/components/blocks/effects.css` or a new `src/components/blocks/effects-scroll.css` (own file per the lessons; the reduced-motion rule goes in it) and register it where `effects53.css` is imported, `DesignPanel.tsx` Effects accordion (line ~443) with the dot/Reset pattern used for the other FX rows, canvas injection so the editor preview matches (see how `effects.css` reaches the canvas frame, CanvasFrame.tsx).
- Conflicts to check: elements that already use `reveal` or `parallax` (decide: scrollFx and reveal both set `animation`; make them mutually exclusive in the editor with a one-line note, or compose via separate properties).
- Tests: normaliser clamps and unknown values dropped, emitted class/custom properties, reduced-motion CSS present (string test like the sectionLayoutCss sync test).
- Product decision: accept that Firefox ships `animation-timeline` later than Chromium/Safari (no effect there, page still fine)? If not, this becomes L with a JS scroll handler.

##### 5. Extra visibility rules: weekday, time of day, language (effort S, value M; small product decision)

- Stored keys (extend the visibility set, src/lib/blockStyle.ts `VIS_KEYS` line ~498 and `src/lib/visibilityRules.ts`): `showDays?: string` (comma list of weekday numbers 0-6, Sunday = 0, max 7), `showFromTime?: string` and `showUntilTime?: string` (`HH:MM`, 24 h; overnight windows allowed when from > until), `showLang?: string` (comma list of language codes, max 10, from the site's language list in src/features/multilingual).
- Evaluate in the browser like the existing rules (pages are edge cached and identical for all visitors): add the fields to `VisRules` and `evaluateRules` (`src/lib/visibilityRules.ts` line 139), to `needsClientGate` (line 111) so the gate is activated, and to the compact JSON form parsed by `parseRules` (line 117); `VisibilityGate.tsx` provides the context (`VisContext`, line 25) — add the current time and the page language there. Language can be decided on the server for a single-language-per-URL site, but keep it in the same gate for consistency unless the page already knows its locale (check `src/features/multilingual`).
- Editor: new rows in the "Visibility rules" accordion (DesignPanel.tsx line ~452), reusing the existing date inputs' pattern; summary chip text where rules are summarised (search `rulesFromStyle` callers).
- Tests: extend the existing visibility rules specs (search `visibilityRules` in tests/int) with weekday, overnight window, language match/mismatch, invalid values dropped.
- Product decision: which timezone the time window uses: the visitor's browser (simple, recommended) or the site timezone (needs a setting). Recommend visitor time and say so in the help text.

##### Not recommended now (reasons)

- More responsive keys, per-device background/position: already VE "more responsive keys".
- Extra breakpoints, grid areas, Lottie: cost exceeds value; the three-device model is a strength.
- Kit bundle, extra template kinds, loop carousel, conditional form redirect, URL-param tags: valuable but need product decisions or touch routes and resolvers; list them in `docs/remaining-work.md` as later items if Matt agrees.

##### Open questions for Matt

1. Build set: approve items 1 to 5, or choose a subset? (Items 1, 2, 5 are small and independent; 3 and 4 need the decisions above.)
2. Popup close rules (item 2) and time zone (item 5): as recommended?
3. Scroll effects (item 4): is "no effect in Firefox until it ships timeline support" acceptable?


<a id="elm-015"></a>
#### ELM-015 · Task 15 closed: 34g2 decision, all elements stay in engage

_Date: 1 Dec 2026 · Original group: Task 15 (was Task 34)_

**Task 15 closed 1 Dec 2026.** Built parts (34c2, 34d2, 34h2, 34h3, 34h4, 34h6b) are in this file. 34g2 decided by Matt: engage-templates holds snippets and examples (several widgets combined so people can search and insert), not single widgets. So QR code, PDF viewer, floating action button, poll, timeline-feed, 3D model viewer and product configurator all stay in engage core. Nothing is removed from the registry. Sales and social proof popups, Trustpilot and Tripadvisor sources: not queued for engage-templates; build them in engage if wanted later.

**Where to find it:** live checks in Task 47 (Task 15 lines)

## Appendix: Events and tickets audit (closed Task 1, moved from remaining-work.md 22 Nov 2026)
### Events and tickets audit (Task 5, 9 Nov 2026)

Checked against the code, not live.

#### What exists
- Ticket types: JSON `ticketTiers` on the event (name, description, price, capacity, sales end), ids for translation (`src/features/editScreens/tiers.ts`, `TicketTiersField.tsx`). Enforced on free RSVPs by `checkRsvpTier` (type required, on sale, room left).
- Capacity: event-level `capacity` enforced by `checkEventCapacity` on RSVP create; per-type capacity in `tierSales.ts`; page shows spots left.
- Free: public `RsvpForm` creates an `event-rsvps` row, sends the confirmation email (`rsvpConfirmation.ts`), fires the RSVP webhook, reminder cron, ICS file.
- Check-in: `EventCheckIn.tsx`, `/api/admin-event-checkin`, ticket code is the RSVP id (`#42`).
- Paid: event type `paid` plus one `ticketProduct`; page shows "Buy ticket" (AddToCartButton), normal shop checkout and order.

#### Gaps
1. Paid events have no link between order and RSVP: a paid order creates no `event-rsvps` row, so paid buyers get no booking confirmation, are not on the check-in list, and are not counted against capacity. (Needs a decision: create RSVPs from `order.paid`, plus order id column and migration.)
2. Price tiers are display-only on paid events: one product, one price. Selling per type needs one product or variant per tier. (Decision.)
3. Refunds: refunding an order does not cancel or free the RSVP (follows from 1). No cancel-RSVP action for free events.
4. Capacity check counts then inserts, so two simultaneous RSVPs can both pass (D1 has no row lock).
5. Confirmation email does not name the ticket type.
6. `EventTiers.tsx`, `RsvpForm.tsx` and the event page use Tailwind-style utility classes, against the one-style-system rule (Shine classes). Not converted here (visual change, needs a live look).
7. Public strings on the event page ("Ticket types", "Sold out") are English only.

#### Fixed in this change
- A sold-out event (no places left) showed the RSVP form or Buy ticket button; it now shows "Sold out" (`eventSaleMode`, tests in `tests/int/event-sale-mode.int.spec.ts`).
- **16h Definition list element and audit column order (built 23 Nov 2026).** New Definition list element (Text group, terms and descriptions, rendered as a `dl`; `DefinitionListElement` in `TextElements.tsx`, defined in `wave26Defs.ts`). The text block context menu offers Convert to definition list when every line is `Term: description`. 16p: audit table columns can be reordered by dragging a header or with the left and right arrows in the Columns list (`moveColumn` in `crawl/table.ts`); new columns are added at the end. No migration.
- **Fix: events pages kept their Event structured data (23 Nov 2026).** Adding Event as a rich page type for posts (16g) briefly made the events collection's own default Event a rich node; `jsonLdFor` now only treats a chosen rich type as the main entity when it is not that collection's default. Test in `tests/int/rich-schema.int.spec.ts`.
- **16p Rings of our own scores (built 23 Nov 2026).** The page card Snippets and page checks shows three rings (SEO, Accessibility, Technical) from the share of own checks passed per group, using the PageSpeed ring styles, so they work with no PageSpeed key (`OwnRings` in `PageChecksCard.tsx`). No migration.
- **16p Snippets and checks column on content lists (built 23 Nov 2026).** Pages, Posts, Products and Events lists have an optional Snippets and checks column (off until chosen under Columns). It shows the snippet types the last site audit detected for each row and its issue count (`crawlOverviewFor` in `crawl/store.ts`, a virtual column in `ListView.tsx`, no stored field and no migration). Rows not in the last crawl show a dash.
- **16l Site planner texts in all languages (built 23 Nov 2026).** Every text on the Site planner screen (plan list, brand voice and template pickers, Suggest sections, Move up and Move down, Plan diagram and its status labels, progress line, status messages, delete confirmation) and the Next planned page link in the editor dock now come from the shared UI strings (`planner.*`, 61 keys) and are translated into the 13 interface languages. Code: `SitePlannerPanel.tsx`, `EditorDock.tsx`, `src/features/uiStrings/keys.ts` and `dictionaries/*.ts`, regenerated `public/ui-strings/*.json`.
- **16b Pinterest tag events, Tag ID row and pin import (built 23 Nov 2026).** Pinterest is now a tracking platform: events set up in Tracking events are sent to the Pinterest tag when a Pinterest Tag ID is connected and marketing cookies are accepted (Purchase as checkout, AddToCart as addtocart, Lead and Contact as lead, CompleteRegistration as signup, Search as search, ViewContent as pagevisit, Custom as custom with the event name; PageView is left to the tag's own page call). The Tracking screen's Where events go list has a Pinterest tag row showing the Tag ID. Media has an Import from Pinterest section (shown when a Pinterest account is connected under Integrations): paste a pin address to import that picture, or leave it empty to import the latest pictures (up to 12) of the connected board; only pictures on pinimg.com are downloaded and each is saved like an upload (quota, duplicate check, folder rules, activity log). Code: `src/features/tracking/events.ts`, `runtime.ts`, `pinterestTagId.ts`, `editor/domainContext.ts`, `editor/TrackingDestinations.tsx`, `src/features/socialFeeds/pinterestImport.ts`, `src/features/dam/importSave.ts` (shared by both import routes), `/api/admin-media-pinterest`, `AssetManagerPanel.tsx`, tests `tracking-events.int.spec.ts` and `pinterest-import.int.spec.ts`.
- **16a Goal picker and traffic split slider (built 23 Nov 2026).** In the editor's A/B tests panel, creating a test lists the page's real wins to pick from (each button with a link is clicked, an internal link is visited, each form block is submitted) instead of typing a selector or path; typing one stays available. A slider sets the share Variant B gets (5 to 95 percent, original gets the rest) when creating a test, and each draft or stopped test has its own slider (refused while running). Code: `goalChoices` in `src/features/abTesting/suggestions.ts`, `AbIdeasPanel.tsx`, `/api/admin-ab-quick` (`split` action, `weightB`, form-submitted goal), `tests/int/ab-suggestions.int.spec.ts`.
- **16c Slider phone controls and video thumbnails (built 23 Nov 2026).** The Slides element has Arrows on phones and Dots on phones checkboxes (they follow the desktop Arrows and Dots choice until changed, so existing sliders look the same); controls hidden for a screen size get a CSS class and are hidden at 640px. The thumbnail strip shows a frame of a slide's video when the slide has no picture. Code: `slidesLogic.ts`, `wave65Defs.ts`, `Wave65Elements.tsx` (`deviceClass`), `wave65.css`, `tests/int/slides-settings.int.spec.ts`.
- **16e Blog address in the non-visitor places and recovery override (built 23 Nov 2026).** The admin View link, merge tag post links (Loop grid, Loop block, field tags), slug-change redirects, IndexNow, llms.txt, the visibility and password paths, PageSpeed targets, the tracking page picker and post breadcrumb structured data now follow the saved blog address. The environment variable `ENGAGE_BLOG_BASE` overrides the saved address for recovery (an invalid value falls back to /blog). Code: `readBlogBase`/`blogPath` in the files listed, `permalinkStore.ts`, `tests/int/blog-base-paths.int.spec.ts`.
- **16e Blog address with languages, pages and previews (built 23 Nov 2026).** A custom blog address now works under a language prefix (`/fr/news/hello` is served, `/fr/blog/hello` redirects to `/fr/news/hello`); the Translations documents list and the Templates hub blog archive preview use the address; and saving a top-level page whose slug is the blog address is refused (the same rule that stops saving the address when such a page exists). Code: `src/middleware.ts` (`blogAwareSecurity`), `documentRows.ts`, `templatesHub/rows.ts`, `src/collections/Pages.ts`, `tests/int/blog-base-permalinks.int.spec.ts`.
- **16c Slide layers, Spark effects and swipe-drag (built 23 Nov 2026).** Each slide can have up to 8 free-position layers (text, picture or button) placed by Left, Top and Width percentages, each with its own animation, start delay and Spark effect; a slide's text also has a Spark effect picker (effects from the catalog, running on the live page). The slider can be dragged with mouse or touch: a long drag or a short quick flick (momentum) moves to the next or previous slide, and a drag does not open a link under the pointer. Nested repeaters now start with an empty list. Code: `slidesLogic.ts` (`layersOf`, `swipeDirection`), `wave65Defs.ts`, `Wave65Elements.tsx` (`SlideLayerView`), `wave65.css`, `FieldPanel.tsx`, `tests/int/slides-settings.int.spec.ts`.
- **16a Whole-page tests, more variants, ideas from results and switching (built 23 Nov 2026).** The editor's A/B tests panel can create a whole-page test (a draft copy of the page becomes Variant B, shown through the existing page scope), add variants (up to 4 per test, even split, copied from Variant B), shows each test's outcome so far, and lists ideas built on this page's stopped tests (build on a winner, try a bolder change when the original held up or the result was unclear). Edit links reach every variant, and while editing a variant the dock names its test and links back to the original page. The split slider spreads the share across all variants. Code: `src/app/(engage)/api/admin-ab-quick/route.ts` (`addVariant`, `scope: 'page'`, `templateId` and `variantPageId` lookups, outcomes), `suggestions.ts` (`resultIdeas`), `AbIdeasPanel.tsx` (`AbVariantNotice`), `EditorDock.tsx`, `VisualEditor.tsx`, `tests/int/ab-suggestions.int.spec.ts`.
- **16e Shop and product category address (built 23 Nov 2026).** Permalinks has a Shop address (default `shop`, saved by an idempotent migration, 60 second cache, fails open to `/shop`, recovery override `ENGAGE_SHOP_BASE`). The middleware serves the custom address from the `/shop` folder (category pages included, also under a language prefix) and redirects the old `/shop` address with a 308 for page views; the blog address and the shop address cannot clash, and a page, the admin address or a sign-in address cannot take the shop address. Every place that builds a shop link now follows it: product cards, cart, mini cart, wishlist, recommendations, header default link, home page, search and suggestions, 404, checkout success, the shop, product and category pages (canonical, JSON-LD, breadcrumbs), loop grids, merge tags, feeds, sitemap, IndexNow, llms.txt, slug-change redirects, password and cache purge paths, affiliate short links, the abandoned-cart redirect, back-in-stock, waiting-list and review emails, the Stripe subscription cancel link, the Templates hub and Translations rows. Tests: `shop-base.int.spec.ts`, `shop-base-cart-recover.int.spec.ts` and the shop block in `blog-base-permalinks.int.spec.ts`.
- **16k Per-language extra fields and site-wide tags (built 24 Nov 2026).** Merge tags stay plain references to extra fields. Text values of a document's extra fields (`{{field:name}}`) are now translatable rows in Translations > Documents (one row per top-level text value, grouped as "Extra fields"; links, dates, numbers and nested values stay in the default language), and the translation overlay swaps them before the tags resolve. Options pages (`{{option:slug.name}}`) have a Language box on the Options screen: choosing another active language shows only the text and text area fields with the default shown as help, and saves that language's text under a reserved `__l10n` key in the same row (no migration; saving the default form keeps the translations, an empty box falls back to the default). Visitors get their request language's text. The visual editor's merge tag picker now also lists a "Site-wide" group per options page with ready `{{option:slug.name}}` tags. Tests: `custom-field-languages.int.spec.ts`.
- **16i Coming soon captcha widget and live-to-staging copy (built 24 Nov 2026).** The coming soon signup no longer switches itself off when a captcha is on for forms: the screen now draws the same Turnstile or reCAPTCHA challenge the sign-in forms use (`AuthCaptcha`), posts the token under the field name the form route already checks, and only hides the signup when the captcha is on but has no site key to draw. The one-click copy of live data to staging was decided as a script run from a computer (a Worker would need a Cloudflare API token and cannot move R2 files within its time limits): `scripts/copy-live-to-staging.mjs` plans first (dry run by default), refuses the same database for both sides or a staging name without "staging", exports the live D1 database with wrangler, empties the staging database, imports the export, and copies the R2 files with rclone when the buckets and rclone remotes are given. Staging then holds real customer data, so keep `SITE_ENV=staging` on it. Tests: `coming-soon-captcha.int.spec.ts`, `copy-live-to-staging.int.spec.ts`.

- 16f FAQ knowledgebase (2026-11-23): `/faq` now has a search box and type chips taken from each FAQ's Category, each type has its own page at `/faq/category/<type>` (with FAQPage structured data and sitemap entries), and the Accordion element in the visual builder can be filled from FAQ entries (a category or hand-picked ids). Helpers in `src/features/faq/archive.ts`, shown by `src/features/faq/FaqBrowser.tsx`; test `tests/int/faq-archive.int.spec.ts`.

- 16b AdSense decision (2026-11-24, Matt): no separate AdSense display unit. AdSense is served through Google Ad Manager (set up as AdSense backfill on the Ad Manager unit in Google's own console), using the existing Ad Manager settings and ad blocks.

- Ad unit sizes and supplier (2026-11-26, Matt): ad unit size boxes now have ticks for common sizes (`src/features/ads/sizes.ts`, `admin/SizesField.tsx`), the Network choice says Ad Manager can take header bidding and AdSense is its own supplier, and the Ad element picks its placement or unit from dropdowns (`/api/admin-ad-options`). Test `tests/int/ad-sizes.int.spec.ts`.

- Open-now cleanups (2026-11-26): bookings comments now cite the Bookings plan appendix (the `repo-issues` pointer no longer exists in code); `auditExport` added to the consent log, event RSVP, form submission, shop report and shop manifest CSV downloads (data view download not found in code, nothing to log). Not type-checked or tested here (no node_modules in this container); CI to confirm.
- 16f FAQ related questions and FAQs in site search and suggest (2026-11-28): [SEO-028](#seo-028).
- Task 6 votes, per-language types, events and products feeds, 16d breadcrumb style (2026-11-28): [SEO-029](#seo-029).
- Cloak switch and per-product disclosure, 26d leftovers (2026-11-29): [AFF-012](#aff-012).


#### SEO-021 · 16p Tap target check in the site audit (built 28 Nov 2026)

**16p Tap target check (built 28 Nov 2026).** Optional. When `CF_BROWSER_ACCOUNT_ID` and `CF_BROWSER_API_TOKEN` (a token with Browser Rendering Edit) are set as Worker variables, the crawl measures buttons, links and fields on a 390 px phone page through the Browser Rendering REST `/scrape` endpoint. Pages with any target under 24 px get the notice `tap-targets-small`, and the audit table has a Small tap targets column. No binding, no new package, no migration; without the variables nothing changes and the page card PageSpeed checklist still reports tap targets. Code: `crawl/tapTargets.ts`, `runner.ts`, `model.ts`. Test: `tests/int/seo-tap-targets.int.spec.ts`. Live check: set both variables, run a site audit, open the Small tap targets column.


#### SEO-022 · 16l Plan diagram uses Spark (built 28 Nov 2026)

**16l Plan diagram on Spark (built 28 Nov 2026).** The Site planner's Plan diagram is now a real nested list with class `spark-diagram-tree` (Spark Tree diagram), started with `startSpark()`, instead of hand drawn SVG. The status shows as a node tone (briefed info, drafted warning, done success; idea has none) and in the label. Without JS it stays a readable nested list; Spark adds role=tree, connectors and keyboard movement. The list remounts when the plan changes. `diagramLayout` stays in `plan.ts` (tested). Code: `src/features/sitePlanner/SitePlannerPanel.tsx`. Live check: open Settings > Site planner with a plan and check the diagram draws, changes as pages are edited, and the Spark script loads in the admin.

#### COM-057 · Account Quotes section in other languages (12c leftover, built 29 Nov 2026)

**Account Quotes section in other languages (12c leftover, built 29 Nov 2026).** The account Quotes and requests section (`MyQuotes.tsx`, `OpenQuote.tsx`) reads 15 new `portal.quotes.*` keys (title, request kind, status, quoted amount, valid until, Open quote, error) in the English table and all twelve dictionaries, using the visitor's portal language; the amount is formatted with the portal format locale. `OpenQuote` (client) gets its text as props. No migration. Live check: see Task 47 (Quotes section in the account in a non-English language).

Staff quote emails (new request, counter-offer, accepted, declined) are translated too: 8 `email.quoteAdminNew|quoteCounter|quoteAccepted|quoteDeclined.subject|body` keys in all twelve dictionaries. `sendQuoteEmail` now looks up the language of whoever the email goes to (the customer, or the shop's notification address when it has an account), so the staff emails follow the owner's account language; wording typed in Email templates still wins. Built 29 Nov 2026.

#### AUTH-018m · Login form element: other sign-in methods (built 29 Nov 2026)

**18m Login form element sign-in methods (built 29 Nov 2026).** New public no-store endpoint `GET /api/auth-options?place=account|members` (`src/app/(engage)/api/auth-options/route.ts`, `src/features/accounts/authOptions.ts`) returns only booleans (password open, username sign-in, magic link, email code, passkey) and the usable social providers' id and label, the same data the sign-in screen already shows. `LoginFormElement` fetches it in the browser and renders the social buttons, emailed options and passkey, so a cached page stays cached. Live check is in Task 47. The 18l note about a bare 404 for a blocked social provider was already fixed (the start route redirects with `blocked-<id>`), and the 'password per sign-in place' note is already built (`passwordOpenFor`), so both were removed.


#### AUTH-018h2 · Account switcher server-flow test (built 29 Nov 2026)

**18h2 (1) switchTo test (built 29 Nov 2026).** `tests/int/account-switcher-flow.int.spec.ts` mocks `cookies()` and the engine and covers: parks the account being left, drops a revoked target, refuses an admin target, never parks a leaving admin, unknown target. Item (3) was by design.

**18h2 (2) 'Back to <email>' (closed 29 Nov 2026).** Already covered: the account switcher renders in the sign-in shell too, so after 'Add another account' each parked account shows a 'Switch to <email>' button, and a failed sign-in leaves them one tap away. Item 18j leftovers (access helper in shop orders, form submissions, approvals) need organisation and team columns that do not exist yet, so they moved to Task 4.
#### SEO-023 · 16l Site planner screen restyle (built 29 Nov 2026)

**16l Site planner screen on Shine tokens (built 29 Nov 2026).** The Site planner screen now uses cards, fields, buttons, status and alert styles in `src/features/sitePlanner/site-planner.css` (classes `sp-`), coloured with the Shine tokens (`--shine-*`) and falling back to the admin theme tokens so light and dark both work. Page cards keep drag and drop. No new strings, no migration. Code: `SitePlannerPanel.tsx`. Live check: Task 47, Site planner restyle.


#### AUTH-018f · SMS codes as a second step (built 29 Nov 2026)

**18f SMS two-factor (built 29 Nov 2026).** Off unless Twilio is connected (Integrations > Communications > Text messages): with no connection no SMS option shows anywhere. A person confirms a mobile number (code texted, bound to that number) in the two-step panel; with no other second step this switches two-step on and returns the ten backup codes once, otherwise the phone is just another way to answer. At sign-in the second step offers 'Text me a code instead' next to the authenticator and email options (customer sign-in, admin sign-in and `POST /api/users/login-2fa-sms` plus `method: sms` on `login-2fa`). Code rules match the emailed code (10 minutes, five tries, once). Spend controls in Members settings (Integrations is at the D1 column limit): Sign-in codes per day (default 200, 0 stops them), Codes per number per hour (default 5) and an optional country-code allow list. Every send, failure and enrolment is in the audit log (`two-factor.sms-sent`, `two-factor.failed`, `two-factor.enrolled`). Number removal needs the password or a code; resetting a person's two-step clears the number. Code: `src/features/security/twoFactorSms.ts` (pure), `twoFactorRuntime.ts` (`smsState`, `smsOtpOps`), `twoFactorActions.ts`, `SecondFactorChoice.tsx`, `TwoFactorPanel.tsx`, `localapi/auth.ts` (`sendSecondFactorSms`), migration `20270327_110000_sms_two_factor` (users.two_factor_phone and three Integrations columns), 21 portal strings in all 13 languages. Tests: `tests/int/two-factor-sms.int.spec.ts`. Live check in Task 47.

**18c per-provider detail (built 29 Nov 2026).** The dashboard's Sign-in methods used card now splits social sign-ins by provider (Social: Google, Social: GitHub and so on) using the provider named in the audit entry; single sign-on and older entries stay under plain Social. Code: `src/features/security/authStats.ts`; test in `tests/int/auth-stats.int.spec.ts`. Live check: Task 18c dashboard line in Task 47 now also shows the provider rows.

**18f phone number sign-in (built 29 Nov 2026), closes Task 36.** Sign in with a confirmed mobile number plus a texted code, no password. Off unless Twilio is connected and the SMS code row is on in the sign-in methods matrix (`sms-code` in `authMatrix.ts`, `authMethods.ts`, shown as not connected without Twilio). Code: `src/features/accounts/phoneSignIn.ts` (`requestPhoneCode`, `verifyPhoneCode`), wiring in `phoneSignInWiring.ts`, actions `requestPhoneCodeAction` and `verifyPhoneCodeAction`, `PhoneSignInPanel` in `AuthForms.tsx`, `smsCode` in the auth options endpoint so the Login form element shows it. The answer to a code request is the same for every number (no enumeration); a number held by more than one account, an admin (unless admins are allowed), or a locked account gets no text. The second step still applies after the code, as with magic link. One number, one account: SMS enrolment refuses a number another account has confirmed (a generic message, so numbers cannot be probed). Tests: `tests/int/phone-sign-in.int.spec.ts`. Per-role factors: required second step per role already existed (AUTH-018d); allowed methods per place (admin, account, members) are the sign-in methods matrix, which covers the per-role allowed list and the members versus customers sign-in path (18l). Live checks: Task 47.

**Admin Quotes and requests in other languages (12c leftover, built 30 Nov 2026).** The admin Quotes and requests page (`QuotesView.tsx`, `QuotesAdminPanel.tsx`) and the form settings Send as a request section (`FormSettingsPanel.tsx`) read 66 new keys (`quotes.admin.*`, `feed.*`) in the English table and all twelve dictionaries, in the admin's own language. The merge-tag hint takes the tags as the `{tags}` variable so `{{name}}` stays literal. No migration. With this, every 12c translation leftover is done.

**Staff refunds on paid bookings (12b follow-up, built 30 Nov 2026).** The Bookings list shows Paid and refunded amounts for card-paid bookings and a Refund button with an optional amount (blank refunds everything left, a typed amount like 12.50 refunds part, never more than is left). `POST /api/admin-bookings` action `refund` calls `staffRefund` (`src/features/bookings/payment.ts`) which sends the Stripe refund and adds to `refunded_cents`; the booking's status is unchanged and the customer cancel window does not apply to staff. Rules in `staffRefundCents` (`logic.ts`). No migration. Tests in `tests/int/paid-bookings.int.spec.ts`. Live check: Task 47.

**Deposits on paid bookings (12a and 12b follow-up, built 30 Nov 2026).** A booking type has a Deposit percent (0 to 99, 0 is the whole price). Checkout charges `depositCentsFor` (rounded up) and the booking confirms on that payment. The private booking page (`ManageBooking.tsx`) shows Balance still to pay with a Pay the balance button (`POST /api/booking-manage` action `payBalance`, `createBalanceCheckout`); the webhook (`onBookingPaid`, metadata kind `balance`) records it once (`markBalancePaid`). Refunds, customer cancels and staff refunds go through `refundAcross`, which takes from the balance payment first then the deposit and never more than each payment holds. Migration `20270330_100000_booking_deposits` adds `deposit_percent` (types) and `paid_cents`, `balance_intent_id` (bookings; bookings paid before count as paid in full). The baseline JSON was edited by hand (table SQL, migration list, bookings touched list). Two manage-page strings in all twelve languages. Not built: a balance email or reminder (the customer finds the balance on the private link), deposits for service products on orders. Live check: Task 47.

**Configurable hold time for paid bookings (12b follow-up, built 30 Nov 2026).** A booking type has Hold time while paying (minutes, 30 to 1440, default 30; Stripe's Checkout minimum is 30). The Stripe session expiry (`createBookingCheckout`) and the cron release (`releaseExpiredHolds`, `holdActive(createdAtMs, now, holdMinutes)`) both use it. Migration `20270331_100000_booking_hold_minutes` adds `hold_minutes` to `eg_booking_types`; baseline JSON edited by hand. Dropped: the hold-expiry payment reminder email, because the private link token is stored only as a hash so a later email cannot carry the pay link, and the customer already holds the Stripe page and the confirmation link. Live check: Task 47.

**Tax on paid bookings (12b follow-up, built 30 Nov 2026).** Bookings use the shop's tax settings (standard class, the shop's default country, since a booking has no address; `bookingPricing` in `payment.ts` uses `calcTax`). Prices that include tax stay as they are; prices that exclude tax get the tax added when the booking is made, so `amount_cents` is always the whole amount charged, and deposits, balances and refunds work unchanged. The paid confirmation email ends with Includes tax of X (`store.booking.taxIncluded`, all twelve languages; `taxInside`). No migration. The public widget still shows the type's own price (before tax when the shop prices exclude tax). Live check: Task 47.

**Calendar feed per booking person or place (12b phase 1 leftover, built 30 Nov 2026).** `GET /api/booking-feed?resource=ID&key=` returns an iCalendar feed of that resource's upcoming confirmed and completed bookings (`resourceCalendar` in `service.ts`, `listForResource` in `store.ts`). The key is an HMAC of the resource id under `ENGAGE_SECRET` (`feedKeyFor`, `feedKeyOk` in `logic.ts`), so nothing is stored and no migration is needed; a wrong key or a site without `ENGAGE_SECRET` gives Not found. The address shows on each person or place in the bookings screen. Not built: regenerating the key (it changes only with the site secret). Live check: Task 47.

**Customer reschedule (12b phase 1 leftover, built 30 Nov 2026).** The private booking page shows Change time on a confirmed booking that is outside the type's cancel window (`rescheduleError` in `service.ts`; same window as cancelling). `POST /api/booking-manage` action `reschedule` takes a start from the times the engine offers (`rescheduleBooking`), moves the booking with insert-then-verify (`moveBooking` in `store.ts`, put back if someone else wins the time), clears the sent reminder and emails the confirmation again. The booking keeps its number, link, payment and resource; no migration. Four strings in all twelve languages. Not built: staff-side reschedule and a reschedule that changes the booking type. Live check: Task 47.

**Booking webhooks (12b phase 1 leftover, built 30 Nov 2026).** Appointment bookings now send `booking.made` (free bookings when made, paid ones when payment confirms), plus new `booking.cancelled` (customer, account page or staff cancel, `cancelWithRefund` and the bookings screen) and `booking.rescheduled` (customer Change time). `emitBookingEvent` and `bookingEventData` are in `src/features/bookings/webhook.ts`; the allowlist in `webhooks/events.ts` limits the fields to id, number, type, status, times, name, email and amount (no phone, notes or link token). `booking.made` keeps its older event-RSVP and form-appointment senders (distinguished by `source`). Two labels in all twelve languages. Live check: Task 47.

**Booking questions and privacy mode (12b phase 1 leftovers, built 30 Nov 2026).** A booking type has Questions to ask when booking (one per line, a leading * makes it required, up to 8; `parseQuestions`, `answersToNotes` in `logic.ts`). The widget shows them (`/api/booking-slots` sends them), `booking-create` checks required answers and stores each as a `Question: answer` line in the booking's notes, so they show in the bookings screen and the staff calendar feed without a second table. A type's Keep details private box (`shownTitle`) replaces the service name with Your booking in confirmation and reminder emails and with nothing in webhooks, and with Appointment in the staff feed. Migration `20270401_100000_booking_questions` adds `questions` and `private_details` to `eg_booking_types`; baseline JSON edited by hand. Not built: the answers in the confirmation email (kept private on purpose), per-resource privacy, and the customer's own account page hiding the name. Live check: Task 47.

**Booking widget as a visual-editor element (12b phase 1 leftover, built 30 Nov 2026).** The Booking element (Commerce group; def `src/lib/elements/bookingDefs.ts`, renderer `src/components/blocks/elements/BookingWidgetServer.tsx`, registered in `registry.ts`, `wave38Defs.ts` SITE_ELEMENT_TYPES and `Wave38Elements.tsx`) places the same pick-a-time form as `/book/<type>` in any page. One field, the booking type address; it shows nothing while Bookings is off or the type is missing or off, and is left out of the AI builder guide like the Request button. No migration. Live check: Task 47.

**Booking page text in the other languages (12a and 12b phase 1 leftover, built 30 Nov 2026).** The booking widget (`BookingWidget.tsx`) now reads every label from the store strings (nine new `store.booking.*` keys in all twelve languages, plus the existing quote name, email and phone labels and the manage-page keys) and writes day names in the visitor's language. With the earlier manage-page, appointments and email strings, all customer-facing booking text is translated. Not done: messages the booking API itself returns (for example That time was just taken, Please answer: ...) stay in English; the staff Bookings admin screen is still English only (tracked in Task 31). Live check: Task 47.

**Bookings admin screen in the other languages (12a leftover, built 30 Nov 2026).** `BookingsAdminPanel.tsx` now reads all 74 labels, buttons, statuses and table headings from `bookings.admin.*` admin strings (`useAdminT`, `useAdminUi` for the date format) in all twelve languages; the status text and the Paid X of Y line are built from keys. Messages returned by the admin bookings API stay English. With this, Task 31's text-in-other-languages items are all done. No migration. Live check: Task 47.

**Staff access to their own bookings (12b phase 1 leftovers, built 30 Nov 2026).** A new permission key `bookings` (Bookings (own), read and update; in `RESOURCES` and the System group of `PERMISSION_CATEGORIES`) lets a role see and act on bookings. A booking person or place has a Staff login email (`staff_email`, migration `20270402_100000_booking_staff_email`, baseline JSON edited by hand; `resourceIdsForStaff` matches it case-insensitively). `/api/admin-bookings` treats a non-admin with the permission as staff: GET returns only the resources linked to their email, the types on them and their bookings (`staffMode`, no feed key), and POST allows only `setStatus` and `refund` on bookings of those resources; every other action and any other booking returns 403. `BookingsView` lets staff in and the panel shows only the Bookings table with a note. Saving the on/off button no longer touches the staff link. Also fixed the People and places heading that the translation change had dropped. Four admin strings in all twelve languages. Live check: Task 47.
- 12b booking is an order (30 Nov 2026): a paid booking creates an order (`src/features/bookings/orderLink.ts`) with status Processing, no product, and one line holding the booking's title, number, time and resource in `lineItems[0].booking`. The booking keeps `order_id` (migration 20270403_100000_booking_order_link) so a replayed webhook never makes a second order. A deposit shows as the order amount until the balance is paid, then the full price. Refunds from staff or a customer cancel update the order's refunded total, and a full refund moves it to Refunded. Order failures never fail the booking. Tests in `tests/int/booking-orders.int.spec.ts`.
- 12b booking is an order, part 2 (30 Nov 2026): the order edit page shows a Service booking note with the booking number, time and a link to Bookings (`BookingOrderPanel`, English like the pre-order panel). The reminders cron job also makes orders for paid bookings that have none (`backfillBookingOrders`, 20 per run, oldest first, skips cancelled and fully refunded), so older paid bookings appear in Orders on their own. Event tickets needed no change: a paid event ticket is already a shop order that creates the `event-rsvps` rows (`orderRsvps.ts`), so tickets and bookings both live in Orders.
- Task 35 closed (1 Dec 2026, was Task 17, accounts, agencies and integrations): built parts are above (17b under 20a, 17d, 17f, 22i, 17i webhook transfer); live checks 17d, 17f and 17i are in Live checks. Leftovers closed as not needed or waiting on Matt: 17d franchise price override, franchise orders roll-up, franchise-owned products, per-franchise header and footer, template-removal rollout and franchise owner dashboard (each needs a decision and no one asked); 17e own database (stay on D1, Hyperdrive adds a second database for read-only views only); 17f agency role across separate installs and PDF attachment in the report email (links to the PDF today); 17i Zapier app (needs Matt's Zapier developer account), industry XML feeds and FMCG connectors (no demand). Reopen as a new task if wanted.
- Task 42 Chatbot closed 1 Dec 2026: chatbot (25a) and live chat (25b) first versions were built earlier; the remaining leftovers were not needed now and are parked under Future ideas in `docs/remaining-work.md`; their live checks stay in Task 47.



## Appendix: Task 31 selling modes (closed 1 Dec 2026, moved from remaining-work.md)
Closed by Matt's request: 12a, 12b phases 2 to 4 and 12g are parked in Future ideas of `docs/remaining-work.md`; the built work is checked in Task 47 (Live checks). Original text follows.

- [ ] 12a leftovers: booking or quote based selling (waits on 17b and 17c), a service badge on orders, deposits for service products (bookings have deposits; orders have no partial payments).
- [ ] 12b phase 1: all items built. Phases 2 to 4 of the plan are untouched. The 14 decisions in the plan were taken as proposed (one site time zone per resource, guest bookings with a private link, email only) and are still Matt's to confirm.
- [ ] **12g Ticket seat and location maps (new, Matt 30 Nov 2026, to be finished by Matt).** Sellers of tickets (events, flights, stadiums, theatres) can upload a map that buyers click to pick their spot. This is different from rentals (cars, hotels) where the seller uploads images per type; here the map is the product picker. Scope:
  - Map upload: seller uploads one map image (stadium plan, plane cabin, hall, seating chart) per event or venue, or draws on a blank grid. Stored in media, shown in the booking and event widgets.
  - Spots: seller places selectable spots on the map by clicking (seat, section, table, zone, cabin class). Each spot has a label, price (or price tier), capacity (1 for a seat, many for standing zones), status (open, held, sold, blocked) and optional group (section, row, class).
  - Location images and tooltips: each spot or zone can have its own photo (view from the seat, room photo) and a tooltip with title, short text, price and what is included. Tooltip opens on hover (desktop) and tap (mobile).
  - Buyer flow: buyer sees the map, zooms and pans, picks one or more spots, spots are held for the hold minutes while paying, then marked sold. Sold and held spots show greyed. Accessible fallback list of spots for keyboard and screen readers.
  - Examples to support: stadium (sections and seats, tiered prices), plane (rows and seat letters, exit rows, class tiers), hall (tables of N seats), standing zone (capacity count).
  - Orders: each picked spot is an order line (see 12b decision: a booking or ticket is an order); the ticket shows the spot label. Refund frees the spot.
  - Data: tables for maps (image, size, event or type link), map spots (shape, x, y, size, label, price, capacity, image, tooltip), and spot claims (spot, booking or order, status, hold expiry) with a unique claim so two buyers cannot get one seat. Hold and sold use the same insert-then-verify pattern as `moveBooking`.
  - Admin: map editor in the bookings and events admin (upload, click to add spots, drag, multi-select, bulk label like rows A to F by seats 1 to 20, import from CSV), per-spot image upload, preview as buyer. UI strings in all 13 dictionaries via `useAdminT`, store strings via `useStoreText`.
  - Element: visual editor element for the map picker, and a webhook event when a spot is sold.
  - Tests: claim race, hold expiry, refund frees spot, price tiers, bulk generate.
  - Open questions for Matt: SVG or image click points (suggest image plus percent coordinates); per-spot images on the map or a gallery; whether seat maps also apply to hotel rooms by floor plan.

#### Reference: Bookings plan (phases 2 to 4 open; phase 1 shipped)
###### Bookings and scheduling: gap list and phased plan (Task 6)

Written 8 Nov 2026. Research only: no code was changed. Every "exists" claim cites a path under `/home/user/engage`. Paths below are relative to the repo root.

###### Summary

- Today the CMS has event RSVPs (a head count on a dated event) and a form field type "appointment" (fixed start times, weekdays, capacity per start time). Neither is a booking system.
- There is no resource (staff, room, vehicle), no recurring availability store, no buffer, notice or cancellation rule, no reschedule, no calendar sync and no booking-specific reminder.
- Payments exist for the shop (orders, transactions, refunds). Forms can price a submission but the last hop to checkout is explicitly not built (`src/features/forms/pricing.ts`, comment near line 120).
- Recommendation: a new lazy "Bookings" feature with its own tables, built on a pure slot engine, reusing shop orders for money, the email and cron systems for notices, and the existing ICS builder.
- Matt picks the first phase (see "Decisions for Matt"). Phase 1 is an MVP for one provider; Phases 2 to 4 widen it to staff, rentals and hotels, and calendar sync.

###### What exists today

| Capability | Where | Reusable for bookings? |
|---|---|---|
| Events (dated, capacity, online flag, venue, ticket product, recurrence, tiers) | `src/collections/Events.ts` (fields `startDate`, `endDate`, `location.isOnline`, `capacity`, `ticketProduct`, `rsvps`); recurrence in `src/features/editScreens/recurrence.ts`, `recurrenceGenerate.ts` (max 52 occurrences) | Partly. Good for group sessions and classes. An event is one fixed date, not a pool of open time the customer picks from. |
| Event RSVPs (name, email, guest count, notes, reminder stamp) | `src/collections/EventRSVPs.ts`; capacity check `src/hooks/checkEventCapacity.ts` (counts guests, count-then-insert, no lock) | Partly. Pattern for capacity and owner-only read rule is reusable. Not a booking record: no status lifecycle, no resource, no price. |
| Form field "appointment" (slot start times, weekdays, days ahead, max days ahead, capacity) | `src/features/forms/types.ts` (line 111 `appointment?`), `src/features/forms/slots.ts` (keys `YYYY-MM-DD HH:MM`, capacity 1..50), `slotStore.ts` (reads D1 via `json_extract` on `eg_form_submissions`, scan limit 2000), `slotGuard.ts` (check, insert, re-check; both racers can lose), `slotsEndpoint.ts` and `src/app/(engage)/api/form-slots/route.ts` (public, rate limited 60 per minute) | Partly. The pure helpers and the check-insert-recheck idea carry over. Storage in a JSON column of form entries cannot hold resources, durations, buffers or ranges, and no time zone is stored (times are plain text). |
| Form entries and pricing | `src/features/forms/pricing.ts`, `submit.ts` (`paymentStatus: 'unpaid' \| 'none'`, `buildCheckoutHandoff`), `src/engage-types.ts` (~line 1420 `payment.product`: "Required by the cart handoff once it is built") | Partly. Prices a submission but does not take payment. Do not build bookings on top of form entries. |
| Account portal "My bookings" | `src/app/(frontend)/account/bookings/page.tsx`, `src/features/accounts/bookings.ts` (reads `event-rsvps` by verified email), `src/features/accounts/access.ts` (`canSeeBookingsByEmail`), strings `portal.bookings.*` and `portal.search.bookingsHeading` in `src/features/uiStrings/dictionaries/*.ts`, search `src/features/accounts/accountSearch.ts` | Partly. The screen and email-verification rule are reusable; the data source is RSVPs only and the copy says "event bookings". Needs a second source and cancel or reschedule actions. |
| Webhook event `booking.made` | `src/features/webhooks/events.ts` (line 16), emitted for RSVPs in `src/features/webhooks/hooks.ts` (line 92); Live checks in `docs/remaining-work.md` also expects a source `appointment` | Yes. Add cancelled, rescheduled, reminder-sent events beside it. |
| Shop checkout, orders, payments | `src/features/ecommerce/collections/Orders.ts` (status transitions), `Transactions.ts`, `OrderRefunds.ts`, `src/features/ecommerce/server/orders.ts`, `refunds.ts`, `payments/stripeAdapter.ts`, `paypalCheckout.ts`, `offlineCheckout.ts`; payment tables are never offered for deletion (`src/features/featureTables.ts`, `PAYMENT_RECORD_BASES`) | Partly. Orders reference products by relationship, so a booking needs either a service product per booking type or an order line with no product. Decision needed (see Payments). |
| Subscriptions and gift cards, store credit | `src/features/ecommerce/subscriptions/*`, `server/storedValue.ts` | Partly. Store credit is a possible refund target; subscriptions are not needed. |
| Email sending, templates, log, suppression | `src/features/email/index.ts` (`sendEmail`), `renderTemplate.ts`, `emailLog.ts`, `suppression.ts`, `recipientLocale.ts`, providers in `src/features/email/providers/` (Resend, Postmark, SendGrid, Mailgun, SES, Brevo, Cloudflare and others) | Yes. Add booking templates. Email designer lists "Event booking confirmation" (`src/admin/views/email-designer/designerModel.ts` line 208). |
| Reminder emails | `src/features/email/eventReminders.ts` (stamp `reminderSentAt` before sending, so one reminder per RSVP), `scheduledEmails.ts` (runs each tick, quiet hours), `schedule.ts` (`eventReminder.hoursBefore`, `isInQuietHours`, time zone from site `timezone`) | Partly. Same stamp-then-send pattern; needs its own sweep for bookings (several reminders, per type offsets). |
| Cron | `wrangler.jsonc` (`triggers.crons: ["*/5 * * * *"]`), `cloudflare-worker.ts` (`scheduled` calls `/api/cron/publish-scheduled` with an HMAC key), job list `src/features/cron/registry.ts` (name, label, schedule, feature gate), run log `src/features/cron/history.ts` | Yes. Add jobs "booking-holds" (expire holds) and "booking-reminders" with `feature: 'bookings'`. Five-minute resolution is enough. |
| ICS file | `src/features/editScreens/ics.ts` (`buildEventIcs`, `icsEscape`, `foldLine`), route `src/app/(engage)/api/events/[slug]/ics/route.ts` | Yes. Reuse for a booking attachment and per-resource feeds. No `METHOD:CANCEL` or sequence number yet. |
| Time zones | `src/features/editScreens/timeZone.ts` (`wallTimeIn`, `zonedToUtc`, default `Australia/Sydney`, DST safe day maths), site setting `timezone` in `src/features/site/detailsModel.ts` | Yes. This is the DST-safe core the slot engine needs. Only one zone per site today. |
| Roles and users | `src/collections/Users.ts` (roles admin, editor, viewer, customer), `src/features/roles/permissions.ts` (`can()`), custom roles | Partly. Staff could link to a user, but a hairdresser or a car has no login. Resources should be their own rows with an optional user link. |
| Domains and regions | `src/features/domains/*` (`model.ts`, `scope.ts`, `host.ts`) | Partly. A resource or booking type should be scopable to a domain the way other content is. Not researched in depth; confirm in Phase 1 design. |
| Feature switch and lazy tables | `src/features/registry.ts` (`FEATURES`, `FeatureDef.tables`), `src/features/featureTables.ts`, `src/features/provisionOnEnable.ts`, `src/migrations/provisioning.ts`, `src/features/starters.ts` | Yes. A `bookings` entry creates tables on first switch-on. |
| Google connection | `src/features/google/constants.ts` (`GOOGLE_SCOPES`: openid, email, analytics.readonly, webmasters, tagmanager.readonly, adsense.readonly), `auth.ts`, `state.ts` | Partly. OAuth plumbing exists. No calendar scope, and the current scopes are read-only (Search Console is the exception). Adding a calendar scope forces every connected site to re-consent. |
| Visual editor elements and form blocks | `src/components/blocks/elements/*`, `src/blocks/EventGrid.ts`, `src/features/forms/block.ts` | Yes. A "Booking widget" element follows the same registration as existing elements. |
| Rate limiting, privacy erase | `src/features/accounts/rateLimit.ts`, `src/features/privacy/*`; rule that erasing an account keeps entries (`docs/remaining-work.md`, Live checks privacy item #164) | Yes. Bookings are a record of money and time; follow the same keep-or-anonymise rule. |

Not found anywhere in `src`: availability rules, resource or staff scheduling, buffers, notice windows, cancellation rules, reschedule, no-show, a video-link field on a booking, calendar write access, SMS reminders (Twilio exists for shipping text only: `src/features/sms/shippedText.ts`).

###### Requirements matrix

| Scope item | Status | Notes |
|---|---|---|
| Bookings in addition to events | Partial | RSVPs and portal screen exist for events. Bookings need their own tables; events stay for dated group occasions. A booking type may optionally link to an event series later. |
| One-off availability (specific dates) | Missing | Form field offers weekdays only. Need date overrides (extra open day, closed day). |
| Recurring availability (weekly) | Partial | Form field: slot list plus weekdays (`forms/types.ts`). Event recurrence exists for events only. Need weekly rules with start and end windows per resource, with time zone. |
| Capacity (single or multiple per slot) | Partial | Form slots capacity 1..50 (`forms/slots.ts`); event capacity in guests (`checkEventCapacity.ts`). Need capacity per type and per resource, and party size per booking. |
| Digital (video link) | Missing | Events have `isOnline` only. Need a per-type link template or a manual link per booking. Auto-created Meet links belong to Phase 4. |
| In person (location) | Partial | Event venue and address fields exist. Need locations per type or resource (and pickup and return for rentals). |
| Free or paid | Partial | Shop orders and payments exist; form pricing stops before checkout. Need booking to order link (see Payments). |
| Several booking types (own length, price, rules) | Missing | Need `booking_types`. |
| Assignment: pick the person | Missing | Need resources plus a chooser on the widget. |
| Assignment: pick the type | Missing | Widget step 1. |
| Assignment: "anyone available" and round robin | Missing | Need strategies in the slot engine (see rules). |
| Buffers (before, after) | Missing | |
| Minimum notice, maximum advance | Partial | Form field has `daysAhead` and `maxDaysAhead` only. Need hours of notice and per-type values. |
| Cancellation rules (cutoff, refund) | Missing | Orders have refunds (`server/refunds.ts`); no policy linkage. |
| Reschedule | Missing | |
| Calendar sync (Google) | Missing | Google OAuth exists, read-only scopes (`google/constants.ts`). Listed under Later integrations in `docs/remaining-work.md`. |
| ICS file or feed | Partial | Per-event ICS exists (`editScreens/ics.ts`). Need per-booking attachment and per-resource feed. |
| Email reminders | Partial | Event reminder sweep exists (`email/eventReminders.ts`). Need booking sweep, several offsets, cancellation and reschedule mail. |
| Double-booking protection | Partial | Check, insert, re-check (`forms/slotGuard.ts`). Reusable idea; need holds with expiry so a customer in checkout keeps the slot. |
| Questionnaire answer and business type | Missing | Task 5 has no bookings question yet apart from the mention in `docs/remaining-work.md` Task 5. |

###### Industry fit

The generic model has three unit modes (time slot, day range, night range), resources, and per-type rules. Each industry below is a setting of that model, not custom code.

###### Car rental
- Must support: multi-day ranges (day range mode); resources are vehicles, grouped into categories (the booked item is a category, the vehicle is assigned at pickup or automatically); pickup and return location and time; price per day with optional weekend or season rates; deposit (a part payment now, a hold or balance later); driver details as custom questions; availability blocked by service days.
- Out of scope: damage inspection, insurance products, fuel and mileage, telematics, one-way fees between locations, driver licence checks.

###### Hotels and B&Bs
- Must support: night range mode; resources are room types with a count (inventory per night), or single rooms; check-in and check-out times; rate per night with season and weekday rules; minimum stay; guest count per room; deposit or full prepayment; arrivals list in the admin.
- Out of scope: channel managers and OTA sync (Booking.com, Airbnb), housekeeping, room-level upgrades, tax by city, group blocks, restaurant and spa add-ons. ICS import and export (Phase 4) is the only external link.

###### Hairdressers and salons
- Must support: time slot mode; staff as resources, each with own weekly hours and days off; services as booking types with duration and price (a type can list which staff offer it); "anyone available" with round robin; buffers (clean-up time); add-ons that extend duration and price (colour toner); deposits to cut no-shows; cancellation cutoff (for example 24 hours).
- Out of scope: product sales at the till, commission reports, loyalty points (store credit exists but is not tied in), waitlists (a later item), multi-service combos in one visit (Phase 2 may allow a simple chain; full combos later).

###### General practitioners and clinics
- Must support: time slot mode; practitioners as resources with their own calendars; appointment types (standard, long, telehealth) with length; a new-patient flag as a question; usually free or billed outside the site (paid is optional); strict privacy: emails and logs contain date, time and clinic only, never the reason for visit or any health detail; cancel and reschedule by a private link; no-show marking by staff; in-person or video (link per booking).
- Out of scope: clinical records, medical history, Medicare or insurance claims, prescriptions, referrals, health-data compliance certification (HIPAA, GDPR special-category handling beyond what the privacy settings already offer). Matt should treat any health use as a legal check before launch.

###### Proposed data model

All tables are created by idempotent migrations appended to `src/migrations/index.ts`, owned by one new feature key `bookings` in `src/features/registry.ts` and `src/features/featureTables.ts`, so a fresh install creates nothing until the feature is switched on (the lazy path in `src/features/provisionOnEnable.ts`). New collections and globals also go into `src/cms/db/schema`. Table names use the `eg_` prefix. Money tables are not added: payment stays in the shop's orders and transactions (kept for accounting per `PAYMENT_RECORD_BASES`). Booking rows themselves should be added to the keep-for-accounting list when they link to an order.

Unit modes, set per booking type: `slot` (minutes), `day_range` (whole days, end date exclusive of return day or inclusive, to be fixed in design), `night_range` (check-in date to check-out date).

| Table | Key columns | Purpose |
|---|---|---|
| `eg_booking_types` | id, title, slug, unit_mode, duration_minutes, min_units, max_units, price, currency, deposit_type (none, fixed, percent), deposit_value, capacity_per_slot, party_size_max, buffer_before, buffer_after, min_notice_minutes, max_advance_days, slot_step_minutes, approval (auto, manual), mode (in_person, video, phone), location_text, video_link_template, cancel_cutoff_hours, refund_policy (full, partial_percent, none), assignment (pick, round_robin_rotation, round_robin_least_booked, any), product_id (shop product, nullable), questions (JSON), active | One row per service, appointment kind, vehicle category or room type |
| `eg_booking_resources` | id, title, kind (staff, room, vehicle, other), user_id (nullable), quantity (units of this resource, for room types), time_zone, location_text, color, active, ics_token | Who or what is booked |
| `eg_booking_type_resources` | type_id, resource_id, price_override, duration_override, sort | Which resources offer which type |
| `eg_availability_rules` | id, resource_id (or global), weekday (0..6), start_time, end_time, valid_from, valid_to | Weekly recurring hours, in the resource time zone |
| `eg_availability_overrides` | id, resource_id, date, kind (open, closed), start_time, end_time, note | One-off open or closed days (holiday, extra Saturday) |
| `eg_rate_rules` (Phase 3) | id, type_id, resource_id nullable, date_from, date_to, weekdays, price_per_unit, min_stay | Seasonal or weekday pricing, night or day rates |
| `eg_bookings` | id, number, type_id, resource_id, status, start_at (UTC), end_at (UTC), local_date, time_zone, units, party_size, customer_name, customer_email, customer_phone, user_id (nullable), answers (JSON), price_total, currency, deposit_paid, order_id (nullable), video_link, location_text, manage_token_hash, source, notes, cancelled_at, cancel_reason, created_at | The booking record. Date columns are UTC instants plus the zone used. |
| `eg_booking_holds` | id, type_id, resource_id, start_at, end_at, units, session_key, expires_at | Short reservation while a customer pays; swept by cron |
| `eg_booking_reminders` | id, booking_id, kind (confirm, reminder, cancel, reschedule), due_at, sent_at, status | Idempotent reminder queue; one row per message |
| `eg_booking_settings` (global) | enabled defaults: hold minutes (default 15), reminder offsets, sender text, privacy mode (hide detail in email), default time zone | Site-wide switches |

Status lifecycle: `pending` (awaiting payment or approval) to `confirmed` to `completed`; side exits `cancelled` (by customer or staff), `no_show`, `expired` (hold lapsed), `rescheduled` (old row kept, linked to the new one). Indexes: `(resource_id, start_at, end_at)`, `(status, start_at)`, `(customer_email)`, unique `number`.

Do not store bookings as form entries or RSVPs. The portal screen reads both sources and merges them.

###### Slot engine rules

The engine is a pure module (like `src/features/forms/slots.ts`): inputs in, slots out, no I/O, so the browser widget, the API and the submit path give one answer. Tests belong beside it, with a matrix of DST dates.

1. Start from the resource's weekly rules, apply overrides for that date (closed removes, open adds), all in the resource time zone, then convert each window to UTC with `zonedToUtc` (`src/features/editScreens/timeZone.ts`).
2. Cut the window into starts every `slot_step_minutes`; a start is valid only if `start + duration` fits in the window.
3. Remove starts that clash with existing `confirmed` and `pending` bookings and live holds, extended by `buffer_before` and `buffer_after` on both sides.
4. Remove starts earlier than now + `min_notice_minutes` and later than now + `max_advance_days`.
5. Capacity: a start stays offered while booked units (party size or units) are below `capacity_per_slot` (slots) or `quantity` (rooms and vehicle categories, counted per night or per day).
6. Day and night ranges: a range is valid only if every unit in it has availability and any minimum or maximum length and minimum stay is met; check-out day is not counted as a night.
7. Assignment when the customer does not pick: `rotation` (the resource with the oldest last booking), `least_booked` (fewest bookings in the next 30 days, ties by rotation), `any` (first free by sort order), `pick` (customer chooses; widget lists only free resources for that time). "Anyone available" shows the union of free starts; the resource is chosen at confirm time, after the hold.
8. Concurrency: D1 has no row locks across statements (same limit noted in `src/features/forms/slotGuard.ts`). Use an insert-then-verify scheme: insert a hold (or pending booking) first, then recount overlapping rows in the same request and keep it only if this row is within capacity by id order; otherwise delete it and tell the customer the time was just taken. Use a D1 `batch` for the insert and the final confirm so they apply together. Holds expire (default 15 minutes) and the cron job removes them. Two racers can both lose; that is the safe side.
9. Time zones and DST: store UTC instants and the zone name; the widget shows times in the visitor's zone with the resource zone named; a window that crosses a DST change keeps its wall-clock hours (an hour is skipped or repeated, handled by `zonedToUtc`). Reminders are computed on UTC instants, quiet hours stay in the site zone.
10. Per-request cost: slots are computed for one resource and one date range on demand, capped (about 60 days), rate limited like `form-slots` (`src/features/accounts/rateLimit.ts` pattern). The five-minute cron is the only background work.

###### Payments

- Free: a booking is `confirmed` at once (or `pending` if the type needs manual approval).
- Paid: reuse the shop. Create an order for the booking so payment, tax, receipts, refunds and accounting records stay in one place (`src/features/ecommerce/collections/Orders.ts`, `Transactions.ts`, `server/orders.ts`, adapters in `payments/`). The booking is `pending` with a hold until the order is paid, then `confirmed` by the order hook (`server/orderHooks.ts`). If the hold expires first, the booking becomes `expired`.
- Open point: orders reference products (`Orders.ts` line items; form pricing notes the same problem at `forms/pricing.ts` ~line 120). Two options: (a) each booking type owns a hidden service product and the order carries booking details in line meta; (b) allow an order line with no product. (a) is smaller and keeps stock and reports working, so it is the proposed default (`booking_types.product_id`). Needs a check that stock is not decremented for service products.
- Deposit: charge `deposit_value` now, record the balance as due on arrival or by a second order (Phase 3). Full: charge the total.
- Cancellation refunds follow the type's policy: before the cutoff, full refund (or store credit), after the cutoff, per the type (none, a percentage, or keep the deposit). Refund through `server/refunds.ts` so `order_refunds` and the payment provider stay in step. Staff can override.
- Taxes, currencies and coupons come from the shop settings; multi-currency is Task 9 and quantity and wholesale pricing is Task 10, so booking prices must not hard-code AUD.

###### Notifications

- Confirmation (customer and, optionally, staff): sent through `sendEmail` with a new template "Booking confirmation", an ICS attachment from `src/features/editScreens/ics.ts`, and a private manage link (token, stored hashed) to cancel or reschedule without signing in.
- Reminders: rows in `eg_booking_reminders` created at confirm time from the type's offsets (for example 24 hours and 2 hours). The cron sweep follows the pattern in `src/features/email/eventReminders.ts` (stamp then send, so a provider failure is not retried in a loop) and the quiet hours in `scheduledEmails.ts`.
- Cancellation and reschedule mail, with an updated ICS (`METHOD:CANCEL`, `SEQUENCE`); the ICS builder needs those two fields added.
- Staff notice on new booking: ties into Task 18 (notifications on actions); do not build a second mechanism.
- GP privacy mode (site setting, default on for clinic business type): subject and body show clinic name, date, time and a link only; no appointment type name, no answers, no reason. Email log rows store the same reduced text. Webhook payloads omit answers unless the admin opts in.
- SMS reminders: out of scope for now; Twilio exists (`src/features/sms/twilio.ts`) and is a possible later channel.
- Unsubscribe rules: booking mail is transactional and always sent (consistent with `src/app/(engage)/api/email-unsubscribe/route.ts` text "Emails about orders, bookings and sign-in still arrive"); reminders may be opt-out for marketing but not for the booking itself.

###### Calendar sync

- Phase 4a, no OAuth: a read-only ICS feed per resource at an unguessable token URL (`ics_token`), plus the per-booking ICS attachment. Customers and staff subscribe in Google, Apple or Outlook. Delay of a few hours is normal for subscribed feeds. Privacy: feeds show "Booked" for GP resources unless the admin opts in.
- Phase 4b, busy-time read: the Google connection (`src/features/google/*`) would add a calendar read scope so staff Google events block slots. Needs re-consent and a Google OAuth app verification step, which is a vendor process Matt has to run.
- Phase 4c, two-way: write bookings to the staff calendar (`calendar.events` scope), update on reschedule and cancel, optional Meet link. Needs a per-resource token store, refresh handling, and a retry queue on the five-minute cron.
- Out of scope: Outlook and Apple two-way sync, CalDAV.

###### Admin UI and public UI

Admin (a new "Bookings" group, shown only when the feature is on):
- Booking types: editor for the fields in the table above, with a plain "preview next 14 days of slots" panel.
- Resources: list, hours editor (weekly grid plus date overrides, holidays), which types each offers, ICS link.
- Calendar view: day, week and month per resource (the Events calendar at `src/views/events/EventsCalendarView.tsx` is a starting point), click a gap to add a booking by hand, drag to reschedule (drag could be Phase 2).
- Bookings list: filters by status, date, resource, type, with CSV export, mark completed or no-show, cancel with or without refund, resend email. Reuse the ListView patterns in `src/admin/views/ListView.tsx` and the results tabs in `src/admin/views/results/`.
- Check-in style "today" list (the events check-in at `src/admin/views/results/EventCheckIn.tsx` is the model).
- Settings page: hold minutes, reminder offsets, privacy mode, default time zone.
- Roles: new permission keys in `src/features/roles/permissions.ts` (manage types, manage all bookings, manage own bookings for a staff user linked to a resource).

Public:
- Booking widget as a visual-editor element (registered like the elements in `src/components/blocks/elements/`): steps type, resource or "anyone", date and time (or range), details, pay, confirm. Also an embeddable page `/book/[slug]`, in the same spirit as the form embeds (`src/features/forms/embedScript.ts`).
- Manage page by private link: view, cancel, reschedule within rules.
- Account portal "My bookings": `src/features/accounts/bookings.ts` gains the new source; copy changes from "event bookings" to "bookings" in all dictionaries (en and the translated files under `src/features/uiStrings/dictionaries/`).
- Translations: all new strings go through `uiStrings`; mobile at 375 px is a gate (as with the portal).

###### Questionnaire hook (Task 5)

Add two questions to the fresh-install questionnaire (`docs/remaining-work.md` Task 5), and show the suggestions before applying:

1. "Do you take bookings?" with answers: No; Appointments (by the hour); Rentals by the day; Nightly stays.
2. "What kind of business?" with answers: Hairdresser or salon; Clinic or GP; Car rental; Hotel or B&B; Other.

| Answer | Pre-ticks and presets |
|---|---|
| No bookings | Bookings off. Events stay governed by the events question. |
| Appointments | Bookings on, Email on, Accounts on; Shop on only if the owner chose paid services; unit mode `slot`. |
| Rentals by the day | Bookings on, Shop on, Accounts on; unit mode `day_range`; asks for pickup and return locations. |
| Nightly stays | Bookings on, Shop on, Accounts on; unit mode `night_range`; check-in and check-out times. |
| Hairdresser or salon | Staff as resources, round robin "any", buffer 10 minutes, deposit suggested, cancel cutoff 24 hours. |
| Clinic or GP | Practitioners as resources, privacy mode on, free by default, video or in person, cancel cutoff 24 hours, no-show tracking. |
| Car rental | Vehicle categories as resources with quantity, deposit suggested, pickup and return locations. |
| Hotel or B&B | Room types with quantity, minimum stay field, deposit suggested. |
| Other | Only the bookings answer applies; nothing else preset. |

Skipping keeps today's defaults (bookings off). The answers only tick boxes in Settings > General > Features and set starter values; the starter booking type and resource are created by the same starter step that runs when a feature is switched on (`src/features/starters.ts`). Everything stays editable later.

###### Phased plan

Each phase ships behind the `bookings` feature switch, with migrations first, the two fresh-install specs extended (`tests/int/internal-migrate-fresh-install.int.spec.ts` and `tests/int/fresh-install-schema-coverage.int.spec.ts`, each run twice), `tsc`, the build, an independent review, and a live check entry in Live checks, per the process in `docs/remaining-work.md`.

###### Phase 1: appointment MVP (effort L)
Deliverables:
- Feature `bookings`; tables `booking_types`, `booking_resources`, `availability_rules`, `availability_overrides`, `bookings`, `booking_holds`, `booking_reminders`, `booking_settings`; lazy provisioning.
- One or a few resources, no assignment logic beyond "pick" and "only one"; weekly hours and date overrides; time slot mode; duration, price, notice, max advance, capacity 1.
- Free and paid through a shop order (hidden service product), hold with expiry, confirm on payment.
- Confirmation email with ICS and manage link; one reminder email; cancel by link (refund by policy: full or none).
- Public widget element and `/book/[slug]`; admin booking types, resource hours, bookings list; portal "My bookings" shows bookings and RSVPs.
- Cron jobs `booking-holds` and `booking-reminders` in `src/features/cron/registry.ts`; webhook events for made, cancelled.
- Questionnaire answers wired (if Task 5 is built by then; otherwise the hook is documented only).

Acceptance checks:
- Fresh DB: no booking tables until the feature is switched on; after switch-on, a second migrate run changes nothing.
- Two simultaneous requests for the last slot: exactly one wins, the other sees "just taken" (test with the insert-then-verify scheme).
- A slot across a DST change in `Australia/Sydney` and one in `Europe/London` shows correct local times and the correct UTC instants.
- Paid booking: order paid gives `confirmed`; unpaid for the hold period gives `expired` and the slot reopens.
- Reminder sent once, even if the cron runs twice; held during quiet hours.
- 375 px width, 16 px gutter, no sideways scroll on the widget and manage page.

Risks: orders without a natural product (decision needed); D1 concurrency (mitigated, not eliminated); migration offsets in specs move with each new migration; engine file size limits noted in the Lessons (`src/engage-types.ts` not to be edited; cast locally).

###### Phase 2: staff, rules, capacity and reschedule (effort L)
Deliverables:
- Multiple resources per type; round robin (rotation, least booked), "anyone available", "pick the person".
- Buffers before and after, per-type notice and cancellation rules with refund percentages, capacity above 1 and party size, reschedule (customer by link, staff by drag), no-show status.
- Cancellation and reschedule emails with updated ICS (`METHOD:CANCEL`, `SEQUENCE`); several reminder offsets.
- Admin calendar view per resource and combined; staff user linked to a resource sees own bookings only.
- Add-ons that extend duration and price (hairdresser).

Acceptance checks: round robin spreads 20 bookings across three staff within one booking of even; buffers block adjacent starts; capacity 4 accepts four single guests or one party of four; refund amounts match policy at the cutoff minute (before and after); reschedule keeps the order and does not double charge.

Risks: engine complexity grows (property-style tests recommended); staff permission keys touch `src/features/roles/permissions.ts`; reschedule of a paid booking with a price change (decision needed).

###### Phase 3: day and night ranges, rates, deposits (effort L)
Deliverables:
- `day_range` and `night_range` modes; inventory per night or day (`quantity`); minimum and maximum length, minimum stay, check-in and check-out times.
- `rate_rules` (seasons, weekdays, weekend); deposit or balance due later (second order or pay on arrival marked by staff).
- Pickup and return locations (rentals); arrivals and departures list; availability calendar grid for rooms and vehicles.
- Block-out dates (maintenance) as overrides.

Acceptance checks: a 3-night stay over a rate boundary prices each night correctly; check-out day is free for the next guest; a minimum stay of 2 refuses a 1-night gap; quantity 3 accepts a fourth overlapping request only after one cancels; deposit plus balance sum to the quote.

Risks: pricing edge cases (tax, currency rounding, Task 9 and Task 10 interplay); hotels expect channel managers (out of scope, set expectations); vehicle category versus specific vehicle assignment.

###### Phase 4: calendar sync and feeds (effort M for 4a, L for 4b and 4c)
Deliverables:
- 4a: per-resource ICS feed with token, regenerate token action, privacy option; per-booking "Add to calendar" links.
- 4b: Google Calendar busy-time read (blocks slots), with the new scope on the Google connection.
- 4c: Google Calendar write (create, update, delete events), optional Meet link, retry queue.

Acceptance checks: a feed subscribed in Google shows a new booking within the provider's refresh time and hides it after cancel; a staff event in Google blocks the slot within one cron tick; a reschedule updates the Google event, not a duplicate.

Risks: Google OAuth verification and re-consent for sensitive scopes (vendor process, Matt's own console, can take weeks); refresh token expiry for apps in testing mode; tokens need encrypted storage (`ENGAGE_SECRET`); the new scope forces existing connected sites to reconnect.

###### Decisions for Matt

1. Which phase first? Proposed: Phase 1, then Phase 2 before Phase 3 unless a rental or hotel client is waiting.
2. Staff and resources: separate resource rows with an optional link to a user (proposed), or staff must be users?
3. Orders for bookings: hidden service product per booking type (proposed), or allow order lines without a product?
4. Default refund policy: full refund before a 24-hour cutoff and none after (proposed), or partial? Refund to the card or to store credit by default?
5. Time zone: one zone per site (as today, `Australia/Sydney` default), or per resource (proposed, needed for multi-region and franchise sites)?
6. Manual approval: should any type need staff approval before it is confirmed (proposed: optional per type, default auto)?
7. Hold length while paying: 15 minutes (proposed)?
8. Customers without an account: allow guest bookings with a private manage link (proposed), or require sign-in?
9. GP use: do you want to target clinics at all? If yes, privacy mode defaults on, and a legal and privacy review is needed before launch.
10. Reminder channels: email only for now (proposed), or add SMS through Twilio in Phase 2?
11. Rentals and hotels: accept the stated out-of-scope list (no channel manager, no damage or insurance handling)?
12. Google Calendar: ICS feeds only first (proposed), and if two-way is wanted, are you willing to run the Google OAuth verification?
13. Events: keep Events and RSVPs as they are and add Bookings beside them (proposed), or later fold RSVPs into bookings? Task 11 (selling events) overlaps and should be decided at the same time.
14. Task 18 (notifications on actions) and Task 17 (cron screen): build the booking notices on those if they land first, or ship Phase 1 with its own simple templates?
- **Decision waiting on Matt:** Quote emails baseline (12c, PR #460): the `eg_email_templates` columns in `public/baseline/fresh-baseline.json` were hand-edited because the fresh-baseline-parity spec cannot run in Claude's container. Run it once with `REGENERATE_BASELINE=1` on a machine where it works and commit any diff (or tell Claude to). Until then a fresh install may miss the 24 quote email columns, so check a new-account deploy: `SELECT quote_sent_subject FROM eg_email_templates` must work.
- **Decision waiting on Matt:** Bookings (closed Task 6, the Bookings plan appendix below): pick the first phase (proposed Phase 1, appointments) and answer the 14 questions at the end of the plan; it then becomes a numbered task.

- Access helper (moved from Task 4, parked 1 Dec 2026): use `src/features/organizations/access.ts` in the shop orders list, form submissions and approval requests once each has organisation and team columns.

### Task 24. Email notifications on actions, push and Cloudflare sending (partly done 15 Nov 2026) (was Task 5)
Built: Notifications screen (Email settings, `/notifications`) with rules for order placed, order paid, order refunded, form submitted, booking made, new sign-up and page or post published; each rule picks channel (email or push), recipient (customer, shop admin address or a set address), subject and message with merge tags from one registry (`src/features/notifications/triggers.ts`). Rules run from the same event bus as webhooks (`emitWebhookEvent`). Web push: VAPID keys made on first use (private key encrypted), per browser opt in on the Notifications screen, service worker `public/engage-push-sw.js`, RFC 8291 encryption in `src/features/push/webpush.ts` (tests decrypt it). SMTP provider (`providers/smtp.ts`, over `cloudflare:sockets`, STARTTLS or TLS, AUTH PLAIN). Email settings take an ordered fallback list (`fallbackOrder`) after the single fallback. Cloudflare Email sending was already a provider. Email builder: MSO ghost table and VML button added, tests assert no flex, grid or positioning.
- [x] Comment posted trigger (1 Dec 2026): `comment.posted` is a webhook event and notification trigger (admin or set address; merge tags comment_name, comment_text, page_title, comment_id). Raised when a comment goes live, on submit or on approval in Comments (`emitCommentPosted` in `src/features/comments/notify.ts`). The commenter's email is never in the payload.
- Parked (1 Dec 2026): customer push (opt in on the public site). Not needed: customers get email, admins get push; it would add a consent prompt and service worker to every public page. Reopen if Matt asks. SMTP real-server check is in Task 47; failover treats 4xx replies as transient.
- Task 5c (built 15 Nov 2026): Design locks screen (`/design-locks`, Settings > Content). A lock covers single design settings or whole groups, site wide, for one block type, one site template or emails, and names roles that may still change it (admins always can). The visual editor shows a lock on locked accordion groups and makes a fully locked group read only; edits to locked keys are reverted in the panel (`guardChange`) and refused on save by `lockGuard` (`checkSettingLockedTree`). Reset on a setting or group clears the override so the theme value applies; locked settings are not reset. Email saves check the same model (`emailLockRefusal`). Left: per row lock icons inside a group that is only partly locked (the group shows a lock, the guard still reverts the value), a lock toggle inside the builder panels, and the Email designer UI showing locks (only admins can open it today, so nothing is blocked).
- Task 32 Memberships and shipping follow-ups (closed 1 Dec 2026): 13a dunning and 13b carrier tracking built earlier, live checks sit in Task 47. 13c (StarTrack, Couriers Please, Shippit rates and labels) parked in Future ideas: needs carrier test accounts from Matt.
- Task 2 speed work (closed 4 Dec 2026, PRs 522, 529, 537, 541, 545, 547, 548, 556, 819, 820, 821): replica reads for signed-in requests, permission checks together, one read per global per render, D1 bookmark cookie, page snapshots in R2, Places script and map on demand, merged stylesheets, site globals and every global read shared across requests per cache epoch (saving a global starts a new cache version), translation rows kept behind a table stamp (`localeRows.ts`), ad units and placements behind a table stamp (`tableStamp.ts`). Live: warm uncached home page 97 to 51 D1 statements and 6.7 s to about 1.0 s cumulative D1 time; PageSpeed mobile 89 to 96 (22 Nov). Checked and left alone: security headers (live site already sends HSTS, CSP, XFO, COOP, nosniff, Referrer-Policy); passwords and company visibility reads (they read live on purpose); islands (the largest block client file is 12 KB source and maps and 3D load from a CDN, so the React and Next runtime dominates the page script and islands would not remove it). Open items moved to Task 2 in `docs/remaining-work.md`.
- Task 1 setup wizard (built 29 Nov to 5 Dec 2026, PR 857): `eg_site_setup`, `/admin/setup` flow (account, connections, company, images, references, content, style, generate, review and build), add-website flow `?site=<host>`; update popup hidden while setup is open; Cloudflare and GitHub required, each with a pre-filled create-token link and steps, Cloudflare zone picker; build-pages step makes draft pages from the confirmed list. Leftovers built 5 Dec 2026 (Matt asked for them): the company step opens the full feature questionnaire (turns sections on, can install a starter page; `onDone` prop on `SetupQuestionnaire`); Gemini is now a first-class provider in the shared list (`AI_PROVIDERS` claude, openai, gemini; text, pictures, usage; no streaming, answers in one piece) used by builder, assistant, alt text, tags, design help and the page plan, its key is still saved only in the wizard (`eg_engage_meta`); inline image, document and style guide upload (media folder `setup`); liked example pages ticked from the template libraries in the references step; Domains lists a link per extra website to `/admin/setup?site=<host>`. Only the live check remains, now Task 1.
- [x] 63ao (Low) Admin tables show as cards on phones, with header roles kept and existing sort controls still usable (`src/admin/ui/ResponsiveTables.tsx`). Opt a grid editor out with `data-no-cards`.

- [x] 63am Save, publish and automation results show as toasts in one `popover="manual"` stack (`src/admin/ui/ToastHost.tsx`, call `toast()` from `src/admin/ui/toast.ts`); milestone cards share the stack; the two-factor deadline notice is a sticky toast. Errors stay until closed. Load errors, field validation and progress text stay inline.

<a id="adm-079"></a>
#### ADM-079 · Automations: conditions and the push, webhook, tag and draft steps (24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 63l_

- Event triggers take up to five conditions (is, is not, contains, is more than) on the event's values.
- New steps: send a push notification, call one of the saved webhooks (event `automation.step`), add a tag to a post or event, change content back to draft.
- New automations, including ones started from a recipe, are saved switched off and turned on from the list. Existing ones are unchanged.
- No table or migration change: conditions are kept in the trigger.
- Security: same admin-only route with the origin guard, bound SQL only, webhooks go through the existing address checks, no new packages. PageSpeed skipped (admin only).

<a id="adm-096"></a>
#### ADM-096 · Built-in writing checker (24 Dec 2026)

_Date: 24 Dec 2026 · Original group: Task 64_

- Runs on admin text boxes and builder text: underlines, suggestion card, accept, dismiss, accept all, per-person off switch.
- English spelling and grammar from Harper 3.2.0 (Apache-2.0), loaded from jsDelivr only when someone types. Text is checked on the device.
- Own checks: wordy and filler phrases, passive voice, long sentences, repeated words, spacing, mixed US and UK spelling, inclusive wording, stock phrases, reading ease, tone, score, AI habit level.
- Personal and site dictionaries in `eg_engage_meta`. AI actions (rewrite, shorten, expand, tone, remove AI habits, draft, reply, ideas) through the existing AI key, rules and spend cap.
- Compared with Grammarly: everything above except AI actions runs with no key or paid service. Not built: plagiarism check.
- Added after: goals (audience, formality, intent), personal snippets (`eg_engage_meta`), APA, MLA and Chicago citations from typed details, and AI proofreading (any language) and synonyms, which need the AI key.
- No table or migration change, so fresh installs and updates need nothing.
- Security: signed-in editors only, origin guard, rate limits, site dictionary admin only, third-party script pinned by version (a dynamic import cannot carry an integrity hash), no new packages. PageSpeed skipped (admin only).
- Live check (30 Dec 2026, test site): underlines, spelling fix, add word, builder side panel pass. Text edited on the builder canvas (an iframe) was not checked; fixed. The test site has no AI key, so the AI actions only showed the missing-key message.
- Builder canvas fix checked live. AI actions on the test site fail with a 400 from Claude, which is used first when both a Claude and an OpenAI key are saved.

#### All integrations on the Integrations page (30 Dec 2026)

Every API key and outside account is set up on Settings, System, Integrations, one section each: AI providers, Google and tracking connections, maps and weather, payments, shipping carriers, ad networks, search engine verification and IndexNow, spam protection, stock photos, video and backup storage. The pages that use one link to its section. `src/admin/settings/narrowFields.ts` hides fields rather than removing them, so saving one part of a group keeps the rest.

