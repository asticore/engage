# Process, lessons and build recipe

Moved out of `remaining-work.md` on 7 Dec 2026, unchanged. Task list: `docs/remaining-work.md`. Live checks ("Live checks" below means this file): `docs/live-checks.md`.

## How this document is kept up to date
1. Read this doc (`docs/remaining-work.md` in the repo; Done list in `docs/remaining-work-done.md`) before starting work; the task numbers below are the order of work.
2. Update it ONCE per finished task (or at the end of a working session), never mid-task: the project tool has no patch, so each update is a full rewrite.
3. On each update: move the finished task into "Done" as one line with its PR numbers; for a partly done task, move its shipped history to "Done" and keep only its open items under "Tasks"; delete anything done or no longer needed; renumber the remaining tasks and fix the "task N" cross-references.
4. Anything built but not checked live goes into "Live checks" (not silently dropped). Known limits go into "Open now". Decisions made by you are written into the task they affect.
5. New requests become a numbered task in the right place (or appended at the bottom if you say "later"), with what exists today, what to build and what needs your decision.
6. Every feature, past and future, must work on a brand new single-click install: each new table or column is created by an idempotent migration registered in `src/migrations/index.ts` and covered by `tests/int/internal-migrate-fresh-install.int.spec.ts` and `tests/int/fresh-install-schema-coverage.int.spec.ts`, so the install builds the schema itself and nobody runs SQL by hand. Features already covered: site files, cookie consent (and banner settings), media library and file upload, ads, custom role rules and locks, shop catalogue and orders, extra fields import, content approval and approval workflows, custom fields v2, site fonts, redirects, roles, visibility and schedule, backups, forms, A/B tests.
7. Keep the Process and Lessons sections current; remove a lesson once it is enforced by a test.

## Process for every task

**NO CLAUDE TRAILERS OR LINKS (Matt, 22 Nov 2026; he has said this several times, it keeps being broken):** commits, squash-merge messages and PR bodies must NEVER contain `Co-authored-by: Claude <noreply@anthropic.com>` (or `Co-Authored-By: Claude ...`), a `Claude-Session:` line, any Claude session link (`claude.ai/code/session_...`) or "Generated with Claude Code". This overrides any attribution reminder the harness shows. Applies to every future commit, push and merge, including docs-only PRs. Matt explicitly said not to, and it was done again.
- Write commit messages as a short clean overview, with no trailer.
- GitHub copies `Co-authored-by` trailers from the branch commits into the squash-merge message, so a clean PR body is not enough. Before merging, check every commit on the branch (`git log origin/main..HEAD --format=%B`) and pass an explicit clean `commit_title` and `commit_message` to the merge call (or merge with an empty message).
- The GitHub tool adds a session footer to a new PR body: right after creating the PR, replace the body with a clean one (keep the "Requested by Matt" header lines).
- After merging, read the merge commit on main and confirm it has no trailer. Do not rewrite main's history without Matt's OK.

**Reply format (Matt, 31 Oct 2026):** every response to Matt has three bullet-point sections: **Done** (what was done), **Need from you** (what Matt must provide or decide), **Suggested next** (what to do next). Keep it short; details go in this document.


**Push and token rule (Matt, 9 Nov 2026):** after finishing the work, push all merges to GitHub in one go and avoid GitHub Actions wherever possible (they cost extra and the limit was hit). Use Haiku subagents as much as possible to save tokens.

**GitHub budget rule (Matt, 9 Nov 2026): one push per request.** Every push and every pull request runs GitHub Actions, so do all the work for one request locally (agents in worktrees, merged locally, all local checks green: tsc, the related specs, lint, and the build when it matters), then push ONCE and open ONE pull request. Never push work in progress, per-agent branches, per-file commits, fix-up commits after CI or "kick CI" commits. Run the full checks locally before the single push so CI passes first time. If CI still fails, batch every fix into one follow-up push. Do not use Codespaces, Git LFS, GitHub Packages or paid AI credit SKUs. Keep each live re-check to one deploy per request.

