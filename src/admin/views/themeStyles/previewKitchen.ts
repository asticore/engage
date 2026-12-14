/**
 * The theme builder's "kitchen sink": mock markup for every element group the theme styles.
 * Pure string builders (no React), so the preview document can be built and tested without a browser.
 * The markup uses the same class names as the real elements, and the preview loads their real CSS
 * (previewComponentsCss.generated.ts), so what shows here is what the site shows.
 * Every section carries data-tg="<group id>": clicking it in the preview opens its controls.
 */
import type { ThemeStyles } from '@/features/themeStyles/types'

import type { TabKey } from './editorLogic'

export type PreviewGroupId =
  | 'colours'
  | 'typography'
  | 'buttons'
  | 'forms'
  | 'choice'
  | 'tables'
  | 'charts'
  | 'calendar'
  | 'tabs'
  | 'feedback'
  | 'cards'
  | 'nav'
  | 'media'

export type PreviewGroup = {
  id: PreviewGroupId
  label: string
  /** Editor tab that holds the controls. */
  tab: TabKey
  /** id of the control section inside that tab (Layout and forms has several). */
  section?: string
}

export const PREVIEW_GROUPS: ReadonlyArray<PreviewGroup> = [
  { id: 'colours', label: 'Colours', tab: 'colours' },
  { id: 'typography', label: 'Headings and text', tab: 'typography' },
  { id: 'buttons', label: 'Buttons', tab: 'buttons' },
  { id: 'forms', label: 'Form fields', tab: 'layout', section: 'ts-sec-forms' },
  { id: 'choice', label: 'Checkboxes and switches', tab: 'layout', section: 'ts-sec-choice' },
  { id: 'tables', label: 'Tables', tab: 'tables' },
  { id: 'charts', label: 'Charts', tab: 'layout', section: 'ts-sec-charts' },
  { id: 'calendar', label: 'Calendar', tab: 'layout', section: 'ts-sec-calendar' },
  { id: 'tabs', label: 'Tabs and accordion', tab: 'layout', section: 'ts-sec-components' },
  { id: 'feedback', label: 'Alerts and badges', tab: 'layout', section: 'ts-sec-components' },
  { id: 'cards', label: 'Cards', tab: 'layout', section: 'ts-sec-components' },
  { id: 'nav', label: 'Navigation and pagination', tab: 'layout', section: 'ts-sec-components' },
  { id: 'media', label: 'Links and images', tab: 'layout', section: 'ts-sec-links' },
]

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const wrap = (id: PreviewGroupId, title: string, inner: string) =>
  `<section class="kg" data-tg="${id}" id="kg-${id}"><h6 class="kg__title">${esc(title)}</h6>${inner}</section>`

function colours(styles: ThemeStyles): string {
  return wrap(
    'colours',
    'Colours',
    `<div class="swatches">${styles.colours
      .map((c) => `<div class="sw"><i style="background:var(--eg-c-${esc(c.id)})"></i><b>${esc(c.name)}</b><span>${esc(c.value)}</span></div>`)
      .join('')}</div>`,
  )
}

function typography(styles: ThemeStyles): string {
  const t = (id: string) => styles.typography.find((x) => x.id === id)
  const sample = (id: string, label: string) => (t(id) ? label : label)
  return wrap(
    'typography',
    'Headings and text',
    `<h1>${sample('h1', 'Heading 1')}: Make it yours</h1><h2>Heading 2: A clear second level</h2><h3>Heading 3: Section title</h3><h4>Heading 4: Card title</h4><h5>Heading 5: Small title</h5><h6>Heading 6: Overline</h6>
<p>Body text. The quick brown fox jumps over the lazy dog, then <a href="#">follows a link</a> to read more about it. Good body text is easy to read at any width.</p>
<p><small>Small text: dates, hints and fine print.</small></p>
<p><span class="eg-type-caption">Caption text under an image or chart.</span></p>`,
  )
}

function buttons(styles: ThemeStyles): string {
  const rows = styles.buttons
    .map(
      (b) => `<div class="krow"><span class="klabel">${esc(b.name)}</span>
<a class="btn btn--${esc(b.id)}" href="#">Normal</a>
<a class="btn btn--${esc(b.id)} is-hover" href="#">Hover</a>
<a class="btn btn--${esc(b.id)} is-focus" href="#">Focus</a>
<a class="btn btn--${esc(b.id)} is-disabled" href="#" aria-disabled="true">Disabled</a>
<a class="btn btn--${esc(b.id)} btn--sm" href="#">Small</a>
<a class="btn btn--${esc(b.id)} btn--lg" href="#">Large</a></div>`,
    )
    .join('')
  return wrap('buttons', 'Buttons', rows)
}

