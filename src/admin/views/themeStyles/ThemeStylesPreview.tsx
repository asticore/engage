'use client'

import { useMemo } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { t as englishT, type UiStringKey, type UiStringVars } from '@/features/uiStrings'
import { buildThemeStylesCss } from '@/features/themeStyles/css'
import type { ThemeStyles } from '@/features/themeStyles/types'

import type { InstalledFontOption } from './TypographyControls'
import type { TabKey } from './editorLogic'

/** Translates a preview label. Defaults to English so the document can be built without a locale. */
type PreviewT = (key: UiStringKey, vars?: UiStringVars) => string
const englishPreviewT: PreviewT = (key, vars) => englishT(key, 'en', vars)

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const BASE_CSS = `
:root{--font-display:Georgia,'Times New Roman',serif;--font-body:system-ui,-apple-system,'Segoe UI',sans-serif}
*{box-sizing:border-box}
body{margin:0;padding:16px;font-family:var(--font-body);background:var(--eg-c-background);color:var(--eg-c-text)}
h1,h2,h3,h4,h5,h6,p{margin:0 0 .6em}
.group{margin:0 0 20px}
.group>h6.label{font:600 11px/1 system-ui,sans-serif;text-transform:uppercase;letter-spacing:.06em;opacity:.6;margin:0 0 8px}
.row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.swatches{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:8px}
.sw{border:1px solid var(--eg-c-border);border-radius:8px;overflow:hidden;font:12px/1.3 system-ui,sans-serif;background:var(--eg-c-surface);color:var(--eg-c-text)}
.sw i{display:block;height:36px}
.sw b{display:block;padding:4px 6px 0;font-weight:600}
.sw span{display:block;padding:0 6px 4px;opacity:.7}
caption{caption-side:bottom;padding-top:6px;text-align:left}
table{border-collapse:collapse;width:100%}
label{display:block;margin-bottom:4px}
input,select,textarea{width:100%}
`

function swatches(styles: ThemeStyles, tr: PreviewT): string {
  return `<div class="group"><h6 class="label">${tr('tsp.colours')}</h6><div class="swatches">${styles.colours
    .map((c) => `<div class="sw"><i style="background:var(--eg-c-${esc(c.id)})"></i><b>${esc(c.name)}</b><span>${esc(c.value)}</span></div>`)
    .join('')}</div></div>
<div class="group"><h6 class="label">${tr('tsp.sampleCard')}</h6><div class="sw" style="padding:12px;font-size:14px"><h3 style="margin:0 0 6px">${tr('tsp.headingOnSurface')}</h3><p style="margin:0 0 8px">${tr('tsp.bodyOnSurface', { link: `<a href="#">${tr('tsp.linkWord')}</a>` })}</p><a class="btn btn--primary" href="#">${tr('tsp.primary')}</a></div></div>`
}

function typePresetSamples(styles: ThemeStyles): string {
  const items = styles.typePresets.filter((p) => /^[a-z0-9-]{1,32}$/.test(p.id))
  if (items.length === 0) return ''
  return `<div class="group">${items.map((p) => `<p class="tp-${p.id}">${esc(p.name)}: The quick brown fox jumps over the lazy dog.</p>`).join('')}</div>`
}

function typography(styles: ThemeStyles): string {
  const tag = (id: string) => (/^h[1-6]$/.test(id) ? id : 'p')
  return `<div class="group">${styles.typography
    .map((t) => {
      const text = `${esc(t.name)}: The quick brown fox`
      if (t.id === 'link') return `<p><a href="#">${text}</a></p>`
      if (tag(t.id) !== 'p') return `<${tag(t.id)}>${text}</${tag(t.id)}>`
      if (t.id === 'body') return `<p>${text} jumps over the lazy dog.</p>`
      if (t.id === 'small') return `<p><small>${text}</small></p>`
      if (t.id === 'caption') return `<p><span class="caption" style="font-size:${t.size}px;line-height:${t.lineHeight};letter-spacing:${t.letterSpacing}px">${text}</span></p>`
      return `<p style="font-family:var(--font-body);font-size:${t.size}px;font-weight:${t.weight};line-height:${t.lineHeight};letter-spacing:${t.letterSpacing}px;text-transform:${t.transform}">${text}</p>`
    })
    .join('')}</div>${typePresetSamples(styles)}`
}

