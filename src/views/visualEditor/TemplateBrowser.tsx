'use client'

import type { TemplateParameter } from '@/features/templateRepos/parameters'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { SectionNode } from '@/lib/sectionTree'
import { parseLocks, type Locks } from '@/features/roles/locks'

import { TEMPLATE_CATEGORY_OPTIONS, TEMPLATE_PRESETS, type TemplateKind } from './templatePresets'
import { renderTemplateThumbnail, type ThumbnailPalette } from './templateThumbnail'
import { Tooltip } from '@/components/admin/shared/Tooltip'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import type { UiStringKey } from '@/features/uiStrings'
import { VE_TEMPLATE_LOCKS_TYPE, registerDeferredDrag, startLibraryDrag } from './dropSlot'
import { fillEmptyForms } from './libraryFormPresets'
import type { SiteLook } from '@/features/templateLibraries/siteLook'

/** Fired on `window` after a template is saved so the browser refreshes "My templates". */
/** Drag payload: the section locks of a template, beside its blocks (see dragTemplate). */
export const VE_TEMPLATE_LOCKS_MIME = VE_TEMPLATE_LOCKS_TYPE

export const TEMPLATES_CHANGED_EVENT = 've-templates-changed'

/** Where an inserted template goes: the chosen spot, the end of the page, or over the selected section. */
export type TemplateInsertMode = 'here' | 'end' | 'replace'

/** The top pills: everything, items made for the template being designed, my own, or one library type. */
type Filter = string
type Sort = 'default' | 'title-asc' | 'title-desc' | 'category'
type Origin = 'starter' | 'mine' | 'repo'

type PageTemplateDoc = {
  id: number | string
  name?: string | null
  description?: string | null
  kind?: string | null
  category?: string | null
  blocks?: SectionNode[]
  /** The template's section locks, copied onto a page made from it (see copyNodeLocks). */
  locks?: Locks
  previewImage?: { url?: string | null } | number | string | null
}

type RepoItem = {
  libraryId: string
  libraryLabel: string
  slug: string
  title: string
  kind: string
  category: string
  tags?: string[]
  previewUrl: string
  type?: string
  industry?: string
  style?: string
  theme?: 'light' | 'dark' | 'both'
  previewDarkUrl?: string
  effects?: string[]
  description?: string
  /** Site template items: the template type they are made for (header, cart, 404...). */
  siteKind?: string
}

type Card = {
  key: string
  origin: Origin
  name: string
  description: string
  kind: TemplateKind
  category: string
  categoryLabel: string
  tags: string[]
  /** Local templates carry their blocks; repository ones are fetched on click. */
  blocks?: () => SectionNode[]
  /** The template's section locks (local templates only). */
  locks?: Locks
  image?: string
  /** Library items only: filter metadata and the optional dark preview. */
  meta?: { type: string; industry: string; style: string; theme: 'light' | 'dark' | 'both'; imageDark: string; effects: string[] }
  repo?: { libraryId: string; slug: string }
  disabled?: boolean
  /** A library item made for the template type being designed. */
  suggested?: boolean
}

const CATEGORY_LABEL_KEYS: Record<string, UiStringKey> = {
  hero: 've.x.templateBrowser.catHero',
  features: 've.x.templateBrowser.catFeatures',
  cta: 've.x.templateBrowser.catCallToAction',
  gallery: 've.x.templateBrowser.catGallery',
  testimonials: 've.x.templateBrowser.catTestimonials',
  pricing: 've.x.templateBrowser.catPricing',
  team: 'tb.team',
  faq: 've.lit.sm_faq',
  contact: 've.x.templateBrowser.catContact',
  shop: 'nav.group.shop',
  blog: 've.x.templateBrowser.catBlog',
  header: 'mn.lit.header',
  footer: 'mn.lit.footer',
  other: 'nav.group.other',
}

const asKind = (value: unknown): TemplateKind => (value === 'section' ? 'section' : 'page')

