'use client'
import { useAdminHref } from '@/admin/adminRoute/AdminRouteProvider'
import { ElementIcon } from './elementIcons'
import { SITE_CHROME_ELEMENTS } from '@/lib/elements/siteChromeDefs'
import { SiteElementPreview } from './SiteElementPreview'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'

import React from 'react'

import { CtaBannerBlock } from '@/components/blocks/CtaBannerBlock'
import { GalleryBlock } from '@/components/blocks/GalleryBlock'
import { HeroBlock } from '@/components/blocks/HeroBlock'
import { ImageTextBlock } from '@/components/blocks/ImageTextBlock'
import { RichTextBlock } from '@/components/blocks/RichTextBlock'
import { AdPlaceholder } from '@/features/ads/components/AdPlaceholder'
import { DataViewCanvasPreview } from '@/features/dataViews/components/DataViewCanvasPreview'
import { MEDIA_PROP_KEYS, collectMediaIds, substituteMedia } from '@/components/blocks/elements/elementUtil'
import { renderElement } from '@/components/blocks/elements/renderElement'
import { enabledPageEffects } from '@/components/blocks/elements/Wave44Elements'
import { reusableSectionIdOf } from '@/lib/reusableSection'
import { getElementDef } from '@/lib/elements/registry'
import { SITE_ELEMENT_TYPES, WAVE38_ELEMENTS } from '@/lib/elements/wave38Defs'
import { LEGACY_REPLACEMENT_ELEMENTS } from '@/lib/elements/legacyReplacementDefs'
import { UNKNOWN_ELEMENT_DETAIL, unknownElementTitle } from '@/lib/elements/unknownElement'

import type { Media } from '@/engage-types'

import { FieldView } from '@/features/forms/components/FieldView'
// Styles: src/styles/public-components.css (one stylesheet for public pages).
import { HTML_ELEMENT, STEP_ELEMENT, isFieldElementType, nodeToField, type LayoutNode } from '@/features/forms/layout'

import { previewTextFor } from '@/lib/blockContextFrom'
import { EmbedCodeCanvasCard } from '@/components/blocks/elements/EmbedCodeFrame'
import { PreviewContext } from './previewContext'
import { SparkCanvasPreview } from './SparkCanvasPreview'

/** Elements drawn by Spark in the browser; the canvas starts Spark for them. */
const SPARK_DRAWN_ELEMENTS = new Set(['chart', 'table'])
import { useResolvedMedia, useResolvedMediaList } from './useResolvedMedia'

/** A form field as it will look on the site. Typing in it does nothing: the canvas is for arranging. */
const FormFieldPreview: React.FC<{ node: LayoutNode }> = ({ node }) => {
  const field = nodeToField(node, new Set(), 0)
  return (
    <div className="engage-form">
      <FieldView field={{ ...field, name: field.name || String(node._id) }} value={field.defaultValue ?? ''} onChange={() => {}} idPrefix="canvas" inert />
    </div>
  )
}

/**
 * Renders an on-brand preview of each block inside the visual editor canvas.
 *
 * Purely presentational blocks (hero, rich text, image+text, gallery, CTA
 * banner) reuse the exact same components the live site renders, so what you
 * see here is what ships. The data-driven blocks (product grid, event grid,
 * FAQ, loop) show a labelled placeholder instead: rendering them for real would
 * mean pulling server-only data-fetching code into the browser bundle, and the
 * placeholder still communicates position and size, which is what the canvas
 * is for.
 *
 * Sections are NOT handled here - the canvas renders their columns itself so
 * the blocks inside stay individually selectable.
 */