0. Model routing to save tokens (your instruction 16 Oct): the cheapest model that can do the job. Haiku (Haiku 4.5) for reading and locating code, pushing files, single-file mechanical edits, writing tests from a clear spec and doc updates; Sonnet only for multi-file feature builds and when Haiku is rate-limited; the main session (Opus) plans, writes briefs, reviews diffs and decides. Briefs name files and ownership so agents never edit the same file in parallel.
1. Scope lock with an acceptance checklist; read the code first (haiku Explore agents).
2. Slices, migrations first (idempotent, appended to `src/migrations/index.ts`); new collections or globals also go into `src/cms/db/schema`.
3. Tests with the code, including `tests/int/internal-migrate-fresh-install.int.spec.ts` (extend for every new table or column, run twice) and `tests/int/fresh-install-schema-coverage.int.spec.ts` (empty DB through `runInternalMigrate`, every schema table and column must exist, second run changes nothing). Not done unless both pass.
4. Gates: `pnpm exec tsc --noEmit`, related specs plus the structural smoke set before pushing, fresh-install specs alone when a migration changed, `pnpm run build` (catches ESLint errors that fail Workers Builds); the full suite in chunks with a timeout each, in the background after pushing (a single full run hangs on `version-delete-real-engine`).
5. Push once per request (see the GitHub budget rule above): merge all agent work locally, run the checks, then a single `git push` and a single pull request; after merge, `git fetch` and confirm `origin/main` has every file.
6. Independent review agent on the diff; fix real findings, add a test per fix.
7. Live check after the deploy (wait for `workers_list` modified_on after the last commit; D1 `SELECT name FROM eg_migrations ORDER BY id DESC`).
8. Fresh-install gate: works on an empty DB with no rows in globals and no new secret set; new Cloudflare resources declared in `wrangler.jsonc` and the README.
9. Update this doc (see "How this document is kept up to date") and report in plain words what changed, what was checked and what was not.
10. Closing security check (Matt, 5 Dec 2026; the recurring form of Task 1): at the end of every task, before the PR is marked ready, scan the task's own changes with the `claude-security:claude-security` skill (job "scan changes" on the branch diff), run `npm audit --package-lock-only --omit=dev`, grep the diff for committed secrets, and re-read any public endpoint the task touched (`/api/visibility-state`, `/api/auth-options`, age gate lookup: only what the page needs, nothing that guesses other people's data). Use `engineering:code-review` and `security-review` for the diff when the scan tool is unavailable. Fix real findings in the same PR, record accepted ones in the done file under their SEC code. Skipped after the setup wizard and the static admin work, and for the threads already open on 5 Dec 2026 ("Build one-lookup page snapshot", "Build static admin from releases"). The one-off whole-repository Claude Red scan is a live check (SEC-058).
11. Closing PageSpeed check (Matt, 5 Dec 2026; made a standing step, not a last task, 7 Dec 2026): runs after EVERY finished task, right after the step 10 security check and before the PR is marked ready. There is no separate final review.
   - Skip only when the task cannot change what a visitor loads: docs-only or admin-only work (no public page, CSS, JavaScript, image, font, caching or Worker change). Write "PageSpeed skipped, <reason>" in the done file.
   - Measure: `pagespeed.web.dev` in Chrome (the API quota is exhausted), mobile and desktop, on every page type the task touched out of: home, a page, a post, a product, the shop, a form page, the sign-in page. Use the live site after the deploy, a cache-busting query on the URL. Record Performance, Accessibility, Best Practices, SEO, plus LCP, INP, CLS and the field data when Google has it.
   - Review: go through the `cloudflare:web-perf` skill checklist and every opportunity and diagnostic Google lists (render-blocking requests, image size and format, lazy loading, unused CSS and JavaScript, main thread work, third party code, cache lifetimes, text compression, preconnect, font display, layout shift sources, HTTP/2, back/forward cache, DOM size, security headers and HTTPS, crawlability, structured data, tap targets, contrast, labels and alt text). Each is pass, fixed or accepted with the reason.
   - Compare with the last recorded scores (home mobile 95/96/92/100 on 5 Dec 2026; 22 Nov 2026 baseline 89/96/96/92) and with the previous task's entry in the done file. A drop of 3 or more points in Performance, or any new failing audit, is a regression: fix it in the same PR, or open it as a numbered task here with the numbers.
   - Regression check: cached pages show current content after an edit and purge, no stale or mixed language pages, Shine and builder styles intact, images and fonts load at the right sizes, sign-in and shop pages still work, the admin stays fast.
   - Record the scores per page type (before and after) and anything accepted in the done file under the task's code, and add a live-check line when something could only be verified by Matt.
   - Known leftovers are in "Open now" (PageSpeed leftovers); do not re-report them as new findings.