function forms(): string {
  return wrap(
    'forms',
    'Form fields',
    `<form class="engage-form kform" onsubmit="return false">
<div><label for="kf-name">Full name</label><input id="kf-name" type="text" placeholder="Your name"></div>
<div><label for="kf-email">Email</label><input id="kf-email" class="is-focus" type="email" value="name@example"><p class="form-error" style="margin:4px 0 0">Enter a valid email address.</p></div>
<div><label for="kf-topic">Topic</label><select id="kf-topic"><option>General question</option><option>Booking</option></select></div>
<div><label for="kf-date">Date</label><input id="kf-date" type="date"></div>
<div class="kform__wide"><label for="kf-msg">Message</label><textarea id="kf-msg" rows="3" placeholder="How can we help?"></textarea></div>
<div><label for="kf-off">Disabled</label><input id="kf-off" type="text" value="Not editable" disabled></div>
<div><label for="kf-search">Search box (outside a form)</label><input id="kf-search" class="input" type="search" placeholder="Search"></div>
<div class="kform__wide"><a class="btn btn--primary" href="#">Send</a></div></form>`,
  )
}

function choice(): string {
  return wrap(
    'choice',
    'Checkboxes, radios, switches and sliders',
    `<div class="krow"><label class="kinline"><input type="checkbox" checked> Checked</label><label class="kinline"><input type="checkbox"> Unchecked</label><label class="kinline"><input type="radio" name="kr" checked> Radio on</label><label class="kinline"><input type="radio" name="kr"> Radio off</label></div>
<div class="krow"><label class="kinline"><input type="range" value="60"> Slider</label><label class="kinline"><progress value="64" max="100"></progress> Progress</label></div>`,
  )
}

function tables(styles: ThemeStyles): string {
  return wrap(
    'tables',
    'Tables',
    styles.tables
      .map(
        (t) => `<table class="eg-table eg-table--${esc(t.id)}"><caption>${esc(t.name)}${t.id === styles.defaultTableId ? ' (default)' : ''}</caption>
<thead><tr><th>Item</th><th>Detail</th><th>Price</th></tr></thead><tbody>
<tr><td>Afternoon tea</td><td>Scones and sandwiches</td><td>25.00</td></tr>
<tr><td>Cocktail class</td><td>Two hours</td><td>40.00</td></tr>
<tr><td>Private hire</td><td>Up to 30 guests</td><td>300.00</td></tr></tbody></table>`,
      )
      .join('<div style="height:14px"></div>'),
  )
}

/** Bar and pie charts drawn like the real chart elements, so --eg-chart-* colours apply. */
function charts(): string {
  const bars = [60, 95, 40, 120, 80, 105]
  const barSvg = `<svg class="be-el-chart__svg" viewBox="0 0 480 220" role="img" aria-label="Bar chart">${bars
    .map((h, i) => {
      const x = 20 + i * 74
      return `<rect x="${x}" y="${190 - h}" width="48" height="${h}" rx="3" style="fill:var(--eg-chart-${i + 1}, ${['#2e3192', '#00a9ff', '#f5a623', '#2ecc71', '#e74c3c', '#8e44ad'][i]})"/><text x="${x + 24}" y="${182 - h}" text-anchor="middle" class="be-el-chart__value">${h}</text><text x="${x + 24}" y="210" text-anchor="middle" class="be-el-chart__label">Q${i + 1}</text>`
    })
    .join('')}<line x1="12" x2="468" y1="190" y2="190" class="be-el-chart__axis"/></svg>`
  const slice = (a0: number, a1: number, i: number) => {
    const p = (a: number) => `${100 + 90 * Math.cos(a)} ${100 + 90 * Math.sin(a)}`
    const large = a1 - a0 > Math.PI ? 1 : 0
    return `<path d="M100 100 L${p(a0)} A90 90 0 ${large} 1 ${p(a1)} Z" style="fill:var(--eg-chart-${i + 1}, ${['#2e3192', '#00a9ff', '#f5a623', '#2ecc71'][i]})"/>`
  }
  const fr = [0.4, 0.3, 0.2, 0.1]
  let a = -Math.PI / 2
  const slices = fr
    .map((f, i) => {
      const s = slice(a, a + f * Math.PI * 2, i)
      a += f * Math.PI * 2
      return s
    })
    .join('')
  return wrap(
    'charts',
    'Charts',
    `<div class="kcols"><figure class="be-el-chart" style="margin:0"><figcaption class="be-el-chart__title">Bar chart</figcaption>${barSvg}</figure>
<figure class="be-el-chart" style="margin:0"><figcaption class="be-el-chart__title">Pie chart</figcaption><svg class="be-el-pie__svg" viewBox="0 0 200 200" style="max-width:200px" role="img" aria-label="Pie chart">${slices}</svg></figure></div>
<p style="margin:10px 0 0"><span class="ktip">Tooltip: 120 sales</span></p>`,
  )
}

