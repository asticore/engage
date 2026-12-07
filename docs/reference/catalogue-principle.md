#### Reference: Catalogue principle (decided 18 Oct)
One HTML primitive = one element. Variations are options on a base element, Design effects, section display modes, or templates built from base elements. Add a new widget only when it needs new markup, behaviour or data. Legacy types (accordion, tabs, flip-box, spacer, back-to-top and similar) are hidden but still render saved pages.

Skipped by default: PayPal/Stripe buttons, WebGL.

- Server-only elements (read data) use the SITE_ELEMENT_TYPES path (`wave38Defs.ts`, `SiteElement` in Wave38Elements.tsx), never `ELEMENT_COMPONENTS`. `loop` uses this.
- Published pages are edge cached and identical for all visitors: per-visitor logic (login, roles, query rules, consent) runs in the browser.
- Naming: nothing authored uses the old engine vendor name; engine only via `src/engine/`; export format `engage-template`. Migrations are additive and idempotent. Server components never call functions exported from 'use client' files.

