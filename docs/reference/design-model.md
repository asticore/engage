#### Reference: Design model: stored values inventory (31 Oct 2026)
Status: steps 1 to 3 merged (#165, #166, #168). Step 4 data side merged (#177). Step 4c (typed emitter removal) merged as PR #183.

Reads go through readFlatDesign and upgradeDesign (src/lib/design). Writes go through toStoredDesign (src/lib/design/storeDesign.ts) and the write hooks listed here. Migration: `20270126_100000_design_grouped` (src/migrations/20270126_100000_design_grouped.ts, registered last), helper src/lib/design/storedGrouped.ts.

Where designs are stored:
- Block `design` column (JSON text) on every block table: pages, posts, products, page_templates, site_templates, reusable_sections, blog_settings, faq_settings, shop_settings, lessons, and their `_v` version twins. Block types that carry it (src/blocks/styleField.ts): section, element, loop, hero, faq, table_of_contents, event_grid, gallery, cta_banner, rich_text, image_text, product_grid, reusable_section, form. The migration finds these tables by their `design` column, so a new block table is covered without a list.
- Section `columns` JSON on every `*_blocks_section` table (and `_v`): each column has `design`, each nested block has `design`, sections nest.
- Forms: eg_forms.layout and eg_forms.published_layout (JSON, same column tree as sections).
- Not BlockStyle, not migrated: email designs (`*Design` JSON on the email-templates global, EmailBlock model in src/features/email/design); theme tokens (theming global, src/features/themeStyles); site fonts (site settings customFonts).
- Inputs that never store a design themselves: starters (src/features/siteTemplates/starters.ts), style presets and element defs in code, the legacy converter, the clipboard, template libraries and repos (fetched from GitHub), and the AI builder. Their output is stored through normal writes, so the write hooks group it on save; readers accept flat values too.

Write hooks (run on every save through the CMS): blockStyleField (src/blocks/styleField.ts), section `columns` (src/blocks/Section.ts), eg_forms layout and publishedLayout (src/features/forms/collections/Forms.ts). Each converts only v1 flat values that carry a grouped key (groupStoredV1Design); typed values and flat values with no grouped key are stored as they are.

Migration rules: v1 flat (no schemaVersion, or 1) with at least one grouped key becomes {schemaVersion: 2, groups} via upgradeV1; the migration refuses any row whose flat read-back changes; schemaVersion 2 values are never rewritten; a second run changes nothing (tests/int/design-grouped-migration.int.spec.ts).

Typed v2 (schemaVersion 2, no groups): no code path in src writes it (git history: only src/lib/design and tests mention it). The migration leaves any such value untouched, so it still renders through the typed emitter. Not checked against production D1 (no database access from the repo). Check before removing the typed path: count rows in the design tables and eg_forms where the JSON has "schemaVersion":2 and no "groups".

Step 4 (c), typed emitter: DONE (PR #183, branch feat/design-remove-typed-emitter). Production D1 had zero typed-v2 rows (schemaVersion 2, no groups). Removed the css*.ts, cascade.ts, customCss.ts and sanitize.ts modules and the design-v2-* int specs; withElementDesign and the design/scopeId arguments of renderElement are gone. A stray typed value reads as {} (readFlatDesign, asBlockStyle).

Step-3 rows with the applied dot and per-setting Reset (PR, 31 Oct): toggles (text transform, font style, decoration), ranges (background effect intensity, particles count, parallax strength, glass blur, divider speed, typography ranges), every FX slider (FxRange), selects for slideshow transition, background effect, particles, parallax direction, position, blend mode, mask, blob speed, reveal, hover effect, pointer effect, Ken Burns, animated border, and the custom rows (text, image, video loop, custom CSS, visibility sign-in). Left without a dot on purpose: the "Link all sides" checkbox (a UI helper, not a stored setting).

Column write path: section layout fields and the navigator hide toggle now store grouped values (FieldPanel, NavigatorPanel). ColumnPanel already did (9e8aa8c).