export const CanvasBlockPreview: React.FC<{ data: Record<string, unknown> }> = ({ data }) => {
  const t = useAdminT()
  const adminHref = useAdminHref()
  const blockType = data.blockType as string
  const previewCtx = React.useContext(PreviewContext)

  switch (blockType) {
    case 'hero':
      return <HeroPreview data={data} />
    case 'richText':
      return <RichTextBlock content={data.content as never} />
    case 'imageText':
      return <ImageTextPreview data={data} />
    case 'gallery':
      return <GalleryPreview data={data} />
    case 'ctaBanner':
      return (
        <CtaBannerBlock
          heading={(data.heading as string) || t('ve.lit.sm_new_call_to_action')}
          text={data.text as string}
          buttonLabel={data.buttonLabel as string}
          buttonUrl={data.buttonUrl as string}
          style={(data.style as 'dark' | 'light') || 'dark'}
        />
      )
    case 'productGrid':
      return <DynamicPlaceholder icon={<ElementIcon name="box" size={28} />} label={t('ve.lit.sm_product_grid')} data={data} detail={gridDetail(data, 'products', t)} />
    case 'eventGrid':
      return <DynamicPlaceholder icon={<ElementIcon name="calendar" size={28} />} label={t('ve.lit.sm_event_grid')} data={data} detail={gridDetail(data, 'events', t)} />
    case 'faq':
      return <DynamicPlaceholder icon={<ElementIcon name="list" size={28} />} label={t('ve.lit.sm_faq')} data={data} detail={t('ve.lit.sm_faq_detail')} />
    case 'form':
      return formDetail(data, t) ? (
        <DynamicPlaceholder icon={<ElementIcon name="form" size={28} />} label={t('ve.tab.form')} data={data} detail={formDetail(data, t) as string} />
      ) : (
        <div className="ve-dynamic-placeholder">
          <div className="ve-dynamic-placeholder__icon"><ElementIcon name="form" size={28} /></div>
          <div>
            <strong>{(data.heading as string) || t('ve.tab.form')}</strong>
            <p className="ve-form-empty">
              {t('ve.lit.sm_no_form_yet')}{' '}
              <a href={adminHref('/content/forms')} target="_blank" rel="noreferrer">
                {t('ve.lit.sm_open_forms')}
              </a>
            </p>
          </div>
        </div>
      )
    case 'loop':
      return <LoopPlaceholder data={data} />
    case 'reusableSection': {
      const id = reusableSectionIdOf(data.section)
      return (
        <div className="ve-dynamic-placeholder ve-global" data-testid="ve-global-block">
          <div className="ve-dynamic-placeholder__icon"><ElementIcon name="globe" size={28} /></div>
          <div>
            <strong>
              <span style={{ background: '#2563eb', color: '#fff', borderRadius: 4, padding: '1px 6px', fontSize: 11, marginRight: 6 }}>{t('ve.lit.sm_global')}</span> {t('ve.lit.sm_reusable_section')}{id ? ` #${id}` : ''}
            </strong>
            <p>{t('ve.lit.sm_shown_from_shared')}</p>
            {id && (
              <a href={adminHref(`/content/reusable-sections/${id}`)} target="_blank" rel="noreferrer">
                {t('ve.lit.sm_edit_global')}
              </a>
            )}
          </div>
        </div>
      )
    }
    case 'element': {
      const elementType = (data.elementType as string) || ''
      const props = (data.props as Record<string, unknown>) || {}
      if (elementType === 'data-view') {
        const raw = props.view
        const id = raw && typeof raw === 'object' ? Number((raw as { id?: unknown }).id) : Number(raw)
        return <DataViewCanvasPreview viewId={Number.isInteger(id) && id > 0 ? id : null} />
      }
      if (elementType === STEP_ELEMENT) {
        return (
          <div className="ve-dynamic-placeholder">
            <div className="ve-dynamic-placeholder__icon">⇥</div>
            <div>
              <strong>{t('ve.lit.sm_step_break')}{props.title ? `: ${String(props.title)}` : ''}</strong>
              <p>{t('ve.lit.sm_step_break_help')}</p>
            </div>
          </div>
        )
      }
      if (elementType === HTML_ELEMENT) {
        return <div className="engage-form" dangerouslySetInnerHTML={{ __html: String(props.html || '') }} />
      }
      if (isFieldElementType(elementType)) return <FormFieldPreview node={data as LayoutNode} />
      // Page effects change the live page only (CSS and an overlay), so the canvas shows what is switched on.
      if (elementType === 'page-effects') {
        const effects = enabledPageEffects(props)
        return (
          <div className="ve-dynamic-placeholder">
            <div className="ve-dynamic-placeholder__icon"><ElementIcon name="sparkle" size={28} /></div>
            <div>
              <strong>{t('ve.lit.sm_page_effects_title')}</strong>
              {effects.length > 0 ? (
                <ul>
                  {effects.map((label) => (
                    <li key={label}>{label}</li>
                  ))}
                </ul>
              ) : (
                <p>{t('ve.lit.sm_no_effects')}</p>
              )}
            </div>
          </div>
        )
      }
      if (elementType === 'template-part') return <DynamicPlaceholder icon={<ElementIcon name="puzzle" size={28} />} label={t('ve.lit.sm_template_part')} data={data} detail={t('ve.lit.sm_template_id', { id: String(props.templateId ?? '') }).trim()} />
      if (elementType === 'embed-code') return <EmbedCodeCanvasCard snippet={String(props.snippet ?? '')} title={String(props.title ?? '')} />
      // Site elements read live data on the server; the canvas shows a static placeholder and never queries.
      if (SITE_ELEMENT_TYPES.has(elementType)) {
        if (elementType === 'site-logo' || elementType === 'nav-menu') return <SiteElementPreview elementType={elementType} props={props} />
        if (elementType === 'announcement-bar') {
          return (
            <div className="be-el-announce" style={{ display: 'flex', justifyContent: 'center', gap: 12, padding: '8px 16px', fontSize: 14, background: String(props.background || '#111827'), color: String(props.textColor || '#ffffff') }}>
              <span className="be-el-announce__text">{String(props.text || '')}</span>
              {props.dismissible !== false ? <span aria-hidden="true">&times;</span> : null}
            </div>
          )
        }
        if (elementType === 'site-copyright') return <p className="be-el-copyright">{String(props.text || '').replace(/\{year\}/g, String(new Date().getFullYear()))}</p>
        if (elementType === 'built-with') return <p className="be-el-copyright" style={{ textAlign: 'center' }}>{'Built with Engage'}</p>
        const sample = previewTextFor(elementType, props, previewCtx)
        if (sample) return <div className="ve-sample-text">{sample}</div>
        const site = [...WAVE38_ELEMENTS, ...SITE_CHROME_ELEMENTS, ...LEGACY_REPLACEMENT_ELEMENTS].find((e) => e.type === elementType)
        return <DynamicPlaceholder icon={<ElementIcon slug={`element:${elementType}`} category="el:siteMeta" size={28} />} label={site?.label ?? elementType} data={data} detail={t('ve.lit.sm_reads_live_site_data')} />
      }
      if (elementType === 'ad') return <AdPlaceholder label={t('ve.lit.sm_ad_label', { placement: String(props.placement || props.unit || t('ve.lit.sm_choose_placement')) })} />
      if (elementType === 'content-slot') return <DynamicPlaceholder icon={<ElementIcon name="file" size={28} />} label={t('ve.lit.sm_page_content_here')} data={data} detail={t('ve.lit.sm_template_content')} />
      if (MEDIA_PROP_KEYS[elementType]) return <ElementMediaPreview elementType={elementType} props={props} />
      if (elementType === 'anchor') {
        return <div className="el-canvas-hint">{t('ve.lit.sm_anchor_label', { id: String(props.id || t('ve.lit.sm_name_it_in_panel')) })}</div>
      }
      if (elementType === 'spacer') {
        return <div className="el-canvas-hint">{t('ve.lit.sm_spacer_label', { height: String(props.height ?? 48) })}{renderElement(elementType, props)}</div>
      }
      if (elementType === 'html' && !String(props.html || '').trim()) return <div className="el-canvas-hint">{t('ve.lit.sm_empty_html')}</div>
      if (!elementType || !getElementDef(elementType)) {
        return (
          <div className="ve-dynamic-placeholder ve-unknown-element" role="note">
            <div className="ve-dynamic-placeholder__icon"><ElementIcon name="puzzle" size={28} /></div>
            <div>
              <strong>{unknownElementTitle(elementType)}</strong>
              <p>{UNKNOWN_ELEMENT_DETAIL}</p>
            </div>
          </div>
        )
      }
      const rendered = renderElement(elementType, props) ?? (
        <DynamicPlaceholder icon={<ElementIcon name="puzzle" size={28} />} label={elementType || t('ve.nav.element')} data={data} detail={t('ve.lit.sm_element_shows_nothing')} />
      )
      return SPARK_DRAWN_ELEMENTS.has(elementType) ? <SparkCanvasPreview signature={JSON.stringify(props)}>{rendered}</SparkCanvasPreview> : rendered
    }
    default:
      return <div className="ve-unknown-block">{t('ve.lit.sm_unknown_block_type', { type: blockType })}</div>
  }
}

