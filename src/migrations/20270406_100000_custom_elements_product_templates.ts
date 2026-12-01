import { MigrateUpArgs, MigrateDownArgs, sql } from '@/engine/db'

// Custom elements (Settings > Custom elements: HTML, CSS and JavaScript an administrator builds, run in a sandboxed
// frame) and product templates (a page layout and CSS that replace the product page body for one product, category or
// tag). Both are read and written with raw SQL (src/features/customElements/store.ts, productTemplates/store.ts), so they
// are not in the drizzle schema. Idempotent: CREATE ... IF NOT EXISTS.

const TABLES = [
  'CREATE TABLE IF NOT EXISTS `eg_custom_elements` (`id` text PRIMARY KEY NOT NULL, `name` text NOT NULL, `html` text, `css` text, `js` text, `props_json` text, `icon` text, `created_by` text, `updated_at` text)',
  'CREATE TABLE IF NOT EXISTS `eg_product_templates` (`id` text PRIMARY KEY NOT NULL, `name` text NOT NULL, `condition_json` text, `page_id` integer, `css` text, `sort` integer DEFAULT 0, `enabled` integer DEFAULT 1, `updated_at` text)',
]

export async function up({ db, engine }: MigrateUpArgs): Promise<void> {
  for (const statement of TABLES) await db.run(sql.raw(statement))
  engine.logger.info('[migrate] eg_custom_elements and eg_product_templates are present.')
}

export async function down({ engine }: MigrateDownArgs): Promise<void> {
  engine.logger.info('[migrate] Down is a no-op - eg_custom_elements and eg_product_templates are left in place.')
}
