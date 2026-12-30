# Changelog

Release notes for Engage. The update popup's Changelog link opens the matching GitHub release; keep the text of each release here too, newest first. Tag a release `vX.Y.Z` with the same number as `version` in `package.json`.

## Unreleased

- **Google Gemini.** Uses Gemini 3.8 Flash. Google no longer offers the old model to new accounts.
- **AI keys.** View, edit and delete saved AI keys under Integrations. The AI key section has one Save key button, so a key can no longer be lost by pressing the wrong Save.
- **All integrations in one place.** API keys and outside accounts, including AI, Google and tracking, maps, payments, shipping carriers, ad networks, search engine verification, spam protection, photo and video and backup storage, are on Settings, System, Integrations. Each old spot links there.
- **One address per setting.** Old standalone settings pages now open the matching tab on the settings pages. Bookmarks still work.

- **More AI providers.** Add keys for Google Gemini, DeepSeek, Grok, Perplexity, Meta, Hugging Face, Kimi, Qwen, Hunyuan, Z.ai, MiniMax, Mistral, Amazon Bedrock and Microsoft (Azure) on Settings, System, Integrations, and pick which one to use.
- **Reward chest.** Finishing a stage of the site path, or all your weekly goals, opens a chest with bonus points, a new admin colour theme or an extra streak pause week.
- **AI skills.** Add your own named instructions on Settings, System, AI writing. The assistant, chatbot, blog builder, page builder and site planner follow them.
- **Shop.** Coupon limits per customer are enforced again, and reviews from people who bought the product are marked as verified again.

## 1.5.33

- **Update tables is much faster.** It asks the database far fewer questions, so a site with nothing to change no longer spends about a minute on it.
- **Update check.** The latest version is read from the release itself, so GitHub's rate limit can no longer offer a version that has not been released.
- **Update window.** It waits for the new version after Update and says when the build did not finish. Sites deployed straight from the Engage repository are no longer asked for a GitHub token. Forks can now connect.
- **Tasks.** Filter by tasks you started, tasks for you and open tasks, open a task to see its details, and reassign it with approval. Content waiting for approval shows in the list.
- **Also new.** Homepage checklist tasks you can assign, Settings, Automations, approving from the task list, a Monetize page, menu drag and drop, and a reworked dashboard.

## 1.5.32

- **Settings pages hold more.** Theming is now Settings, Design, Theme, with a Template libraries tab beside it. Tracking connections, Email testing, Categories, pricing screens (display currencies, price tiers, wholesale, product feeds, pricing preview) and bulk or past due members open inside their own tabs. The sidebar Settings group is now All settings plus the six pages. Roles and Interface languages are reached from Security and access and Site, Languages. Ctrl+K lists every settings tab.
- **Settings tabs load faster.** A tab's screens load when you open the tab, and one broken screen no longer stops the whole page.
- **Update popup.** No cropping, clearer errors, and the backup step is skipped when there is no backup destination.

## 1.5.31

- **Admin sidebar scrolls with the page.** On desktop the menu no longer has its own scrollbar: a short menu stays in place, a tall one scrolls with the page and then stays in view.
- **Search on its own line.** Search sits under the Home button instead of beside the site name.
- **Account links follow the menu.** Your name, Help, Feedback and Log out sit right under the last menu item instead of at the very bottom.
- **Collapsed menu panels are easier to use.** Hovering a group no longer drops its panel in the gap. A click keeps the panel open until you click it again, open another group, click elsewhere or choose a page.

## 1.5.30

- **Force update.** Settings, System, Health, Site updates has a Force update button that reinstalls the current version and rebuilds the site even when it is already up to date.
- **More status chips.** Settings section headers show On or Off for Languages and for page caching.

## 1.5.29

- **Settings redesign.** Settings is now six pages (Site, Design, Content and commerce, Marketing and messages, Security and access, System), each with tabs, and each tab holds collapsible section cards. The page and open section are in the address, so links can point straight at a section. Every page has a search box, a Save bar that stays in view, and a dot on tabs with unsaved changes. Old settings addresses still work and redirect.
- **Tools menu.** Screens for features you have switched on (bookings, quotes, live chat, chatbot, task board and others) now sit in a Tools group in the sidebar instead of Settings.
- **Tools inside Settings.** Shop settings, Cookie consent, Roles, the Content-Security-Policy builder, Design locks and Maps and weather open inside their tab for admins. Section headers show On or Off chips for backups, payments, tracking, email brand and cookie consent.
- **Automatic updates for Deploy-button installs.** On by default: the site installs a new published release by itself after a backup, waits 3 days after the release and skips major version jumps (both changeable under Settings, System, Health, Site updates), and emails the admins. Releases that change existing data or database tables always wait for you. Forks still update by hand.
- **Faster admin.** Dashboard, content lists, the Pages tree, Forms and Products lists skip block table reads, the admin menu loads lighter and the Translations badge loads after the page. Fixed a 500 on the Products list.