const asNodes = (value: unknown): SectionNode[] => (Array.isArray(value) ? (value as SectionNode[]) : [])

/** Native HTML5 drag payload for a template card: the blocks it would insert, dropped by VisualEditor.tsx. */
const dragTemplate = (e: React.DragEvent, blocks: SectionNode[], locks?: Locks) => {
  // The template's section locks travel beside its blocks, so a dropped template keeps them too.
  startLibraryDrag(e.dataTransfer, {
    kind: 'template',
    blocksJson: JSON.stringify(blocks),
    locksJson: locks && Object.keys(locks.nodes).length > 0 ? JSON.stringify(locks) : undefined,
  })
}

const PALETTE_VARS: Array<[keyof ThumbnailPalette, string]> = [
  ['bg', '--ve-surface-alt'],
  ['surface', '--ve-surface'],
  ['ink', '--ve-text'],
  ['muted', '--ve-border-strong'],
  ['accent', '--ve-accent'],
  ['line', '--ve-border'],
]

const readPalette = (el: HTMLElement | null): Partial<ThumbnailPalette> => {
  if (!el || typeof window === 'undefined') return {}
  const style = window.getComputedStyle(el)
  const palette: Partial<ThumbnailPalette> = {}
  for (const [key, variable] of PALETTE_VARS) {
    const value = style.getPropertyValue(variable).trim()
    if (value) palette[key] = value
  }
  return palette
}

const previewUrlOf = (doc: PageTemplateDoc): string | undefined => {
  const image = doc.previewImage
  if (image && typeof image === 'object' && typeof image.url === 'string' && image.url) return image.url
  return undefined
}

const TYPE_LABEL_KEYS: Record<string, UiStringKey> = {
  page: 've.x.templateBrowser.typeWholePage',
  section: 've.nav.section',
  'shop-page': 've.x.templateBrowser.typeShopPage',
  header: 'mn.lit.header',
  footer: 'mn.lit.footer',
  hero: 've.x.templateBrowser.catHero',
  loop: 've.lit.sm_loop',
  'site-template': 've.x.templateBrowser.typeSiteTemplate',
  website: 've.x.templateBrowser.typeFullWebsite',
  popup: 've.fp.mode.popup',
}

