# Live check page fixes (found 8 Dec 2026)

Changes the live checks showed are needed. Not built yet. Linked from `docs/remaining-work.md` right after Task 2.

## 1. Admin checkboxes wrap one word per line
Seen on gracengatsby `/admin/settings/security` (50 checkboxes, most affected: "Require two-step sign-in or a passkey for the admin" is 173 px tall).

- Cause: Shine's `.checkbox, .radio` rule (`src/styles/shine/shine.css:678`, width and height `1.125rem`, `flex: none`) also hits the wrapper `<div class="field-type checkbox">` that `src/admin/fields/CheckboxField.tsx:20` renders. The wrapper becomes 18 px wide, so the label text wraps at every word. Same wrapper in `CloudflarePurgeOnPublishField.tsx:24` and `SubscriptionPlanField.tsx:34`.
- Fix (small): in `src/app/(engage)/custom.css` next to the `.field-type.checkbox label` rule add `.field-type.checkbox { width: auto; height: auto; flex: 1 1 auto; }`. Cleaner: scope Shine to `input.checkbox, input.radio`.
- Check after: re-run the wrap scan (labels taller than 1.5 lines) on Security, General, Commerce, Communication, Speed, Data and System, and Features settings at 600 px and 1400 px wide.

## 2. Checkbox as button (option, needs Matt's pick)
For long yes/no lists make each checkbox a toggle button: a pill with the label, pressed state filled with the primary tone, `role="switch"` or `aria-pressed`, whole pill clickable, wraps as a flex row of pills. Options: (a) pill button per checkbox, (b) the existing Shine `.switch` toggle at the row end (already in `shine.css`), (c) keep checkbox, only fix item 1. Recommend (b) for settings pages (clear on/off), (a) for tag-style pick lists.

## 3. "Is Homepage" checkbox overlaps "Featured Image" (page create form)
Seen on `/admin/content/pages/create` and the visual editor Page Settings (`/admin/visual-editor/collection/pages/<id>`): the "Is Homepage" label wraps to two lines and overlaps the "Featured Image" label. Same cause as item 1 (wrapper shrinks to 18 px); the fix in item 1 should cover it. Re-check after.

## 4. Webhook problems (live checks 5.2, 5.4, 5.9, 8 Dec 2026)
- 5.2: re-sending the same `Idempotency-Key` returns `200 {"status":"duplicate"}` and makes no second page, but the request log shows no Duplicate row, only the Created one. Decide: log it, or update the check text.
- 5.4 and 5.9: an outgoing webhook to `https://httpbin.org/post` stayed "Waiting" about 8 minutes, and Test says "Test not delivered: The address could not be checked. It will be tried again." Look at the address safety check (DNS-over-HTTPS lookup from the Worker?) and the job that sends queued deliveries.

## 5. Template libraries cannot reach GitHub (live check 12.2)
Settings > Template libraries (`/admin/settings/template-libraries`) shows "Could not reach GitHub. Try again." for "Engage templates" (`github.com/asticore/engage-templates`). Reference sources shows "GitHub could not be reached" for Shine and Spark and uses fallback text. Check whether the repository is private (needs a token) or the Worker fetch is blocked, then fix or document.

## 6. Blog post: publish error and trash (found during live check 12)
- Publishing a new blog post with no body fails with "content: This field is required" even though the editor does not mark the field as required. Decide: pre-fill or mark required.
- "Move to trash" on a draft blog post did nothing (3 tries, confirm accepted, post still listed). Pages trash works. Look at the posts bulk or row delete action.

## 7. Settings search "cookie banner" lands on the wrong page (live check 24.1)
Searching "cookie banner" in Settings > All settings lists 7 hits. The General hit opens `/admin/settings/site#integrations`, where there is no "Banner title". The banner fields live on the Cookie consent page. Fix the search target or the section anchor.

## 8. `/fr/` page has no translated content (live check 15.1)
`/fr/` has lang=fr and canonical `/fr` but an English title, an empty h1 and hreflang lists only en-AU and x-default. Decide whether a language with no translated page should serve, list an alternate or redirect to the default.

## 9. `/api/health` returns 404 on production (live check 33.1)
The check expects 200 after the Next 16 deploy. Confirm whether the route exists in the build; if not, add it or drop it from the check.

## 10. Media page lacks tree and advanced search (live checks 14.52 and 14.60)
On gracengatsby `/admin/content/media` with Asset manager and Media tags on there is no folder tree, no "All files" or "New folder", and no "Advanced search" link (only Create new, Search, Filter, Columns). Check whether the deployed build is behind the docs, or whether these show only when a folder exists or a different setting is on.

## 11. Bookings absent on the deployed site (live checks 14.26 to 14.34)
`/book/haircut` and `/admin/settings/bookings` return Not found, while the booking tables exist in D1. Check whether the booking feature is switched off by default in Settings > Features (then the checks only need it switched on) or not deployed.

## 12. Admin tag delete uses a browser confirm
Deleting a media tag at `/admin/media-tags` raises a browser confirm dialog that automation cannot answer. Consider the in-page confirm used elsewhere ("Remove this address?" pattern) so it can be tested.

## 13. Add-tag form has no visible labels (`/admin/media-tags`)
The "Inside" select and Name field are stacked without visible labels.

## 14. Admin user edit has no "Last sign-in" card (live check 14.105)
`/admin/other/users/1` shows no "Last sign-in" card and no "No sign-in recorded" text, although `eg_users.last_login_method` and `last_login_at` are filled. Check the card exists in this build.

## 15. Affiliate UTM columns stay empty (live check 14.136)
A visit to `/?ref=<code>&utm_source=x&utm_medium=y` is logged under Recent visits but the UTM columns are empty and cookie `eg_ref_utm` reads "||". Check if the UTM capture needs a consent category, or is broken.

## 16. Shop address change leaves `/shop` itself at 200 (live check 14.169)
With the shop address set to "store", `/shop/<slug>` redirects to `/store/<slug>` but the `/shop` index still returns 200. Check if intended.

## 17. Confirm dialogs and prompts that block automation
Deleting an affiliate, a media tag or a product, and creating a taskboard ("New board") use native browser confirm or prompt dialogs. The test agents could not answer them. Use the in-page confirm.

## 18. Booking admin lives at `/admin/bookings`
Correction to item 11: `/admin/settings/bookings` does not exist; the Bookings admin is at `/admin/bookings`, and `/book/haircut` is Not found only because no booking type exists yet. Booking and other features were already on (only Real-time co-editing was off; it is now on).