## 1.5.28

- **Much faster pages that use templates.** Every request read the winning header, footer and account templates together with every page they link to and all those pages' blocks, about 250 database reads. Templates are now kept between requests until the next publish, template save or Clear cache, for every visitor. Saving a template starts a new cache version.

## 1.5.27

- **Database timing trace.** The debug trace (request header `x-eg-timing: 2`) now lists the statement kind and table for every read and holds up to 15000 characters, so a request with hundreds of reads shows all of them.

## 1.5.26

- **Faster signed-in pages, part 3.** Site globals read without a user (header, footer, site settings and the like) are now kept between requests for signed-in visitors too, not only public ones. Before, every signed-in page re-read the header, which loads each page it links to with all its blocks.

## 1.5.25

- **Faster signed-in pages, part 2.** Signed-in members and admins now read the site settings, header, footer, theme styles and site pages from the same cached copy as public visitors, instead of the database on every visit. A save or publish still drops the copy.

## 1.5.24

- **Faster signed-in pages.** Signed-in members and admins now read the published pages list from the same cached copy as public visitors, instead of rebuilding every page from about 100 database reads on each visit. Portal pages built from site pages load much faster. Who may open a page is still decided by the visibility gate. If a site is slow, check that the Speed feature is on.

## 1.5.23

- **Pages inside the member portal.** A site page can open inside the portal frame (title bar, tabs, sign out) at /account/<page slug>, for signed-in members. Add it to Extra account menu links as `Label | /account/<page slug>` to give it a tab.
- **Deleting pages.** Permanently deleting a page failed with "no such table: main.eg_faqs" on a site where FAQs were never switched on. Update tables now creates the FAQ table, and Unused tables no longer offers it for deletion.

## 1.5.22

- **Events page.** An Events archive template with no content slot now replaces the built-in events page, so a site can drop the Upcoming events list and avoid a second calendar under its own.
- **Who can submit events.** Members settings has Tiers that can submit events. Leave it empty to let every signed-in member submit; list tier slugs to limit submitting to those tiers and admins.
- **Member portal tabs.** Members settings has Extra account menu links (one `Label | /page` per line), added as tabs after the built-in ones, so pages a site builds can sit in the portal.
- **Popup panel.** The dropdown or off-canvas panel element can now open as a popup in the middle of the screen, holding any template (for example a subscribe form).
- **Bulk members.** The Members admin menu links to Bulk members.
- **Update tables.** Adds two columns to the Members settings table. Press Update tables after updating.

## 1.5.21

- **Events and forms could not be saved.** On a site where Shop was never switched on, saving an event or a form failed because both point at products and the product tables did not exist. Switching Events or Forms on now creates the product tables too (tables only; Shop stays off), and the Update tables button in admin offers to add them on sites already in that state. The Unused tables screen no longer offers them for deletion while Events or Forms is on.
- **Member portal.** When a Member account screens template exists it owns the page title and search box, so the built-in ones are not drawn on top of it. A Member menu in that template replaces the built-in tabs.
- **Members bulk actions.** Bulk upload has a CSV template, a plan summary and a results CSV. Bulk tier or status changes ask for confirmation, run in chunks and skip a member who is already on the chosen tier.

## 1.5.20

- **Homepage fix.** After an admin saved the homepage, the front page could stop loading (Cloudflare error 1101). A record that pointed at itself, such as an editor recorded as their own last editor, made the page wait on itself. Related records are now followed only to the depth asked for, so it finishes.

## 1.5.19