/** Element props keep media as ids; the canvas looks them up so the renderers can show the real pictures. */
const ElementMediaPreview: React.FC<{ elementType: string; props: Record<string, unknown> }> = ({ elementType, props }) => {
  const keys = MEDIA_PROP_KEYS[elementType] || []
  const ids = collectMediaIds(props, keys)
  const docs = useResolvedMediaList(ids)
  const map = new Map<number, { id: number; url?: string | null; alt?: string | null }>()
  for (const d of docs) if (d && typeof d.id === 'number' && d.url) map.set(d.id, d)
  return <>{renderElement(elementType, substituteMedia(props, keys, map))}</>
}

const gridDetail = (data: Record<string, unknown>, kind: 'products' | 'events', t: ReturnType<typeof useAdminT>): string => {
  const limit = typeof data.limit === 'number' ? data.limit : null
  const category = typeof data.category === 'string' && data.category ? data.category : null
  return [limit ? t(kind === 'products' ? 've.x.canvasBlockPreview.productsLimit' : 've.x.canvasBlockPreview.eventsLimit', { n: limit }) : t(kind === 'products' ? 've.x.canvasBlockPreview.productsAll' : 've.x.canvasBlockPreview.eventsAll'), category ? t('ve.x.canvasBlockPreview.inCategory', { category }) : null]
    .filter(Boolean)
    .join(' ')
}

