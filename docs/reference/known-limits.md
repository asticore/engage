# Known limits

Moved out of `remaining-work.md` (Open now) on 7 Dec 2026, unchanged.

- Known limits (what is left after the 1 Nov sweep: each is either "Permanent" with the reason, or waits on a live check in Live checks; everything fixable was fixed or moved into closed tasks):
  - Ads: Permanent: AdSense auto ads cannot be unloaded on client navigation (Google tag, vendor); Prebid price floors need the Price Floors module (Prebid vendor setup).
  - Media: Permanent: old binary .xls is not read (save as .xlsx or .ods); Permanent: re-optimising a picture keeps its file name because pages link to it (uploads take the right extension); Permanent: Cloudflare Stream makes MP4 only and Cloudflare Images cannot write JPEG XL, so a WebM or JPEG XL choice keeps the file as it is, and a video link is a URL with nothing to convert; Permanent: the Worker reads each request into memory once, so the 100 MB cap is the ceiling (larger files are written to R2 in parts).
  - Shop: Permanent: customer bulk actions and custom order statuses are not built (decided in closed Task 8: personal data, privacy request flow).
  - Import and export: Permanent: imported admin users become editors unless 'Allow admin accounts' is ticked (a deliberate security choice); Permanent: font files are not in the export, so a font whose files are not on this site is left out with a warning; Permanent: shop customers are exported for records and an import does not recreate them (personal data).
  - Email: Permanent: a complaint or bounce suppresses bulk mail only, so order and sign-in mail still go out (deliberate); Cloudflare Email has no bounce feed (vendor).
  - SEO: Permanent: a YouTube playlist link has no single video to describe.
  - Consent and tracking: Permanent: a tag with no consent signal or API here (GA4 or GTM with Consent Mode off, TikTok, custom code) is stopped only by a reload; these cannot be unloaded.
  - Admin: Permanent: Workers do not share memory, so the server header, blocked-path and llms.txt rules are held per isolate for up to 60 seconds; a save clears the saving isolate at once. Permanent: check-in keeps its own guard (events update and Event RSVPs read), so a volunteer on the door sees the guest list without View guest details.
  - Webhooks: Permanent: Workers cannot pin a fetch to the address the DNS check resolved, so a host name that changes its answer between the check and the connect is not caught; the check refuses private answers and narrows the window (the reason is in the header of src/features/webhooks/outbound.ts). Permanent: a redacted delivery cannot be replayed, by design.
  - Multi-domain: Permanent: the ecommerce plugin's own Products config is vendor code outside this repo, so it lacks the "Available on domains" field and slug check; the repo's shadow config (src/features/ecommerce/collections/Products.ts) has both.
  - Types: Permanent: 9 `any` and 15 eslint-disable remain (react-hooks fetch-on-mount and localStorage sync whose tests count the first request); the ratchet in tests/int/type-ratchet-baseline.json holds the line.
  - Visual editor limits are in its reference section below.
