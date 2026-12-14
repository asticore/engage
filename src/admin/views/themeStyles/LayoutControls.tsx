'use client'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import type { UiStringKey } from '@/features/uiStrings'
import { useId } from 'react'

import { LIMITS, type ShadowLevel, type ThemeStyles } from '@/features/themeStyles/types'

import { ColourRefInput } from './ColourRefInput'
import { chartContrastIssues, setGlobal, spaceScalePreview, validateBreakpoints } from './editorLogic'
import { NumberField, SelectField, TextField, WEIGHT_OPTIONS } from './fields'

type Props = { styles: ThemeStyles; onChange: (next: ThemeStyles) => void }

const SHADOW_OPTIONS: ReadonlyArray<{ value: ShadowLevel; labelKey: UiStringKey }> = [
  { value: 'none', labelKey: 'ly.lit.none' },
  { value: 'soft', labelKey: 'ly.lit.soft' },
  { value: 'medium', labelKey: 'ly.lit.medium' },
  { value: 'strong', labelKey: 'ly.lit.strong' },
]

/** Layout and forms tab: forms, links, images, containers, scales, breakpoints and custom CSS. */
export function LayoutControls({ styles, onChange }: Props) {
  const t = useAdminT()
  const g = styles.globals
  const colours = styles.colours
  const set = (path: string, value: unknown) => onChange(setGlobal(styles, path, value))
  const breakpointError = validateBreakpoints(g.breakpoints)
  const cssId = useId()
  const gStyleId = useId()
  const darkId = useId()
  const cssCount = g.customCss.length
  const overLimit = cssCount > LIMITS.customCss

  return (
    <div className="ts-list">
      <section id="ts-sec-forms" className="ts-item" aria-label={t('aria.layout.forms')}>
        <h3 className="ts-item__title">Forms</h3>
        <div className="ts-grid">
          <ColourRefInput label={t('ly.lit.field_background')} value={g.forms.fieldBg} colours={colours} allowTransparent onChange={(v) => set('forms.fieldBg', v)} />
          <ColourRefInput label={t('ly.lit.field_text')} value={g.forms.fieldText} colours={colours} onChange={(v) => set('forms.fieldText', v)} />
          <ColourRefInput label={t('ly.lit.field_border')} value={g.forms.fieldBorder} colours={colours} onChange={(v) => set('forms.fieldBorder', v)} />
          <ColourRefInput label={t('ly.lit.focus_border')} value={g.forms.focusBorder} colours={colours} onChange={(v) => set('forms.focusBorder', v)} />
          <ColourRefInput label={t('ly.lit.label_colour')} value={g.forms.labelColour} colours={colours} onChange={(v) => set('forms.labelColour', v)} />
          <ColourRefInput label={t('ly.lit.placeholder_colour')} value={g.forms.placeholderColour} colours={colours} onChange={(v) => set('forms.placeholderColour', v)} />
          <ColourRefInput label={t('ly.lit.error_colour')} value={g.forms.errorColour} colours={colours} onChange={(v) => set('forms.errorColour', v)} />
          <NumberField label={t('ly.lit.border_width_px')} value={g.forms.fieldBorderWidth} min={0} max={6} onChange={(v) => set('forms.fieldBorderWidth', v)} />
          <NumberField label={t('ly.lit.corner_radius_px')} value={g.forms.fieldRadius} min={0} max={40} onChange={(v) => set('forms.fieldRadius', v)} />
          <NumberField label={t('ly.lit.padding_top_bottom_px')} value={g.forms.fieldPaddingY} min={4} max={30} onChange={(v) => set('forms.fieldPaddingY', v)} />
          <NumberField label={t('ly.lit.padding_left_right_px')} value={g.forms.fieldPaddingX} min={4} max={30} onChange={(v) => set('forms.fieldPaddingX', v)} />
          <NumberField label={t('ly.lit.field_font_size_px')} value={g.forms.fieldFontSize} min={12} max={24} onChange={(v) => set('forms.fieldFontSize', v)} />
          <NumberField label={t('ly.lit.label_size_px')} value={g.forms.labelSize} min={11} max={20} onChange={(v) => set('forms.labelSize', v)} />
          <SelectField<number> label={t('ly.lit.label_weight')} value={g.forms.labelWeight} options={WEIGHT_OPTIONS} onChange={(v) => set('forms.labelWeight', v)} />
        </div>
      </section>

      <section id="ts-sec-links" className="ts-item" aria-label={t('aria.layout.links')}>
        <h3 className="ts-item__title">Links</h3>
        <div className="ts-grid">
          <ColourRefInput label={t('ly.lit.hover_colour')} value={g.links.hoverColour} colours={colours} onChange={(v) => set('links.hoverColour', v)} />
          <SelectField<'always' | 'hover' | 'never'>
            label={t('ly.lit.underline')}
            value={g.links.underline}
            options={[{ value: 'always', label: t('ly.lit.always') }, { value: 'hover', label: t('ly.lit.on_hover') }, { value: 'never', label: t('ly.lit.never') }]}
            onChange={(v) => set('links.underline', v)}
          />
        </div>
      </section>

      <section className="ts-item" aria-label={t('aria.layout.images')}>
        <h3 className="ts-item__title">Images</h3>
        <div className="ts-grid">
          <NumberField label={t('ly.lit.corner_radius_px')} value={g.images.radius} min={0} max={999} onChange={(v) => set('images.radius', v)} />
          <SelectField<ShadowLevel> label={t('ly.lit.shadow')} value={g.images.shadow} options={SHADOW_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey) }))} onChange={(v) => set('images.shadow', v)} />
          <NumberField label={t('ly.lit.border_width_px')} value={g.images.borderWidth} min={0} max={8} onChange={(v) => set('images.borderWidth', v)} />
          <ColourRefInput label={t('ly.lit.border_colour')} value={g.images.borderColour} colours={colours} onChange={(v) => set('images.borderColour', v)} />
        </div>
      </section>

      <section id="ts-sec-charts" className="ts-item" aria-label={t('ly.ce.title')}>
        <h3 className="ts-item__title">{t('ly.ce.title')}</h3>
        <p className="ts-help">{t('ly.ce.help')}</p>
        <h4 className="ts-section">{t('ly.ce.series')}</h4>
        <div className="ts-grid">
          {g.charts.series.map((value, i) => (
            <ColourRefInput key={i} label={t('ly.ce.seriesN', { n: String(i + 1) })} value={value} colours={colours} allowEmpty onChange={(v) => set('charts', { ...g.charts, series: g.charts.series.map((x, j) => (j === i ? v : x)) })} />
          ))}
          <ColourRefInput label={t('ly.ce.grid')} value={g.charts.gridColour} colours={colours} allowEmpty onChange={(v) => set('charts.gridColour', v)} />
        </div>
        <div className="ts-grid">
          <ColourRefInput label={t('ly.ce.tipBg')} value={g.charts.tooltipBg} colours={colours} allowEmpty onChange={(v) => set('charts.tooltipBg', v)} />
          <ColourRefInput label={t('ly.ce.tipText')} value={g.charts.tooltipText} colours={colours} allowEmpty onChange={(v) => set('charts.tooltipText', v)} />
          <NumberField label={t('ly.ce.radius')} value={g.charts.radius} min={0} max={24} onChange={(v) => set('charts.radius', v)} />
        </div>
        {chartContrastIssues(styles).length > 0 ? (
          <ul className="ts-help" role="status">
            {chartContrastIssues(styles).map((issue) => {
              const text = t(issue.kind === 'series' ? 'ly.ce.warnSeries' : 'ly.ce.warnTip', { n: String(issue.n ?? ''), mode: t(issue.dark ? 'ly.ce.modeDark' : 'ly.ce.modeLight'), ratio: issue.ratio.toFixed(1) })
              return <li key={text}>{text}</li>
            })}
          </ul>
        ) : null}
        <h4 className="ts-section">{t('ly.ce.mapDefaults')}</h4>
        <div className="ts-grid">
          <ColourRefInput label={t('ly.ce.mapColour')} value={g.maps.markerColour} colours={colours} allowEmpty onChange={(v) => set('maps.markerColour', v)} />
          <SelectField<ThemeStyles['globals']['maps']['style']> label={t('ly.ce.mapStyle')} value={g.maps.style} options={[{ value: '', label: t('ly.ce.mapStyleSite') }, { value: 'light', label: t('ly.ce.styleLight') }, { value: 'dark', label: t('ly.ce.styleDark') }, { value: 'grayscale', label: t('ly.ce.styleGray') }, { value: 'satellite', label: t('ly.ce.styleSat') }, { value: 'terrain', label: t('ly.ce.styleTerrain') }]} onChange={(v) => set('maps.style', v)} />
        </div>
        <div className="ts-grid">
          <NumberField label={t('ly.ce.markerSize')} value={g.maps.markerSize} min={14} max={48} onChange={(v) => set('maps.markerSize', v)} />
          <TextField label={t('ly.ce.markerImage')} value={g.maps.markerImage} onChange={(v) => set('maps.markerImage', v)} />
          <ColourRefInput label={t('ly.ce.popupBg')} value={g.maps.popupBg} colours={colours} allowEmpty onChange={(v) => set('maps.popupBg', v)} />
          <ColourRefInput label={t('ly.ce.popupText')} value={g.maps.popupText} colours={colours} allowEmpty onChange={(v) => set('maps.popupText', v)} />
        </div>
        <div className="ts-field">
          <label htmlFor={darkId} className="ts-label"><input id={darkId} type="checkbox" checked={g.maps.followDark} onChange={(e) => set('maps.followDark', e.target.checked)} /> {t('ly.ce.followDark')}</label>
        </div>
        <div className="ts-field">
          <label htmlFor={gStyleId} className="ts-label">{t('ly.ce.gstyle')}</label>
          <textarea id={gStyleId} className="ts-input ts-input--mono ts-textarea" rows={4} spellCheck={false} value={g.maps.googleStyle} onChange={(e) => set('maps.googleStyle', e.target.value)} />
          <p className="ts-help">{t('ly.ce.gstyleHelp')}</p>
        </div>
        <h4 className="ts-section">{t('ly.ce.effectDefaults')}</h4>
        <div className="ts-grid">
          <NumberField label={t('ly.ce.speed')} value={g.effects.speed} min={50} max={200} step={10} onChange={(v) => set('effects.speed', v)} help={t('ly.ce.speedHelp')} />
          <SelectField<'auto' | 'always'> label={t('ly.ce.motion')} value={g.effects.reducedMotion} options={[{ value: 'auto', label: t('ly.ce.motionAuto') }, { value: 'always', label: t('ly.ce.motionAlways') }]} onChange={(v) => set('effects.reducedMotion', v)} />
        </div>
      </section>

      <section id="ts-sec-calendar" className="ts-item" aria-label="Calendar">
        <h3 className="ts-item__title">Calendar</h3>
        <p className="ts-help">Leave a colour empty to follow the theme colours. A calendar block can still set its own colours.</p>
        <div className="ts-grid">
          <ColourRefInput label="Accent (selected view, links)" value={g.calendar.accent} colours={colours} allowEmpty onChange={(v) => set('calendar.accent', v)} />
          <ColourRefInput label="Text" value={g.calendar.text} colours={colours} allowEmpty onChange={(v) => set('calendar.text', v)} />
          <ColourRefInput label="Background" value={g.calendar.background} colours={colours} allowEmpty allowTransparent onChange={(v) => set('calendar.background', v)} />
          <ColourRefInput label="Today highlight" value={g.calendar.todayBg} colours={colours} allowEmpty onChange={(v) => set('calendar.todayBg', v)} />
          <ColourRefInput label="Event chip background" value={g.calendar.chipBg} colours={colours} allowEmpty onChange={(v) => set('calendar.chipBg', v)} />
          <ColourRefInput label="Grid lines" value={g.calendar.borderColour} colours={colours} allowEmpty onChange={(v) => set('calendar.borderColour', v)} />
          <NumberField label="Corner radius (px, -1 = built-in)" value={g.calendar.radius} min={-1} max={40} onChange={(v) => set('calendar.radius', v)} />
        </div>
      </section>

      <section id="ts-sec-choice" className="ts-item" aria-label="Choice controls">
        <h3 className="ts-item__title">Choice controls</h3>
        <p className="ts-help">Checkboxes, radio buttons, sliders and progress bars.</p>
        <div className="ts-grid">
          <ColourRefInput label="Accent (empty = form focus colour)" value={g.controls.accent} colours={colours} allowEmpty onChange={(v) => set('controls.accent', v)} />
          <NumberField label="Checkbox and radio size (px, 0 = browser size)" value={g.controls.size} min={0} max={32} onChange={(v) => set('controls.size', v)} />
        </div>
      </section>

      <section id="ts-sec-components" className="ts-item" aria-label="Components">
        <h3 className="ts-item__title">Components</h3>
        <p className="ts-help">Tabs and accordion, badges, alerts, cards and pagination. Empty colour or -1 keeps the built-in look.</p>
        <div className="ts-grid">
          <ColourRefInput label="Tabs and accordion accent" value={g.components.tabAccent} colours={colours} allowEmpty onChange={(v) => set('components.tabAccent', v)} />
          <ColourRefInput label="Pagination current page background" value={g.components.paginationBg} colours={colours} allowEmpty onChange={(v) => set('components.paginationBg', v)} />
          <ColourRefInput label="Pagination current page text" value={g.components.paginationText} colours={colours} allowEmpty onChange={(v) => set('components.paginationText', v)} />
          <NumberField label="Badge corner radius (px, -1 = built-in)" value={g.components.badgeRadius} min={-1} max={999} onChange={(v) => set('components.badgeRadius', v)} />
          <NumberField label="Alert corner radius (px, -1 = built-in)" value={g.components.alertRadius} min={-1} max={999} onChange={(v) => set('components.alertRadius', v)} />
          <NumberField label="Card corner radius (px, -1 = built-in)" value={g.components.cardRadius} min={-1} max={999} onChange={(v) => set('components.cardRadius', v)} />
          <SelectField<'' | ShadowLevel> label="Card shadow" value={g.components.cardShadow} options={[{ value: '', label: 'Built-in' }, ...SHADOW_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey) }))]} onChange={(v) => set('components.cardShadow', v)} />
        </div>
      </section>

      <section className="ts-item" aria-label={t('aria.layout.containers')}>
        <h3 className="ts-item__title">Containers</h3>
        <div className="ts-grid">
          <NumberField label={t('ly.lit.maximum_width_px')} value={g.containers.maxWidth} min={640} max={1920} step={10} onChange={(v) => set('containers.maxWidth', v)} />
        </div>
        <h4 className="ts-section">Gap between blocks (px)</h4>
        <div className="ts-grid">
          <NumberField label={t('ly.lit.desktop')} value={g.containers.gapDesktop} min={0} max={120} onChange={(v) => set('containers.gapDesktop', v)} />
          <NumberField label={t('ly.lit.tablet')} value={g.containers.gapTablet} min={0} max={120} onChange={(v) => set('containers.gapTablet', v)} />
          <NumberField label={t('ly.lit.mobile')} value={g.containers.gapMobile} min={0} max={120} onChange={(v) => set('containers.gapMobile', v)} />
        </div>
        <h4 className="ts-section">Section padding, top and bottom (px)</h4>
        <div className="ts-grid">
          <NumberField label={t('ly.lit.desktop')} value={g.containers.sectionPaddingDesktop} min={0} max={240} onChange={(v) => set('containers.sectionPaddingDesktop', v)} />
          <NumberField label={t('ly.lit.tablet')} value={g.containers.sectionPaddingTablet} min={0} max={240} onChange={(v) => set('containers.sectionPaddingTablet', v)} />
          <NumberField label={t('ly.lit.mobile')} value={g.containers.sectionPaddingMobile} min={0} max={240} onChange={(v) => set('containers.sectionPaddingMobile', v)} />
        </div>
      </section>

      <section className="ts-item" aria-label={t('aria.layout.scales')}>
        <h3 className="ts-item__title">Scales</h3>
        <div className="ts-grid">
          <NumberField label={t('ly.lit.small_radius_px')} value={g.scales.radiusSm} min={0} max={999} onChange={(v) => set('scales.radiusSm', v)} />
          <NumberField label={t('ly.lit.medium_radius_px')} value={g.scales.radiusMd} min={0} max={999} onChange={(v) => set('scales.radiusMd', v)} />
          <NumberField label={t('ly.lit.large_radius_px')} value={g.scales.radiusLg} min={0} max={999} onChange={(v) => set('scales.radiusLg', v)} />
          <NumberField label={t('ly.lit.spacing_base_px')} value={g.scales.spaceBase} min={2} max={16} onChange={(v) => set('scales.spaceBase', v)} help="Spacing steps are this value times 1, 2, 3, 4, 6, 8, 12 and 16." />
        </div>
        <h4 className="ts-section">Resulting spacing scale</h4>
        <ul className="ts-scale" aria-label={t('aria.layout.spacingValues')}>
          {spaceScalePreview(g.scales.spaceBase).map((step) => (
            <li key={step.name}><code>{step.name}</code> <span>{step.px}px</span></li>
          ))}
        </ul>
      </section>

      <section className="ts-item" aria-label={t('aria.layout.breakpoints')}>
        <h3 className="ts-item__title">Breakpoints</h3>
        <div className="ts-grid">
          <NumberField label={t('ly.lit.tablet_up_to_px')} value={g.breakpoints.tablet} min={600} max={1280} onChange={(v) => set('breakpoints.tablet', v)} />
          <NumberField label={t('ly.lit.mobile_up_to_px')} value={g.breakpoints.mobile} min={320} max={900} onChange={(v) => set('breakpoints.mobile', v)} />
        </div>
        {breakpointError ? <p role="alert" className="ts-notice ts-notice--error">{breakpointError}</p> : <p className="ts-help">Screens up to the tablet width use tablet rules; up to the mobile width use mobile rules.</p>}
      </section>

      <section className="ts-item" aria-label={t('aria.layout.customCss')}>
        <h3 className="ts-item__title">Custom CSS</h3>
        <div className="ts-field">
          <label htmlFor={cssId} className="ts-label">Custom CSS</label>
          <textarea
            id={cssId}
            className="ts-input ts-input--mono ts-textarea"
            rows={10}
            spellCheck={false}
            value={g.customCss}
            onChange={(event) => set('customCss', event.target.value)}
          />
          <p className={`ts-help${overLimit ? ' ts-help--over' : ''}`} aria-live="polite">{cssCount.toLocaleString('en-GB')} / {LIMITS.customCss.toLocaleString('en-GB')} characters{overLimit ? ' (too long, the extra is cut off when saved)' : ''}</p>
          <p className="ts-help">Added last; applies to the whole public site; script tags are removed.</p>
        </div>
      </section>
    </div>
  )
}