- **Examples library.** The built-in engage-examples library now loads on every site. It had grown past the size limits and showed nothing, so the visual editor's Suggested examples were empty. Items made for template types a site does not know yet are skipped instead of failing the library.
- **Member portal.** The account menu is a row of tabs across the top on wide screens, Submit an event opens in a popup, and the Add another account button is gone (the switcher only shows when another account is signed in).
- **Dropdown or off-canvas panel.** A new visual builder element: a button or link with an icon and an optional live cart count or total that opens a dropdown or a slide-in panel holding any template. Use it for account menus with a sign out button, a mini cart, language or currency pickers and similar.
- **Member menu.** A new visual builder element: tabs, a side list or a dropdown of member area links. Add the account screens and any page you build, with an optional sign out button.

## 1.5.18

- **Sign-in options.** Members settings has Allow registration and Allow password reset, both on by default. Turned off, the Create account and Forgot password links, the register, forgot-password and reset screens, the Registration and Password reset form elements and the sign-up and reset requests are removed or refused.
- **Membership levels.** Site templates have a new Membership level condition, and a section's Display conditions have Membership levels, so a template or section can show only to members on chosen levels. Section rules are applied in the browser; use page Visibility for content that must stay private.
- **Screens come from templates.** The member account, sign-in and register, search, cart, checkout and saved-for-later screens now exist only through a template of their type. A site with none gets an editable starter template on the first visit, and the 404 page gets one too, so nothing disappears on update. Switch the template off, or limit it so it no longer matches, and the screen answers not found. New template types: Cart page, Checkout page and Saved for later page.
- **Template suggestions.** Templates, Suggested missing follows the site's features, so a shop, blog, events or accounts template is only suggested when that feature is on. In the visual editor the Examples tab opens on library items made for the template being designed.
- **Updates.** The installer now checks release signatures against the pinned public key, and releases are signed.

## 1.5.17

- **Member event portal.** Signed-in members can submit an event from their account, see a month calendar and the upcoming events they may view, and track their own submissions. Submissions arrive in the Events list in admin as pending drafts. Publish one to show it publicly with limited details, keep it visible only to the member, or both. Contact details are never public.
- **Events page.** The calendar now shows under the header, cards link to registration, and each event's visibility (everyone, signed-in accounts or chosen membership levels) applies to the person looking. Events have separate Public detail and Signed-in member detail settings. Draft events are no longer reachable by their address.
- **Member area.** An optional "Account area shows events only" setting in Members settings shows members just the Events page. A Key documents list in Members settings adds a Key documents page.
- **Templates.** New template kinds for the Events archive, Member account screens and Sign-in and register screens, so the member portal can be designed in Templates.
- **Bulk members.** A Bulk members admin page filters and sorts memberships, sets tier or status on many at once, and imports members from a CSV after showing a plan.
- **Updates.** Update setup is easier in the portal, Cloudflare Email fields are clearer and name what is missing on save, and the default library is renamed engage-examples.

## 1.5.16

- **Speed.** A scheduled-task run with nothing to do is now recorded straight from the Worker entry, with one database write, and never wakes the site. Runs with work and the hourly run work as before. This replaces 1.5.15, whose build failed.

## 1.5.15

- **Speed.** A scheduled-task run with nothing to do is now recorded straight from the Worker entry, with one database write, and never wakes the site. Runs with work or the hourly run work as before.

## 1.5.14

- **Speed.** Scheduled tasks now check with one cheap query whether there is anything to do. Every five-minute job has this check, and the site engine starts only when a job has work or it is the hourly run, so most runs do almost nothing.
- **Security.** Internal routes refuse every request unless `INTERNAL_ROUTE_KEY` is set and matches. Locked documents are limited to panel roles, SCIM needs `ENGAGE_SECRET`, and the A/B tracker escapes its data. The full deploy script copies the key to the Worker.

## 1.5.13

- **Static admin screens.** The Settings cards and settings search open the static Site health, Cache tools, Find and replace, Categories and Email testing screens. They show in the signed-in person's language (right-to-left works). The SEO audit is now a static page, so it opens fast.
- **Speed.** Page access is checked from one list of protected documents per request, shared by the page gate and the grid filters. A warm uncached home page runs far fewer database reads.
- **Setup wizard.** The connections step requires an AI key, Cloudflare and GitHub, with clickable pre-filled token links and a website picker for Cloudflare. The last step builds draft pages from the confirmed list. The update popup stays hidden while setup is open.

## 1.5.12