function buttons(styles: ThemeStyles, tr: PreviewT): string {
  return styles.buttons
    .map(
      (b) => `<div class="group"><h6 class="label">${esc(b.name)}</h6>
<div class="row"><a class="btn btn--${esc(b.id)}" href="#">${tr('dp.state.normal')}</a><a class="btn btn--${esc(b.id)} is-hover" href="#">${tr('dp.state.hover')}</a></div>
<div class="row" style="margin-top:10px"><a class="btn btn--${esc(b.id)} btn--sm" href="#">${tr('tsp.small')}</a><a class="btn btn--${esc(b.id)}" href="#">${tr('tsp.medium')}</a><a class="btn btn--${esc(b.id)} btn--lg" href="#">${tr('tsp.large')}</a></div></div>`,
    )
    .join('')
}

function tables(styles: ThemeStyles, tr: PreviewT): string {
  return styles.tables
    .map(
      (t) => `<div class="group"><h6 class="label">${esc(t.name)}${t.id === styles.defaultTableId ? ` ${tr('tsp.defaultSuffix')}` : ''}</h6>
<table class="eg-table eg-table--${esc(t.id)}"><caption>${tr('tsp.tableCaption')}</caption>
<thead><tr><th>${tr('tsp.colItem')}</th><th>${tr('tsp.colDetail')}</th><th>${tr('tsp.colPrice')}</th></tr></thead><tbody>
<tr><td>Afternoon tea</td><td>Scones and sandwiches</td><td>25.00</td></tr>
<tr><td>Cocktail class</td><td>Two hours</td><td>40.00</td></tr>
<tr><td>Private hire</td><td>Up to 30 guests</td><td>300.00</td></tr>
<tr><td>Gift card</td><td>Any amount</td><td>10.00</td></tr></tbody></table></div>`,
    )
    .join('')
}

const IMAGE_SVG = encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160" viewBox="0 0 320 160"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8aa4d6"/><stop offset="1" stop-color="#e3b7c8"/></linearGradient></defs><rect width="320" height="160" fill="url(#g)"/><circle cx="240" cy="50" r="22" fill="#ffffff" fill-opacity=".7"/><path d="M0 160 L110 70 L190 130 L240 95 L320 160 Z" fill="#ffffff" fill-opacity=".45"/></svg>',
)

function layout(tr: PreviewT): string {
  return `<div class="group"><h6 class="label">${tr('tsp.form')}</h6>
<form style="display:grid;gap:12px;max-width:360px">
<div><label for="pv-name">${tr('ve.form.name')}</label><input id="pv-name" type="text" placeholder="${tr('tsp.yourName')}"></div>
<div><label for="pv-topic">${tr('tsp.topic')}</label><select id="pv-topic"><option>${tr('tsp.generalQuestion')}</option><option>${tr('tsp.booking')}</option></select></div>
<div><label for="pv-msg">${tr('ve.form.message')}</label><textarea id="pv-msg" rows="3" placeholder="${tr('tsp.howCanWeHelp')}"></textarea></div>
<p class="form-error" role="alert" style="margin:0">${tr('tsp.invalidEmail')}</p>
<div><a class="btn btn--primary" href="#">${tr('tsp.send')}</a></div></form></div>
<div class="group"><h6 class="label">${tr('tsp.link')}</h6><div class="rich-text"><p>${tr('tsp.readStory', { fullStory: tr('tsp.fullStory'), hoverLink: tr('tsp.hoverLink') })}</p></div></div>
<div class="group"><h6 class="label">${tr('ve.nav.image')}</h6><div class="rich-text"><img src="data:image/svg+xml,${IMAGE_SVG}" alt="${tr('tsp.imageAlt')}" width="320" height="160" style="max-width:100%;height:auto"></div></div>
<div class="group"><h6 class="label">${tr('ve.nav.section')}</h6><section class="eg-preview-section" style="background:var(--eg-c-surface);border:1px dashed var(--eg-c-border);padding:var(--eg-section-padding, 40px) 16px"><div style="display:grid;gap:var(--eg-gap, 16px);max-width:var(--max-width,1180px);margin:0 auto"><div class="sw" style="padding:8px">${tr('tsp.blockOne')}</div><div class="sw" style="padding:8px">${tr('tsp.blockTwo')}</div></div></section></div>`
}