export const TemplateBrowser: React.FC<{ onPickTemplate: (blocks: SectionNode[], locks?: Locks, mode?: TemplateInsertMode) => void; suggestKind?: string }> = ({ onPickTemplate, suggestKind }) => {
  const t = useAdminT()
  const rootRef = useRef<HTMLDivElement>(null)
  const [palette, setPalette] = useState<Partial<ThumbnailPalette>>({})
  const [filter, setFilter] = useState<Filter>('all')
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [docs, setDocs] = useState<PageTemplateDoc[] | null>(null)
  const [docsError, setDocsError] = useState<string | null>(null)
  const [repoItems, setRepoItems] = useState<RepoItem[]>([])
  const [loadingKey, setLoadingKey] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [brokenImages, setBrokenImages] = useState<Record<string, true>>({})
  const [reloadTick, setReloadTick] = useState(0)
  const [insertMode, setInsertMode] = useState<TemplateInsertMode>('here')
  const [industryFilter, setIndustryFilter] = useState('')
  const [styleFilter, setStyleFilter] = useState('')
  // The site's own colours: which shades of the examples to show (see siteLook.ts). Null until the list has loaded.
  const [look, setLook] = useState<SiteLook | null>(null)
  const [shadePick, setShadePick] = useState<'light' | 'dark' | null>(null)
  const [sort, setSort] = useState<Sort>('default')
  const [animatedOnly, setAnimatedOnly] = useState(false)
  const [effectFilter, setEffectFilter] = useState<string[]>([])
  // An item that asks for inputs on insert: its form, filled with the defaults first.
  const [ask, setAsk] = useState<{ card: Card; parameters: TemplateParameter[]; values: Record<string, string> } | null>(null)

  useEffect(() => {
    setPalette(readPalette(rootRef.current))
  }, [])

  useEffect(() => {
    const onChanged = () => setReloadTick((t) => t + 1)
    window.addEventListener(TEMPLATES_CHANGED_EVENT, onChanged)
    return () => window.removeEventListener(TEMPLATES_CHANGED_EVENT, onChanged)
  }, [])

  useEffect(() => {
    let cancelled = false
    fetch('/api/page-templates?limit=100&depth=1&sort=-updatedAt', { credentials: 'include' })
      .then((res) => {
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
        return res.json()
      })
      .then((json: { docs?: PageTemplateDoc[] }) => {
        if (cancelled) return
        setDocs(Array.isArray(json?.docs) ? json.docs : [])
        setDocsError(null)
      })
      .catch((err) => {
        if (!cancelled) setDocsError(String((err as Error)?.message || err))
      })
    return () => {
      cancelled = true
    }
  }, [reloadTick])

  // Repository templates: fetched once. Any refusal (not signed in with the right role, feature off, route
  // missing) or an empty list just hides the source - it is optional.
  useEffect(() => {
    let cancelled = false
    fetch('/api/template-libraries', { credentials: 'include' })
      .then((res) => {
        if (!res.ok) return null
        return res.json()
      })
      .then((json: { items?: RepoItem[]; look?: SiteLook | null } | null) => {
        if (cancelled || !json || !Array.isArray(json.items)) return
        setRepoItems(json.items)
        if (json.look && Array.isArray(json.look.shades) && json.look.shades.length > 0) setLook(json.look)
      })
      .catch((): void => {})
    return () => {
      cancelled = true
    }
  }, [])

  // Library items made for the template being designed: open on them as soon as the list has loaded.
  useEffect(() => {
    if (suggestKind && repoItems.some((i) => i.siteKind === suggestKind || (suggestKind === 'loop' && i.type === 'loop'))) setFilter((f) => (f === 'all' ? 'suggested' : f))
  }, [repoItems, suggestKind])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(timer)
  }, [toast])

  const cards = useMemo(() => {
    const list: Card[] = []
    // The built-in sketches are only the fallback: once the live library has examples, those replace them.
    for (const preset of repoItems.length > 0 ? [] : TEMPLATE_PRESETS) {
      list.push({
        key: `starter:${preset.slug}`,
        origin: 'starter',
        name: preset.name,
        description: preset.description,
        kind: preset.kind,
        category: preset.category,
        categoryLabel: CATEGORY_LABEL_KEYS[preset.category] ? t(CATEGORY_LABEL_KEYS[preset.category]!) : t('nav.group.other'),
        tags: [],
        blocks: preset.blocks,
        image: renderTemplateThumbnail(preset.blocks(), palette),
      })
    }
    const mineList: Card[] = []
    for (const doc of docs || []) {
      const blocks = asNodes(doc.blocks)
      const cat = doc.category && CATEGORY_LABEL_KEYS[doc.category] ? doc.category : 'other'
      mineList.push({
        key: `mine:${doc.id}`,
        origin: 'mine',
        name: doc.name || t('ve.lit.fs_untitled'),
        description: doc.description || (blocks.length > 0 ? `${blocks.length} block${blocks.length === 1 ? '' : 's'}` : t('ve.lit.fs_empty_example')),
        kind: asKind(doc.kind),
        category: cat,
        categoryLabel: t(CATEGORY_LABEL_KEYS[cat]!),
        tags: [],
        blocks: () => blocks,
        locks: parseLocks(doc.locks),
        image: previewUrlOf(doc) || renderTemplateThumbnail(blocks, palette),
        disabled: blocks.length === 0,
      })
    }
    for (const item of repoItems) {
      // A whole website is built from Theme styles or the Templates hub, not inserted into one page.
      if (item.type === 'website') continue
      const cat = item.category || 'General'
      list.push({
        key: `library:${item.libraryId}:${item.slug}`,
        origin: 'repo',
        name: item.title || item.slug,
        description: item.description || item.libraryLabel,
        kind: asKind(item.kind),
        category: cat,
        categoryLabel: CATEGORY_LABEL_KEYS[cat] ? t(CATEGORY_LABEL_KEYS[cat]!) : cat === 'General' ? t('ve.x.templateBrowser.catGeneral') : cat,
        tags: item.tags || [],
        image: item.previewUrl || undefined,
        meta: { type: item.type || item.kind, industry: item.industry || '', style: item.style || '', theme: item.theme || 'both', imageDark: item.previewDarkUrl || '', effects: item.effects || [] },
        repo: { libraryId: item.libraryId, slug: item.slug },
        ...(suggestKind && (item.siteKind === suggestKind || (suggestKind === 'loop' && item.type === 'loop')) ? { suggested: true } : {}),
      })
    }
    // The live library comes first; the site's own saved examples follow (and have their own pill).
    list.push(...mineList)
    // Items made for the template being designed come first.
    return suggestKind ? [...list.filter((c) => c.suggested), ...list.filter((c) => !c.suggested)] : list
  }, [docs, repoItems, palette, suggestKind, t])

  // Cards that pass the top filter and the search box; the category dropdown counts come from these.
  const byFilter = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return cards.filter((card) => {
      if (filter === 'mine' && card.origin !== 'mine') return false
      if (filter === 'suggested' && !card.suggested) return false
      if (industryFilter && card.meta?.industry !== industryFilter) return false
      if (styleFilter && card.meta?.style !== styleFilter) return false
      if (animatedOnly && !(card.meta?.effects || []).includes('animated')) return false
      if (effectFilter.length > 0 && !effectFilter.every((e) => (card.meta?.effects || []).includes(e))) return false
      if (!['all', 'mine', 'suggested'].includes(filter)) {
        // A library type pill (sections, pages, full websites, loops, popups). My own examples sit under pages and sections.
        const type = card.meta?.type ?? card.kind
        if (type !== filter) return false
      }
      if (!needle) return true
      return (
        card.name.toLowerCase().includes(needle) ||
        card.description.toLowerCase().includes(needle) ||
        card.categoryLabel.toLowerCase().includes(needle) ||
        card.tags.some((tag) => tag.toLowerCase().includes(needle))
      )
    })
  }, [cards, filter, query, industryFilter, styleFilter, animatedOnly, effectFilter])

  // Choices for the library pickers come from the library items only.
  const facets = useMemo(() => {
    const uniq = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
    const lib = cards.filter((c) => c.meta)
    const effectCounts = new Map<string, number>()
    for (const c of lib) for (const e of c.meta?.effects || []) effectCounts.set(e, (effectCounts.get(e) || 0) + 1)
    const industries = uniq(lib.map((c) => c.meta?.industry || ''))
    const styles = uniq(lib.map((c) => c.meta?.style || ''))
    return {
      types: Object.keys(TYPE_LABEL_KEYS).filter((t) => lib.some((c) => c.meta?.type === t)),
      // A choice that has only one value in the library tells a person nothing, so it is not offered.
      industries: industries.length > 1 ? industries : [],
      styles: styles.length > 1 ? styles : [],
      effects: [...effectCounts.entries()].filter(([name]) => name !== 'animated').sort((a, b) => b[1] - a[1]).map(([name]) => name),
      hasAnimated: lib.some((c) => (c.meta?.effects || []).includes('animated')),
    }
  }, [cards])

  const categoryChoices = useMemo(() => {
    const counts = new Map<string, { label: string; count: number }>()
    for (const card of byFilter) {
      const entry = counts.get(card.category)
      if (entry) entry.count += 1
      else counts.set(card.category, { label: card.categoryLabel, count: 1 })
    }
    const known = TEMPLATE_CATEGORY_OPTIONS.map((o) => o.value as string).filter((v) => counts.has(v))
    const extra = [...counts.keys()].filter((k) => !CATEGORY_LABEL_KEYS[k]).sort()
    return [...known, ...extra].map((key) => ({ key, ...(counts.get(key) as { label: string; count: number }) }))
  }, [byFilter])

  const activeCategory = category === 'all' || categoryChoices.some((c) => c.key === category) ? category : 'all'
  const inCategory = activeCategory === 'all' ? byFilter : byFilter.filter((card) => card.category === activeCategory)
  const visible = useMemo(() => {
    if (sort === 'default') return inCategory
    const by = (a: Card, b: Card) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
    const list = [...inCategory]
    if (sort === 'title-asc') list.sort(by)
    else if (sort === 'title-desc') list.sort((a, b) => by(b, a))
    else list.sort((a, b) => a.categoryLabel.localeCompare(b.categoryLabel, undefined, { sensitivity: 'base' }) || by(a, b))
    return list
  }, [inCategory, sort])

  // The shade of the pictures: the one picked, else the site's own first shade. Both only when the theme has both.
  const shades = look?.shades ?? []
  const shade: 'light' | 'dark' = shadePick && shades.includes(shadePick) ? shadePick : (shades[0] ?? 'light')

  const pickRepo = useCallback(
    async (card: Card, values?: Record<string, string>) => {
      if (!card.repo || loadingKey) return
      setLoadingKey(card.key)
      try {
        // The server loads the item again, saves its pictures to the media gallery (reusing any already there)
        // and returns the tree pointed at them. The browser sends only the library id and the item name.
        const res = await fetch('/api/template-libraries/use', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ library: card.repo.libraryId, item: card.repo.slug, prefer: shade, ...(values ? { values } : {}) }),
        })
        const json = (await res.json().catch((): null => null)) as { ok?: boolean; error?: string; tree?: unknown; needsValues?: boolean; parameters?: TemplateParameter[] } | null
        if (res.ok && json?.needsValues && Array.isArray(json.parameters) && json.parameters.length > 0) {
          const start: Record<string, string> = {}
          for (const p of json.parameters) start[p.name] = p.default === undefined ? '' : String(p.default)
          setAsk({ card, parameters: json.parameters, values: start })
          return
        }
        setAsk(null)
        const tree = asNodes(json?.tree)
        if (!res.ok || !json || json.ok === false || tree.length === 0) {
          throw new Error(json?.error || t('ve.lit.fs_example_not_loaded'))
        }
        // Forms in an example have no saved form behind them yet: make one so the block shows a real form.
        const filled = await fillEmptyForms(tree, `${card.name} ${card.tags.join(' ')}`)
        onPickTemplate(filled.tree, undefined, insertMode)
        const saved = Number((json as { saved?: number }).saved ?? 0)
        const reused = Number((json as { reused?: number }).reused ?? 0)
        const themed = Number((json as { themed?: number }).themed ?? 0)
        const notices = [t('ve.x.templateBrowser.added', { name: card.name })]
        if (themed > 0) notices.push(themed === 1 ? t('ve.x.templateBrowser.themedOne') : t('ve.x.templateBrowser.themedMany', { n: themed }))
        if (saved + reused > 0) {
          if (reused > 0) notices.push(saved === 1 ? t('ve.x.templateBrowser.picturesOneReused', { reused }) : t('ve.x.templateBrowser.picturesManyReused', { n: saved, reused }))
          else notices.push(saved === 1 ? t('ve.x.templateBrowser.picturesOne') : t('ve.x.templateBrowser.picturesMany', { n: saved }))
        }
        setToast(notices.join(' '))
      } catch (err) {
        setToast(t('ve.lit.fs_could_not_add', { name: card.name, reason: (err as Error)?.message || t('ve.lit.fs_something_went_wrong') }))
      } finally {
        setLoadingKey(null)
      }
    },
    [loadingKey, onPickTemplate, insertMode, shade, t],
  )

  /** Dragging a library example: it is fetched (and its pictures saved) when it is dropped, with form questions answered by their defaults. */
  const dragRepo = (e: React.DragEvent, card: Card) => {
    if (!card.repo) return
    const repo = card.repo
    registerDeferredDrag(card.key, async () => {
      const call = async (values?: Record<string, string>) => {
        const res = await fetch('/api/template-libraries/use', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ library: repo.libraryId, item: repo.slug, prefer: shade, ...(values ? { values } : {}) }),
        })
        return (await res.json().catch((): null => null)) as { ok?: boolean; tree?: unknown; needsValues?: boolean; parameters?: TemplateParameter[] } | null
      }
      let json = await call()
      if (json?.needsValues && Array.isArray(json.parameters)) {
        const start: Record<string, string> = {}
        for (const p of json.parameters) start[p.name] = p.default === undefined ? '' : String(p.default)
        json = await call(start)
      }
      const tree = asNodes(json?.tree)
      if (!json || json.ok === false || tree.length === 0) return null
      const filled = await fillEmptyForms(tree, `${card.name} ${card.tags.join(' ')}`)
      return { blocks: filled.tree }
    })
    startLibraryDrag(e.dataTransfer, { kind: 'template', blocksJson: '[]', pending: card.key })
  }

  const onPick = (card: Card) => {
    if (card.disabled) return
    if (card.repo) {
      void pickRepo(card)
      return
    }
    if (card.blocks) onPickTemplate(card.blocks(), card.locks, insertMode)
  }

  const hasSuggested = cards.some((c) => c.suggested)
  const typeLabel = (type: string): string =>
    type === 'section' ? t('ve.nav.section') : type === 'page' ? t('label.singular.pages') : type === 'website' ? t('ve.tpl.kindSites') : type === 'loop' ? t('ve.tpl.kindLoops') : type === 'popup' ? t('ve.tpl.kindPopups') : TYPE_LABEL_KEYS[type] ? t(TYPE_LABEL_KEYS[type]!) : type
  // One pill per kind of example that exists, in the order the library demo page lists them.
  const presentTypes = ['section', 'page', 'loop', 'popup', 'site-template'].filter((type) => cards.some((c) => (c.meta?.type ?? c.kind) === type))
  const FILTERS: Array<{ key: Filter; label: string }> = [
    ...(hasSuggested ? [{ key: 'suggested', label: t('ve.lit.fs_suggested') }] : []),
    { key: 'all', label: t('ve.lit.fs_all') },
    ...presentTypes.map((type) => ({ key: type, label: typeLabel(type) })),
    { key: 'mine', label: t('ve.lit.fs_my_examples') },
  ]

  // How many of the folded filters differ from their defaults, shown on the "More filters" line.
  const activeExtraFilters = [insertMode !== 'here', Boolean(industryFilter), Boolean(styleFilter), animatedOnly, effectFilter.length > 0, sort !== 'default'].filter(Boolean).length

  const emptyMessage = (): string => {
    if (filter === 'mine') {
      if (docsError) return t('ve.lit.fs_couldnt_load_examples', { error: docsError })
      if (docs === null) return t('bulk.loadingAuthors')
      if (query.trim() || docs.length > 0) return t('ve.lit.fs_none_match_mine')
      return t('ve.lit.fs_no_examples_yet')
    }
    return t('ve.lit.fs_no_examples_match')
  }

  return (
    <div className="ve-tpl" ref={rootRef}>
      <div className="ve-tpl__filters" role="group" aria-label={t('ve.lit.fs_example_type')}>
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            className={`ve-tpl__filter ${filter === f.key ? 've-tpl__filter--active' : ''}`}
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <input
        type="search"
        className="ve-library__search"
        placeholder={t('ve.lit.fs_search_examples_ph')}
        aria-label={t('ve.lit.fs_search_examples')}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {look && shades.length > 0 && (
        <div className="ve-tpl__look" role="group" aria-label={t('ve.tpl.lookLabel')}>
          <span className="ve-tpl__look-label">{t('ve.tpl.lookLabel')}</span>
          {shades.map((s) => (
            <button key={s} type="button" className={`ve-tpl__filter ve-tpl__look-btn ${shade === s ? 've-tpl__filter--active' : ''}`} aria-pressed={shade === s} onClick={() => setShadePick(s)}>
              <span className="ve-tpl__look-dots" aria-hidden="true">
                {look.swatches[s].map((c, i) => <span key={i} style={{ background: c }} />)}
              </span>
              {s === 'dark' ? t('profile.themeDark') : t('profile.themeLight')}
            </button>
          ))}
        </div>
      )}

      <select className="ve-tpl__select" aria-label={t('ve.lit.fs_example_category')} value={activeCategory} onChange={(e) => setCategory(e.target.value)}>
        <option value="all">{t('ve.lit.fs_all_categories', { n: byFilter.length })}</option>
        {categoryChoices.map((c) => (
          <option key={c.key} value={c.key}>
            {c.label} ({c.count})
          </option>
        ))}
      </select>

      {/* Secondary filters fold away so the first examples show without scrolling (content first). */}
      <details className="ve-tpl__more">
        <summary className="ve-tpl__more-summary">
          {t('ve.tpl.moreFilters')}
          {activeExtraFilters > 0 ? ` (${activeExtraFilters})` : ''}
        </summary>
        <select className="ve-tpl__select" aria-label={t('ve.lit.fs_insert_example_where')} value={insertMode} onChange={(e) => setInsertMode(e.target.value as TemplateInsertMode)}>
          <option value="here">{t('ve.lit.fs_insert_here')}</option>
          <option value="end">{t('ve.lit.fs_insert_end')}</option>
          <option value="replace">{t('ve.lit.fs_insert_replace')}</option>
        </select>

        <select className="ve-tpl__select" aria-label={t('se.lit.sort_by')} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="default">{t('se.lit.sort_by')}: {t('dp.opt.default')}</option>
          <option value="title-asc">{t('se.lit.title_a_to_z')}</option>
          <option value="title-desc">{t('ve.tpl.sortTitleDesc')}</option>
          <option value="category">{t('label.field.category')}</option>
        </select>

        {(facets.industries.length > 0 || facets.styles.length > 0) && (
          <div className="ve-tpl__facets" role="group" aria-label={t('ve.lit.fs_examples_filters')} style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {facets.industries.length > 0 && (
              <select className="ve-tpl__select" aria-label={t('ve.lit.fs_example_industry')} value={industryFilter} onChange={(e) => setIndustryFilter(e.target.value)}>
                <option value="">{t('ve.lit.fs_any_industry')}</option>
                {facets.industries.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            )}
            {facets.styles.length > 0 && (
              <select className="ve-tpl__select" aria-label={t('ve.lit.fs_example_colour_style')} value={styleFilter} onChange={(e) => setStyleFilter(e.target.value)}>
                <option value="">{t('ve.lit.fs_any_style')}</option>
                {facets.styles.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            )}
          </div>
        )}

        {(facets.hasAnimated || facets.effects.length > 0) && (
          <div className="ve-tpl__effects" role="group" aria-label={t('ve.tpl.effects')}>
            {facets.hasAnimated && (
              <button type="button" className={`ve-tpl__filter ${animatedOnly ? 've-tpl__filter--active' : ''}`} aria-pressed={animatedOnly} onClick={() => setAnimatedOnly((v) => !v)}>
                {t('ve.tpl.animatedOnly')}
              </button>
            )}
            {facets.effects.map((effect) => (
              <button
                key={effect}
                type="button"
                className={`ve-tpl__filter ${effectFilter.includes(effect) ? 've-tpl__filter--active' : ''}`}
                aria-pressed={effectFilter.includes(effect)}
                onClick={() => setEffectFilter((cur) => (cur.includes(effect) ? cur.filter((e) => e !== effect) : [...cur, effect]))}
              >
                {effect.replace(/-/g, ' ')}
              </button>
            ))}
          </div>
        )}
      </details>

      {docsError && filter !== 'mine' && <p className="ve-library__empty">{t('ve.lit.fs_couldnt_load_saved', { error: docsError })}</p>}

      {visible.length === 0 ? (
        <p className="ve-library__empty">{emptyMessage()}</p>
      ) : (
        <div className="ve-tpl__grid">
          {visible.map((card) => {
            const loading = loadingKey === card.key
            const shownImage = shade === 'dark' && card.meta?.imageDark ? card.meta.imageDark : card.image
            const showImage = shownImage && !brokenImages[card.key]
            return (
              <Tooltip text={card.description} key={card.key} placement="bottom"><div
                role="button"
                tabIndex={card.disabled ? -1 : 0}
                className="ve-tpl__card"
                draggable={(Boolean(card.blocks) || Boolean(card.repo)) && !card.disabled}
                onDragStart={(e) => (card.blocks ? dragTemplate(e, card.blocks(), card.locks) : dragRepo(e, card))}
                onClick={() => {
                  if (!(card.disabled || (loadingKey !== null && !loading))) onPick(card)
                }}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !(card.disabled || (loadingKey !== null && !loading))) {
                    e.preventDefault()
                    onPick(card)
                  }
                }}
                aria-disabled={card.disabled || (loadingKey !== null && !loading)}
                aria-busy={loading}
                aria-label={t('ve.lit.fs_insert_example_name', { name: card.name })}
              >
                <span className="ve-tpl__thumb">
                  {showImage ? (
                    <img
                      src={shownImage}
                      alt=""
                      loading="lazy"
                      draggable={false}
                      onError={() => setBrokenImages((prev) => ({ ...prev, [card.key]: true }))}
                    />
                  ) : (
                    <span className="ve-tpl__thumb-empty">{t('ve.media.noPreview')}</span>
                  )}
                  {loading && <span className="ve-tpl__loading">{t('portal.orders.adding')}</span>}
                </span>
                <span className="ve-tpl__name">{card.name}</span>
                <span className="ve-tpl__chips">
                  <span className="ve-tpl__chip">{card.categoryLabel}</span>
                  {card.suggested && <span className="ve-tpl__chip ve-tpl__chip--repo">{t('ve.lit.fs_suggested')}</span>}
                  {card.origin === 'repo' && !card.suggested && <span className="ve-tpl__chip ve-tpl__chip--repo">{t('ve.lit.fs_example_chip')}</span>}
                  {card.origin === 'mine' && <span className="ve-tpl__chip ve-tpl__chip--mine">{card.kind === 'section' ? t('ve.nav.section') : t('label.singular.pages')}</span>}
                </span>
              </div></Tooltip>
            )
          })}
        </div>
      )}

      {ask && (
        <form
          className="ve-tpl__params"
          aria-label={t('ve.lit.fs_settings_for_name', { name: ask.card.name })}
          onSubmit={(e) => {
            e.preventDefault()
            void pickRepo(ask.card, ask.values)
          }}
        >
          <strong>{ask.card.name}</strong>
          {ask.parameters.map((p) => {
            const id = `ve-tpl-param-${p.name}`
            const set = (v: string) => setAsk((cur) => (cur ? { ...cur, values: { ...cur.values, [p.name]: v } } : cur))
            const value = ask.values[p.name] ?? ''
            return (
              <label key={p.name} htmlFor={id} className="ve-tpl__param">
                {p.label}
                {p.type === 'choice' ? (
                  <select id={id} value={value} onChange={(e) => set(e.target.value)}>
                    {(p.options ?? []).map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                ) : (
                  <input id={id} type={p.type === 'number' ? 'number' : p.type === 'colour' ? 'text' : 'text'} value={value} onChange={(e) => set(e.target.value)} />
                )}
              </label>
            )
          })}
          <div className="ve-tpl__param-actions">
            <button type="submit" disabled={!!loadingKey}>{t('ve.lit.fs_insert_btn')}</button>
            <button type="button" onClick={() => setAsk(null)}>{t('common.cancel')}</button>
          </div>
        </form>
      )}
      {toast && (
        <div className="ve-tpl__toast" role="alert">
          {toast}
        </div>
      )}
    </div>
  )
}
