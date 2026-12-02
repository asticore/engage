# EmDash gap list (Task 49, 1 Dec 2026)

EmDash is Cloudflare's open-source CMS (`emdash-cms/emdash`, built on Astro, stable, sandboxed plugins, runs on Cloudflare or Node). This list compares its source (read from a clone of the repo, `README.md`, `ROADMAP.md`, `packages/`, `templates/`, `skills/`) with Engage.

**Not done here:** the live demo and `docs.emdashcms.com` could not be opened from the cloud session (the egress proxy refuses those hosts), so the demo click-through is a live check in Task 47. Everything below comes from source, so a feature that exists only in the demo's content is not listed. Engage status comes from `docs/remaining-work-done.md` and a code search; "Partly" rows say what is missing. Size: small (days), medium (a week or two), large (weeks).

## Summary for Matt

Most of EmDash is already in Engage in another form. The real gaps are about platform openness, not site features:

1. **Third-party plugin system with sandboxing and a registry** (EmDash's headline feature). Large. Missing.
2. **Real-time co-editing and editorial threads with @mentions on an entry.** Medium to large. Missing (Engage has an edit lock and comments on approvals only).
3. **A command line tool** for content, media, schema, seed, doctor. Medium. Missing (agent access, MCP and device login exist).
4. **Admin-wide command palette** (Cmd+K to jump to any screen or document). Small. Partly (visual editor has "/" quick insert and Finder only).
5. **Structured content as Portable Text** (render to web, app, email). Not worth building: Engage stores blocks as JSON already.
6. **Other databases (Postgres, Turso) and Node self-hosting.** Not worth building: Engage is Cloudflare D1 by design.
7. **WordPress REST API and WordPress.com import, plus agent skills to port WordPress plugins and themes.** Medium. Partly (WXR file import exists).
8. **Content API per collection with scoped tokens, OAuth 2.0 server for third-party apps.** Small to medium. Partly (API builder, API keys, device flow exist).

Recommended to build, if any: 4 (small, visible), 7 (helps WordPress switchers), 3 (helps agents and developers). Skip 5 and 6. Plugins (1): declined by Matt 2 Dec 2026, he integrates extensions himself for security.

## Table

| Feature | What EmDash does | Engage status | Size | Engage place to build on |
|---|---|---|---|---|
| Runtime schema builder, content types per SQL table | Non-developers define collections and fields in admin, real typed columns | Have (`customFields`, custom elements, Payload collections) | n/a | n/a |
| Block types with versions, reusable sections | Versioned block definitions, sections | Have (elements, reusable sections with properties, legacy block converters) | n/a | n/a |
| Seed data load, export, validate | JSON seed of a site | Have (site templates, settings transfer, starters) | n/a | n/a |
| Generated TypeScript types from live schema | `emdash types` | Missing, low value (Engage is not a headless library; `src/engage-types.ts` exists for code) | small | `src/engage-types.ts`, `scripts/` |
| Portable Text storage | Rich text as structured JSON | Not needed (blocks are JSON; Lexical rich text, HTML-to-blocks import) | n/a | n/a |
| Rich text editor, slash menu, tables, galleries, video | TipTap editor | Have (visual builder, "/" quick insert, Table, Gallery, Video elements) | n/a | n/a |
| Revisions with compare and restore | History, compare, restore | Have (`VersionsList`, `versionDiff`, History and Revisions panel) | n/a | n/a |
| Draft, publish, scheduled publish | Status plus schedule | Have (`schedule`, `approval`) | n/a | n/a |
| Editorial calendar | Calendar of scheduled entries | Partly: calendar feature is for events and bookings; no calendar of scheduled content | small | `src/features/schedule`, `src/features/calendar` |
| Trash, restore, delete | Soft delete | Have (Payload trash, backups; check per type in live check) | n/a | n/a |
| Entry locking | Lock while editing | Have (`EditLockBanner`) | n/a | n/a |
| Inline visual editing on live site | Toolbar on the public page | Have (visual editor, click-to-edit) | n/a | n/a |
| Real-time co-editing rooms | Several editors in one entry live | Missing (lock only) | large | `src/admin/views/EditLockBanner.tsx`, Durable Object |
| Editorial threads and @mentions on entries | Comment threads on a document with notifications | Partly: comments exist for the public and approval notes; no per-entry internal threads or mentions | medium | `src/features/approval`, `src/features/taskboard` comments |
| Bylines (author profiles, credits) | Profiles separate from users, per-entry credits | Partly: blog author displayName and slug with archives; no separate profile records or multiple credits | small | `src/features/blog`, Wave 69 author archives |
| Media library, signed direct uploads | Drag-drop to R2 via signed URLs | Have (media tree, folders, tags) | n/a | n/a |
| External media providers in picker | Plug other libraries into the picker | Partly: image sources and DAM feature; no pluggable provider API | medium | `src/features/dam`, `src/features/media` |
| Image transforms, focal point, crop | On-the-fly resize, focal point | Have (`admin-media-rendition`, `MediaFocalPointField`) | n/a | n/a |
| Media usage tracking | "Used in" panel | Have (`src/features/media/usage.ts`) | n/a | n/a |
| Taxonomies, menus, widget areas | Terms, nested menus, widgets | Have (categories, menus, header and footer builder, widgets as elements) | n/a | n/a |
| Passkey, magic link, OAuth login, invites, roles | Passkey-first auth, four roles | Have (`passkeys`, `passwordless`, `socialLogin`, `roles`, `orgSso`, `scim`) | n/a | n/a |
| Personal API tokens with scopes | Scoped tokens | Have (`apiKeys`, `apiBuilder`) | n/a | n/a |
| OAuth 2.0 server and client management | Third-party apps get tokens, device-code flow | Partly: device-code flow exists for agents; no general OAuth server or client list | medium | `src/features/agentAccess`, `src/app/(engage)/api/device` |
| AT Protocol login | Bluesky identity | Missing, niche (skip) | medium | `src/features/socialLogin` |
| Plugin API with hooks, KV storage, settings, admin pages | `definePlugin()` extensions | Missing (features are first-party; custom elements, webhooks, API builder cover part) | large | `src/features/customElements`, `webhooks`, `integrations` |
| Sandboxed plugins with capability consent | Worker isolates, declared capabilities | Missing | large | needs Workers for Platforms or Worker Loader |
| Plugin registry and marketplace | Browse, install, verify, update | Missing (templates hub and template repos exist for designs only) | large | `src/features/templatesHub`, `templateRepos` |
| Plugin CLI | init, build, dev, publish | Missing | medium | n/a |
| First-party plugins: forms, AI moderation, audit log, webhooks, embeds | Optional plugins | Have (forms, spam, `audit_log`, `webhooks`, embeds) | n/a | n/a |
| Starter templates (blog, marketing, portfolio) | Three templates | Have (site templates, template libraries, `engage-templates`) | n/a | n/a |
| Per-entry SEO panel, JSON-LD, hreflang, sitemaps, RSS | Core SEO | Have (`seo`, `utilities/seo.ts`, `blog/rss.ts`, hreflang) | n/a | n/a |
| Redirect rules, loop detection, 404 log | Redirect manager | Have (`redirects`, not-found log); loop detection not confirmed | small | `src/features/redirects` |
| Multi-locale content, fallback, translation groups | Per-locale entries | Have (`multilingual`) | n/a | n/a |
| Admin UI in about 40 locales incl. RTL | Translated admin | Partly: 13 admin languages incl. Hebrew RTL | medium (machine translate more) | `src/features/uiStrings` |
| Full-text search (FTS5) and type-ahead | Site search with suggest | Partly: site search exists in `search`; type-ahead not confirmed | small | `src/features/search` |
| REST content API per collection | Typed REST | Have (`apiBuilder`, Payload REST) | n/a | n/a |
| CLI (login, content, media, schema, seed, migrate, doctor, secrets, site, search) | Terminal management | Missing | medium | `src/features/agentAccess` (device login, MCP tools) |
| Built-in MCP server | AI tools talk to the site | Have (`agentAccess/mcp.ts`, `/api/mcp`) | n/a | n/a |
| Agent skills for site and plugin building | Published skill files | Missing (docs are for Engage's own agents) | small | `docs/`, `agentAccess` |
| WordPress WXR import | File import | Have (`importContent/wxr.ts`) | n/a | n/a |
| WordPress REST and WordPress.com import, plugin analysis, URL rewrite | Pull straight from a live WP site | Partly: file import only | medium | `src/features/importContent` |
| WordPress plugin and theme port skills | Agent skills | Missing | small | `docs/` |
| Content backups, snapshot | JSON archive, point in time | Have (`backups`, restore, schedules, destinations) | n/a | n/a |
| Staged site export and import with approvals | Transfer between sites | Have (`settingsTransfer`, site templates, `copy-live-to-staging.mjs`) | n/a | n/a |
| Database adapters (SQLite, Turso, Postgres, D1) | Portable | Not needed (D1 by design) | n/a | n/a |
| Node.js self-host | Runs outside Cloudflare | Not needed | n/a | n/a |
| Route cache and object cache | Cache layers | Have (edge and memory caches, speed work) | n/a | n/a |
| Comment moderation, Turnstile, ranking and reactions | Comments with AI moderation | Have (`comments`, spam, Turnstile); ranking and reactions not confirmed | small | `src/features/comments` |
| Locale-aware transactional email | Per-locale email | Have (`email`, multilingual) | n/a | n/a |
| Audit log of content changes | Who changed what | Have (`audit_log`) | n/a | n/a |
| Command palette | Cmd+K to jump anywhere | Partly: visual editor quick insert and Finder only | small | `src/admin` nav registry, `QuickInsertPalette.tsx` |
| Data tables with bulk select | Lists | Have (ListToolbar, bulk actions) | n/a | n/a |
| Setup wizard | First run | Have (`setup`, `gettingStarted`, installer) | n/a | n/a |
| Project upgrade tool | `upgrade-emdash` | Have (`updates`, one-click updates) | n/a | n/a |
| Analytics | None in EmDash | Engage ahead (`tracking`, `abTesting`) | n/a | n/a |

## Seen on the EmDash playground (Matt's screenshots, 2 Dec 2026)

Admin screens checked by eye: Transfer, Backups, Email, API Tokens, Self-Signup Domains, SEO, Social Links, General, Settings index, WordPress Import, Plugins, Users, Widgets, Redirects, Menus, Comments. The layout is clean and flat: one Manage / Admin sidebar, a settings index grouped under Site, Media, Security, API Tokens, Email, Personal. Most of it Engage already has. Matt picked 2 Dec 2026: Live/Staging (Task 55), Disallow AI training (Task 56), self-signup domains (Task 57), Cmd+K (Task 58). Own-domain SMTP beside Cloudflare email: already built (`src/features/email/providers/smtp.ts`, failover, DNS check; real-server check is in Task 47). Per-person Sidebars: Task 59. D1 Time Travel note: not needed (Matt). Still not tasked:
- **Site status Live or Staging** with "Switch back to staging" (hides the site from search engines during a relaunch). Engage has maintenance mode and admin noindex; a one-click Staging toggle that adds noindex is small.
- **Disallow AI training** toggle that adds AI crawler rules to robots.txt. Engage has no such toggle (small, `src/utilities/seo.ts`, robots route).
- **Self-signup domains**: people with an email on a listed domain sign up with an assigned role, no invite. Not found in Engage (small to medium, `src/features/roles`, `accounts`).
- **Personal Sidebars setting**: each admin chooses what the navigation shows and in what order. Engage has per-person preferences (`MyPreferencesLink`) but no nav order (medium).
- **Backups page** shows Cloudflare D1 Time Travel (restore to any minute in 30 days) as an always-on note. Engage backups run to destinations; adding the Time Travel note and link is small.
- **Transfer**: one `.emdash` package with content, revisions, media, menus, SEO and settings; import only into an empty site; MCP assistants need admin approval to export. Engage has settings transfer and site templates; a full content package is bigger (medium).
- **WordPress Import**: migration key from an exporter plugin, or site URL check, or file upload, three steps Connect, Review, Import (now Task 51).

## What Engage has that EmDash does not

Shop, tickets and bookings, members and companies, affiliates, A/B tests, Spark and Shine effects, visual builder with per-device styles, AI builder, page speed tools, approvals, taskboard, multisite.

## Decision for Matt

Matt picked 2 Dec 2026: co-editing (Task 50), WordPress import (Task 51), calendar view on Posts (Task 52), admin languages (Task 53), plugins (Task 54). Other rows stay unbuilt until picked. Live demo walk-through is in Task 47.