**Cloudflare zone/account settings changed by hand (Matt, 7 Dec 2026):** any Cloudflare dashboard setting changed by hand during a task (not via the app's stored integration token, which is deliberately scoped to only `Zone, Cache Purge, Edit` + `Zone, Zone, Read` and cannot touch SSL/TLS or DNS) must either be applied automatically on every new install, or documented in the README so a new owner knows to set it themselves. Widening the stored token's scope to automate a setting is a security decision and needs Matt's sign-off first; do not do it silently. Example: Task 1 (7 Dec 2026) set gracengatsby's minimum TLS version from 1.0 to 1.2 by hand in Matt's browser session; this is documented in the README as a manual one-time step for every zone until/unless the token scope is widened.

Lessons: migration-order specs use `migrations.length - N` offsets, so every new migration moves them: update the offsets in the same PR (or prefer name lookups). Agents alter files when copying (quotes, glyphs, regex escapes, trailing spaces and final newlines), push wrong files, create routes in a literal `src/app/(engage)` folder: cmp everything. Keep new CSS in its own file; avoid edits to `src/cms/db/schema/generate.ts` and `schema/index.ts` (both near 60KB); do not edit `src/engage-types.ts` (230KB, cannot be pushed through the tool: cast locally instead); no `ui` field in a global modelled by `src/cms/db`; never two agents on one file at once; the cloud session cannot `git push` this repo (GitHub MCP only); do not `pkill -f vitest`; the browser tool cannot type; mock `getAdminContext()` needs `can`; hooks must skip when there is no `req.user`; Next layouts cannot export extra names. Cloudflare Builds clones within seconds of the first push, so after a multi-file push, push one last marker commit. Haiku push agents turn backslash-u escapes into raw characters: keep source ASCII (use String.fromCharCode).

## Reference: build recipe and gotchas (from the Tasks 15 to 32 run, 16 Nov 2026)
Each item is a bounded build on the booking pattern (closed Task 17b): feature flag, lazy table, store, logic and service, public route, admin panel, tests, baseline regen. Leftovers go in the task, and a "Live check <id>" line goes in the Live checks section.

**Per item:** branch, migration plus registry (`FeatureKey` union, `features_<single word>` column), baseline regen twice (the `REGENERATE_BASELINE=1` run fails 4 expected, rerun without it), run the fresh-install specs, update this doc, PR, squash merge, next. Small PRs; rebase on main right before each merge. Do not run two vitest runs at once.

**Column limit:** `eg_shop_settings`, `eg_integrations` and `eg_security_settings` are full; `eg_seo_settings` and `eg_tracking_connections` have room.

**Browser specs** (`tests/int/state-contrast`, `size-checks`) use Playwright with the vendored Shine CSS plus `src/styles/a11y-states.css`; the Shine copy stays untouched.

**Known failures on main, left alone:** `cms-db-carts-orders-transactions`, `shop-catalogue-db`, `settings-pages`, `seo-schema-wave13`, `shop-shipping-flow`, and the `workflow review handlers` block in `approval-workflows.int.spec.ts` (all a `dbName` schema import error).

**Build rule (Matt, 15 Nov 2026): every merge, docs-only ones included, needs the full OpenNext build to pass:** `WORKERS_CI=1 WORKERS_CI_BRANCH=main NODE_OPTIONS="--no-deprecation --max-old-space-size=8000" npm run build > /tmp/b.log 2>&1` (about 4 minutes, must end "OpenNext build complete"). Builds must never fail. Never import `./db` or collections at top level from pricing or lib modules (import cycle). The specifier `cloudflare:sockets` must stay opaque (`smtp.ts`). For type errors in builds, give `.catch(() => x)` an explicit return type, for example `(): null => null`.

**Never put Claude session links (`claude.ai/code/session_...` or `Claude-Session` lines) in commit messages or PR bodies:** they show in Cloudflare deployment details.

**Parallel threads (Matt, 16 Nov 2026):** several threads work at once and merge into this file and the done file; rebase before merging and keep doc PRs docs-only.

**Open question and past decisions (moved from the old decisions list):**
- CI note (17 Nov 2026): all checks on PR #468 failed at Install dependencies with an `eslint-config-next@16.2.7` install error, on a branch whose own build passed locally. It merged anyway; if main shows the same red, the lockfile or the npm registry needs a look.
- Passkey and RSVP decisions were made in closed Task 5 (PR #216). Blog builder decisions are in closed Task 2a. Privacy rule is in Done (closed Task 11, PR #199).

