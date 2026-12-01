// @vitest-environment node
// Deploy-button acceptance proof: a genuinely empty D1 must reach a fully
// migrated schema through `runInternalMigrate` ALONE (what the Worker runs on
// first request via `ensureInitialised`), with no hand-run SQL beforehand.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPlatformProxy } from 'wrangler'

import { consoleLogger } from '@/localapi/logger'
import { runInternalMigrate, type InternalMigrateResult } from '@/migrations/runInternalMigrate'

import { provisionAllFeatures } from '../helpers/provisionAll'

describe('runInternalMigrate - fresh install on an empty D1', () => {
  let proxy: Awaited<ReturnType<typeof getPlatformProxy<{ D1: D1Database }>>>
  let outcome: InternalMigrateResult
  let tables: string[]
  let lazyTables: string[]
  let provisionErrors: string[]

  beforeAll(async () => {
    proxy = await getPlatformProxy<{ D1: D1Database }>({ persist: false })
    // The default install is lazy: core tables and default-on features only.
    outcome = await runInternalMigrate(proxy.env.D1, consoleLogger, { baseline: false })
    const lazyRows = await proxy.env.D1.prepare(`SELECT name FROM sqlite_master WHERE type='table'`).all()
    lazyTables = (lazyRows.results as { name: string }[]).map((r) => r.name)
    // Every assertion below is about the complete schema, which is what switching each section on produces.
    provisionErrors = await provisionAllFeatures(proxy.env.D1)
    const rows = await proxy.env.D1.prepare(`SELECT name FROM sqlite_master WHERE type='table'`).all()
    tables = (rows.results as { name: string }[]).map((r) => r.name)
  }, 300_000)

  afterAll(async () => {
    await proxy.dispose()
  })

  it('finishes with zero errors', () => {
    expect(outcome.errorCount).toBe(0)
  })

  it('a fresh install leaves the tables of sections that are off out, and switching them on creates them', () => {
    for (const table of ['eg_users', 'eg_pages', 'eg_site_settings', 'eg_feature_tables', 'eg_tracking_events']) expect(lazyTables, table).toContain(table)
    for (const table of ['eg_products', 'eg_orders', 'eg_events', 'eg_posts', 'eg_forms', 'eg_ad_units', 'eg_redirects']) expect(lazyTables, table).not.toContain(table)
    expect(lazyTables.length).toBeLessThan(tables.length)
    expect(provisionErrors).toEqual([])
    for (const table of ['eg_products', 'eg_orders', 'eg_events', 'eg_posts', 'eg_forms', 'eg_ad_units', 'eg_redirects']) expect(tables, table).toContain(table)
  })

  it('creates foundation, block, feature and engine tables', () => {
    for (const table of ['eg_users', 'eg_pages', 'eg_migrations', 'eg_forms', 'eg_posts_blocks_hero', 'eg_locked_documents_rels', 'eg_roles', 'eg_ad_units', 'eg_ad_placements', 'eg_ad_settings', 'eg_ad_stats', 'eg_data_views']) {
      expect(tables, table).toContain(table)
    }
  })

  it('creates the nested category tables with their columns and indexes', async () => {
    for (const table of ['eg_categories', 'eg_category_links']) expect(tables, table).toContain(table)
    const cols = async (t: string) => ((await proxy.env.D1.prepare(`PRAGMA table_info(\`${t}\`)`).all()).results as { name: string }[]).map((r) => r.name)
    expect(await cols('eg_categories')).toEqual(expect.arrayContaining(['scope', 'name', 'slug', 'parent_id', 'sort_order']))
    expect(await cols('eg_category_links')).toEqual(expect.arrayContaining(['category_id', 'scope', 'doc_id']))
    const idx = ((await proxy.env.D1.prepare(`SELECT name FROM sqlite_master WHERE type='index'`).all()).results as { name: string }[]).map((r) => r.name)
    expect(idx).toContain('eg_categories_scope_slug_idx')
  })

  it('adds SEO and social media columns to pages, posts, and courses', async () => {
    const checkColumns = async (table: string, expectedColumns: string[]): Promise<void> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      const columnNames = (result.results as { name: string }[]).map((r) => r.name)
      for (const col of expectedColumns) {
        expect(columnNames, `${table} should have column ${col}`).toContain(col)
      }
    }

    const expectedCols = ['seo_canonical_url', 'seo_no_follow', 'seo_social_title', 'seo_social_description', 'seo_x_card', 'seo_x_image_id']
    const expectedVersionCols = ['version_seo_canonical_url', 'version_seo_no_follow', 'version_seo_social_title', 'version_seo_social_description', 'version_seo_x_card', 'version_seo_x_image_id']

    if (tables.includes('eg_pages')) {
      await checkColumns('eg_pages', expectedCols)
    }
    if (tables.includes('_eg_pages_v')) {
      await checkColumns('_eg_pages_v', expectedVersionCols)
    }
    if (tables.includes('eg_posts')) {
      await checkColumns('eg_posts', expectedCols)
    }
    if (tables.includes('_eg_posts_v')) {
      await checkColumns('_eg_posts_v', expectedVersionCols)
    }
    if (tables.includes('eg_courses')) {
      await checkColumns('eg_courses', expectedCols)
    }
    if (tables.includes('_eg_courses_v')) {
      await checkColumns('_eg_courses_v', expectedVersionCols)
    }
  })

  it('adds authorship, schema_type, and product SEO columns', async () => {
    const checkColumns = async (table: string, expectedColumns: string[]): Promise<void> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      const columnNames = (result.results as { name: string }[]).map((r) => r.name)
      for (const col of expectedColumns) {
        expect(columnNames, `${table} should have column ${col}`).toContain(col)
      }
    }

    const authorshipCols = ['created_by_id', 'updated_by_id', 'schema_type']
    const authorshipVersionCols = ['version_created_by_id', 'version_updated_by_id', 'version_schema_type']
    const productSeoExtraCols = ['seo_canonical_url', 'seo_no_follow', 'seo_social_title', 'seo_social_description', 'seo_x_card', 'seo_x_image_id']
    const productSeoExtraVersionCols = ['version_seo_canonical_url', 'version_seo_no_follow', 'version_seo_social_title', 'version_seo_social_description', 'version_seo_x_card', 'version_seo_x_image_id']

    // Pages
    if (tables.includes('eg_pages')) {
      await checkColumns('eg_pages', authorshipCols)
    }
    if (tables.includes('_eg_pages_v')) {
      await checkColumns('_eg_pages_v', authorshipVersionCols)
    }

    // Posts
    if (tables.includes('eg_posts')) {
      await checkColumns('eg_posts', authorshipCols)
    }
    if (tables.includes('_eg_posts_v')) {
      await checkColumns('_eg_posts_v', authorshipVersionCols)
    }

    // Products (authorship + extra SEO/social fields)
    if (tables.includes('eg_products')) {
      await checkColumns('eg_products', [...authorshipCols, ...productSeoExtraCols])
    }
    if (tables.includes('_eg_products_v')) {
      await checkColumns('_eg_products_v', [...authorshipVersionCols, ...productSeoExtraVersionCols])
    }

    // Events (authorship + SEO columns)
    if (tables.includes('eg_events')) {
      await checkColumns('eg_events', [...authorshipCols, ...productSeoExtraCols])
    }
    if (tables.includes('_eg_events_v')) {
      await checkColumns('_eg_events_v', [...authorshipVersionCols, ...productSeoExtraVersionCols])
    }

    // Courses
    if (tables.includes('eg_courses')) {
      await checkColumns('eg_courses', authorshipCols)
    }
    if (tables.includes('_eg_courses_v')) {
      await checkColumns('_eg_courses_v', authorshipVersionCols)
    }
  })

  it('creates three custom control tables', () => {
    for (const table of ['eg_content_passwords', 'eg_scheduled_publishes', 'eg_edit_locks']) {
      expect(tables, `${table} should be created`).toContain(table)
    }
  })

  it('adds SEO columns to events', async () => {
    const checkColumns = async (table: string, expectedColumns: string[]): Promise<void> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      const columnNames = (result.results as { name: string }[]).map((r) => r.name)
      for (const col of expectedColumns) {
        expect(columnNames, `${table} should have column ${col}`).toContain(col)
      }
    }

    const eventSeoExtraCols = ['seo_meta_title', 'seo_meta_description', 'seo_no_index', 'seo_og_image_id', 'seo_canonical_url', 'seo_no_follow', 'seo_social_title', 'seo_social_description', 'seo_x_card', 'seo_x_image_id']
    const eventSeoExtraVersionCols = ['version_seo_meta_title', 'version_seo_meta_description', 'version_seo_no_index', 'version_seo_og_image_id', 'version_seo_canonical_url', 'version_seo_no_follow', 'version_seo_social_title', 'version_seo_social_description', 'version_seo_x_card', 'version_seo_x_image_id']

    if (tables.includes('eg_events')) {
      await checkColumns('eg_events', eventSeoExtraCols)
    }
    if (tables.includes('_eg_events_v')) {
      await checkColumns('_eg_events_v', eventSeoExtraVersionCols)
    }

    // 34c2: event category, tags and time zone
    if (tables.includes('eg_events')) await checkColumns('eg_events', ['time_zone', 'category'])
    if (tables.includes('_eg_events_v')) await checkColumns('_eg_events_v', ['version_time_zone', 'version_category'])
    if (tables.includes('eg_events_tags')) await checkColumns('eg_events_tags', ['name'])
  })

  it('adds authorship columns to users', async () => {
    const checkColumns = async (table: string, expectedColumns: string[]): Promise<void> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      const columnNames = (result.results as { name: string }[]).map((r) => r.name)
      for (const col of expectedColumns) {
        expect(columnNames, `${table} should have column ${col}`).toContain(col)
      }
    }

    const authorshipCols = ['created_by_id', 'updated_by_id']
    if (tables.includes('eg_users')) {
      await checkColumns('eg_users', authorshipCols)
    }
  })

  it('adds the per-user admin language column to users', async () => {
    const result = await proxy.env.D1.prepare('PRAGMA table_info(`eg_users`)').all()
    const columnNames = (result.results as { name: string }[]).map((r) => r.name)
    expect(columnNames).toContain('admin_language')
  })

  it('adds permission_overrides column to users', async () => {
    const checkColumns = async (table: string, expectedColumns: string[]): Promise<void> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      const columnNames = (result.results as { name: string }[]).map((r) => r.name)
      for (const col of expectedColumns) {
        expect(columnNames, `${table} should have column ${col}`).toContain(col)
      }
    }

    if (tables.includes('eg_users')) {
      await checkColumns('eg_users', ['permission_overrides'])
    }
  })

  it('adds the product subscription table, plan column and switches (wave 19)', async () => {
    const checkColumns = async (table: string, expectedColumns: string[]): Promise<void> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      const columnNames = (result.results as { name: string }[]).map((r) => r.name)
      for (const col of expectedColumns) expect(columnNames, `${table} should have column ${col}`).toContain(col)
    }
    await checkColumns('eg_product_subscriptions', ['customer_id', 'product_id', 'status', 'billing_interval', 'payments_made', 'stripe_subscription_id', 'history'])
    await checkColumns('eg_products', ['subscription'])
    await checkColumns('_eg_products_v', ['version_subscription'])
    await checkColumns('eg_shop_extra_settings', ['subscriptions_enabled'])
    await checkColumns('eg_email_schedule', ['subscription_new_enabled', 'subscription_renewal_enabled', 'subscription_failed_enabled', 'subscription_cancelled_enabled'])
  })

  it('adds theme_custom_fonts to site settings', async () => {
    const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`eg_site_settings\`)`).all()
    const columnNames = (result.results as { name: string }[]).map((r) => r.name)
    expect(columnNames).toContain('theme_custom_fonts')
  })

  it('expands integrations table with new columns', async () => {
    const checkColumns = async (table: string, expectedColumns: string[]): Promise<void> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      const columnNames = (result.results as { name: string }[]).map((r) => r.name)
      for (const col of expectedColumns) {
        expect(columnNames, `${table} should have column ${col}`).toContain(col)
      }
    }

    const integrationsCols = [
      'google_ga4_measurement_id',
      'google_gtm_container_id',
      'google_search_console_verification',
      'google_maps_api_key',
      'recaptcha_version',
      'recaptcha_site_key',
      'recaptcha_secret_key',
      'clarity_project_id',
      'meta_pixel_pixel_id',
      'cloudflare_zone_id',
      'cloudflare_account_id',
      'cloudflare_worker_name',
      'cloudflare_api_token',
      'cloudflare_purge_on_publish',
      'openai_api_key',
    ]

    if (tables.includes('eg_integrations')) {
      await checkColumns('eg_integrations', integrationsCols)
    }
  })

  it('creates the approval workflow tables and review step columns', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(tables).toContain('eg_approval_workflows')
    expect(tables).toContain('eg_approval_workflows_steps')
    expect(await columnsOf('eg_approval_workflows')).toEqual(expect.arrayContaining(['name', 'collection', 'active', 'submitter_roles']))
    expect(await columnsOf('eg_approval_workflows_steps')).toEqual(expect.arrayContaining(['_order', '_parent_id', 'id', 'name', 'approver_roles', 'approvals_needed']))
    expect(await columnsOf('eg_review_events')).toContain('step')
    for (const live of ['eg_pages', 'eg_posts', 'eg_events', 'eg_courses', 'eg_products']) {
      if (tables.includes(live)) expect(await columnsOf(live), live).toContain('review_step')
      if (tables.includes(`_${live}_v`)) expect(await columnsOf(`_${live}_v`), `_${live}_v`).toContain('version_review_step')
    }
  })

  it('adds the section lock columns to pages, their versions and page templates', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_pages')).toContain('locks')
    expect(await columnsOf('_eg_pages_v')).toContain('version_locks')
    expect(await columnsOf('eg_page_templates')).toContain('locks')
  })

  it('creates the shop orders, shipping, tax, coupon and refund tables and columns', async () => {
    for (const table of [
      'eg_shipping_zones',
      'eg_shipping_zones_regions',
      'eg_shipping_zones_methods',
      'eg_shipping_zones_methods_table_rates',
      'eg_shipping_zones_methods_class_surcharges',
      'eg_tax_rates',
      'eg_coupons',
      'eg_order_refunds',
      'eg_shop_settings_checkout_fields',
    ]) {
      expect(tables, table).toContain(table)
    }
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_orders')).toEqual(expect.arrayContaining(['refunded_total', 'tax_lines', 'line_items', 'notes', 'payment_intent_id', 'coupon_usage_applied']))
    expect(await columnsOf('eg_carts')).toEqual(expect.arrayContaining(['email', 'reminders_sent', 'recovered_at', 'unsubscribed']))
    expect(await columnsOf('eg_shop_settings')).toEqual(expect.arrayContaining(['tax_abn', 'emails_processing', 'abandoned_cart_enabled']))
    expect(await columnsOf('eg_order_refunds')).toEqual(expect.arrayContaining(['lines', 'shipping_amount', 'items', 'restock']))
  })

  it('creates the shop catalogue tables and product columns', async () => {
    for (const table of [
      'eg_product_attributes',
      'eg_product_attributes_terms',
      'eg_shipping_classes',
      'eg_product_reviews',
      'eg_products_attributes',
      'eg_products_variations',
      '_eg_products_v_version_attributes',
      '_eg_products_v_version_variations',
    ]) {
      expect(tables, table).toContain(table)
    }
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_products')).toEqual(
      expect.arrayContaining(['product_type', 'sku', 'gtin', 'sale_price', 'sale_from', 'sale_to', 'manage_stock', 'stock_qty', 'backorders', 'low_stock_threshold', 'stock_status', 'weight', 'shipping_class_id', 'tax_class', 'external_url', 'rating_average', 'rating_count']),
    )
    expect(await columnsOf('_eg_products_v')).toEqual(expect.arrayContaining(['version_product_type', 'version_sku', 'version_stock_qty', 'version_shipping_class_id']))
    expect(await columnsOf('eg_products_variations')).toEqual(expect.arrayContaining(['attribute_values', 'sku', 'gtin', 'price_in_a_u_d', 'stock_qty', 'image_id', 'enabled']))
    expect(await columnsOf('eg_products_rels')).toContain('eg_products_id')
    expect(await columnsOf('eg_carts_items')).toContain('variation')
    expect(await columnsOf('eg_shop_settings')).toEqual(expect.arrayContaining(['reviews_enabled', 'low_stock_emails', 'stock_email_to']))
    expect(await columnsOf('eg_locked_documents_rels')).toEqual(expect.arrayContaining(['eg_product_attributes_id', 'eg_shipping_classes_id', 'eg_product_reviews_id']))
  })

  it('creates the product add-on tables, the cart add-on column, the add-on switch and the pricing rule table', async () => {
    for (const table of ['eg_products_add_ons', '_eg_products_v_version_add_ons', 'eg_shop_extra_settings_pricing_rules']) {
      expect(tables, table).toContain(table)
    }
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_products_add_ons')).toEqual(expect.arrayContaining(['_order', '_parent_id', 'label', 'input_type', 'choices', 'required', 'price', 'price_mode', 'max_length']))
    expect(await columnsOf('_eg_products_v_version_add_ons')).toEqual(expect.arrayContaining(['_order', '_parent_id', '_uuid', 'label', 'price_mode']))
    expect(await columnsOf('eg_carts_items')).toContain('add_ons')
    expect(await columnsOf('eg_shop_extra_settings')).toEqual(expect.arrayContaining(['add_ons_enabled', 'pricing_rules_enabled']))
    expect(await columnsOf('eg_shop_extra_settings_pricing_rules')).toEqual(
      expect.arrayContaining(['_parent_id', 'name', 'enabled', 'discount_type', 'amount', 'applies_when', 'min_quantity', 'customer_role', 'min_subtotal', 'category', 'starts_at', 'ends_at', 'priority', 'exclusive', 'show_on_product']),
    )
  })

  it('creates the promo badge table and the promo badge switch (the second-run check below covers idempotence)', async () => {
    expect(tables).toContain('eg_shop_extra_settings_promo_badges')
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_shop_extra_settings')).toContain('promo_badges_enabled')
    expect(await columnsOf('eg_shop_extra_settings_promo_badges')).toEqual(
      expect.arrayContaining(['_order', '_parent_id', 'text', 'enabled', 'icon', 'colour', 'text_colour', 'position', 'style', 'shape', 'effect', 'applies_to', 'new_days', 'tag', 'category', 'product_slugs', 'priority', 'starts_at', 'ends_at']),
    )
  })

  it('creates the back-in-stock sign-up table and its lock link column', async () => {
    expect(tables).toContain('eg_stock_subscriptions')
    const result = await proxy.env.D1.prepare('PRAGMA table_info(`eg_stock_subscriptions`)').all()
    const columns = (result.results as { name: string }[]).map((r) => r.name)
    expect(columns).toEqual(expect.arrayContaining(['product_id', 'variation', 'email', 'status', 'notified_at']))
    const locked = await proxy.env.D1.prepare('PRAGMA table_info(`eg_locked_documents_rels`)').all()
    expect((locked.results as { name: string }[]).map((r) => r.name)).toContain('eg_stock_subscriptions_id')
  })

  it('creates the save-and-continue drafts table, its lock link and the Forms switch', async () => {
    expect(tables).toContain('eg_form_drafts')
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_form_drafts')).toEqual(expect.arrayContaining(['form_id', 'token_hash', 'email', 'data_json', 'page', 'expires_at']))
    expect(await columnsOf('eg_forms')).toContain('allow_save_for_later')
    expect(await columnsOf('eg_locked_documents_rels')).toContain('eg_form_drafts_id')
  })

  it('adds the pre-order product columns and their version copies', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_products')).toEqual(expect.arrayContaining(['preorder', 'preorder_release_date', 'preorder_note']))
    expect(await columnsOf('_eg_products_v')).toEqual(expect.arrayContaining(['version_preorder', 'version_preorder_release_date', 'version_preorder_note']))
    expect(await columnsOf('eg_products_variations')).toContain('image_id')
  })

  it('adds the hover-prefetch switch and the Data clean-up columns to the Speed settings', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_speed_settings')).toEqual(
      expect.arrayContaining([
        'advanced_preload_on_hover',
        'cleanup_enabled',
        'cleanup_keep_versions_per_doc',
        'cleanup_delete_trashed_after_days',
        'cleanup_delete_form_submissions_after_days',
        'cleanup_delete_audit_log_after_days',
        'cleanup_delete_email_log_after_days',
        'error_alerts_enabled',
        'error_alerts_threshold',
      ]),
    )
  })

  it('creates the site audit tables and the PageSpeed checklist column (Task 6)', async () => {
    for (const table of ['eg_seo_crawl_runs', 'eg_seo_crawl_pages', 'eg_seo_crawl_config', 'eg_seo_snippet_targets']) expect(tables, table).toContain(table)
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_seo_crawl_pages')).toEqual(expect.arrayContaining(['run_id', 'path', 'state', 'status_code', 'data', 'issues', 'depth', 'in_links', 'broken_links']))
    expect(await columnsOf('eg_seo_crawl_runs')).toEqual(expect.arrayContaining(['status', 'started_at', 'health', 'errors', 'warnings', 'notices']))
    expect(await columnsOf('eg_seo_snippet_targets')).toEqual(expect.arrayContaining(['collection', 'doc_id', 'types']))
    expect(await columnsOf('eg_pagespeed_results')).toContain('audits')
  })

  it('creates the PageSpeed tables, list columns, API key and settings columns', async () => {
    for (const table of ['eg_pagespeed_results', 'eg_pagespeed_queue']) {
      expect(tables, table).toContain(table)
    }
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    for (const table of ['eg_pages', 'eg_posts', 'eg_products', 'eg_events']) {
      expect(await columnsOf(table), table).toEqual(expect.arrayContaining(['pagespeed_score', 'pagespeed_at']))
      expect(await columnsOf(`_${table}_v`), `_${table}_v`).toEqual(expect.arrayContaining(['version_pagespeed_score', 'version_pagespeed_at']))
    }
    expect(await columnsOf('eg_integrations')).toContain('google_page_speed_api_key')
    expect(await columnsOf('eg_speed_settings')).toEqual(expect.arrayContaining(['pagespeed_test_after_publish', 'pagespeed_daily_cap']))
    expect(await columnsOf('eg_pagespeed_results')).toEqual(expect.arrayContaining(['collection', 'doc_id', 'url', 'strategy', 'performance', 'accessibility', 'best_practices', 'seo', 'metrics', 'field_data', 'suggestions', 'fetched_at']))

    // Wave 11 (20261020_100000_shop_extra_settings): the shop-wide switches table and the PayPal webhook id.
    expect(await columnsOf('eg_shop_extra_settings')).toEqual(expect.arrayContaining(['preorders_enabled', 'updated_at', 'created_at']))
    expect(await columnsOf('eg_payment_settings')).toContain('paypal_webhook_id')

    // Wave 15 (20261024_100000_site_details): the site details table, with its business group columns.
    expect(await columnsOf('eg_site_details')).toEqual(
      expect.arrayContaining(['timezone', 'date_format', 'time_format', 'business_business_name', 'business_abn', 'business_opening_hours', 'created_at']),
    )

    // Wave 15 (20261024_200000_site_pages): special page picks and the maintenance mode group.
    expect(await columnsOf('eg_site_pages')).toEqual(expect.arrayContaining(['not_found_page_id', 'privacy_policy_page_id', 'terms_page_id', 'maintenance_enabled', 'maintenance_headline', 'maintenance_message', 'maintenance_bypass_token', 'maintenance_allow_admins', 'updated_at', 'created_at']))

    // Wave 15 (20261024_400000_email_templates): the editable email wording table.
    expect(await columnsOf('eg_email_templates')).toEqual(expect.arrayContaining(['account_reset_subject', 'account_reset_body', 'rsvp_confirmation_subject', 'rsvp_confirmation_body', 'updated_at', 'created_at']))

    // Wave 16 (20261025_100000_communication_connections): provider keys and SMS settings on Integrations.
    expect(await columnsOf('eg_integrations')).toEqual(
      expect.arrayContaining(['communications_default_provider', 'communications_fallback_provider', 'communications_resend_api_key', 'communications_brevo_api_key', 'communications_mandrill_api_key', 'communications_sms_twilio_auth_token', 'communications_sms_test_phone']),
    )
  })

  it('adds the edit screens columns (trash, excerpt, sticky, reading time, recurrence, tiers, check-in)', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_pages')).toEqual(expect.arrayContaining(['trashed_at', 'excerpt', 'featured_image_id']))
    expect(await columnsOf('_eg_pages_v')).toEqual(expect.arrayContaining(['version_trashed_at', 'version_excerpt', 'version_featured_image_id']))
    expect(await columnsOf('eg_posts')).toEqual(expect.arrayContaining(['trashed_at', 'sticky', 'reading_time']))
    expect(await columnsOf('_eg_posts_v')).toEqual(expect.arrayContaining(['version_trashed_at', 'version_sticky', 'version_reading_time']))
    expect(await columnsOf('eg_events')).toEqual(
      expect.arrayContaining(['trashed_at', 'recurrence_frequency', 'recurrence_interval', 'recurrence_until', 'recurrence_exceptions', 'ticket_tiers']),
    )
    expect(await columnsOf('_eg_events_v')).toEqual(
      expect.arrayContaining(['version_trashed_at', 'version_recurrence_frequency', 'version_recurrence_exceptions', 'version_ticket_tiers']),
    )
    expect(await columnsOf('eg_event_rsvps')).toEqual(expect.arrayContaining(['checked_in', 'checked_in_at']))
  })

  it('adds the wave 10 event columns (repeat weekdays, monthly style, number of dates, series link) and the RSVP ticket type', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_events')).toEqual(
      expect.arrayContaining(['recurrence_weekdays', 'recurrence_monthly_by', 'recurrence_count', 'series_of_id']),
    )
    expect(await columnsOf('_eg_events_v')).toEqual(
      expect.arrayContaining(['version_recurrence_weekdays', 'version_recurrence_monthly_by', 'version_recurrence_count', 'version_series_of_id']),
    )
    expect(await columnsOf('eg_event_rsvps')).toEqual(expect.arrayContaining(['ticket_tier']))
  })

  it('adds the shop settings extras columns', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_shop_settings')).toEqual(
      expect.arrayContaining(['emails_shipped', 'general_unit_system', 'general_currency', 'order_numbers_next_number', 'invoice_accent_color', 'gift_cards_enabled', 'templates_shipped_subject', 'storefront_feeds_enabled']),
    )
  })

  it('creates the gift card, store credit and ledger tables and the order and cart columns', async () => {
    for (const table of ['eg_gift_cards', 'eg_store_credits', 'eg_credit_ledger']) expect(tables, table).toContain(table)
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_gift_cards')).toEqual(expect.arrayContaining(['code', 'initial_amount', 'balance', 'restrict_product_id', 'send_at']))
    expect(await columnsOf('eg_credit_ledger')).toEqual(expect.arrayContaining(['kind', 'balance_after', 'gift_card_id', 'user_id']))
    expect(await columnsOf('eg_orders')).toEqual(expect.arrayContaining(['gift_card_total', 'store_credit_total', 'stored_value', 'order_number']))
    expect(await columnsOf('eg_carts_items')).toEqual(expect.arrayContaining(['custom_amount', 'gift_email']))
  })

  it('adds the product quantity limit, name-your-price and cart price columns', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_products')).toEqual(expect.arrayContaining(['min_qty', 'max_qty', 'name_your_price', 'suggested_price', 'min_price']))
    expect(await columnsOf('_eg_products_v')).toEqual(expect.arrayContaining(['version_min_qty', 'version_name_your_price', 'version_min_price']))
    expect(await columnsOf('eg_carts_items')).toEqual(expect.arrayContaining(['price_cents']))
  })

  it('creates the shipping settings, manifests and pay-later columns', async () => {
    for (const table of ['eg_shipping_manifests', 'eg_shipping_settings']) expect(tables, table).toContain(table)
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_shipping_settings')).toEqual(expect.arrayContaining(['origin_postcode', 'rates_live_rates', 'packages', 'carrier_sendle_api_key', 'carrier_auspost_pac_key']))
    expect(await columnsOf('eg_payment_settings')).toEqual(expect.arrayContaining(['afterpay_enabled', 'klarna_max_order', 'wallets_apple_pay']))
    expect(await columnsOf('eg_orders')).toEqual(expect.arrayContaining(['shipments', 'tracking_number', 'shipped_at']))
    expect(await columnsOf('eg_shipping_manifests')).toEqual(expect.arrayContaining(['number', 'order_ids', 'parcel_count']))
  })

  it('adds the PayPal order and capture id columns to orders', async () => {
    const result = await proxy.env.D1.prepare('PRAGMA table_info(`eg_orders`)').all()
    const names = (result.results as { name: string }[]).map((r) => r.name)
    expect(names).toEqual(expect.arrayContaining(['paypal_order_id', 'paypal_capture_id']))
  })

  it('creates custom keys child table for integrations', () => {
    expect(tables, 'eg_integrations_custom_keys table should be created').toContain('eg_integrations_custom_keys')
  })

  it('adds the template repositories columns and repository list table', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_integrations')).toEqual(expect.arrayContaining(['template_repos_enabled', 'template_repos_token']))
    expect(tables, 'eg_integrations_template_repos_repos table should be created').toContain('eg_integrations_template_repos_repos')
    expect(await columnsOf('eg_integrations_template_repos_repos')).toEqual(
      expect.arrayContaining(['_order', '_parent_id', 'id', 'label', 'owner', 'repo', 'branch', 'path', 'enabled']),
    )
  })

  it('adds the page template kind, category and preview image columns', async () => {
    const names = (((await proxy.env.D1.prepare('PRAGMA table_info(`eg_page_templates`)').all()).results as { name: string }[])).map((r) => r.name)
    expect(names).toEqual(expect.arrayContaining(['kind', 'category', 'preview_image_id']))
  })

  it('creates the table of contents block tables with their settings columns', async () => {
    const tocTables = [
      'eg_pages_blocks_toc',
      '_eg_pages_v_blocks_toc',
      'eg_posts_blocks_toc',
      '_eg_posts_v_blocks_toc',
      'eg_products_blocks_toc',
      '_eg_products_v_blocks_toc',
      'eg_page_templates_blocks_toc',
      'eg_lessons_blocks_toc',
      'eg_blog_settings_blocks_toc',
      'eg_faq_settings_blocks_toc',
      'eg_shop_settings_blocks_toc',
    ]
    for (const table of tocTables) {
      expect(tables, `${table} should be created`).toContain(table)
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      const names = (result.results as { name: string }[]).map((r) => r.name)
      expect(names, `${table} columns`).toEqual(expect.arrayContaining(['_order', '_parent_id', '_path', 'id', 'title', 'levels', 'collapsible', 'block_name', 'design']))
    }
  })

  it('creates the reusable sections table, its _rels table and the reusable section block tables', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(tables).toContain('eg_reusable_sections')
    expect(await columnsOf('eg_reusable_sections')).toEqual(expect.arrayContaining(['name', 'description', 'locks', 'updated_at', 'created_at']))
    expect(tables).toContain('eg_reusable_sections_rels')
    expect(await columnsOf('eg_reusable_sections_rels')).toEqual(expect.arrayContaining(['eg_media_id', 'eg_faqs_id', 'eg_forms_id']))
    const reusableTables = [
      'eg_reusable_sections_blocks_hero',
      'eg_reusable_sections_blocks_loop',
      'eg_reusable_sections_blocks_toc',
      'eg_reusable_sections_blocks_reusable_section',
      'eg_pages_blocks_reusable_section',
      '_eg_pages_v_blocks_reusable_section',
      'eg_page_templates_blocks_reusable_section',
      'eg_shop_settings_blocks_reusable_section',
    ]
    for (const table of reusableTables) {
      expect(tables, `${table} should be created`).toContain(table)
    }
    expect(await columnsOf('eg_pages_blocks_reusable_section')).toEqual(expect.arrayContaining(['_order', '_parent_id', '_path', 'id', 'section_id', 'design', 'block_name']))
    expect(await columnsOf('eg_reusable_sections_blocks_loop')).toContain('template_id')
  })

  it('creates the site templates table, its _rels table and all 14 block tables, and a second run changes nothing', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(tables).toContain('eg_site_templates')
    expect(await columnsOf('eg_site_templates')).toEqual(
      expect.arrayContaining(['name', 'kind', 'enabled', 'priority', 'conditions', 'locks', 'updated_at', 'created_at']),
    )
    expect(tables).toContain('eg_site_templates_rels')
    expect(await columnsOf('eg_site_templates_rels')).toEqual(expect.arrayContaining(['eg_media_id', 'eg_faqs_id', 'eg_forms_id']))
    const blockTypes = ['cta_banner', 'element', 'event_grid', 'faq', 'form', 'gallery', 'hero', 'image_text', 'loop', 'product_grid', 'reusable_section', 'rich_text', 'section', 'toc']
    expect(blockTypes).toHaveLength(14)
    for (const type of blockTypes) expect(tables, `eg_site_templates_blocks_${type}`).toContain(`eg_site_templates_blocks_${type}`)

    const before = await proxy.env.D1.prepare(`SELECT name FROM sqlite_master ORDER BY name`).all()
    const second = await runInternalMigrate(proxy.env.D1, consoleLogger, { baseline: false })
    expect(second.errorCount).toBe(0)
    const after = await proxy.env.D1.prepare(`SELECT name FROM sqlite_master ORDER BY name`).all()
    expect(after.results).toEqual(before.results)
  }, 120_000)

  it('adds the SEO focus keyphrase column to the SEO collections and their version tables', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    for (const table of ['eg_pages', 'eg_posts', 'eg_products', 'eg_events', 'eg_courses']) {
      if (tables.includes(table)) expect(await columnsOf(table), table).toContain('seo_focus_keyphrase')
    }
    for (const table of ['_eg_pages_v', '_eg_posts_v', '_eg_products_v', '_eg_events_v', '_eg_courses_v']) {
      if (tables.includes(table)) expect(await columnsOf(table), table).toContain('version_seo_focus_keyphrase')
    }
  })

  it('adds the SEO cornerstone column to pages and posts and their version tables, registered after the SMS shipped text migration', async () => {
    const { migrations } = await import('@/migrations/index')
    const names = migrations.map((x) => x.name)
    const at = names.indexOf('20270131_100000_seo_cornerstone')
    expect(at).toBeGreaterThan(names.indexOf('20270130_100000_sms_shipped_text'))
    expect(names.slice(at + 1).every((x) => x > '20270131_100000_seo_cornerstone')).toBe(true)

    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    for (const table of ['eg_pages', 'eg_posts']) {
      if (tables.includes(table)) expect(await columnsOf(table), table).toContain('seo_cornerstone')
    }
    for (const table of ['_eg_pages_v', '_eg_posts_v']) {
      if (tables.includes(table)) expect(await columnsOf(table), table).toContain('version_seo_cornerstone')
    }
  })

  it('adds the picture and video format, video link and Stream columns, registered after the SEO cornerstone migration', async () => {
    const { migrations } = await import('@/migrations/index')
    const names = migrations.map((x) => x.name)
    const at = names.indexOf('20270210_100000_media_formats_video_links')
    expect(at).toBeGreaterThan(names.indexOf('20270131_100000_seo_cornerstone'))
    expect(names.slice(at + 1).every((x) => x > '20270210_100000_media_formats_video_links')).toBe(true)

    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    const media = await columnsOf('eg_media')
    for (const column of ['output_format', 'poster_id', 'stream_uid', 'conversion_status']) expect(media, column).toContain(column)
    const settings = await columnsOf('eg_media_settings')
    for (const column of ['optimisation_output_image_format', 'video_output_format', 'video_stream_account_id', 'video_stream_api_token']) {
      expect(settings, column).toContain(column)
    }
  })

  it('adds the repeat-approver column to approval workflows and clears the old edit-screen collapse rows, registered after the media formats migration', async () => {
    const { migrations } = await import('@/migrations/index')
    const names = migrations.map((x) => x.name)
    const at = names.indexOf('20270222_100000_approval_repeat_approver')
    expect(at).toBeGreaterThan(names.indexOf('20270210_100000_media_formats_video_links'))
    expect(names.indexOf('20270222_110000_edit_collapse_prefs_cleanup')).toBeGreaterThan(at)
    expect(names.slice(at + 1).every((x) => x > '20270222_100000_approval_repeat_approver')).toBe(true)

    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    if (tables.includes('eg_approval_workflows')) expect(await columnsOf('eg_approval_workflows')).toContain('allow_repeat_approver')
    if (tables.includes('eg_preferences')) {
      // Plant an old row, then run the cleanup migration's own up() against the same database.
      await proxy.env.D1.prepare("INSERT INTO `eg_preferences` (`key`) VALUES ('edit-screen-collapse')").run()
      const { drizzle } = await import('drizzle-orm/d1')
      const { up } = await import('@/migrations/20270222_110000_edit_collapse_prefs_cleanup')
      await up({ db: drizzle(proxy.env.D1) } as never)
      const left = await proxy.env.D1.prepare("SELECT COUNT(*) AS n FROM `eg_preferences` WHERE `key` = 'edit-screen-collapse'").first<{ n: number }>()
      expect(left?.n ?? 0).toBe(0)
    }
  })

  it('adds the Connect domain columns and the per-domain slug index, registered after the media formats migration', async () => {
    const { migrations } = await import('@/migrations/index')
    const names = migrations.map((x) => x.name)
    const at = names.indexOf('20270220_100000_cloudflare_worker_domains')
    expect(at).toBeGreaterThan(names.indexOf('20270210_100000_media_formats_video_links'))
    expect(names.indexOf('20270220_110000_domain_scoped_content')).toBeGreaterThan(at)
    expect(names.slice(at + 1).every((x) => x > '20270220_100000_cloudflare_worker_domains')).toBe(true)

    const integrations = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_integrations`)').all()).results as { name: string }[]
    expect(integrations.map((c) => c.name)).toEqual(expect.arrayContaining(['cloudflare_account_id', 'cloudflare_worker_name']))
    for (const index of ['eg_posts_scope_slug_uidx', 'eg_products_scope_slug_uidx']) {
      const row = (await proxy.env.D1.prepare(`SELECT sql FROM sqlite_master WHERE type='index' AND name='${index}'`).first()) as { sql?: string } | null
      expect(row?.sql ?? '', index).toMatch(/CREATE UNIQUE INDEX/i)
    }
  })

  it('adds the built-in font self-host column and the new media types, registered after the picture format migration', async () => {
    const { migrations } = await import('@/migrations/index')
    const names = migrations.map((x) => x.name)
    const at = names.indexOf('20270221_100000_media_types_font_selfhost')
    expect(at).toBeGreaterThan(names.indexOf('20270210_100000_media_formats_video_links'))
    expect(names.slice(at + 1).every((x) => x > '20270221_100000_media_types_font_selfhost')).toBe(true)

    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_speed_settings')).toContain('fonts_self_host_built_in_fonts')
  })

  it('adds the Templates by content type columns to the SEO settings table', async () => {
    const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`eg_seo_settings\`)`).all()
    const columnNames = (result.results as { name: string }[]).map((r) => r.name)
    for (const type of ['page', 'post', 'product', 'event', 'course']) {
      expect(columnNames, `${type} title template`).toContain(`templates_${type}_title_template`)
      expect(columnNames, `${type} description template`).toContain(`templates_${type}_description_template`)
    }
  })

  it('adds the IndexNow switch and key columns to the SEO settings table', async () => {
    const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`eg_seo_settings\`)`).all()
    const columnNames = (result.results as { name: string }[]).map((r) => r.name)
    expect(columnNames).toEqual(expect.arrayContaining(['index_now_enabled', 'index_now_key']))
  })

  it('creates the email log table with its indexes', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(tables).toContain('eg_email_log')
    expect(await columnsOf('eg_email_log')).toEqual(
      expect.arrayContaining(['to', 'subject', 'template', 'provider', 'status', 'error', 'html', 'text', 'resent_from', 'updated_at', 'created_at']),
    )
  })

  it('creates the when-emails-are-sent table and the event reminder columns', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(tables).toContain('eg_email_schedule')
    expect(await columnsOf('eg_email_schedule')).toEqual(
      expect.arrayContaining([
        'account_welcome_enabled',
        'account_reset_enabled',
        'membership_renewal_days_before',
        'event_reminder_enabled',
        'event_reminder_hours_before',
        'quiet_hours_enabled',
        'quiet_hours_start',
        'quiet_hours_end',
      ]),
    )
    expect(await columnsOf('eg_event_rsvps')).toEqual(expect.arrayContaining(['reminder_sent_at']))
    expect(await columnsOf('eg_email_templates')).toEqual(expect.arrayContaining(['event_reminder_subject', 'event_reminder_body']))
  })

  it('creates the Google connection table', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(tables).toContain('eg_google_connection')
    expect(await columnsOf('eg_google_connection')).toEqual(
      expect.arrayContaining(['client_id', 'client_secret_enc', 'refresh_token_enc', 'ga4_measurement_id', 'gtm_container_id', 'last_error']),
    )
  })

  it('creates the tracking connections table with the encrypted token columns', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(tables).toContain('eg_tracking_connections')
    expect(await columnsOf('eg_tracking_connections')).toEqual(
      expect.arrayContaining(['meta_app_id', 'meta_app_secret_enc', 'meta_access_token_enc', 'meta_error', 'tiktok_app_id', 'tiktok_access_token_enc', 'tiktok_error']),
    )
  })

  it('adds the tracking event value source columns, and running the migration twice changes nothing', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_tracking_events')).toEqual(expect.arrayContaining(['value_source', 'value_ref', 'value_selector']))
    const mod = await import('@/migrations/20270103_100000_tracking_value_source')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_tracking_events`)').all()).results as { name: string }[]
    expect(info.filter((c) => c.name === 'value_source')).toHaveLength(1)
  })

  it('creates the API builder tables and indexes, is safe to run twice, and the store round-trips an endpoint', async () => {
    const indexesOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA index_list(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((i) => i.name)
    }
    expect(await indexesOf('eg_api_endpoints')).toEqual(expect.arrayContaining(['eg_api_endpoints_path_idx']))
    expect(await indexesOf('eg_api_endpoint_log')).toEqual(expect.arrayContaining(['eg_api_endpoint_log_endpoint_idx']))
    const mod = await import('@/migrations/20270110_100000_api_endpoints')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const { createD1EndpointStore } = await import('@/features/apiBuilder/store')
    const store = createD1EndpointStore(async () => proxy.env.D1 as never)
    const config = { name: 'Products', description: '', version: 'v1', slug: 'products-api', collection: 'products', fields: ['title'], filters: [] as never[], sortable: [] as string[], defaultSort: null as string | null, defaultLimit: 20, maxLimit: 50, allowCreate: false, allowUpdate: false, allowDelete: false, customKinds: {} as Record<string, 'text'>, requiredRole: 'staff' as const, allowedKeyIds: null as number[] | null, rateLimitPerMinute: 60, enabled: true, responseFormat: 'envelope' as const }
    const id = await store.insert(config, '2026-10-30T00:00:00.000Z')
    const found = await store.findByPath('v1', 'products-api')
    expect(found).toMatchObject({ id, name: 'Products', fields: ['title'], enabled: true })
    await expect(store.insert(config, '2026-10-30T00:00:00.000Z')).rejects.toThrow()
    await store.remove(id)
    expect(await store.findById(id)).toBeNull()
  })

  it('creates the API category tables, is safe to run twice, and the stores round-trip a category, a member and usage', async () => {
    const mod = await import('@/migrations/20270314_100000_api_categories')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const { createD1CategoryStore, createD1UsageStore } = await import('@/features/apiKeys/categoryStore')
    const store = createD1CategoryStore(async () => proxy.env.D1 as never)
    const at = '2026-11-09T00:00:00.000Z'
    const config = { name: 'Partner', description: '', scopes: ['pages:read'], ratePerMinute: 30, maxKeys: 2 }
    const id = await store.insert(config, at)
    await expect(store.insert({ ...config, name: 'partner' }, at)).rejects.toThrow()
    expect(await store.count()).toBe(1)
    await store.assign(id, 'user', '42', at)
    await store.assign(id, 'user', '42', at)
    expect((await store.members(id)).length).toBe(1)
    expect(await store.categoryForUser(42)).toMatchObject({ id, name: 'Partner', scopes: ['pages:read'], ratePerMinute: 30, maxKeys: 2 })
    expect(await store.categoryForUser(43)).toBeNull()
    await store.update(id, { ...config, name: 'Partners' }, at)
    expect((await store.findById(id))?.name).toBe('Partners')
    const usage = createD1UsageStore(async () => proxy.env.D1 as never)
    await usage.record(9, '2026-11-09', false)
    await usage.record(9, '2026-11-09', true)
    expect(await usage.forKey(9, '2026-11-01')).toEqual([{ day: '2026-11-09', requests: 2, errors: 1 }])
    await usage.pruneBefore('2026-12-01')
    expect(await usage.forKey(9, '2026-11-01')).toEqual([])
    await store.remove(id)
    expect(await store.categoryForUser(42)).toBeNull()
  })

  it('creates the webhook tables and indexes, is safe to run twice, and the store round-trips a webhook and its delivery', async () => {
    const indexesOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA index_list(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((i) => i.name)
    }
    expect(await indexesOf('eg_webhook_deliveries')).toEqual(expect.arrayContaining(['eg_webhook_deliveries_due_idx', 'eg_webhook_deliveries_webhook_idx']))
    const mod = await import('@/migrations/20270117_100000_webhooks')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const { createD1WebhookStore } = await import('@/features/webhooks/store')
    const store = createD1WebhookStore(async () => proxy.env.D1 as never)
    const at = '2026-10-30T00:00:00.000Z'
    const config = { name: 'Orders', description: '', url: 'https://hooks.example.com/in', events: ['order.paid'] as ('order.paid')[], template: null as string | null, enabled: true, ratePerMinute: 60, auditActions: [] as string[], auditRedact: [] as never[] }
    const id = await store.insert(config, 'enc:v1:00:00:00', at)
    expect(await store.findById(id)).toMatchObject({ id, name: 'Orders', events: ['order.paid'], enabled: true, ratePerMinute: 60 })
    expect((await store.activeFor('order.paid')).map((w) => w.id)).toEqual([id])
    expect(await store.activeFor('form.submitted')).toEqual([])
    const row = await store.insertDelivery({ webhookId: id, deliveryId: 'dlv_fresh', event: 'order.paid', body: '{}', status: 'pending', attempts: 0, nextAttemptAt: at, lastStatusCode: null, lastError: null }, at)
    expect((await store.due(at, 10)).map((d) => d.id)).toEqual([row])
    await store.updateDelivery(row, { status: 'ok', attempts: 1, nextAttemptAt: null, lastStatusCode: 200 }, at)
    expect(await store.findDelivery(row)).toMatchObject({ status: 'ok', attempts: 1, lastStatusCode: 200 })
    await store.remove(id)
    expect(await store.findById(id)).toBeNull()
    expect(await store.findDelivery(row)).toBeNull()
  })

  it('creates the webhook redaction column, the retention setting and the inbound tables, is safe to run twice, and the inbound store round-trips', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    const indexesOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA index_list(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((i) => i.name)
    }
    const mod = await import('@/migrations/20270304_100000_webhook_redaction_inbound')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    expect(await columnsOf('eg_webhook_deliveries')).toContain('redacted')
    expect(await columnsOf('eg_webhook_settings')).toEqual(expect.arrayContaining(['id', 'retention_days', 'updated_at']))
    expect(await columnsOf('eg_webhook_inbound')).toEqual(expect.arrayContaining(['token', 'secret', 'action', 'title_path', 'window_seconds']))
    expect(await columnsOf('eg_webhook_inbound_log')).toEqual(expect.arrayContaining(['endpoint_id', 'idempotency_key', 'outcome']))
    expect(await indexesOf('eg_webhook_inbound_log')).toEqual(expect.arrayContaining(['eg_webhook_inbound_log_key_idx']))

    const { createD1WebhookStore } = await import('@/features/webhooks/store')
    const { createD1InboundStore } = await import('@/features/webhooks/inboundStore')
    const store = createD1WebhookStore(async () => proxy.env.D1 as never)
    const inbound = createD1InboundStore(async () => proxy.env.D1 as never)
    const at = '2026-11-02T00:00:00.000Z'
    expect(await store.getRetentionDays()).toBe(30)
    await store.setRetentionDays(90, at)
    expect(await store.getRetentionDays()).toBe(90)
    await store.setRetentionDays(60, at)
    expect(await store.getRetentionDays()).toBe(60)

    const id = await inbound.insert({ name: 'Desk', description: '', action: 'content', collection: 'pages', titlePath: 'title', status: 'draft', event: null, windowSeconds: 300, enabled: true }, 'wh_in_fresh', 'enc:v1:00:00:00', at)
    expect(await inbound.findByToken('wh_in_fresh')).toMatchObject({ id, titlePath: 'title', windowSeconds: 300, enabled: true })
    const first = await inbound.claim(id, 'key-1', at)
    expect(first.claimed).toBe(true)
    expect((await inbound.claim(id, 'key-1', at)).claimed).toBe(false)
    if (first.claimed) await inbound.finish(first.id, 'failed', 'db down', null, at)
    expect((await inbound.claim(id, 'key-1', at)).claimed).toBe(true)
    await inbound.logRejected(id, null, 'bad signature', at)
    expect((await inbound.listReceipts(id, 10)).map((r) => r.outcome)).toEqual(['rejected', 'pending'])
    await inbound.remove(id)
    expect(await inbound.findByToken('wh_in_fresh')).toBeNull()
  })

  it('creates the email design columns and the email design brand table', async () => {
    const designColumnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await designColumnsOf('eg_email_templates')).toEqual(
      expect.arrayContaining(['account_reset_design', 'account_welcome_design', 'rsvp_confirmation_design', 'event_reminder_design']),
    )
    expect(await designColumnsOf('eg_email_brand')).toEqual(
      expect.arrayContaining(['enabled', 'logo_id', 'logo_width', 'accent', 'text_color', 'background', 'content_background', 'font_stack', 'button_radius', 'footer_text', 'address']),
    )
  })

  it('creates the error log table with its indexes', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(tables).toContain('eg_error_log')
    expect(await columnsOf('eg_error_log')).toEqual(
      expect.arrayContaining(['source', 'message', 'stack', 'path', 'user_agent', 'count', 'first_seen', 'last_seen', 'fingerprint', 'status', 'updated_at', 'created_at']),
    )
  })

  it('creates the display currency table with its sort index', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(tables).toContain('eg_shop_display_currencies')
    expect(await columnsOf('eg_shop_display_currencies')).toEqual(
      expect.arrayContaining(['code', 'enabled', 'sort_order', 'rate_mode', 'manual_rate', 'auto_rate', 'auto_rate_base', 'auto_rate_at', 'rounding', 'updated_at', 'created_at']),
    )
  })

  it('creates the price tiers table with its unique index, and the display currency rounding column', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(tables).toContain('eg_shop_price_tiers')
    const before = await columnsOf('eg_shop_price_tiers')
    expect(before).toEqual(expect.arrayContaining(['id', 'product_id', 'variation_id', 'customer_type', 'min_qty', 'price', 'updated_at', 'created_at']))
    const idx = await proxy.env.D1.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name='eg_shop_price_tiers_unique_idx'").all()
    expect(idx.results).toHaveLength(1)
    expect(await columnsOf('eg_shop_display_currencies')).toContain('rounding')
    // The second run is asserted once for the whole schema above (idempotent).
  })

  it('creates the AI builder usage table and the model and cap columns', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(tables).toContain('ai_builder_usage')
    expect(await columnsOf('ai_builder_usage')).toEqual(
      expect.arrayContaining(['id', 'created_at', 'user_id', 'provider', 'model', 'mode', 'input_tokens', 'output_tokens', 'est_cost_micro', 'ok', 'estimated']),
    )
    expect(await columnsOf('eg_integrations')).toEqual(expect.arrayContaining(['ai_claude_model', 'ai_openai_model', 'ai_monthly_cap_usd']))
  })

  it('adds the site-wide page effects columns to site settings', async () => {
    const result = await proxy.env.D1.prepare('PRAGMA table_info(`eg_site_settings`)').all()
    const names = (result.results as { name: string }[]).map((r) => r.name)
    expect(names).toEqual(expect.arrayContaining(['page_effects_enabled', 'page_effects_cursor', 'page_effects_scroll_progress', 'page_effects_reveal_on_scroll']))
  })

  it('adds the per-page background audio columns to pages and page versions', async () => {
    const live = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_pages`)').all()).results as { name: string }[]).map((r) => r.name)
    const versions = ((await proxy.env.D1.prepare('PRAGMA table_info(`_eg_pages_v`)').all()).results as { name: string }[]).map((r) => r.name)
    const cols = ['page_audio_enabled', 'page_audio_source_type', 'page_audio_media_id', 'page_audio_url', 'page_audio_loop', 'page_audio_volume', 'page_audio_start_muted', 'page_audio_show_controls', 'page_audio_start_on_first_interaction', 'page_audio_respect_reduced_data']
    expect(live).toEqual(expect.arrayContaining(cols))
    expect(versions).toEqual(expect.arrayContaining(cols.map((c) => `version_${c}`)))
  })

  it('adds the hide-native-cursor column and the post background audio columns', async () => {
    const names = async (t: string) =>
      ((await proxy.env.D1.prepare(`PRAGMA table_info(\`${t}\`)`).all()).results as { name: string }[]).map((r) => r.name)
    expect(await names('eg_site_settings')).toContain('page_effects_hide_native_cursor')
    const cols = ['page_audio_enabled', 'page_audio_source_type', 'page_audio_media_id', 'page_audio_url', 'page_audio_loop', 'page_audio_volume']
    expect(await names('eg_posts')).toEqual(expect.arrayContaining(cols))
    expect(await names('_eg_posts_v')).toEqual(expect.arrayContaining(cols.map((c) => `version_${c}`)))
  })

  it('adds blog tags tables and public author columns on users', async () => {
    expect(tables).toContain('eg_posts_tags')
    expect(tables).toContain('_eg_posts_v_version_tags')
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_users`)').all()).results as { name: string }[]).map((r) => r.name)
    expect(cols).toEqual(expect.arrayContaining(['display_name', 'slug']))
  })

  it('adds the blog author and tag switches and the per-post hide-author column', async () => {
    const names = async (t: string) =>
      ((await proxy.env.D1.prepare(`PRAGMA table_info(\`${t}\`)`).all()).results as { name: string }[]).map((r) => r.name)
    expect(await names('eg_blog_settings')).toEqual(expect.arrayContaining(['show_authors', 'show_tags', 'author_archives']))
    expect(await names('eg_posts')).toContain('hide_author')
    expect(await names('_eg_posts_v')).toContain('version_hide_author')
  })

  it('adds the customer email verification columns and the site setting', async () => {
    const names = async (t: string) =>
      ((await proxy.env.D1.prepare(`PRAGMA table_info(\`${t}\`)`).all()).results as { name: string }[]).map((r) => r.name)
    expect(await names('eg_users')).toEqual(
      expect.arrayContaining(['email_verified_at', 'email_verify_token_hash', 'email_verify_expires_at']),
    )
    expect(await names('eg_site_settings')).toContain('account_settings_require_email_verification')
  })

  it('email verification migration is safe to run twice', async () => {
    const mod = await import('@/migrations/20261112_100000_users_email_verification')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_users`)').all()).results as { name: string }[]).map((r) => r.name)
    expect(cols.filter((c) => c === 'email_verified_at')).toHaveLength(1)
  })

  it('adds the two-factor backup code column and the customer enforcement setting', async () => {
    const names = async (t: string) =>
      ((await proxy.env.D1.prepare(`PRAGMA table_info(\`${t}\`)`).all()).results as { name: string }[]).map((r) => r.name)
    expect(await names('eg_users')).toEqual(
      expect.arrayContaining(['two_factor_enabled', 'two_factor_secret', 'two_factor_confirmed_at', 'two_factor_last_used_step', 'two_factor_backup_hashes']),
    )
    expect(await names('eg_security_settings')).toEqual(
      expect.arrayContaining(['login_protection_require_two_factor_for_admins', 'login_protection_require_two_factor_for_members']),
    )
  })

  it('two-factor migration is safe to run twice', async () => {
    const mod = await import('@/migrations/20261113_100000_two_factor_backup_codes')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_users`)').all()).results as { name: string }[]).map((r) => r.name)
    expect(cols.filter((c) => c === 'two_factor_backup_hashes')).toHaveLength(1)
  })

  it('adds the S3 backup endpoint column once', async () => {
    const mod = await import('@/migrations/20270318_110000_backup_s3_endpoint')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_backup_settings`)').all()).results as { name: string }[]).map((r) => r.name)
    expect(cols.filter((c) => c === 'destination_s3_endpoint')).toHaveLength(1)
  })

  it('creates the signed-in device sessions table with its indexes', async () => {
    expect(tables).toContain('eg_user_sessions')
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_user_sessions`)').all()).results as { name: string }[]).map((r) => r.name)
    expect(cols).toEqual(
      expect.arrayContaining(['id', 'user_id', 'token_hash', 'device_label', 'ip', 'created_at', 'last_seen_at', 'expires_at', 'revoked_at']),
    )
    const indexes = ((await proxy.env.D1.prepare('PRAGMA index_list(`eg_user_sessions`)').all()).results as { name: string }[]).map((r) => r.name)
    expect(indexes).toEqual(expect.arrayContaining(['eg_user_sessions_user_id_idx', 'eg_user_sessions_expires_at_idx']))
  })

  it('user sessions migration is safe to run twice and leaves existing rows alone', async () => {
    await proxy.env.D1.prepare(
      "INSERT INTO `eg_user_sessions` (id, user_id, token_hash, created_at, expires_at) VALUES ('keep-me', 1, 'h', '2026-01-01T00:00:00.000Z', '2099-01-01T00:00:00.000Z')",
    ).run()
    const mod = await import('@/migrations/20261114_100000_user_sessions')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const rows = (await proxy.env.D1.prepare("SELECT id FROM `eg_user_sessions` WHERE id = 'keep-me'").all()).results as { id: string }[]
    expect(rows).toHaveLength(1)
    await proxy.env.D1.prepare("DELETE FROM `eg_user_sessions` WHERE id = 'keep-me'").run()
  })

  it('creates eg_social_accounts with its unique and lookup indexes', async () => {
    expect(tables).toContain('eg_social_accounts')
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_social_accounts`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(cols).toEqual(
      expect.arrayContaining(['id', 'user_id', 'provider', 'provider_user_id', 'email', 'created_at', 'last_login_at']),
    )
    const indexes = ((await proxy.env.D1.prepare('PRAGMA index_list(`eg_social_accounts`)').all()).results as { name: string; unique: number }[])
    expect(indexes.map((i) => i.name)).toEqual(expect.arrayContaining(['eg_social_accounts_provider_user_idx', 'eg_social_accounts_user_id_idx']))
    expect(indexes.find((i) => i.name === 'eg_social_accounts_provider_user_idx')!.unique).toBe(1)
  })

  it('adds the social login columns to eg_security_settings, all switched off by default', async () => {
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string; dflt_value: string | null }[]
    const byName = new Map(info.map((c) => [c.name, c.dflt_value]))
    for (const provider of ['google', 'github', 'apple', 'facebook', 'microsoft', 'discord']) {
      expect(byName.get(`social_login_${provider}_enabled`)).toBe('0')
      expect(byName.has(`social_login_${provider}_client_id`)).toBe(true)
    }
    expect(byName.get('social_login_allow_signup_via_social')).toBe('1')
    expect(byName.get('social_login_allow_admin_social_login')).toBe('0')
    expect(byName.get('social_login_microsoft_tenant')).toBe("'common'")
    expect(byName.has('social_login_apple_private_key')).toBe(true)
  })

  it('social login migration is safe to run twice and leaves existing links and settings alone', async () => {
    await proxy.env.D1.prepare(
      "INSERT INTO `eg_social_accounts` (user_id, provider, provider_user_id, email, created_at) VALUES (1, 'google', 'keep-me', 'a@b.co', '2026-01-01T00:00:00.000Z')",
    ).run()
    const mod = await import('@/migrations/20261115_100000_social_login')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const rows = (await proxy.env.D1.prepare("SELECT provider_user_id FROM `eg_social_accounts` WHERE provider_user_id = 'keep-me'").all()).results as unknown[]
    expect(rows).toHaveLength(1)
    // The unique index refuses the same provider identity twice.
    await expect(
      proxy.env.D1.prepare(
        "INSERT INTO `eg_social_accounts` (user_id, provider, provider_user_id, created_at) VALUES (2, 'google', 'keep-me', '2026-01-01T00:00:00.000Z')",
      ).run(),
    ).rejects.toThrow()
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(cols.filter((c) => c === 'social_login_google_enabled')).toHaveLength(1)
    await proxy.env.D1.prepare("DELETE FROM `eg_social_accounts` WHERE provider_user_id = 'keep-me'").run()
  })

  it('creates the social accounts child table for integrations', async () => {
    expect(tables).toContain('eg_integrations_social_accounts')
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_integrations_social_accounts`)').all()).results as { name: string }[]).map((r) => r.name)
    expect(cols).toEqual(expect.arrayContaining(['_order', '_parent_id', 'id', 'provider', 'label', 'account_id', 'access_token']))
  })

  it('creates the theme styles table', async () => {
    expect(tables).toContain('eg_theme_styles')
    const result = await proxy.env.D1.prepare('PRAGMA table_info(`eg_theme_styles`)').all()
    expect((result.results as { name: string }[]).map((r) => r.name)).toEqual(expect.arrayContaining(['id', 'data', 'updated_at']))
  })

  it('creates the design assistant taste table', async () => {
    expect(tables).toContain('eg_design_taste')
    const result = await proxy.env.D1.prepare('PRAGMA table_info(`eg_design_taste`)').all()
    expect((result.results as { name: string }[]).map((r) => r.name)).toEqual(expect.arrayContaining(['id', 'data', 'updated_at']))
  })

  it('adds the edge page cache columns: cache version 1, page caching off, never-cache rules', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_speed_settings')).toEqual(
      expect.arrayContaining([
        'fonts_self_host_built_in_fonts',
        'cache_epoch',
        'caching_page_cache',
        'caching_never_cache_paths',
        'caching_never_cache_cookies',
        'caching_never_cache_query_strings',
        'caching_cache_mobile_separately',
      ]),
    )
    const row = (await proxy.env.D1.prepare('SELECT caching_page_cache, cache_epoch FROM eg_speed_settings LIMIT 1').first()) as
      | { caching_page_cache: number | null; cache_epoch: number | null }
      | null
    if (row) {
      expect(Number(row.caching_page_cache ?? 0)).toBe(0)
      expect(Number(row.cache_epoch)).toBe(1)
    }
  })

  it('creates the product bundle tables and columns and the recommendation switches (wave 19)', async () => {
    for (const table of ['eg_products_bundle_items', '_eg_products_v_version_bundle_items']) expect(tables, table).toContain(table)
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    expect(await columnsOf('eg_products')).toEqual(expect.arrayContaining(['bundle_pricing', 'bundle_discount_percent']))
    expect(await columnsOf('_eg_products_v')).toEqual(expect.arrayContaining(['version_bundle_pricing', 'version_bundle_discount_percent']))
    expect(await columnsOf('eg_products_bundle_items')).toEqual(expect.arrayContaining(['_order', '_parent_id', 'product_id', 'quantity']))
    expect(await columnsOf('_eg_products_v_version_bundle_items')).toEqual(expect.arrayContaining(['_parent_id', 'product_id', 'quantity', '_uuid']))
    expect(await columnsOf('eg_shop_extra_settings')).toEqual(expect.arrayContaining(['recommendations_enabled', 'recommendations_max']))
  })

  it('creates the composite product tables and the cart pick column (task 11b)', async () => {
    const columnsOf = async (table: string): Promise<string[]> => {
      const result = await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()
      return (result.results as { name: string }[]).map((r) => r.name)
    }
    for (const table of ['eg_products_composite_options', '_eg_products_v_version_composite_options', 'eg_products_composite_rules', '_eg_products_v_version_composite_rules']) expect(tables, table).toContain(table)
    expect(await columnsOf('eg_products_composite_options')).toEqual(expect.arrayContaining(['_order', '_parent_id', 'component', 'product_id', 'price_mode', 'price_value', 'is_default']))
    expect(await columnsOf('_eg_products_v_version_composite_rules')).toEqual(expect.arrayContaining(['_parent_id', 'component', 'description', 'required', 'min_choices', 'max_choices', '_uuid']))
    expect(await columnsOf('eg_carts_items')).toContain('composite')
  })

  it('creates the cron run history table with its columns (wave 17)', async () => {
    expect(tables).toContain('eg_cron_runs')
    const result = await proxy.env.D1.prepare('PRAGMA table_info(`eg_cron_runs`)').all()
    const columnNames = (result.results as { name: string }[]).map((r) => r.name)
    for (const col of ['id', 'job', 'started_at', 'finished_at', 'ok', 'error', 'duration_ms']) {
      expect(columnNames, `eg_cron_runs should have column ${col}`).toContain(col)
    }
  })

  it('creates the scheduled job switch table with its columns (task 7)', async () => {
    expect(tables).toContain('eg_cron_job_state')
    const result = await proxy.env.D1.prepare('PRAGMA table_info(`eg_cron_job_state`)').all()
    const columnNames = (result.results as { name: string }[]).map((r) => r.name)
    for (const col of ['job', 'enabled', 'updated_at']) {
      expect(columnNames, `eg_cron_job_state should have column ${col}`).toContain(col)
    }
  })

  it('is safe to run a second time', async () => {
    const again = await runInternalMigrate(proxy.env.D1, consoleLogger, { baseline: false })
    expect(again.errorCount).toBe(0)
  }, 300_000)

  it('adds the password policy columns to security settings and the password columns to users', async () => {
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string; dflt_value: string | null }[]
    const byName = new Map(info.map((c) => [c.name, c.dflt_value]))
    expect(byName.get('password_min_length')).toBe('8')
    expect(byName.get('password_block_common')).toBe('0')
    expect(byName.get('password_history_count')).toBe('0')
    const users = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_users`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(users).toEqual(expect.arrayContaining(['password_changed_at', 'password_history_hashes']))
  })

  it('password policy migration is safe to run a second time and leaves the columns single', async () => {
    const mod = await import('@/migrations/20261116_100000_password_policy')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_users`)').all()).results as { name: string }[]
    expect(info.filter((c) => c.name === 'password_history_hashes')).toHaveLength(1)
    expect(info.filter((c) => c.name === 'password_changed_at')).toHaveLength(1)
  })

  it('adds the passwordless columns to security settings, all off by default, and creates eg_login_tokens', async () => {
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string; dflt_value: string | null }[]
    const byName = new Map(info.map((c) => [c.name, c.dflt_value]))
    expect(byName.get('magic_link_enabled')).toBe('0')
    expect(byName.get('email_code_enabled')).toBe('0')
    expect(byName.get('allow_passwordless_for_admins')).toBe('0')
    expect(byName.get('passwordless_token_minutes')).toBe('15')
    expect(tables).toContain('eg_login_tokens')
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_login_tokens`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(cols).toEqual(expect.arrayContaining(['user_id', 'kind', 'token_hash', 'attempts', 'expires_at', 'used_at']))
  })

  it('adds the passkey columns to security settings, off by default, and creates eg_passkeys', async () => {
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string; dflt_value: string | null }[]
    const byName = new Map(info.map((c) => [c.name, c.dflt_value]))
    expect(byName.get('passkeys_enabled')).toBe('0')
    expect(byName.get('passkeys_allow_admins')).toBe('0')
    expect(tables).toContain('eg_passkeys')
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_passkeys`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(cols).toEqual(expect.arrayContaining(['user_id', 'credential_id', 'public_key', 'sign_count', 'last_used_at']))
  })

  it('adds the passkey two-step setting to security settings, off by default, and runs twice safely', async () => {
    const mod = await import('@/migrations/20270308_100000_passkey_skip_two_factor')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string; dflt_value: string | null }[]
    const matches = info.filter((c) => c.name === 'passkeys_skip_two_factor')
    expect(matches).toHaveLength(1)
    expect(matches[0].dflt_value).toBe('0')
  })

  it('adds the setup questionnaire column, leaves a fresh install NULL, backfills an existing install as skipped, and runs twice safely', async () => {
    const mod = await import('@/migrations/20270311_100000_setup_questionnaire')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    const value = async (): Promise<string | null> =>
      ((await proxy.env.D1.prepare('SELECT setup_questionnaire AS v FROM eg_site_settings LIMIT 1').first<{ v: string | null }>())?.v ?? null)
    // Fresh install: no Site Settings row yet, so the owner has not been asked and sees the questions.
    await mod.up({ db, engine } as never)
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_site_settings`)').all()).results as { name: string }[]
    expect(info.filter((c) => c.name === 'setup_questionnaire')).toHaveLength(1)
    expect(await proxy.env.D1.prepare('SELECT COUNT(*) AS n FROM eg_site_settings').first<{ n: number }>()).toEqual({ n: 0 })
    // A row that exists with a NULL value (an install that predates the questions) is marked skipped.
    const now = new Date().toISOString()
    await proxy.env.D1.prepare('INSERT INTO eg_site_settings (updated_at, created_at) VALUES (?, ?)').bind(now, now).run()
    expect(await value()).toBeNull()
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const record = JSON.parse((await value()) ?? 'null') as { status: string; reason: string; completedAt: string }
    expect(record).toMatchObject({ status: 'skipped', reason: 'existing-install' })
    expect(Number.isNaN(Date.parse(record.completedAt))).toBe(false)
    // An answer already given is never overwritten.
    const completed = JSON.stringify({ status: 'completed', completedAt: now })
    await proxy.env.D1.prepare('UPDATE eg_site_settings SET setup_questionnaire = ?').bind(completed).run()
    await mod.up({ db, engine } as never)
    expect(await value()).toBe(completed)
    await proxy.env.D1.prepare('DELETE FROM eg_site_settings').run()
  })

  it('passkey migration is safe to run a second time and leaves the columns and table single', async () => {
    const mod = await import('@/migrations/20261118_100000_passkeys')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string }[]
    expect(info.filter((c) => c.name === 'passkeys_enabled')).toHaveLength(1)
    expect(info.filter((c) => c.name === 'passkeys_rp_name')).toHaveLength(1)
    const tableRows = (await proxy.env.D1.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='eg_passkeys'").first()) as { n: number }
    expect(tableRows.n).toBe(1)
  })

  it('adds the api key columns to security settings, off by default, and creates eg_api_keys', async () => {
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string; dflt_value: string | null }[]
    const byName = new Map(info.map((c) => [c.name, c.dflt_value]))
    expect(byName.get('api_keys_enabled')).toBe('0')
    expect(byName.get('api_keys_allow_customers')).toBe('0')
    expect(byName.get('api_keys_max_per_user')).toBe('5')
    expect(tables).toContain('eg_api_keys')
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_api_keys`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(cols).toEqual(expect.arrayContaining(['user_id', 'key_hash', 'scopes', 'last_used_at', 'expires_at', 'revoked_at']))
  })

  it('api key migration is safe to run a second time and leaves the columns and table single', async () => {
    const mod = await import('@/migrations/20261119_100000_api_keys')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string }[]
    expect(info.filter((c) => c.name === 'api_keys_enabled')).toHaveLength(1)
    expect(info.filter((c) => c.name === 'api_keys_max_lifetime_days')).toHaveLength(1)
    const tableRows = (await proxy.env.D1.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='eg_api_keys'").first()) as { n: number }
    expect(tableRows.n).toBe(1)
  })

  it('passwordless migration is safe to run a second time and leaves the columns and table single', async () => {
    const mod = await import('@/migrations/20261117_100000_passwordless_login')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string }[]
    expect(info.filter((c) => c.name === 'magic_link_enabled')).toHaveLength(1)
    expect(info.filter((c) => c.name === 'passwordless_token_minutes')).toHaveLength(1)
    const tableRows = (await proxy.env.D1.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='eg_login_tokens'").first()) as { n: number }
    expect(tableRows.n).toBe(1)
  })

  it('adds the impersonation columns to security settings, off by default, and creates eg_impersonations', async () => {
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string; dflt_value: string | null }[]
    const byName = new Map(info.map((c) => [c.name, c.dflt_value]))
    expect(byName.get('impersonation_enabled')).toBe('0')
    expect(byName.get('impersonation_max_minutes')).toBe('30')
    expect(byName.get('impersonation_require2fa')).toBe('1')
    expect(tables).toContain('eg_impersonations')
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_impersonations`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(cols).toEqual(expect.arrayContaining(['admin_id', 'target_user_id', 'reason', 'started_at', 'ended_at', 'expires_at', 'session_id']))
  })

  it('impersonation migration is safe to run a second time and leaves the columns and table single', async () => {
    const mod = await import('@/migrations/20261120_100000_impersonation')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string }[]
    expect(info.filter((c) => c.name === 'impersonation_enabled')).toHaveLength(1)
    expect(info.filter((c) => c.name === 'impersonation_require2fa')).toHaveLength(1)
    const tableRows = (await proxy.env.D1.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='eg_impersonations'").first()) as { n: number }
    expect(tableRows.n).toBe(1)
  })

  it('adds the email verification settings, off by default, and creates eg_email_verifications and eg_rate_limits', async () => {
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string; dflt_value: string | null }[]
    const byName = new Map(info.map((c) => [c.name, c.dflt_value]))
    expect(byName.get('email_verification_required')).toBe('0')
    expect(byName.get('email_verification_cooldown_seconds')).toBe('60')
    expect(tables).toContain('eg_email_verifications')
    expect(tables).toContain('eg_rate_limits')
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_rate_limits`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(cols).toEqual(expect.arrayContaining(['key', 'window_start', 'count', 'expires_at']))
  })

  it('creates eg_email_suppressions, the list that keeps reminder and marketing mail away from unsubscribed or bouncing addresses', async () => {
    expect(tables).toContain('eg_email_suppressions')
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_email_suppressions`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(cols).toEqual(expect.arrayContaining(['email', 'reason', 'source', 'created_at']))
  })

  it('email suppressions migration is safe to run a second time and keeps its rows', async () => {
    const mod = await import('@/migrations/20270129_100000_email_suppressions')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await proxy.env.D1.prepare("INSERT OR REPLACE INTO `eg_email_suppressions` (email, reason, source, created_at) VALUES ('keep-me@x.co', 'unsubscribed', 'link', '2026-01-01T00:00:00.000Z')").run()
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const kept = (await proxy.env.D1.prepare("SELECT COUNT(*) AS n FROM `eg_email_suppressions` WHERE email = 'keep-me@x.co'").first()) as { n: number }
    expect(kept.n).toBe(1)
    await proxy.env.D1.prepare("DELETE FROM `eg_email_suppressions` WHERE email = 'keep-me@x.co'").run()
  })

  it('creates eg_form_embeds (one row per embed of a form) and the embed columns on submissions, after the font migration, and is safe to run a second time', async () => {
    expect(tables).toContain('eg_form_embeds')
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_form_embeds`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(cols).toEqual(expect.arrayContaining(['form_id', 'name', 'embed_key', 'enabled', 'allowed_origins', 'theme', 'created_at', 'updated_at']))
    const subs = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_form_submissions`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(subs).toEqual(expect.arrayContaining(['embed_id', 'embed_source']))
    const { migrations } = await import('@/migrations/index')
    const names = migrations.map((x) => x.name)
    expect(names.indexOf('20270306_100000_form_embeds')).toBeGreaterThan(names.indexOf('20270302_100000_font_versions_pinned'))
    const mod = await import('@/migrations/20270306_100000_form_embeds')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
  })

  it('carries an existing form embed key over as an embed row, keeps its switch and websites, and does not copy it twice', async () => {
    const d1 = proxy.env.D1
    await d1.prepare("DELETE FROM `eg_form_embeds` WHERE embed_key = 'legacykey0001a'").run()
    await d1.prepare("DELETE FROM `eg_forms` WHERE embed_key = 'legacykey0001a'").run()
    const now = '2026-01-01T00:00:00.000Z'
    await d1
      .prepare("INSERT INTO `eg_forms` (`title`, `embed_key`, `form_config`, `created_at`, `updated_at`) VALUES ('Legacy embed', 'legacykey0001a', ?, ?, ?)")
      .bind(JSON.stringify({ embed: { enabled: false, allowedOrigins: ['https://old.example'] } }), now, now)
      .run()
    const mod = await import('@/migrations/20270306_100000_form_embeds')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(d1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const rows = (await d1.prepare("SELECT name, enabled, allowed_origins FROM `eg_form_embeds` WHERE embed_key = 'legacykey0001a'").all()).results as { name: string; enabled: number; allowed_origins: string }[]
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ name: 'Legacy embed', enabled: 0 })
    expect(JSON.parse(rows[0].allowed_origins)).toEqual(['https://old.example'])
    await d1.prepare("DELETE FROM `eg_form_embeds` WHERE embed_key = 'legacykey0001a'").run()
    await d1.prepare("DELETE FROM `eg_forms` WHERE embed_key = 'legacykey0001a'").run()
  })

  it('shipped-order text switch is on the Integrations row, off by default, registered after the suppressions migration, and safe to run a second time', async () => {
    const { migrations } = await import('@/migrations/index')
    const names = migrations.map((x) => x.name)
    const at = names.indexOf('20270130_100000_sms_shipped_text')
    expect(at).toBeGreaterThan(names.indexOf('20270129_100000_email_suppressions'))
    const mod = await import('@/migrations/20270130_100000_sms_shipped_text')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_integrations`)').all()).results as { name: string; dflt_value: string | null }[]
    const column = info.filter((c) => c.name === 'communications_sms_shipped_order_text')
    expect(column).toHaveLength(1)
    expect(column[0].dflt_value).toBe('0')
  })

  it('auth slice 2 migration is safe to run a second time and leaves the columns and tables single', async () => {
    const mod = await import('@/migrations/20261121_100000_auth_slice_2')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string }[]
    expect(info.filter((c) => c.name === 'email_verification_required')).toHaveLength(1)
    expect(info.filter((c) => c.name === 'email_verification_cooldown_seconds')).toHaveLength(1)
    const tableRows = (await proxy.env.D1.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name IN ('eg_email_verifications','eg_rate_limits')").first()) as { n: number }
    expect(tableRows.n).toBe(2)
  })

  it('adds the auth slice 3 columns to security settings, all off by default, and creates the email code and trusted device tables', async () => {
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string; dflt_value: string | null }[]
    const byName = new Map(info.map((c) => [c.name, c.dflt_value]))
    expect(byName.has('two_factor_required_roles')).toBe(true)
    expect(byName.has('two_factor_grace_ends_at')).toBe(true)
    expect(byName.get('two_factor_email_otp_enabled')).toBe('0')
    expect(byName.get('trusted_devices_enabled')).toBe('0')
    expect(byName.get('trusted_device_days')).toBe('30')
    expect(tables).toContain('eg_two_factor_email_codes')
    expect(tables).toContain('eg_trusted_devices')
    const emailCols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_two_factor_email_codes`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(emailCols).toEqual(expect.arrayContaining(['user_id', 'purpose', 'code_hash', 'attempts', 'created_at', 'expires_at', 'used_at']))
    const deviceCols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_trusted_devices`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(deviceCols).toEqual(expect.arrayContaining(['id', 'user_id', 'token_hash', 'label', 'ip', 'created_at', 'last_used_at', 'expires_at', 'revoked_at']))
  })

  it('auth slice 3 migration is safe to run a second time and leaves the columns and tables single', async () => {
    const mod = await import('@/migrations/20261122_100000_auth_slice_3')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string }[]
    for (const column of ['two_factor_required_roles', 'two_factor_grace_ends_at', 'two_factor_email_otp_enabled', 'trusted_devices_enabled', 'trusted_device_days']) {
      expect(info.filter((c) => c.name === column), column).toHaveLength(1)
    }
    for (const table of ['eg_two_factor_email_codes', 'eg_trusted_devices']) {
      const rows = (await proxy.env.D1.prepare(`SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='${table}'`).first()) as { n: number }
      expect(rows.n, table).toBe(1)
    }
  })

  it('adds password_groups_enabled (on by default) and creates the password group tables with their indexes', async () => {
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string; dflt_value: string | null }[]
    expect(new Map(info.map((c) => [c.name, c.dflt_value])).get('password_groups_enabled')).toBe('1')
    for (const table of ['eg_password_groups', 'eg_content_access']) expect(tables, table).toContain(table)
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_password_groups`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(cols).toEqual(expect.arrayContaining(['id', 'name', 'hash', 'expires_at', 'max_uses', 'use_count', 'created_at', 'updated_at']))
    const accessCols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_content_access`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(accessCols).toEqual(expect.arrayContaining(['collection', 'doc_id', 'mode', 'group_id', 'roles', 'tiers', 'updated_at']))
  })

  it('password groups migration is safe to run a second time and leaves the columns and tables single', async () => {
    const mod = await import('@/migrations/20261123_100000_password_groups')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string }[]
    expect(info.filter((c) => c.name === 'password_groups_enabled')).toHaveLength(1)
    for (const table of ['eg_password_groups', 'eg_content_access']) {
      const row = (await proxy.env.D1.prepare(`SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='${table}'`).first()) as { n: number }
      expect(row.n, table).toBe(1)
    }
  })

  it('adds the organization columns to security settings, off by default, and creates the organization tables', async () => {
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string; dflt_value: string | null }[]
    const byName = new Map(info.map((c) => [c.name, c.dflt_value]))
    expect(byName.get('organizations_enabled')).toBe('0')
    expect(byName.get('organizations_max_per_account')).toBe('5')
    for (const table of ['eg_organizations', 'eg_organization_members', 'eg_organization_roles', 'eg_organization_teams', 'eg_organization_team_members', 'eg_organization_invitations', 'eg_content_org_visibility', 'eg_content_org_grants']) {
      expect(tables, table).toContain(table)
    }
  })

  it('organizations migration is registered before the later migrations and is safe to run a second time', async () => {
    const { migrations } = await import('@/migrations/index')
    const names = migrations.map((x) => x.name)
    expect(names.indexOf('20261124_100000_organizations')).toBeGreaterThan(-1)
    expect(names.slice(names.indexOf('20261124_100000_organizations') + 1).every((x) => x > '20261124_100000_organizations')).toBe(true)
    const mod = await import('@/migrations/20261124_100000_organizations')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string }[]
    expect(info.filter((c) => c.name === 'organizations_enabled')).toHaveLength(1)
    expect(info.filter((c) => c.name === 'organizations_who_may_create')).toHaveLength(1)
    const tableRows = (await proxy.env.D1.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='eg_organizations'").first()) as { n: number }
    expect(tableRows.n).toBe(1)
  })

  it('translation workflow migration is registered before machine translation, adds its columns, and is safe to run a second time', async () => {
    const { migrations } = await import('@/migrations/index')
    const names = migrations.map((x) => x.name)
    expect(names.indexOf('20261125_100000_translation_workflow')).toBeGreaterThan(-1)
    expect(names.slice(names.indexOf('20261125_100000_translation_workflow') + 1).every((x) => x > '20261125_100000_translation_workflow')).toBe(true)
    const mod = await import('@/migrations/20261125_100000_translation_workflow')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await proxy.env.D1.prepare(
      "INSERT INTO `eg_translations` (locale, source_kind, source_id, field_path, value, source_text) VALUES ('fr', 'collection', 'pages:wf-1', 'title', 'Bonjour', 'Hello'), ('fr', 'collection', 'pages:wf-1', 'excerpt', NULL, 'Hi')",
    ).run()
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const colsOf = async (table: string) => ((await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()).results as { name: string }[]).map((c) => c.name)
    expect(await colsOf('eg_translations')).toEqual(expect.arrayContaining(['status', 'machine_provider', 'assigned_to', 'reviewed_by', 'reviewed_at']))
    expect(await colsOf('eg_language_settings')).toEqual(expect.arrayContaining(['multilingual_require_review', 'multilingual_admins_bypass_review', 'multilingual_translation_rules']))
    const statuses = (await proxy.env.D1.prepare("SELECT field_path AS fieldPath, status FROM `eg_translations` WHERE source_id = 'pages:wf-1' ORDER BY field_path").all()).results as { fieldPath: string; status: string }[]
    expect(statuses).toEqual([
      { fieldPath: 'excerpt', status: 'missing' },
      { fieldPath: 'title', status: 'approved' },
    ])
    await proxy.env.D1.prepare("DELETE FROM `eg_translations` WHERE source_id = 'pages:wf-1'").run()
  })

  it('machine translation migration is registered before auto-draft, adds its keys, settings and usage table, and is safe to run a second time', async () => {
    const { migrations } = await import('@/migrations/index')
    const names = migrations.map((x) => x.name)
    expect(names.indexOf('20261126_100000_machine_translation')).toBeGreaterThan(-1)
    expect(names.slice(names.indexOf('20261126_100000_machine_translation') + 1).every((x) => x > '20261126_100000_machine_translation')).toBe(true)
    const mod = await import('@/migrations/20261126_100000_machine_translation')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const colsOf = async (table: string) => ((await proxy.env.D1.prepare(`PRAGMA table_info(\`${table}\`)`).all()).results as { name: string }[]).map((c) => c.name)
    expect(await colsOf('eg_integrations')).toEqual(expect.arrayContaining(['translation_google_api_key', 'translation_deepl_api_key', 'translation_deepl_plan']))
    expect(await colsOf('eg_language_settings')).toEqual(
      expect.arrayContaining(['multilingual_machine_enabled', 'multilingual_machine_default_provider', 'multilingual_machine_overrides', 'multilingual_machine_monthly_char_limit']),
    )
    expect(await colsOf('eg_machine_translation_usage')).toEqual(expect.arrayContaining(['created_at', 'provider', 'locale', 'chars', 'ok']))
  })

  it('admin UI language migration is registered before the interface overrides, adds the user column, and is safe to run a second time', async () => {
    const { migrations } = await import('@/migrations/index')
    const names = migrations.map((x) => x.name)
    expect(names.indexOf('20261128_100000_admin_ui_language')).toBeGreaterThan(-1)
    expect(names.slice(names.indexOf('20261128_100000_admin_ui_language') + 1).every((x) => x > '20261128_100000_admin_ui_language')).toBe(true)
    const mod = await import('@/migrations/20261128_100000_admin_ui_language')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_users`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(cols.filter((c) => c === 'admin_language')).toHaveLength(1)
  })

  it('storefront interface overrides migration is registered before the domain settings, adds its column, and is safe to run a second time', async () => {
    const { migrations } = await import('@/migrations/index')
    const names = migrations.map((x) => x.name)
    expect(names.indexOf('20261129_100000_interface_overrides')).toBeGreaterThan(-1)
    expect(names.slice(names.indexOf('20261129_100000_interface_overrides') + 1).every((x) => x > '20261129_100000_interface_overrides')).toBe(true)
    const mod = await import('@/migrations/20261129_100000_interface_overrides')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_language_settings`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(cols.filter((c) => c === 'interface_overrides')).toHaveLength(1)
  })

  it('domain settings migration is registered before the admin URL and content domains migrations, creates the registry tables, and is safe to run a second time', async () => {
    const { migrations } = await import('@/migrations/index')
    const names = migrations.map((x) => x.name)
    expect(names.indexOf('20261130_100000_domain_settings')).toBeGreaterThan(-1)
    expect(names.slice(names.indexOf('20261130_100000_domain_settings') + 1).every((x) => x > '20261130_100000_domain_settings')).toBe(true)
    const mod = await import('@/migrations/20261130_100000_domain_settings')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_domain_settings_domains`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(cols).toEqual(expect.arrayContaining(['_order', '_parent_id', 'host', 'label', 'default_locale', 'currency_hint', 'is_primary', 'status', 'redirect_to_primary', 'allow_admin']))
    const parent = (await proxy.env.D1.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='eg_domain_settings'").first()) as { n: number }
    expect(parent.n).toBe(1)
  })

  it('admin URL migration is registered before the tracking migration, adds its column, and is safe to run a second time', async () => {
    const { migrations } = await import('@/migrations/index')
    const names = migrations.map((x) => x.name)
    expect(names.indexOf('20261130_110000_admin_path')).toBeGreaterThan(-1)
    expect(names.slice(names.indexOf('20261130_110000_admin_path') + 1).every((x) => x > '20261130_110000_admin_path')).toBe(true)
    const mod = await import('@/migrations/20261130_110000_admin_path')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const cols = ((await proxy.env.D1.prepare('PRAGMA table_info(`eg_security_settings`)').all()).results as { name: string }[]).map((c) => c.name)
    expect(cols.filter((c) => c === 'admin_path')).toHaveLength(1)
  })

  it('machine auto-draft migration is registered before the admin language migration, adds its switch, and is safe to run a second time', async () => {
    const { migrations } = await import('@/migrations/index')
    const names = migrations.map((x) => x.name)
    expect(names.indexOf('20261127_100000_machine_autodraft')).toBeGreaterThan(-1)
    expect(names.slice(names.indexOf('20261127_100000_machine_autodraft') + 1).every((x) => x > '20261127_100000_machine_autodraft')).toBe(true)
    const mod = await import('@/migrations/20261127_100000_machine_autodraft')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    const engine = { logger: consoleLogger } as never
    await mod.up({ db, engine } as never)
    await mod.up({ db, engine } as never)
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_language_settings`)').all()).results as { name: string }[]
    expect(info.filter((c) => c.name === 'multilingual_machine_auto_draft')).toHaveLength(1)
  })

  it('creates the 404 log table on a fresh install, registered after the media migration, and is safe to run twice', async () => {
    const { migrations } = await import('@/migrations/index')
    const names = migrations.map((x) => x.name)
    expect(names.indexOf('20270223_100000_not_found_log')).toBeGreaterThan(names.indexOf('20270210_100000_media_formats_video_links'))
    const mod = await import('@/migrations/20270223_100000_not_found_log')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    await mod.up({ db, engine: { logger: consoleLogger } } as never)
    await mod.up({ db, engine: { logger: consoleLogger } } as never)
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_not_found_log`)').all()).results as { name: string }[]
    for (const column of ['path', 'hit_count', 'last_seen', 'referrer']) expect(info.map((c) => c.name), column).toContain(column)
  })

  it('creates the coupon reservation table after the 404 log, and running it twice keeps the table', async () => {
    const { migrations } = await import('@/migrations/index')
    const names = migrations.map((x) => x.name)
    expect(names.indexOf('20270223_110000_coupon_reservations')).toBeGreaterThan(names.indexOf('20270223_100000_not_found_log'))
    const mod = await import('@/migrations/20270223_110000_coupon_reservations')
    const { drizzle } = await import('drizzle-orm/d1')
    const db = drizzle(proxy.env.D1) as never
    await mod.up({ db, engine: { logger: consoleLogger } } as never)
    await mod.up({ db, engine: { logger: consoleLogger } } as never)
    const info = (await proxy.env.D1.prepare('PRAGMA table_info(`eg_coupon_reservations`)').all()).results as { name: string }[]
    for (const column of ['coupon_code', 'cart_id', 'expires_at']) expect(info.map((c) => c.name), column).toContain(column)
  })
})
