# Plugins design note (Task 54a)

Status: draft for Matt's approval. No code until approved.

## Goal

Let a developer extend Engage without forking it, as safely as possible. Today everything is first party; custom elements (`src/features/customElements`), outbound webhooks (`src/features/webhooks`, events form.submitted, order.created, order.paid, order.refunded, comment.posted, user.registered), inbound webhooks, the API builder (`src/features/apiBuilder`), API keys with scopes and agent access cover part of it.

## What a plugin can do

| Surface | Example | Tier |
|---|---|---|
| Hooks (events) | on save, publish, order paid, form submit, comment posted, user registered | 1 and 2 |
| Settings screen | fields declared in the manifest, rendered by Engage | 1 and 2 |
| Dashboard card | label plus number or list from a plugin query | 1 and 2 |
| Custom elements | extra builder elements | 2 (or an engage-templates composition, no plugin) |
| Admin page | iframe of plugin-supplied HTML, sandboxed, talks to Engage over postMessage | 2 |
| API routes | `/api/plugins/<id>/...`, always under that plugin's own prefix | 2 |

Hooks come in two kinds: **observe** (fire and forget, cannot change anything) and **modify** (may return field changes, 50 ms budget, failure means original data goes through). Modify hooks exist only in tier 2.

## Two options for where code runs

### Option A: recipes (no custom code)

A plugin is a JSON manifest only. Steps it may use: call a webhook (URL on an allow list the admin approves), set a field, add a tag, send an email through the connected provider, create a task, write to its own storage. Conditions use the same rule syntax as form notifications. Engage runs the steps itself, so a plugin can never do more than the step types allow.

- Safe by construction: no foreign code, no sandbox escape, easy consent text.
- Limits: no custom logic, no custom UI beyond declared settings and cards.
- Cost: small. Reuses webhook delivery, retry and signing already built.

### Option B: sandboxed code

Plugin JavaScript runs in a separate isolate with no ambient access. Two ways on Cloudflare:

1. **Worker Loader (dynamic Workers).** The host Worker loads plugin code at request time into a fresh isolate and hands it only the bindings we choose (a capability proxy). Best fit: no per-plugin deploy, no extra account tier, bindings are exactly the capability list.
2. **Workers for Platforms.** Each plugin is an uploaded user Worker in a dispatch namespace. Stronger operational isolation and per-plugin CPU and subrequest limits, but a paid plan, an upload pipeline and a second deploy surface.

Recommendation within B: Worker Loader first. Both are in beta or paid features that must be re-checked before building.

- Gives developers real logic, admin pages and routes.
- Cost: large. Needs a capability proxy, limits, storage, review process.

## Recommendation

Ship **A first (tier 1), then B (tier 2) only after the security review**. A already lets most people do the useful things (push to Zapier, tag, notify, write a value) with zero code risk. B is added behind the same manifest and consent screen, so A plugins keep working. Third-party tier 2 plugins stay disabled on live sites until Task 45 (Claude Red and Cloudflare Security) signs off, and the first tier 2 plugins are first party.

## Manifest

```json
{
  "id": "acme-crm-sync",
  "name": "Acme CRM sync",
  "version": "1.2.0",
  "engage": ">=1.6",
  "capabilities": ["orders:read", "contacts:write", "net:fetch:api.acme.com"],
  "settings": [{ "key": "apiKey", "label": "API key", "type": "secret" }],
  "hooks": { "order.paid": "recipe:push-order" },
  "card": { "title": "Synced orders", "query": "kv:count" }
}
```

## Capability list and consent

Capabilities are narrow, named, and checked on every call by the host (denied call returns an error and is audit logged). Initial list:

- `content:read`, `content:write:<collection>`
- `orders:read`, `contacts:read`, `contacts:write`
- `forms:read`, `form-submissions:read`
- `email:send` (through the site's provider, rate limited, plugin name in the From footer)
- `net:fetch:<host>` (one entry per host, no wildcards; private and local addresses blocked)
- `storage` (always on: own KV only)
- `ui:admin-page`, `ui:dashboard-card`, `routes`

Never offered to plugins: users and passwords, sessions, payment secrets, API keys, backups, settings of other plugins, raw database, other plugins' storage, role changes.

Consent screen: plain-language list ("Read your orders", "Send data to api.acme.com") with the risky ones first and marked, the publisher name, version and checksum. Install does nothing until a super admin ticks consent. An update that adds a capability is not applied until the admin approves the new line; an update with the same or fewer capabilities applies if auto update is on.

## Storage and settings

- Per plugin KV in one Engage-owned store, keys prefixed `plugin:<id>:`, size and key count caps (1 MB value, 1000 keys, 25 MB total, adjustable). The host enforces the prefix; plugins never see a binding.
- Settings saved by Engage from the manifest; `secret` type is encrypted at rest and shown masked.
- No per plugin D1 tables (no table prefix, no migrations by plugins). If a plugin needs relational data it uses KV or calls its own service.
- Uninstall: plugin stops at once; data kept 30 days (disabled state) unless the admin ticks "delete data now"; then keys, settings and secrets are removed and audit logged.

## Limits

| Limit | Recipe (A) | Sandbox (B) |
|---|---|---|
| CPU per hook | host steps only | 50 ms observe, 25 ms modify |
| Wall time | 10 s per webhook step | 10 s |
| Subrequests per run | 5 | 10 |
| Runs per hour per plugin | 600 | 600, then plugin auto paused with admin notice |
| Loop guard | an event caused by a plugin write does not re-fire that plugin | same |
| Output size | 100 KB | 100 KB |

## Update and uninstall

- Install from a file first (zip: manifest, code or recipes, checksum). Registry later (Task 54e), signed packages only.
- Update replaces the version atomically; the previous version is kept for one click rollback. Failing hooks three times in a row pauses the plugin and shows a banner.
- Disable stops hooks and hides UI but keeps data. Uninstall as above.
- Every install, update, enable, disable, capability denial and uninstall goes to the audit log.

## Security notes

- Worker Loader isolates share nothing; a plugin gets only the proxy object for its granted capabilities. No `fetch` global except through `net:fetch`.
- Admin page runs in a sandboxed iframe (no same-origin, no top navigation) on a separate plugin origin if available; it talks to Engage only through a typed postMessage API that applies the same capability checks.
- Plugin routes are served under `/api/plugins/<id>/` with the plugin's capabilities, never the caller's admin rights.
- Plugin cannot be installed by a normal admin: super admin only. Not available on shared/franchise sites unless the host allows it.
- Task 54f (security review) is a hard gate for third-party tier 2.

## Build order (after approval)

1. 54b manifest types, recipe step types, hook event bus, capability check with denied tests.
2. 54c storage and settings, recipe runner (tier 1). Sandbox runner only if Matt picks B.
3. 54d admin Plugins screen with consent, install from file.
4. 54e starter, CLI, docs; registry last.
5. 54f security review before any third-party code.

## Decisions needed from Matt

1. Approve A first, B later (recommended), or A only, or A and B together?
2. If B: Worker Loader (recommended) or Workers for Platforms?
3. Third-party plugins on live sites: wait for the 54f review (recommended), or allow after a manual review by you?
4. KV only (recommended) or also per plugin tables?