- **Site health.** A static Site health screen shows how the site is doing, and a 500 error on the page is fixed.
- **Page snapshots.** The homepage, theme styles and site pages are saved as documents in R2 so public pages load from a stored copy. The theme is cached even when no theme was saved.
- **Speed.** Fewer database writes on each scheduled task run, and scheduled jobs are skipped when a cheap check shows there is nothing to do. Fixed PageSpeed contrast warnings and a Stripe.js console error. Worker CPU measuring is documented.

## 1.5.11

- **Speed.** Speed options are on by default. Public pages serve from static copies, and the Worker does far less work on bot probes, 404s and link prefetch. Shared reads are kept between requests, the Next CSS is merged into fewer files, and Shine and Spark links are pinned to exact versions. A static admin pilot adds a Cache tools page, Find and replace, Categories and Email testing screens.
- **Bookings.** Paid bookings create an order and can take deposits with an online balance payment, hold times, refunds and partial refunds, shop tax, questions and a private-details mode. Customers can move a booking. Staff manage the bookings of their own people or places. Calendar feeds, webhooks, seat maps and a Booking element in the visual editor are included.
- **Shop and orders.** Editable tracking emails, carrier tracking polling (Australia Post, DHL, UPS, FedEx), order completes on delivery, subscription dunning, a checkout order summary element, per-variation packaging, carton wording, donation extras and affiliate link cloaking.
- **Sign-in and security.** SMS codes as a second step, phone number sign-in, other sign-in methods in the Login form element, sign-up by email domain with a set role, CSP script nonces, a COOP header and a Disallow AI training switch for robots.txt.
- **Visual editor.** Element Interactions (trigger and action rows), reusable section properties, shared style classes, custom elements, dynamic link and image sources, Load more on Loop grid, a loading screen page effect, template parameters form, a Find a design assistant, common examples built from core elements, and Builder AI that explains a selection and places new sections near it.
- **Content and media.** Comments on pages and products, content calendar, release membership shown in the document sidebar with publishing blocked for unapproved items, WordPress import (images, tags, redirects, comments, menu, authors), advanced media search with AI tag suggestions, and bulk create with a 30 day undo.
- **Admin.** Cmd+K command palette, per-person sidebar hide and reorder, real-time co-editing with presence, Live or Staging status card, 20 more admin languages, a home page AI assistant with site guide, a restyled Site planner, and multi-domain gaps closed (domain scope, per-domain sender, status check).
- **Theming.** Chart palette, tooltip colours, corner radius, contrast warnings, map markers and popups, and effect defaults, all translated.
- **Update popup.** Hidden during setup.

## 1.5.10

- **One-time setup wizard.** A new install opens `/admin/setup`: change your login, connect an AI provider (Google Gemini, Claude or OpenAI), Cloudflare and GitHub, answer the company questions, add reference sites and site information, pick a style, then review the proposed page list. It locks once finished and existing sites never see it. `/admin/setup?site=your-host` runs the same flow to add another website.
- **Admin theme:** new sign-ins start in the light theme (only "Auto" follows your OS). Fixed unreadable text on the dark theme: the page body painted white and cards had dark text on a dark surface.

## 1.5.9

- **Fix: fresh install header and footer.** The header shows the Engage mark beside the placeholder site name until a logo or site name is set. Shop and Events no longer appear in the default menu while those sections are off, and the footer Visit column hides until there are contact details.

## 1.5.8

- **Start login popup.** The first login now shows a popup asking for your own email and a new password together, before two-step setup and the site questions.
- **Profile:** Username and email, and Change password, are now two separate dropdowns on your own profile. New text is translated in every language.

## 1.5.7

- **Fix: pages still failed on some fresh installs.** First-run setup no longer makes one request wait on another request's work (the Workers runtime cancels that as hung). A retry of the starter content runs after the response, so the site renders its blank Home meanwhile. Setup errors now log their message and stack.

## 1.5.6

- **Security fix: the Users safety checks now run.** Six checks on user saves (Allowed domains permission, confirmation before adding an administrator, last-admin and own-admin-role protection, permission override clean-up, author stamping, password rules for signed-in changes) were registered where the engine never called them. They now run, and the two that counted admins read the roles table correctly.
- **Fix: every page returned an error on a fresh install.** The first-run Home page could not be saved while Forms and Blog were off, because clearing old block and relation rows failed on references to tables not created yet. The site now seeds and renders on the first request.
- **Start login:** changing the start email now also requires a new password (the start password `admin` is refused), so the first login really changes both before two-step setup and the dashboard.

## 1.5.5