/** A whole sample homepage drawn with the theme: header, hero, cards, a form, a shop card and a footer. */
export function sampleHomepage(styles: ThemeStyles): string {
  const primary = styles.buttons[0]?.id ?? 'primary'
  const secondary = styles.buttons[1]?.id ?? primary
  const card = (title: string) => `<article class="sw" style="padding:0"><i style="height:88px;background:var(--eg-c-border)"></i><div style="padding:12px"><h3 style="margin:0 0 6px">${title}</h3><p style="margin:0 0 10px;opacity:.8">A short line about this card.</p><a class="btn btn--${primary}" href="#">Read more</a></div></article>`
  return `<header style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0 14px;border-bottom:1px solid var(--eg-c-border);margin:0 0 20px"><strong style="font-family:var(--font-display);font-size:1.2em">Your site</strong><nav class="row" style="gap:14px"><a href="#">Home</a><a href="#">Shop</a><a href="#">Blog</a><a href="#">Contact</a></nav></header>
<section style="background:var(--eg-c-surface);border:1px solid var(--eg-c-border);padding:36px 20px;text-align:center;margin:0 0 20px"><h1>Welcome to your new site</h1><p>One clear sentence about what you do and who it is for.</p><div class="row" style="justify-content:center"><a class="btn btn--${primary}" href="#">Get started</a><a class="btn btn--${secondary}" href="#">Learn more</a></div></section>
<section style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:var(--eg-gap,16px);margin:0 0 20px">${card('Feature one')}${card('Feature two')}${card('Feature three')}</section>
<section style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:var(--eg-gap,16px);margin:0 0 20px"><article class="sw" style="padding:0"><i style="height:110px;background:var(--eg-c-border)"></i><div style="padding:12px"><h3 style="margin:0 0 4px">Shop product</h3><p style="margin:0 0 8px"><strong>$49.00</strong></p><a class="btn btn--${primary}" href="#">Add to cart</a></div></article><form class="sw" style="padding:12px" onsubmit="return false"><h3>Get in touch</h3><label for="n">Name</label><input id="n" type="text"><label for="m">Message</label><textarea id="m" rows="3"></textarea><p style="margin:10px 0 0"><a class="btn btn--${primary}" href="#">Send</a></p></form></section>
<footer style="border-top:1px solid var(--eg-c-border);padding:14px 0 0;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:.9em"><span>© Your site</span><span class="row" style="gap:12px"><a href="#">Privacy</a><a href="#">Terms</a></span></footer>`
}

/** One sample per style class, so an edit shows at once. */
function classSamples(styles: ThemeStyles): string {
  const esc = (v: string) => v.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
  return `<div class="group">${styles.classes.map((c) => `<p><span class="eg-cls-${c.id}" style="display:inline-block;padding:8px 14px">${esc(c.name)}</span></p>`).join('')}</div>`
}

export function buildPreviewDoc(styles: ThemeStyles, tab: TabKey, fonts: InstalledFontOption[] = [], tr: PreviewT = englishPreviewT, sample = false): string {
  let css = ''
  try {
    // Force-hover: the class .is-hover behaves like :hover in the preview only.
    const options = { saved: true, fonts }
    css = buildThemeStylesCss(styles, options).replace(/:hover/g, ':is(:hover,.is-hover)')
  } catch {
    css = ''
  }
  const body = sample ? sampleHomepage(styles) : tab === 'colours' ? swatches(styles, tr) : tab === 'typography' ? typography(styles) : tab === 'buttons' ? buttons(styles, tr) : tab === 'tables' ? tables(styles, tr) : tab === 'layout' ? layout(tr) : tab === 'classes' ? classSamples(styles) : swatches(styles, tr) + layout(tr)
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${BASE_CSS}${css.replace(/<\/style/gi, '')}</style></head><body>${body}</body></html>`
}

export function ThemeStylesPreview({ styles, tab, fonts = [], sample = false }: { styles: ThemeStyles; tab: TabKey; fonts?: InstalledFontOption[]; sample?: boolean }) {
  const t = useAdminT()
  const doc = useMemo(() => buildPreviewDoc(styles, tab, fonts, t, sample), [styles, tab, fonts, t, sample])
  return <iframe className="ts-preview" title={t('tsp.iframeTitle')} sandbox="" srcDoc={doc} />
}