/** Null when no form is picked yet. */
const formDetail = (data: Record<string, unknown>, t: ReturnType<typeof useAdminT>): string | null => {
  const form = data.form
  const name =
    form && typeof form === 'object' && 'title' in form ? ((form as { title?: string }).title ?? null) : null
  if (name) return t('ve.x.canvasBlockPreview.formNamed', { name })
  if (typeof form === 'number' || typeof form === 'string') return t('ve.x.canvasBlockPreview.formNumbered', { id: form })
  return null
}

const HeroPreview: React.FC<{ data: Record<string, unknown> }> = ({ data }) => {
  const t = useAdminT()
  const media = useResolvedMedia(typeof data.backgroundImage === 'number' ? data.backgroundImage : null)
  return (
    <HeroBlock
      heading={(data.heading as string) || t('ve.lit.sm_new_heading')}
      subheading={data.subheading as string}
      backgroundImage={(media as Media) || undefined}
      primaryCtaLabel={data.primaryCtaLabel as string}
      primaryCtaUrl={data.primaryCtaUrl as string}
      secondaryCtaLabel={data.secondaryCtaLabel as string}
      secondaryCtaUrl={data.secondaryCtaUrl as string}
    />
  )
}

const ImageTextPreview: React.FC<{ data: Record<string, unknown> }> = ({ data }) => {
  const media = useResolvedMedia(typeof data.image === 'number' ? data.image : null)
  return (
    <ImageTextBlock
      image={(media as Media) || undefined}
      content={data.content as never}
      imageSide={data.imageSide as 'left' | 'right'}
    />
  )
}

const GalleryPreview: React.FC<{ data: Record<string, unknown> }> = ({ data }) => {
  const ids = Array.isArray(data.images) ? (data.images as number[]) : []
  const media = useResolvedMediaList(ids)
  return <GalleryBlock heading={data.heading as string} images={media as Media[]} />
}

/** Loop shows a mini grid of ghost cards so the column count reads at a glance. */
const LoopPlaceholder: React.FC<{ data: Record<string, unknown> }> = ({ data }) => {
  const t = useAdminT()
  const columns = Math.min(Math.max(typeof data.columns === 'number' ? data.columns : 3, 1), 6)
  const source = typeof data.source === 'string' ? data.source : 'products'
  const hasTemplate = Boolean(data.template)

  return (
    <div className="ve-loop-preview">
      <div className="ve-loop-preview__head">
        <span className="ve-loop-preview__icon"><ElementIcon name="loop" size={16} /></span>
        <div>
          <strong>{(data.heading as string) || t('ve.lit.sm_loop')}</strong>
          <p>
            {hasTemplate
              ? t('ve.lit.sm_loop_one_card', { source })
              : t('ve.lit.sm_loop_pick_template')}
          </p>
        </div>
      </div>
      <div className="ve-loop-preview__grid" style={{ ['--loop-columns' as string]: String(columns) }}>
        {Array.from({ length: Math.min(columns * 2, 6) }, (_, i) => (
          <div className="ve-loop-preview__card" key={i} />
        ))}
      </div>
    </div>
  )
}

const DynamicPlaceholder: React.FC<{
  icon: React.ReactNode
  label: string
  data: Record<string, unknown>
  detail?: string
}> = ({ icon, label, data, detail }) => {
  const t = useAdminT()
  return (
    <div className="ve-dynamic-placeholder">
      <div className="ve-dynamic-placeholder__icon">{icon}</div>
      <div>
        <strong>{(data.heading as string) || label}</strong>
        <p>{detail || t('ve.lit.sm_dynamic_default_detail')}</p>
      </div>
    </div>
  )
}