- **Design panel:** text shadow on hover, a third box shadow layer, border colour and style per device, a different background image per device, a Static position option, and Link all sides in the border sides popover. New text is translated in every language.

## 1.5.4

- **Engage logo:** new logo at the top of the README and on the admin sign-in screen.
- **"Built with Engage" footer link:** every site shows a small link to the Engage project on GitHub under the footer. Turn it off in Admin > Settings > Footer ("Show built with Engage link").
- **Neutral defaults:** the footer blurb and address and the empty shop heading no longer ship boutique sample text. Sites that had saved their own footer text keep it. Test data, the Stripe app name and the password-check user agent no longer say Grace & Gatsby.

## 1.5.3

- **First login order fixed:** the start user was bounced forever between the profile screen and the two-step setup screen. Now the order is: change the start email and password, then set up two-step sign-in, then the setup questions. Each target screen is exempt from the other guard, so they cannot loop.
- **Super admin notice:** the first profile screen says this account is the super admin and what to do next. The admin tour waits until the start login is changed. New text is translated in every language.

## 1.5.2

- **First-run seed finishes:** a fresh install whose first request was cut off by the Worker time or CPU limit after creating the admin but before the Home page left the site with no pages and no retry. The seed now also re-runs when the site has no pages.
- **Blank fallback Home:** until a Home page exists, the built-in fallback shows only the site name, and shop and events blocks and buttons appear only when there are products or events.

## 1.5.1

- **First-run seed retries:** the start admin login and starter Home page are now seeded whenever the site has no users, even if an earlier first request migrated the database and then failed or timed out before seeding. The admin is created first so sign-in works even if the starter content fails, and seed errors go to the Error log.
- **Neutral empty Home:** the built-in fallback Home no longer shows demo copy.
- **README:** the installer notes now say the Workers Paid plan is required.

## 1.5.0

- **Start login:** a new install has one admin, `example@example.com` / `admin`; the admin sends that account to its profile until the email is changed. `reset-admin.mjs create` adds an admin to an existing site.
- **README:** install steps now include the Workers Paid plan and a reset table.

## 1.4.0

- **Blank starter site:** a new install now starts with an empty Home page instead of the Grace & Gatsby demo content.
- **Example picker in setup:** the setup questions end with a choice of example pages from the Engage templates library; the chosen one is installed as the Home page (or kept blank).
- **Lost login:** `node scripts/reset-admin.mjs` in the install repository lists admins and resets a password.

## 1.3.1

- **Lean install:** the first build now generates `ENGAGE_SECRET` and `INTERNAL_ROUTE_KEY` itself, so the Deploy form no longer needs them. Existing secrets are never changed.
- Release assets (`worker.js`, `assets.tar.gz`, `manifest.json`) are attached again; the empty v1.3.0 release made new installs fail with HTTP 404.

## 1.2.0

- **Lean install:** the Deploy button now installs a small repository (`installer/`) that downloads a release from GitHub instead of cloning the whole project. Releases carry a `manifest.json` (version, notes, migrations, checksums, Worker size); tag `vX.Y.Z` to publish one.
- **Updates from the admin:** the update popup shows the release notes and warns when a release changes existing data. **Update now** takes an R2 backup, then pins the new version in the install repository so Cloudflare rebuilds; a rollback pins the previous one. After an update a **Run migration** bar appears when the database needs it.
- **Configurable source:** `UPDATE_SOURCE` (or `source` in the install's `engage.config.json`) names the release repository, so it can move.

## 1.1.0

- **Update popup:** super admins see a popup when a newer Engage is released. A fork can set `UPDATE_REPO` (owner/name) and, with a fine-grained GitHub token limited to the fork with Contents read and write saved as the Worker secret `UPDATE_GITHUB_TOKEN`, update in one click.
- **Taskboard:** Kanban boards with assignees, comments, card archive and restore, an hourly "due soon" reminder, a My tasks page (`/admin/my-tasks`), and entries in the main Activity log. Task assigned, commented on and due soon are webhook events and notification triggers.
- **Protected downloads:** a signed-out browser that opens a company-only file is sent to sign in and back; company-limited videos are never copied to Cloudflare Stream.
- **Database:** emptying a section can restart the numbering, the section download comes in parts of 5000 rows a table, and emptying Media can delete the uploaded files from storage.
- **Languages:** the update popup and Taskboard are translated into all twelve admin languages.

## 1.0.0

First tracked version.