function calendar(): string {
  const cells: string[] = []
  const events: Record<number, string> = { 3: '09:00 Workshop', 9: 'Open day', 14: '18:30 Tasting', 21: 'Live music' }
  for (let i = 1; i <= 28; i += 1) {
    const cls = `be-cal__cell${i === 14 ? ' be-cal__cell--today' : ''}`
    cells.push(`<div class="${cls}"><span class="be-cal__num">${i}</span>${events[i] ? `<button type="button" class="be-cal__chip">${events[i]}</button>` : ''}</div>`)
  }
  const heads = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<div class="be-cal__head">${d}</div>`).join('')
  return wrap(
    'calendar',
    'Calendar',
    `<div class="be-cal be-cal--compact"><div class="be-cal__bar"><h3 class="be-cal__title">February</h3><div class="be-cal__nav"><button type="button">Previous</button><button type="button">Today</button><button type="button">Next</button></div><div class="be-cal__views"><button type="button" aria-pressed="true">Month</button><button type="button" aria-pressed="false">Week</button><button type="button" aria-pressed="false">List</button></div></div>
<div class="be-cal__month">${heads}${cells.join('')}</div></div>`,
  )
}

function tabs(): string {
  return wrap(
    'tabs',
    'Tabs and accordion',
    `<div class="be-tabs" data-align="start"><input type="radio" class="be-tabs__radio" name="kt" id="kt-0" checked aria-label="Overview"><input type="radio" class="be-tabs__radio" name="kt" id="kt-1" aria-label="Details"><input type="radio" class="be-tabs__radio" name="kt" id="kt-2" aria-label="Reviews">
<div class="be-tabs__list" role="tablist"><label for="kt-0" class="be-tabs__tab" role="tab">Overview</label><label for="kt-1" class="be-tabs__tab" role="tab">Details</label><label for="kt-2" class="be-tabs__tab" role="tab">Reviews</label></div>
<div class="be-tabs__panels"><div class="be-column"><p>The overview panel. Click another tab to switch.</p></div><div class="be-column"><p>More details live here.</p></div><div class="be-column"><p>What customers say.</p></div></div></div>
<div class="be-acc" style="margin-top:18px"><details class="be-acc__item" open><summary class="be-acc__summary">What is included?</summary><div class="be-column"><p>Everything you need to get started.</p></div></details><details class="be-acc__item"><summary class="be-acc__summary">Can I cancel?</summary><div class="be-column"><p>Yes, at any time.</p></div></details></div>`,
  )
}

function feedback(): string {
  const tones = ['primary', 'success', 'warning', 'danger']
  return wrap(
    'feedback',
    'Alerts and badges',
    `<div style="display:grid;gap:10px">${tones.map((t) => `<div class="alert tone-${t}" role="status"><div><span class="alert-title">${t[0].toUpperCase()}${t.slice(1)} alert</span>A short message that explains what happened.</div></div>`).join('')}</div>
<div class="krow" style="margin-top:12px">${tones.map((t) => `<span class="badge tone-${t}">${t}</span>`).join('')}${tones.map((t) => `<span class="badge badge-solid tone-${t}">${t}</span>`).join('')}<span class="badge badge-outline">outline</span></div>`,
  )
}

function cards(): string {
  const card = (title: string) =>
    `<article class="card"><div class="card-body"><h3 class="card-title">${title}</h3><p>A short line about this card, with a call to action.</p><a class="btn btn--primary" href="#">Read more</a></div></article>`
  return wrap('cards', 'Cards', `<div class="kcols">${card('Feature one')}${card('Feature two')}</div>`)
}

function nav(): string {
  return wrap(
    'nav',
    'Navigation and pagination',
    `<nav aria-label="Breadcrumb"><ol class="breadcrumb"><li><a href="#">Home</a></li><li><a href="#">Shop</a></li><li aria-current="page">Product</li></ol></nav>
<ul class="pagination" style="margin-top:12px"><li><a href="#" aria-disabled="true">Prev</a></li><li><a href="#">1</a></li><li><a href="#" aria-current="page">2</a></li><li><a href="#">3</a></li><li><a href="#">Next</a></li></ul>`,
  )
}

const IMAGE_SVG = encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160" viewBox="0 0 320 160"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8aa4d6"/><stop offset="1" stop-color="#e3b7c8"/></linearGradient></defs><rect width="320" height="160" fill="url(#g)"/><circle cx="240" cy="50" r="22" fill="#ffffff" fill-opacity=".7"/><path d="M0 160 L110 70 L190 130 L240 95 L320 160 Z" fill="#ffffff" fill-opacity=".45"/></svg>',
)

function media(): string {
  return wrap(
    'media',
    'Links and images',
    `<div class="rich-text"><p>Read the <a href="#">full story</a> or hover this <a href="#" class="is-hover">hover link</a>.</p><img src="data:image/svg+xml,${IMAGE_SVG}" alt="Sample" width="320" height="160" style="max-width:100%;height:auto"></div>`,
  )
}

const BUILDERS: Record<PreviewGroupId, (styles: ThemeStyles) => string> = {
  colours,
  typography,
  buttons,
  forms: () => forms(),
  choice: () => choice(),
  tables,
  charts: () => charts(),
  calendar: () => calendar(),
  tabs: () => tabs(),
  feedback: () => feedback(),
  cards: () => cards(),
  nav: () => nav(),
  media: () => media(),
}

/** The Elements view: one group at a time. */
export function elementGroupHtml(group: PreviewGroupId, styles: ThemeStyles): string {
  return BUILDERS[group](styles)
}

/** The Example page view: a mock site that shows every group together, like a real page. */
export function exampleSiteHtml(styles: ThemeStyles): string {
  const g = (id: PreviewGroupId) => BUILDERS[id](styles)
  const primary = styles.buttons[0]?.id ?? 'primary'
  const secondary = styles.buttons[1]?.id ?? primary
  const stat = (n: string, label: string, tone: string) => `<article class="card"><div class="card-body"><p style="margin:0;opacity:.7">${label}</p><h3 class="card-title" style="margin:4px 0 6px">${n}</h3><span class="badge tone-${tone}">+12%</span></div></article>`
  return `<header data-tg="buttons" class="kmock-nav"><strong style="font-family:var(--font-display);font-size:1.2em">Your site</strong><nav class="krow" style="gap:14px"><a href="#">Home</a><a href="#">Shop</a><a href="#">Blog</a><a href="#">Contact</a></nav><a class="btn btn--${esc(primary)} btn--sm" href="#">Sign in</a></header>
<section class="kmock-hero" data-tg="typography"><h1>Welcome to your new site</h1><p>One clear sentence about what you do and who it is for.</p><div class="krow" style="justify-content:center"><a class="btn btn--${esc(primary)}" href="#">Get started</a><a class="btn btn--${esc(secondary)}" href="#">Learn more</a></div></section>
<div class="kcols kcols--3" data-tg="cards">${stat('1,284', 'Visitors', 'success')}${stat('86', 'Orders', 'primary')}${stat('4.8', 'Rating', 'warning')}</div>
${g('feedback')}${g('charts')}${g('calendar')}${g('tabs')}${g('tables')}${g('forms')}${g('choice')}${g('nav')}${g('media')}${g('colours')}
<footer class="kmock-foot"><span>© Your site</span><span class="krow" style="gap:12px"><a href="#">Privacy</a><a href="#">Terms</a></span></footer>`
}

export const PREVIEW_KITCHEN_CSS = `
.kg{margin:0 0 26px;padding:0;position:relative;cursor:pointer}
.kg:hover{outline:2px dashed color-mix(in srgb,var(--eg-c-accent) 55%,transparent);outline-offset:6px}
.kg__title{font:600 11px/1 system-ui,sans-serif;text-transform:uppercase;letter-spacing:.06em;opacity:.6;margin:0 0 10px}
.krow{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:0 0 10px}
.klabel{font:600 12px/1 system-ui,sans-serif;opacity:.65;min-width:72px}
.kcols{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;align-items:start}
.kcols--3{grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin:0 0 26px}
.kform{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;max-width:760px}
.kform__wide{grid-column:1/-1}
.kinline{display:inline-flex;align-items:center;gap:8px;margin:0}
.kinline input{width:auto}
.ktip{display:inline-block;padding:6px 10px;border-radius:var(--eg-chart-radius,5px);background:var(--eg-chart-tip-bg,var(--eg-c-text));color:var(--eg-chart-tip-text,var(--eg-c-background));font:13px system-ui,sans-serif}
.btn.is-disabled{opacity:.5;pointer-events:none}
.kmock-nav{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 0 14px;border-bottom:1px solid var(--eg-c-border);margin:0 0 20px}
.kmock-hero{background:var(--eg-c-surface);border:1px solid var(--eg-c-border);padding:36px 20px;text-align:center;margin:0 0 22px;cursor:pointer}
.kmock-foot{border-top:1px solid var(--eg-c-border);padding:14px 0 0;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:.9em}
`

/** Script for the preview iframe: a click on a [data-tg] section tells the editor which group it was. */
export const PREVIEW_CLICK_SCRIPT = `document.addEventListener('click',function(e){var n=e.target&&e.target.closest?e.target.closest('[data-tg]'):null;if(e.target&&e.target.closest&&e.target.closest('a'))e.preventDefault();if(n&&window.parent)window.parent.postMessage({engageThemePreview:true,group:n.getAttribute('data-tg')},'*')});`
