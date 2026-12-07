<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/engage-logo-dark.svg">
    <img src="docs/images/engage-logo-light.svg" alt="Engage" width="280">
  </picture>
</p>

# Asticore Engage

**Asticore Engage** is a website, shop and content portal in one application, deployed on Cloudflare.

Editors sign in at `/admin` to build pages, run the shop, publish events and posts, and configure the site. Visitors get the storefront rendered from the same content.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/asticore/engage/tree/main/installer)

The button installs the **lean install** in [`installer/`](installer/): a tiny repository (config file plus a build step) that downloads the latest [release](https://github.com/asticore/engage/releases) of this project, so nothing needs re-pulling. The admin shows an update bar when a newer release exists, takes a backup, updates, and offers a migration if the database changed (see [`installer/README.md`](installer/README.md)). Releases are made by tagging `vX.Y.Z` (`.github/workflows/release.yml`; `node scripts/make-release.mjs` builds the same files locally). The release source is configurable with `UPDATE_SOURCE` / `source` in `engage.config.json`, so the project can move. To deploy the whole repository from a clone instead (local installs, development), use the steps below.

### Quick start (your own site)

You need a Cloudflare account (with the $5 Workers Paid plan, step 3) and a free GitHub account, and about 10 minutes. No command line is needed.

<video src="https://github.com/asticore/engage/raw/main/docs/media/demo-engage-showcase.mp4" controls muted width="100%"></video>

The video above shows Engage in action and complements the written steps below. If it does not play here, [open the video](docs/media/demo-engage-showcase.mp4).

**Step 1. Cloudflare account.** Create a free [Cloudflare account](https://dash.cloudflare.com/sign-up) (or sign in at [dash.cloudflare.com](https://dash.cloudflare.com)). Cloudflare hosts the site.

**Step 2. Turn on R2 storage (one time).** R2 stores your uploaded images and files. Without it, the deploy fails with *"uses R2 which is only available with an R2 subscription"*.

1. In the Cloudflare dashboard, open **R2 Object Storage** in the left menu.
2. Click **Purchase R2 Plan** (or **Subscribe**). The free tier is included and you are not charged within it. Cloudflare may ask for a payment card to activate R2.
3. Wait until the R2 page shows your (empty) bucket list instead of the purchase screen.

<!-- ![R2 page](docs/images/step2-r2.png) -->

**Step 3. Turn on the Workers Paid plan ($5 a month).** The site needs it: the free Workers plan stops each request after 10 ms of processor time, which an Engage page can exceed, so pages fail. The paid plan is a flat $5 a month and includes plenty of requests.

1. In the Cloudflare dashboard open **Workers & Pages**.
2. Click **Plans** (top right of that page, or **Compute (Workers)**, then **Plans**).
3. Choose **Workers Paid** and click **Purchase** / **Upgrade**. Enter a payment card if asked.
4. The page should now show **Workers Paid** as your current plan.

<!-- ![Workers Paid plan](docs/images/step3-workers-paid.png) -->

**Step 4. GitHub account.** Create a free [GitHub account](https://github.com/signup) (or sign in at [github.com](https://github.com)). GitHub keeps your site's settings file and lets the site update itself. You do not need to create a repository: the deploy does it for you.

**Step 5. Deploy.** Click the button:

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/asticore/engage/tree/main/installer)

1. Sign in to Cloudflare if asked.
2. Click **Connect to GitHub** and authorise Cloudflare. On the authorise screen, check that the **account or organisation shown is the one you want to own the site**, and switch it if not.
3. Fill in the form, then click **Deploy**. Leave everything as it is, with one exception: **make sure "Create private Git repository" is ticked** (Cloudflare decides the starting state of this box and a Deploy button cannot change it, so check it every time), so your site's repository stays private. Leave the other options alone.

Cloudflare creates the repository on GitHub, the database and the storage bucket for you. The site's secret keys (`ENGAGE_SECRET`, `INTERNAL_ROUTE_KEY` and the start password) are generated automatically on the first build, so there is nothing to type; only read the start password in the build log. The first build takes a couple of minutes.

<!-- ![Deploy form](docs/images/step5-deploy-form.png) -->

Optional settings you can leave blank: `SITE_URL` (your site address; set it once you have a domain, see step 6), `STRIPE_*` (only for the Shop), and `UPDATE_REPO`, `UPDATE_GITHUB_TOKEN`, `ENGAGE_SOURCE_TOKEN` (see step 8).

**Step 6. Turn on your site address and open it.** Cloudflare gives every Worker a free address of the form `your-worker-name.your-account.workers.dev`. If it is not live yet:

1. In Cloudflare open **Workers & Pages** and click your site.
2. Open **Settings**, then **Domains & Routes**.
3. Next to **workers.dev**, click **Enable** (if it already shows an address, it is on). Copy the address and open it.

<!-- ![workers.dev](docs/images/step6-workersdev.png) -->

The first visit sets up the database by itself (this can take a few seconds). The new site is blank. Go to `/admin` and sign in with the start login **`example@example.com`** and the start password the first build printed in the Cloudflare build log (look for the line `START LOGIN`; it is shown once). You are sent straight to your profile: **change the email and password right away** (this is the super admin account and anyone who finds the site before you can use the start login). Then set up two-step sign-in. Only after those two steps do the setup questions appear. See [Keys and admin login](#keys-and-admin-login). The last question offers example pages from the Engage templates library; the one you pick is installed as your Home page, or keep the site blank.

**Step 7. Use your own domain name (optional).** Your domain must be added to your Cloudflare account first (**Domains**, **Onboard a domain**, then change the nameservers at your registrar to the two Cloudflare gives you).

1. In Cloudflare open **Workers & Pages**, click your site, then **Settings**, **Domains & Routes**.
2. Click **Add**, then **Custom domain**.
3. Type the domain, for example `www.example.com` or `example.com`, and click **Add domain**. Cloudflare creates the DNS record and the certificate by itself; it is usually live within a few minutes.
4. Open **Settings**, **Variables and Secrets** and set `SITE_URL` to the new address, for example `https://www.example.com`, then save. This fixes the sitemap, `robots.txt` and the canonical links.
5. Optional: once the custom domain works, you can turn the workers.dev address off in the same **Domains & Routes** list.
6. Recommended: in Cloudflare open **SSL/TLS**, **Edge Certificates**, and set **Minimum TLS Version** to **TLS 1.2** (new zones default to 1.0). The app cannot set this for you; its stored Cloudflare token only has Cache Purge and Zone Read access.
7. Recommended, all optional and done by hand (the app's stored Cloudflare token only has Cache Purge and Zone Read, so it cannot set them): turn on **DNSSEC** (DNS, Settings; add the DS record at your registrar); turn on **Bot Fight Mode** (Security, Bots) if you do not use outside services that call your site; add one **rate limiting rule** on `/api/*` (Security, WAF) as a second layer behind the app's own sign-in limit; put the admin behind **Cloudflare Access** (Zero Trust, free up to 50 users) with a policy on `/admin*`; and delete DNS records that point at tunnels you no longer run.

**Content-Security-Policy (no Cloudflare setting needed).** Public pages enforce a policy that still allows `'unsafe-inline'` and `'unsafe-eval'` for scripts, because pasted tag snippets and the editor need them. Every site (new installs and existing ones, unless you saved the builder) also sends the strict version as `Content-Security-Policy-Report-Only`: per-request script nonces, no `'unsafe-inline'`, no `'unsafe-eval'`. It blocks nothing. Browsers send what it would have blocked to `/api/csp-report`; read the list in **Security, Content-Security-Policy builder, Violations**. Once Google Tag Manager, analytics, embeds and forms all work with an empty or fully allowed list (give it a week of real traffic), set **Mode** to **Enforce** in the same screen. The admin never gets this policy. To undo, set **Mode** back to **Report only** or **Off**.

**Step 8. Optional: one-click updates.** To update from the admin, set `UPDATE_REPO` (your site's repository, `owner/name`) and `UPDATE_GITHUB_TOKEN` (a GitHub token limited to that repository with Contents read and write). Without them, update by retrying the build in Cloudflare.

#### Keys and admin login

- **Start login:** a new site has one admin, email `example@example.com`. Its password is random and is printed once in the Cloudflare build log (the line starts `START LOGIN`) and stored as the `START_ADMIN_PASSWORD` secret. Lost it? Run the reset script below. Open `https://<your-site>/admin` and sign in. The admin keeps sending you to your profile until you change the email, so do that first: set your own email and a password of 12 or more characters, and save. This account is the super admin and controls the whole site. The order is always: new email and password, then two-step sign-in, then the setup questions. Keep them in a password manager. Nothing is emailed and nothing is stored in Cloudflare or GitHub for you.

  <!-- ![First login](docs/images/step7-first-login.png) -->
- **Lost the password or forgot which email you used?** Use the **reset script**. It is a small file called `scripts/reset-admin.mjs` inside **your site's GitHub repository** (the one the Deploy button created). You run it on your own computer, in a terminal opened in a copy of that repository:
  1. Install [Node.js](https://nodejs.org) (once), then copy the repository: `git clone https://github.com/<you>/<your-site>` and `cd <your-site>`.
  2. `npm install` and `npx wrangler login` (once; a browser window signs you in to Cloudflare).
  3. Run the command you need from the table. The script talks straight to your site's database, so only someone signed in to your Cloudflare account can use it.

  | I want to | Command |
  | --------- | ------- |
  | See every admin email | `node scripts/reset-admin.mjs list` |
  | Set a new random password (it prints it) | `node scripts/reset-admin.mjs reset you@example.com` |
  | Set a password I choose (12+ characters) | `node scripts/reset-admin.mjs reset you@example.com 'MyNewPassw0rd!'` |
  | Add an admin when none exists | `node scripts/reset-admin.mjs create example@example.com admin` |

  A reset signs that admin out everywhere and clears any lock. Sign in at `/admin` and change the password on your profile. If email sending is set up, the **Forgot password** link on the sign-in page also works.

  <!-- ![Reset script](docs/images/reset-script.png) -->
- **`ENGAGE_SECRET`** signs sessions and encrypts secret settings. **`INTERNAL_ROUTE_KEY`** guards the internal maintenance routes. **`START_ADMIN_PASSWORD`** is the first admin's password, printed once in the build log. All three are generated for you on the first build and stored as Worker secrets, so you never type them. Cloudflare never shows a secret again after it is saved; to use your own value, set it under **Settings**, **Variables and Secrets**. Do not change `ENGAGE_SECRET` on a live site: everyone is signed out and encrypted settings stop reading.
- **Optional keys:** `STRIPE_*` (Shop only), `UPDATE_REPO` and `UPDATE_GITHUB_TOKEN` (one-click updates), `ENGAGE_SOURCE_TOKEN` (only if the source repository is private).

Something failed? The most common causes: R2 not activated (step 2), Workers Paid not turned on (step 3), the wrong GitHub account chosen on the authorise screen (step 5).

When a new release is out, the admin shows an update popup; after updating, a bar offers **Run migration** if the database needs it.

Full-repository deploy button (clones everything): [![Deploy full repository](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/asticore/engage)

The deploy button builds the Worker from `wrangler.jsonc` and asks for the variables listed under `cloudflare.bindings` in `package.json` (see [Environment variables](#environment-variables)). `wrangler.jsonc` holds this project's own live D1 database ID and R2 bucket name, so a deploy to another Cloudflare account needs those replaced first: run `pnpm run setup:cloudflare` (see [Fresh Cloudflare account](#fresh-cloudflare-account-or-restoring-a-deploy)). The button alone on a new account has not been verified from this repo. Once a deploy is live, the first request to the new site detects the empty database and runs the full schema migration and starter-content seed by itself (`src/migrations/ensureInitialised.ts`), then `/admin` lets you create the first admin user. Use `pnpm run deploy:full` for later upgrades to an existing database.

---

## Stack

| Layer      | What it is |
| ---------- | ---------- |
| Runtime    | Next.js 15 (App Router, React 19) on Cloudflare Workers via OpenNext |
| Database   | Cloudflare D1 (SQLite), bound as `D1` |
| Media      | Cloudflare R2, bound as `R2` |
| Payments   | Stripe (only needed when the Shop feature is on) |
| Language   | TypeScript throughout |

Two route groups live under `src/app/`:

- `(frontend)` — the public site: home, pages, blog, shop, events, FAQ, cart, checkout.
- `(engage)` — the portal: the admin UI at `/admin`, the content API under `/api`, and the internal maintenance endpoints (`/api/internal-*`, guarded by `INTERNAL_ROUTE_KEY`).

Neither group name appears in a URL — parentheses make them organisational only.

---

## Layout

```
src/
  engage-types.ts     content types for collections and globals (committed, edited by hand; a test checks it against cms/db/schema)
  cms/db/schema/      the generated database schema: the source of truth for what each collection and global stores
  lib/engine.ts       getEngine(): the initialised CMS client used server-side
  collections/        Pages, Posts, Faqs, Events, EventRSVPs, PageTemplates,
                      FieldGroups, Media, Users
  globals/            Header, Footer, SiteSettings, Integrations + one settings
                      global per feature (SEO, Speed, Media, Email, Backups, …)
  blocks/             page-builder block definitions (Hero, Section, Loop, …)
  components/blocks/  the React renderers for those blocks
  features/           the feature registry and the Site Settings toggle field
  fields/             reusable field sets — SEO, slug, custom fields, visual editor
  views/              the custom Visual Editor admin view
  migrations/         migration files + the generated schema-diff data they apply
  seed/               idempotent starter content (Home page + page templates)
```

---

## Running it locally

Requires Node ≥ 24.15 and pnpm.

```bash
cp .env.example .env      # fill in ENGAGE_SECRET at minimum
pnpm install
pnpm dev
```

- Site: <http://localhost:3000>
- Portal: <http://localhost:3000/admin>

Wrangler creates local emulated D1 and R2 bindings automatically — no connection string, and nothing touches production. On first run, create an admin user through the portal.

`pnpm devsafe` does the same after clearing `.next` and `.open-next`, which is the fix for most stale-build weirdness.

### Environment variables

| Variable | Required | Notes |
| -------- | -------- | ----- |
| `ENGAGE_SECRET` | yes | Signs sessions and encrypts secret settings fields. Generate with `openssl rand -base64 32`. The deploy button asks for it with the other variables under `cloudflare.bindings` in `package.json`. |
| `SITE_URL` | for prod | Used by `sitemap.xml`, `robots.txt` and canonical/OG URLs. |
| `STRIPE_*` | shop only | Leave blank to deploy with the Shop feature off. |
| `INTERNAL_ROUTE_KEY` | recommended | Guards the four internal maintenance routes (`/api/internal-migrate`, `/api/internal-seed`, `/api/internal-backup-run`, `/api/internal-backup-restore`). Not a hard security boundary — none of those routes can drop or modify data — but worth setting so a stray request can't run up unbounded D1 work. If unset, every internal route refuses all requests. Generate with `openssl rand -hex 32`. |
| `START_ADMIN_PASSWORD` | generated | The first admin's password (`example@example.com`). The installer build makes a random one and prints it once in the build log. Only used when the database is empty. Without it the first admin gets a random password nobody knows, and `scripts/reset-admin.mjs` sets one. |
| `ENGAGE_LOG_LEVEL` | no | `debug` \| `info` \| `warn` \| `error`. Defaults to `info` in production. |
| `EMAIL_EVENTS_KEY` | for bounce feeds | Secret in the URL of the Postmark and Brevo bounce webhooks (`/api/email-events/<provider>?key=`). Generate with `openssl rand -hex 24`. Without it those routes refuse every post. |
| `RESEND_WEBHOOK_SECRET`, `SENDGRID_WEBHOOK_PUBLIC_KEY`, `MAILGUN_WEBHOOK_SIGNING_KEY`, `MANDRILL_WEBHOOK_KEY` | for those feeds | The signing secret or key each provider shows for its webhook. The route checks every post against it. Amazon SES needs none (SNS signs its messages). Cloudflare Email has no bounce feed. |

### Useful scripts

| Command | Does |
| ------- | ---- |
| `pnpm dev` | Local dev server |
| `pnpm build` | `node scripts/build.mjs`: `next build`, or the OpenNext build on the production branch of Workers Builds |
| `pnpm generate:types` | Regenerates `cloudflare-env.d.ts` (Worker binding types) |
| `pnpm lint` | ESLint |
| `pnpm test` | Vitest integration tests + Playwright e2e |
| `pnpm deploy` | OpenNext build + deploy to Cloudflare (what the deploy button runs) |
| `pnpm deploy:full` | Owner flow: `deploy:database`, `deploy:app`, `deploy:migrate` (`/api/internal-migrate`) and `deploy:seed` (`/api/internal-seed`) against `SITE_URL` |
| `pnpm run setup:cloudflare` | Creates or reuses the D1 database and R2 bucket with the wrangler CLI and writes their names and ID into `wrangler.jsonc`. Options: `--worker`, `--d1`, `--bucket`, `--dry-run`, `--replace` (see [Fresh Cloudflare account](#fresh-cloudflare-account-or-restoring-a-deploy)) |
| `pnpm run bundle:size` | Measures the JavaScript each route loads from the `.next` build and checks it against `bundle-budget.json`. Skips with a message when there is no build (see [JavaScript bundle size](#javascript-bundle-size)) |
| `pnpm db:local` | Prepare and migrate a local standalone database |
| `pnpm preview` | Builds and serves the real Worker bundle locally |

`src/engage-types.ts` holds the content types (collections and globals) and is committed. Nothing regenerates it any more, so update it by hand when you add or change a collection field. `tests/int/content-types-drift.int.spec.ts` fails when it disagrees with the generated schema in `src/cms/db/schema`, which is the source of truth: change both in the same commit, and the failure lists each difference.

---

## Deploying

```bash
pnpm run deploy
```

`pnpm run deploy` is the OpenNext build and deploy only. `pnpm run deploy:full` runs four steps, and the order matters:

1. **`deploy:database`**: `wrangler d1 execute D1 --command 'PRAGMA optimize' --remote`, run against the production D1. No schema change happens in this step.
2. **`deploy:app`**: `opennextjs-cloudflare build` then `deploy`. Builds the Worker bundle and ships it.
3. **`deploy:migrate`**: `POST /api/internal-migrate` against the live deployment. This is what lands additive schema changes on production D1 (see [How migrations work here](#how-migrations-work-here)).
4. **`deploy:seed`**: `POST /api/internal-seed`. Creates the starter Home page and page templates if they are missing.

**Sections are created when you switch them on.** On a fresh database `deploy:migrate` creates the core tables (pages, media, users, settings, navigation) and the tables of sections that are on by default; the tables of every other section (shop, events, blog, forms, courses, members, A/B tests, ads, backups, redirects, translations, content approval, FAQs) are created the first time you tick that section in Settings > General > Features, and its starter templates are added then. Switching a section off keeps its data and tables. `POST /api/internal-migrate?provision=all` creates every section's tables at once. An existing site is unaffected: its migration marks every section that already has tables as provisioned. Settings > Data and System > Unused tables (super admin) lists the tables of sections that are off and can export and delete them one at a time.

Steps 3 and 4 are `curl -sf ... || echo` — a failure is reported but does not fail the deploy, because both endpoints are idempotent and safe to retry by hand.

Both endpoints are guarded by an `x-seed-key` header, checked against `INTERNAL_ROUTE_KEY` (every request is refused when it is unset). That is **not** a security boundary — neither endpoint can drop or modify data, so the header only keeps crawlers and stray requests out.

### Fresh Cloudflare account, or restoring a deploy

`wrangler.jsonc` declares the bindings the Worker needs. A new account or a restored Worker needs all of them before the first deploy:

- **D1 database** (`d1_databases`, binding `D1`). The `database_id` must exist in the target account. `pnpm run setup:cloudflare` creates it (or reuses one with the same name) and writes the ID into the config. Migrations reach it through `/api/internal-migrate` during `deploy:migrate`.
- **Images binding** (`images`, binding `IMAGES`). It is used by media optimisation (`src/features/media/optimise.ts`), so it needs Images transformations enabled on the account.
- **Cron trigger** (`triggers.crons`, `*/5 * * * *`, entry `cloudflare-worker.ts`). Scheduled publishing runs on this trigger every 5 minutes, so the Worker's scheduled handler publishes and unpublishes due pages from it. Confirm the trigger in the Cloudflare dashboard under the Worker's Triggers tab after the first deploy.
- **Secrets and variables**: `INTERNAL_ROUTE_KEY` (used by the internal endpoints) and any integration keys. Set them before `deploy:migrate` so the endpoints can be reached.

`pnpm run setup:cloudflare` does the resource step with the wrangler CLI. Sign in with `npx wrangler login`, or set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`:

```bash
pnpm run setup:cloudflare -- --dry-run                    # show the plan, change nothing
pnpm run setup:cloudflare -- --replace --worker my-shop     # fork or new account
```

`--worker` names the Worker, the D1 database and the bucket; `--d1` and `--bucket` name those separately. With no names, the script keeps the names already in `wrangler.jsonc`. It is idempotent: a database or bucket that already has the name is reused, and a second run changes nothing. If the database ID in the file would change, the script stops unless `--replace` is given, so the production values are not rewritten by accident. Comments in `wrangler.jsonc` are kept. Run it on a fork or a new account, not on the production account. It is not run by the deploy button or CI.

Restore or first-deploy checklist:

1. Confirm the D1 database and the Images binding exist in the target account, and the `database_id` in `wrangler.jsonc` matches.
2. Set `INTERNAL_ROUTE_KEY` and the other secrets.
3. Run `pnpm run deploy:full`, or run the steps by hand in the order above.
4. Check that `/api/internal-migrate` reported success and that the Home page exists (`deploy:seed`).
5. Confirm the cron trigger is listed on the Worker.
6. Open the admin, save one page, and load it on the public site.

---

## How migrations work here

This is the least obvious part of the project. Read this before writing one.

### Why the normal path doesn't work

The CLI's `migrate` command can only ever reach a **local emulated D1** in this Cloudflare Workers Build environment, never the real database. The D1 binding in `wrangler.jsonc` is deliberately **not** marked `"remote": true`: setting it breaks `next build`, because OpenNext's own context fallback (used while Next collects page data for API routes at build time) opens a remote preview session that CI cannot create.

So production schema changes reach D1 by two other routes: plain `wrangler d1 execute --remote` for one-off fixes, and `/api/internal-migrate` for everything additive.

### Why `/api/internal-migrate` exists

It applies additive schema changes straight against the live D1 binding **from inside the deployed Worker**. That is the one path guaranteed to hit production. It applies the same schema sets the migrations use — `src/migrations/schema/builderSchema.ts` and `settingsSchema.ts` — through the shared `applySchemaAdditions` helper, so the two can never drift.

Every statement is idempotent by construction:

- tables and indexes use `CREATE ... IF NOT EXISTS`
- column adds are guarded by a `PRAGMA table_info` check first, because SQLite has no `ALTER TABLE ADD COLUMN IF NOT EXISTS`

That is what makes it safe to call on every single deploy.

### The diff-and-verify procedure

The CLI's `migrate:create` emits a **full-schema dump, not a diff**, because this project keeps no drizzle snapshot of its current state. Running that dump against a database that already has the tables just fails. So what actually gets committed is the computed *difference* between the schema the config wants and the schema that already exists.

To regenerate a schema set after changing the config:

1. Write the new tables/columns as an idempotent schema set under `src/migrations/schema/` (see the worked example above).
2. Build a **TARGET** database: apply that dump to an empty SQLite file, first seeding any table the dump omits (it skips tables it considers unchanged) from the current database's own DDL.
3. Diff TARGET against the current database — `.wrangler`'s local D1 tracks the same migration state as production. Collect tables, columns and indexes present only in TARGET.
4. Emit those three lists, rewriting every `CREATE` as `IF NOT EXISTS`.
5. **Verify**: apply the result twice to a copy of the current database. The second pass must add nothing, and the final schema must match TARGET exactly.

The canonical worked example is `src/migrations/20260822_234701_builder_sections_loops_custom_fields.ts` — start there.

### Rules of thumb

- **Additive only.** Down migrations for schema sets are deliberate no-ops; rolling one back would drop live content.
- The generated `.json` snapshots next to migrations are gitignored — each is a ~500KB full-schema dump this project cannot rely on anyway.
- If you ever apply a schema change to production D1 by hand (e.g. the Cloudflare dashboard's D1 console), **also insert a matching row into the `eg_migrations` table** so the engine does not try to reapply it on the next deploy. That table, along with the other `eg_*` engine tables, is internal bookkeeping — do not rename them.

---

## Feature toggles

Optional functionality is switched on and off from **Site Settings → Features** in the portal. `src/features/registry.ts` is the single source of truth.

Each entry declares its label, description, default state, the collections and globals it owns, the database tables it owns, and an `implemented` flag. Everything else reads from the registry instead of hard-coding feature names:

- **Site Settings** renders one checkbox per entry (`featureToggleField.ts`), three per row.
- **The portal sidebar** hides a feature's collections and globals while it is off (`isCollectionEnabled` / `isGlobalEnabled`).
- **Public routes** call `getFeatureFlags()` and `notFound()` when their feature is off — so `/blog` 404s with Blog disabled.
- **Database cleanup** (`src/features/cleanup`) uses each feature's `tables` to find its data, and can purge it on request or on the scheduled cleanup (Speed settings). Turning a feature off hides it and never deletes its data; the cleanup deletes only when asked.

Adding a feature means adding one registry entry and nothing else structural.

Two details worth knowing:

- **`implemented: false`** marks a feature whose screen saves but whose behaviour is not built yet; the toggle's own description says so. Every feature in the registry is `implemented: true` today (Shop, Events, Blog, FAQs, Forms, SEO & Analytics, Speed, Media optimisation, Email, Backups, Members, A/B testing, Security, Multilingual, Customer accounts, Courses, Content approval, Ads, Tracking events).
- **`tables` lists BASE table names only.** The cleanup tool expands each into its real family at runtime — the SQLite adapter also generates `<table>_rels`, `_<table>_v`, `<table>_locales` and one `<table>_blocks_<block>` child per block type. That expansion changes as blocks are added, so it is never written out by hand.

Turning a feature off **hides**; it never deletes.

---

## Site templates

Site templates (`site-templates` collection, code in `src/features/siteTemplates`) let a header, footer or whole page layout be built from the same sections as pages. A template has a **kind** (`header`, `footer`, `single-post`, `single-product`, `single-event`, `archive-blog`, `archive-shop`, `not-found`), an **enabled** flag, a **priority** and optional **conditions**. For each request the resolver takes the enabled templates of the right kind whose conditions match and picks the highest priority (ties go to the lowest id). Conditions are JSON: an outer list of groups (OR), each an inner list of rules (AND), e.g. `[[{"param":"postCategory","operator":"equals","value":"News"}]]`. Params: `postCategory`, `postTag`, `productCategory`, `productType`, `eventType`, `path` (exact request path, e.g. `/shop`) and `templateKind`; operators are `equals` / `notEquals`; a post or product with several categories matches if any one equals the value. Empty conditions match everything of that kind. Conditions fail closed: a template whose conditions contain any invalid rule, unknown param or operator, or more than 10 groups / 10 rules / 200-character values never matches (it is skipped, not widened). Templates with no sections are ignored when picking a winner.

Inside a template, the **Template content** element (Layout group) marks where the page's own content appears. A template without one shows its sections first and the content straight after them. With no matching template, or on any error while resolving one, the page renders exactly as it did before templates existed. A matching header or footer template replaces the built-in header or footer (wrapped in a `<header>` / `<footer>` landmark). For the 404 page, the page picked in Site pages still wins, then a `not-found` template, then the built-in message.

Limits for now: there is no search results route yet, so there is no `search` kind (it returns with a search page). Header and footer conditions can only use `path` (they are drawn before the page is known); the path is read from the `next-url` request header (the `x-pathname` header set by middleware is a response header and is not visible to the layout), so test path-scoped header/footer templates on the live site. A Template content element is ignored in headers and footers. Per request the layout costs one lightweight index query plus at most two template loads (the winning header and footer); the edge cache of public pages applies as usual, and saving a template revalidates the layout.

---

## Template libraries

Page and section templates for the visual editor come from template libraries: Settings > Template libraries, code in `src/features/templateLibraries` and `src/features/templateRepos`, routes under `/api/template-libraries`. The older template-repository list (Settings > Integrations, `/api/template-repos`) was removed in PR #189; its repositories were moved to template libraries. See [docs/template-libraries.md](docs/template-libraries.md) for the folder layout, limits and troubleshooting.

---

## Connect Google

The site connects to Google with **your own** Google Cloud OAuth client, set up once. Nothing is shared with another site, and the sign-in is read-only.

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project (or choose one).
2. Under **APIs and services > Library**, switch on: Google Analytics Data API, Google Analytics Admin API, Google Search Console API, Tag Manager API and AdSense Management API.
3. Under **APIs and services > OAuth consent screen**, fill in the app name and your e-mail. Either keep the app in testing and add your own Google account as a test user, or publish it.
4. Under **Credentials**, create an **OAuth client ID** of type **Web application**.
5. Under **Authorised redirect URIs**, add the address shown on the Google connection screen: `<your site>/api/google/callback`. It must match exactly, including `https://` and no trailing slash.
6. In the portal, open **Settings > Site > Google connection**. Paste the **Client ID** and **Client secret**, save, then choose **Connect with Google**.
7. Choose the Analytics property, Search Console site, Tag Manager container and AdSense account. Choosing a property fills the GA4 measurement ID on Integrations, and choosing a container fills the GTM container ID, but only where those fields are blank.

Notes:

- The client secret and the refresh token are encrypted at rest with `ENGAGE_SECRET`, like the other stored keys. Changing `ENGAGE_SECRET` means entering the client secret again and connecting again.
- Only administrators can connect, change or disconnect Google. Disconnecting asks Google to revoke the sign-in and keeps the client ID and secret.
- The sign-in state is checked against a short-lived cookie, so a link planted by another site cannot complete a connection.
- Routes: `/api/google/connect`, `/api/google/callback`, `/api/google/disconnect`. Code: `src/features/google/`, the global in `src/globals/GoogleConnection.ts`, the screen in `src/admin/views/GoogleConnectionView.tsx`.

---

## Tracking and where tags go

Tracking has three parts, all under Settings > Tracking.

1. **Connections** (Settings > Tracking connections, or the ID fields on Integrations): Meta pixel, Google Analytics 4, Google Tag Manager and TikTok pixel. Each has an on/off switch. Meta and TikTok also have a consent category. You can type an ID, or use "Connect with Google / Facebook / TikTok" and pick from a list. Tokens are stored encrypted and never sent to the browser.
2. **Tracking events** (the Tracking events table and the **Add tags** visual editor): each event is a rule saved in the database (table `eg_tracking_events`): a CSS selector, a trigger (click, form submit, page view, scroll, time on page), an optional URL rule (language prefixes are ignored), a standard event name (Add to cart, Purchase, Lead and so on) and an optional value source (fixed amount, cart total, product price, order total, quantity, element text or attribute, or a data layer variable). Create them in the table, or use **Add tags** to open the live site, click an element and pick an event. The editor can also suggest tags for the page you are on and lists every tag already on it.
3. **Runtime**: public pages load a small script only when at least one enabled event exists. When a visitor triggers an event and has given the matching cookie consent, the script sends it straight from the visitor's browser to every connected destination: `fbq` for Meta, `gtag` for GA4, `ttq` for TikTok, and `dataLayer.push` for Tag Manager. A standard page view goes only to the data layer so it is not counted twice with the base tags. Nothing fires before consent, for signed-in admins, in the editor's Navigate mode, or under the admin and preview paths. Test mode in the editor shows a toast instead of sending.

So the tags end up in each platform's own tools (Meta Events Manager, GA4 reports and DebugView, TikTok Events Manager, or your Tag Manager container). The site itself does not keep a log of each time an event fires, and it does not send events from the server (Meta Conversions API and the GA4 Measurement Protocol are not built).

## "Built with Engage" footer link

Every generated site shows a small **Built with Engage** link, pointing to <https://github.com/asticore/engage>, under the footer. It is on by default. To turn it off, open **Admin > Settings > Footer** and untick **Show built with Engage link**. It shows under both the built-in footer and a footer made in Site templates. The setting is stored as `showBuiltWith` on the Footer global (`eg_footer.show_built_with`).

## Portal theming

`src/app/(engage)/custom.css` carries the whole portal theme. Read its header comment before touching it — the colour system is easy to get wrong.

The short version: `--color-base-0 … --color-base-1000` is **one** ramp running light → dark, not one ramp per theme. The base stylesheet maps it onto `--theme-elevation-*` and inverts that mapping for dark mode. Supplying a second, already-inverted ramp inverts twice and produces light text on light surfaces. Define the ramp once, define all 21 steps, and let the inversion happen.

Override documented CSS custom properties, not class names, and declare overrides in a later cascade layer so nothing needs `!important`.

Brand marks live in `src/components/branding/`, and the browser-tab identity (title, description, favicon) is set explicitly in the admin `RootLayout` metadata.

---

## JavaScript bundle size

`pnpm run bundle:size` (`scripts/bundle-size.mjs`) reads the `.next` build after `pnpm run build`. For each route it adds up the JavaScript files that route's first visit loads, from `.next/app-build-manifest.json` (or the pages section of `build-manifest.json` on older builds). A chunk shared by several routes counts once per route, and CSS is left out. It reports raw and gzip sizes (gzip level 9) and exits 1 when a route is over its limit in `bundle-budget.json`.

`bundle-budget.json` has `defaultRouteGzipKB` for every route and optional `routes` entries for a route with its own limit. The committed default is a starting value, not a measurement: set it from the first live build (see the bundle size line in Task 2, Live checks, in `docs/remaining-work.md`). With no `.next` folder the script says so and exits 0; pass `--require` to make that an error. The reader is covered by `tests/int/bundle-size-reader.int.spec.ts` on a small fixture in `tests/fixtures/bundle-size`.

---

## Known constraints

- **Paid Workers plan required** — the bundle exceeds the 3 MB free-tier [size limit](https://developers.cloudflare.com/workers/platform/limits/#worker-size).
- **GraphQL** is not guaranteed when deployed, pending an [upstream workerd fix](https://github.com/cloudflare/workerd/issues/5175). The REST API is unaffected.
- **Logging is opt-in** in the Cloudflare panel because it draws on your quota. The custom console logger in `src/localapi/logger.ts` exists because the default logger uses `pino-pretty`, which needs Node APIs Workers does not have and fails with `fs.write is not implemented`. It is production-only; dev keeps the prettier default.
- **No image processing.** `crop` and `focalPoint` are disabled on the Media collection because `sharp` is not available on Workers. Resizing/optimisation is expected to come from Cloudflare's image pipeline instead.
- **"Failed to publish diagnostic channel message"** entries in observability logs come from the `undici` HTTP client and are noise rather than a fault.

## How releases and customer updates work

- **One worker per customer.** The install repo's `wrangler.jsonc` fixes the worker name (`engage-site`). Updates redeploy that same worker. Only running the Deploy button again creates another worker.
- **The worker knows its own version.** Each release bundles `package.json`, so the running code reports its own version. The update check compares it with the latest GitHub release.
- **Releases are opt-in for customers.** Merging to `main` changes nothing for them. Tagging `vX.Y.Z` (same number as `version` in `package.json`) builds the release files on GitHub and makes the release available. Nothing is deployed to any customer by a release.
- **Updating a customer site.** The super admin sees the Update popup and clicks **Update site code**. The site backs up to R2, then commits the new version into `engage.config.json` in the customer's own install repo on their GitHub. Cloudflare rebuilds and redeploys the same worker. **Update tables** runs separately when the database is behind.
- **`"version": "latest"` is read only when a build runs.** A build runs when the admin clicks Update or someone retries the build in Cloudflare. A pinned version stays put.
- **Token needed.** One-click update needs a fine-grained GitHub token for the install repo (Contents read and write), pasted once in the popup. Without it, retry the build in Cloudflare by hand. To create it: GitHub, Settings, Developer settings, Personal access tokens, Fine-grained tokens, Generate new token. Name it, set an expiry, Resource owner your account or organisation, Repository access **Only select repositories** and pick only the install repo, Repository permissions **Contents: Read and write** and nothing else. Generate, copy it once, paste it in the popup. The repository field can stay blank when the token reaches only one repository. The same steps show in the popup under "How to create the token".
- **Static-only releases** (admin assets, builder scripts, Spark, Shine) reach every site with no click.
- **Start login.** A fresh install signs in with `example@example.com` and the random start password from the build log (`START_ADMIN_PASSWORD`; the old public `admin` is retired). A popup then asks for the owner's own email and a new password together, before two-step setup and the site questions. Username and email, and Change password, are separate dropdowns on the profile.
