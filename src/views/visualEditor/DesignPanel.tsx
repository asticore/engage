'use client'

import { EffectsPicker } from './EffectsPicker'
import { DEFAULT_BREAKPOINTS } from '@/lib/sectionLayout'
import { appPrompt } from '@/admin/components/AppDialog'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import type { UiStringKey } from '@/features/uiStrings'
import React, { createContext, useContext, useMemo, useState } from 'react'

import {
  BLEND_MODE_OPTIONS,
  BOX_SHADOW_OPTIONS,
  FONT_TOKEN_OPTIONS,
  RADIUS_CORNER_KEYS,
  BG_EFFECT_OPTIONS,
  BORDER_FX_OPTIONS,
  KEN_BURNS_OPTIONS,
  POINTER_FX_OPTIONS,
  DIVIDER_ANIM_OPTIONS,
  HOVER_OPTIONS,
  BLOB_SPEED_OPTIONS,
  MASK_SHAPE_OPTIONS,
  MAX_SLIDES,
  SLIDE_TRANSITION_OPTIONS,
  PARTICLE_INTERACT_OPTIONS,
  POSITION_OPTIONS,
  REVEAL_EASING_OPTIONS,
  REVEAL_OPTIONS,
  resolveDeviceOverride,
  TEXT_FX_OPTIONS,
  type BlendMode,
  type BlockStyle,
  type HoverTransformPreset,
  type DeviceOverride,
  type DividerAnim,
  type DividerShape,
  type MaskShape,
  type ResponsiveKey,
  isSafeMediaUrl,
} from '@/lib/blockStyle'
import { cleanDays, cleanTime, isIsoDate } from '@/lib/visibilityRules'
import { BUILT_IN_FONTS } from '@/features/fonts/installed'
import { useSiteFonts } from './useSiteFonts'
import { useTypePresets } from './useTypePresets'
import { createClassFromBlock, useThemeClasses } from './useThemeClasses'

import { MediaPicker } from './MediaPicker'
import { DESIGN_STATES, HOVER_TRANSFORM_OPTIONS, STATE_KEYS, stateModified, type DesignState } from './designStates'
import {
  GROUP_KEYS,
  GROUP_SEARCH,
  clearDeviceOverrides,
  copyDesktopToDevice,
  groupModified,
  hasDeviceOverrides,
  linkedPatch,
  linkedValue,
  matchesQuery,
  MARGIN_SIDE_KEYS,
  PADDING_SIDE_KEYS,
  readColourTokens,
  type ColourToken,
} from './designHelpers'
import './designPanel51.css'
import { StylePresets } from './StylePresets'
import { LengthField, UnitSelect, PopoverGroup, BgImagePlacement, MaskImageRows, BorderSidesPopover, BoxShadowPopover, FlipRows, SizeLimitRows, HoverTextShadowRows, ScrollEffectsRows, DeviceOffRow, DividerShapeGrid, DividerDeviceRows, NormalHoverTabs, TypographyEffectsPopover } from './fieldKit'
import { useSettingLocks } from './settingLockContext'
import { blockedKeys, groupFullyBlocked, guardChange, lockedSettings, resetToTheme } from '@/features/roles/settingLocks'
import { usePageAnchors } from './interactionTargets'
import type { Interaction } from '@/lib/interactions'
import { Tooltip } from '@/components/admin/shared/Tooltip'
import { getElementDef } from '@/lib/elements/registry'

/**
 * The "Design" tab of the visual editor's right-hand panel.
 *
 * Edits the same BlockStyle object the live site renders from
 * (src/lib/blockStyle.ts), so anything set here previews accurately on the
 * canvas and ships identically.
 */
export const DesignPanel: React.FC<{
  value: BlockStyle
  onChange: (next: BlockStyle) => void
  /** The device being edited (the top bar's device toggle). Responsive controls read and write that device's value. */
  device?: EditDevice
  /** 'column' hides settings that only make sense for a block (position in column, shape dividers). */
  variant?: 'block' | 'column'
  /** The block type being edited, so a lock set for that kind of block applies. */
  blockType?: string
}> = ({ value, onChange: onChangeRaw, device = 'desktop', variant = 'block', blockType }) => {
  const t = useAdminT()
  const { locks, user, templateId } = useSettingLocks()
  const locked = useMemo(() => lockedSettings(locks, { blockType, templateId }, user, GROUP_KEYS, ALL_DESIGN_KEYS), [locks, user, blockType, templateId])
  const blocked = useMemo(() => blockedKeys(locked), [locked])
  // A locked setting keeps its value through every edit path: typing, presets, copy to device and reset.
  const onChange = (next: BlockStyle) => onChangeRaw(guardChange(value as Record<string, unknown>, next as Record<string, unknown>, blocked) as BlockStyle)
  const resp = makeResponsive(value, onChange, device)
  // What people change first depends on the element: text elements open Typography at the top, everything else Background.
  // Shape dividers belong to sections, so elements inside a column do not offer them.
  const elementDef = blockType ? getElementDef(blockType) : undefined
  const textFirst = variant === 'block' && elementDef?.category === 'text'
  const sectionLevel = variant === 'block' && !elementDef
  const [query, setQuery] = useState('')
  const [only, setOnly] = useState(false)
  const set = <K extends keyof BlockStyle>(key: K, next: BlockStyle[K]) => {
    const updated = { ...value }
    if (next === undefined || next === '' || next === null) {
      delete updated[key]
    } else {
      updated[key] = next
    }
    onChange(updated)
  }

  const typographyGroup = (
    <Acc g="typography" title={t('dp.section.typography')} defaultOpen={textFirst}>
      <TypographyControls value={value} onChange={onChange} ctl={resp} />
    </Acc>
  )

  return (
    <DesignCtx.Provider value={{ value, onChange, query, only, blocked }}>
    <div className="ve-design">
      <StylePresets value={value} onChange={onChange} device={device} />
      <div className="ve-d51-top">
        <input
          type="search"
          className="ve-d51-search"
          placeholder={t('dp.search')}
          aria-label={t('dp.search')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <label className="ve-d51-only">
          <input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />
          <span>{t('dp.onlyChanged')}</span>
        </label>
      </div>
      {/* Device tools matter only while previewing tablet or mobile; on desktop just say when something differs. */}
      <div className="ve-d51-devbar" role="group" aria-label={t('dp.device.overrides')}>
        {device !== 'desktop' && (
          <Tooltip text={t('tip.copyDesktopValues', { d: t(device === 'tablet' ? 'dp.device.tablet' : 'dp.device.mobile') })}><button
            type="button"
            className="ve-btn ve-btn--ghost"
            onClick={() => onChange(copyDesktopToDevice(value, device))}
          >
            {t(device === 'tablet' ? 'dp.device.copyToTablet' : 'dp.device.copyToMobile')}
          </button></Tooltip>
        )}
        {(['tablet', 'mobile'] as const).some((d) => hasDeviceOverrides(value, d)) && (
          <Tooltip text={t('dp.device.differ')}><span className="ve-d51-badge">
            <span className="ve-d51-dot" aria-hidden="true" />
            {t('dp.device.overridesOn', {
              devices: (['tablet', 'mobile'] as const).filter((d) => hasDeviceOverrides(value, d)).map((d) => t(d === 'tablet' ? 'dp.device.tablet' : 'dp.device.mobile')).join(', '),
            })}
          </span></Tooltip>
        )}
        {device !== 'desktop' && hasDeviceOverrides(value, device) && (
          <button type="button" className="ve-d51-reset" onClick={() => onChange(clearDeviceOverrides(value, device))}>
            {t('dp.device.clearOverrides')}
          </button>
        )}
      </div>
      {device !== 'desktop' && <p className="ve-row__help ve-d51-devhelp">{t('dp.fk.breakpoints', { tablet: DEFAULT_BREAKPOINTS.tablet, mobile: DEFAULT_BREAKPOINTS.mobile })}</p>}
      {textFirst && typographyGroup}
      <Acc g="background" title={t('dp.section.background')} defaultOpen={!textFirst}>
        <NormalHoverTabs
          hoverSet={['hoverBgColor', 'hoverBgImageUrl', 'hoverGradFrom', 'hoverGradTo', 'hoverGradAngle'].some((k) => (value as Record<string, unknown>)[k] !== undefined)}
          normal={
            <>
        <SelectRow
          label={t('dp.field.type')}
          value={value.bgType || 'none'}
          options={[
            { label: t('dp.opt.none'), value: 'none' },
            { label: t('dp.lit.solid_colour'), value: 'color' },
            { label: t('dp.opt.gradient'), value: 'gradient' },
            { label: t('dp.lit.image'), value: 'image' },
            { label: t('dp.lit.video'), value: 'video' },
            { label: t('dp.lit.slideshow'), value: 'slideshow' },
          ]}
          applied={value.bgType !== undefined}
          onReset={() => set('bgType', undefined)}
          onChange={(v) => set('bgType', v === 'none' ? undefined : (v as BlockStyle['bgType']))}
        />

        {value.bgType === 'color' && (
          <ColorRow label={t('dp.field.colour')} value={(resp.own('bgColor') as string | undefined)} onChange={(v) => resp.set('bgColor', v)} />
        )}

        {value.bgType === 'gradient' && (
          <>
            <SelectRow
              label={t('ve.lit.dp_gradient_type')}
              value={value.bgGradientKind ?? 'linear'}
              options={[{ label: t('ve.lit.dp_linear'), value: 'linear' }, { label: t('ve.lit.dp_radial'), value: 'radial' }, { label: t('ve.lit.dp_conic'), value: 'conic' }]}
              applied={value.bgGradientKind !== undefined}
              onReset={() => set('bgGradientKind', undefined)}
              onChange={(v) => set('bgGradientKind', v === 'linear' ? undefined : (v as BlockStyle['bgGradientKind']))}
            />
            <SelectRow
              label={t('ve.lit.dp_animate_gradient')}
              value={value.bgGradientFlow ?? 'off'}
              options={[{ label: t('ve.lit.dp_still'), value: 'off' }, { label: t('ve.lit.dp_slow_drift'), value: 'slow' }, { label: t('ve.lit.dp_medium_drift'), value: 'medium' }, { label: t('ve.lit.dp_fast_drift'), value: 'fast' }]}
              applied={value.bgGradientFlow !== undefined}
              onReset={() => set('bgGradientFlow', undefined)}
              onChange={(v) => set('bgGradientFlow', v === 'slow' || v === 'medium' || v === 'fast' ? v : undefined)}
            />
            <ColorRow label={t('dp.field.from')} value={value.bgGradientFrom} onChange={(v) => set('bgGradientFrom', v)} />
            <ColorRow label={t('ve.lit.dp_middle_colour')} value={value.bgGradientMid} onChange={(v) => set('bgGradientMid', v)} />
            {value.bgGradientMid && <NumberRow label={t('ve.lit.dp_middle_stop')} value={value.bgGradientMidPos} min={0} max={100} onChange={(v) => set('bgGradientMidPos', v)} />}
            {value.bgGradientMid && <ColorRow label={t('dp.fk.stop2_colour')} value={value.bgGradientMid2} onChange={(v) => set('bgGradientMid2', v)} />}
            {value.bgGradientMid2 && <NumberRow label={t('dp.fk.stop2_pos')} value={value.bgGradientMid2Pos} min={0} max={100} onChange={(v) => set('bgGradientMid2Pos', v)} />}
            {value.bgGradientMid2 && <ColorRow label={t('dp.fk.stop3_colour')} value={value.bgGradientMid3} onChange={(v) => set('bgGradientMid3', v)} />}
            {value.bgGradientMid3 && <NumberRow label={t('dp.fk.stop3_pos')} value={value.bgGradientMid3Pos} min={0} max={100} onChange={(v) => set('bgGradientMid3Pos', v)} />}
            <ColorRow label={t('dp.field.to')} value={value.bgGradientTo} onChange={(v) => set('bgGradientTo', v)} />
            <NumberRow
              label={t('dp.field.angle_deg')}
              value={value.bgGradientAngle}
              onChange={(v) => set('bgGradientAngle', v)}
              min={0}
              max={360}
            />
          </>
        )}

        {value.bgType === 'image' && (
          <>
            <ImageRow
              label={t('dp.field.image')}
              url={value.bgImageUrl}
              onPick={(id, url) => onChange({ ...value, bgImage: id, bgImageUrl: url })}
              onClear={() => onChange({ ...value, bgImage: null, bgImageUrl: null })}
            />
            {resp.device !== 'desktop' && (
              <ImageRow
                label={t('dp.fk.device_image')}
                url={resp.own('bgImageUrl') as string | undefined}
                onPick={(_id, url) => resp.set('bgImageUrl', url)}
                onClear={() => resp.reset('bgImageUrl')}
              />
            )}
            <NumberRow
              label={t('dp.field.dark_overlay')}
              value={value.bgOverlay}
              onChange={(v) => set('bgOverlay', v)}
              min={0}
              max={100}
            />
            <BgImagePlacement value={value} set={set} />
            <ParallaxBgControls value={value} onChange={onChange} />
          </>
        )}

        {value.bgType === 'slideshow' && <SlideshowControls value={value} onChange={onChange} />}

        {value.bgType === 'video' && (
          <>
            <TextRow
              label={t('dp.field.video_url')}
              value={value.bgVideoUrl || undefined}
              placeholder="https://... or /media/clip.mp4"
              help={
                value.bgVideoUrl && !isSafeMediaUrl(value.bgVideoUrl, 'video')
                  ? t('ve.lit.dp_video_link_unusable')
                  : t('ve.lit.dp_video_link_help')
              }
              onChange={(v) => set('bgVideoUrl', v)}
            />
            <ImageRow
              label={t('dp.field.poster_image')}
              url={value.bgVideoPoster}
              onPick={(_id, url) => set('bgVideoPoster', url)}
              onClear={() => set('bgVideoPoster', undefined)}
            />
            <CheckRow
              label={t('dp.field.loop')}
              checked={value.bgVideoLoop !== false}
              applied={value.bgVideoLoop === false}
              onReset={() => set('bgVideoLoop', undefined)}
              help={t('dp.lit.turn_off_to_play_once_and_hold_the_last')}
              onChange={(v) => set('bgVideoLoop', v ? undefined : false)}
            />
          </>
        )}

        {value.bgType !== 'image' && value.parallax === 'background' && (
          <p className="ve-row__help">{t('dp.lit.parallax_needs_the_background_type_set_t')}</p>
        )}

        <p className="ve-row__label">{t('dp.field.overlay')}</p>
        <SelectRow
          label={t('dp.field.type')}
          value={value.overlayType || 'none'}
          options={[
            { label: t('dp.opt.none'), value: 'none' },
            { label: t('dp.lit.colour'), value: 'color' },
            { label: t('dp.opt.gradient'), value: 'gradient' },
          ]}
          applied={value.overlayType !== undefined}
          onReset={() => set('overlayType', undefined)}
          onChange={(v) => set('overlayType', v === 'none' ? undefined : (v as BlockStyle['overlayType']))}
        />
        {value.overlayType === 'color' && (
          <ColorRow label={t('dp.field.colour')} value={value.overlayColor} onChange={(v) => set('overlayColor', v)} />
        )}
        {value.overlayType === 'gradient' && (
          <>
            <ColorRow label={t('dp.field.from')} value={value.overlayColor} onChange={(v) => set('overlayColor', v)} />
            <ColorRow label={t('dp.field.to')} value={value.overlayColor2} onChange={(v) => set('overlayColor2', v)} />
            <NumberRow
              label={t('dp.field.angle_deg')}
              value={value.overlayAngle}
              onChange={(v) => set('overlayAngle', v)}
              min={0}
              max={360}
            />
          </>
        )}
        {value.overlayType && value.overlayType !== 'none' && (
          <>
            <FxRange k="overlayOpacity" label={t('dp.field.opacity')} unit="%" value={value} onChange={onChange} def={50} min={0} max={100} />
            <SelectRow
              label={t('dp.field.blend_mode')}
              value={value.overlayBlend || 'normal'}
              options={[
                { label: t('dp.opt.normal'), value: 'normal' },
                { label: t('dp.lit.multiply'), value: 'multiply' },
                { label: t('dp.lit.screen'), value: 'screen' },
                { label: t('dp.lit.overlay'), value: 'overlay' },
                { label: t('dp.lit.soft_light'), value: 'soft-light' },
                { label: t('dp.lit.colour'), value: 'color' },
                { label: t('dp.lit.luminosity'), value: 'luminosity' },
              ]}
              applied={value.overlayBlend !== undefined}
              onReset={() => set('overlayBlend', undefined)}
              onChange={(v) => set('overlayBlend', v === 'normal' ? undefined : (v as BlockStyle['overlayBlend']))}
            />
          </>
        )}

        <FxRange k="noise" label={t('dp.field.noise')} unit="%" value={value} onChange={onChange} def={0} min={0} max={100} help={t('dp.lit.film_grain_over_the_background_and_gradi')} />

        {variant === 'block' && (
          <>
            <p className="ve-row__label">{t('dp.field.animated_background')}</p>
            <BackgroundEffectControls value={value} onChange={onChange} />
          </>
        )}
            </>
          }
          hover={
            <>
              <ColorRow label={t('dp.field.background')} value={value.hoverBgColor} onChange={(v) => set('hoverBgColor', v)} />
              <ImageRow label={t('dp.fk.hover_image')} url={value.hoverBgImageUrl} onPick={(_id, url) => set('hoverBgImageUrl', url ?? undefined)} onClear={() => set('hoverBgImageUrl', undefined)} />
              <ColorRow label={t('ve.lit.dp_gradient_from')} value={value.hoverGradFrom} onChange={(v) => set('hoverGradFrom', v)} />
              <ColorRow label={t('ve.lit.dp_gradient_to')} value={value.hoverGradTo} onChange={(v) => set('hoverGradTo', v)} />
              <FxRange k="hoverGradAngle" label={t('dp.field.gradient_angle')} unit="deg" value={value} onChange={onChange} def={180} min={0} max={360} />
              <FxRange k="hoverTransitionMs" label={t('dp.field.transition')} unit="ms" value={value} onChange={onChange} def={150} min={0} max={2000} step={10} />
            </>
          }
        />
      </Acc>

      <Acc g="hover" title={t('dp.section.hover')}>
        <StateTabs value={value} onChange={onChange} />
      </Acc>

      <Acc g="spacing" title={t('dp.section.spacing')} defaultOpen={device !== 'desktop'}>
        <UnitRow ctl={resp} k="paddingUnit" label={t('dp.lit.padding_unit')} />
        <LinkedSides ctl={resp} keys={PADDING_SIDE_KEYS} noun={t('ve.x.designPanel.padding')} min={0} />
        <HeightRows ctl={resp} />
        <SizeLimitRows ctl={resp} />
        <UnitRow ctl={resp} k="marginUnit" label={t('dp.lit.margin_unit')} />
        <LinkedSides ctl={resp} keys={MARGIN_SIDE_KEYS} noun={t('ve.x.designPanel.margin')} />
      </Acc>

      <Acc g="border" title={t('dp.section.border')}>
        <NormalHoverTabs
          hoverSet={['hoverBorderColor', 'hoverBorderRadius', 'hoverBorderWidth', 'hoverBoxShadow'].some((k) => (value as Record<string, unknown>)[k] !== undefined)}
          normal={
            <>
        <LengthField ctl={resp} k="borderWidth" unitKey="borderWidthUnit" label={t('dp.fk.border_width')} />
        {Boolean(resp.effective('borderWidth')) && (
          <>
            <SelectRow
              label={t('dp.field.border_style')}
              value={(resp.effective('borderStyle') as string | undefined) || 'solid'}
              resp={resp.resp('borderStyle')}
              applied={resp.own('borderStyle') !== undefined}
              onReset={() => resp.reset('borderStyle')}
              options={[
                { label: t('dp.lit.solid'), value: 'solid' },
                { label: t('dp.lit.dashed'), value: 'dashed' },
                { label: t('dp.lit.dotted'), value: 'dotted' },
                { label: t('ve.lit.dp_double'), value: 'double' },
              ]}
              onChange={(v) => resp.set('borderStyle', v)}
            />
            <ColorRow label={t('dp.field.border_colour')} value={resp.own('borderColor') as string | undefined} onChange={(v) => resp.set('borderColor', v)} />
          </>
        )}
        <NumberRow
          label={t('dp.field.corner_radius_px')}
          value={value.borderRadius}
          onChange={(v) => set('borderRadius', v)}
          onReset={() => set('borderRadius', undefined)}
          min={0}
        />
        <div className="ve-row"><UnitSelect ctl={resp} unitKey="radiusUnit" label={t('dp.fk.radius_unit')} defaultLabel="px" units={['%', 'em', 'rem', 'vw', 'vh']} /></div>
        <RadiusCorners ctl={resp} linked={value.radiusLinked === true} onLinked={(b) => set('radiusLinked', b ? true : undefined)} />
        <SelectRow
          label={t('dp.field.shadow')}
          value={value.boxShadow || 'none'}
          options={localOptions(BOX_SHADOW_OPTIONS, t)}
          applied={value.boxShadow !== undefined}
          onReset={() => set('boxShadow', undefined)}
          onChange={(v) => set('boxShadow', v === 'none' ? undefined : (v as BlockStyle['boxShadow']))}
        />
        <BorderSidesPopover value={value} patch={(p) => onChange({ ...value, ...p } as BlockStyle)} />
        <BoxShadowPopover value={value} patch={(p) => onChange({ ...value, ...p } as BlockStyle)} />
            </>
          }
          hover={
            <>
              <ColorRow label={t('dp.field.border_colour')} value={value.hoverBorderColor} onChange={(v) => set('hoverBorderColor', v)} />
              <NumberRow label={t('dp.fk.hover_border_width')} value={value.hoverBorderWidth} min={0} max={50} onChange={(v) => set('hoverBorderWidth', v)} onReset={() => set('hoverBorderWidth', undefined)} />
              <NumberRow label={t('dp.lit.corner_radius')} value={value.hoverBorderRadius} min={0} max={200} onChange={(v) => set('hoverBorderRadius', v)} onReset={() => set('hoverBorderRadius', undefined)} />
              <SelectRow
                label={t('dp.field.shadow')}
                value={value.hoverBoxShadow || ''}
                options={[{ label: t('dp.lit.same_as_normal'), value: '' }, ...localOptions(BOX_SHADOW_OPTIONS, t)]}
                applied={value.hoverBoxShadow !== undefined}
                onReset={() => set('hoverBoxShadow', undefined)}
                onChange={(v) => set('hoverBoxShadow', (v || undefined) as BlockStyle['hoverBoxShadow'])}
              />
            </>
          }
        />
      </Acc>

      <Acc g="layout" title={t('dp.section.layout')}>
        {variant === 'block' && (
          <SelectRow
            label={t('dp.field.width')}
            value={value.width || 'contained'}
            options={[
              { label: t('dp.lit.contained'), value: 'contained' },
              { label: t('dp.lit.wide'), value: 'wide' },
              { label: t('dp.opt.fullWidth'), value: 'full' },
            ]}
            applied={value.width !== undefined}
            onReset={() => set('width', undefined)}
            onChange={(v) => set('width', v as BlockStyle['width'])}
          />
        )}
        <RespSelect
          ctl={resp}
          k="textAlign"
          label={t('dp.field.text_alignment')}
          options={[
            { label: t('dp.lit.left'), value: 'left' },
            { label: t('dp.opt.centre'), value: 'center' },
            { label: t('dp.lit.right'), value: 'right' },
            { label: t('ve.lit.dp_justify'), value: 'justify' },
          ]}
          defaultLabel={t('dp.lit.default')}
        />
        <ColorRow label={t('dp.field.text_colour')} value={value.textColor} onChange={(v) => set('textColor', v)} />
      </Acc>

      {!textFirst && typographyGroup}

      {variant === 'block' && (
        <Acc g="position" title={t('dp.section.position')}>
          <RespSelect
            ctl={resp}
            k="selfAlign"
            label={t('dp.lit.align_self')}
            options={[
              { label: t('dp.lit.stretch_fill_the_column'), value: 'stretch' },
              { label: t('dp.lit.left_start'), value: 'start' },
              { label: t('dp.opt.centre'), value: 'center' },
              { label: t('dp.lit.right_end'), value: 'end' },
            ]}
            defaultLabel={t('dp.lit.default')}
          />
          <RespNumber ctl={resp} k="order" label={t('ve.lit.dp_order_in_column')} min={-20} max={20} />
          <RespSelect
            ctl={resp}
            k="selfWidth"
            label={t('dp.field.width')}
            options={[
              { label: t('dp.opt.fitContent'), value: 'auto' },
              { label: t('dp.opt.fullWidth'), value: 'full' },
              { label: t('dp.lit.custom'), value: 'custom' },
            ]}
            defaultLabel={t('dp.lit.automatic')}
          />
          {resp.effective('selfWidth') === 'custom' && (
            <>
              <RespNumber ctl={resp} k="selfWidthPercent" label={t('dp.lit.custom_width')} min={1} />
              <UnitRow ctl={resp} k="selfWidthPercentUnit" label={t('dp.lit.width_unit')} def="%" />
            </>
          )}
        </Acc>
      )}

      {sectionLevel && (
      <Acc g="dividers" title={t('dp.section.dividers')}>
        <DividerControls
          label={t('dp.field.top')}
          shape={value.dividerTop}
          color={value.dividerTopColor}
          height={value.dividerTopHeight}
          flip={value.dividerTopFlip}
          width={value.dividerTopWidth}
          invert={value.dividerTopInvert}
          front={value.dividerTopFront}
          onWidth={(v) => set('dividerTopWidth', v)}
          onInvert={(v) => set('dividerTopInvert', v)}
          onFront={(v) => set('dividerTopFront', v)}
          anim={value.dividerTopAnim}
          speed={value.dividerTopSpeed}
          onAnim={(v) => set('dividerTopAnim', v)}
          onSpeed={(v) => set('dividerTopSpeed', v)}
          onShape={(v) => set('dividerTop', v)}
          onColor={(v) => set('dividerTopColor', v)}
          onHeight={(v) => set('dividerTopHeight', v)}
          onFlip={(v) => set('dividerTopFlip', v)}
          device={device}
          pos="Top"
          styleValue={value}
          onStyle={onChange}
        />
        <DividerControls
          label={t('dp.field.bottom')}
          shape={value.dividerBottom}
          color={value.dividerBottomColor}
          height={value.dividerBottomHeight}
          flip={value.dividerBottomFlip}
          width={value.dividerBottomWidth}
          invert={value.dividerBottomInvert}
          front={value.dividerBottomFront}
          onWidth={(v) => set('dividerBottomWidth', v)}
          onInvert={(v) => set('dividerBottomInvert', v)}
          onFront={(v) => set('dividerBottomFront', v)}
          anim={value.dividerBottomAnim}
          speed={value.dividerBottomSpeed}
          onAnim={(v) => set('dividerBottomAnim', v)}
          onSpeed={(v) => set('dividerBottomSpeed', v)}
          onShape={(v) => set('dividerBottom', v)}
          onColor={(v) => set('dividerBottomColor', v)}
          onHeight={(v) => set('dividerBottomHeight', v)}
          onFlip={(v) => set('dividerBottomFlip', v)}
          device={device}
          pos="Bottom"
          styleValue={value}
          onStyle={onChange}
        />
      </Acc>
      )}

      {variant === 'block' && (
        <Acc g="effects" title={t('dp.section.effects')}>
          <EffectsControls value={value} onChange={onChange} device={device} />
        </Acc>
      )}

      <Acc g="advanced" title={t('dp.section.transformFilters')}>
        <AdvancedControls value={value} onChange={onChange} ctl={resp} />
      </Acc>

      {/* One Visibility group: hide on this device, then the show/hide rules. */}
      <Acc g="conditions" title={t('visibility.label')}>
        <CheckRow
          label={t(device === 'desktop' ? 'dp.device.hideOnDesktop' : device === 'tablet' ? 'dp.device.hideOnTablet' : 'dp.device.hideOnMobile')}
          checked={Boolean(resp.own('hide'))}
          onChange={(v) => resp.set('hide', v || undefined)}
          resp={{ device, overridden: false }}
        />
        <ConditionControls value={value} onChange={onChange} />
      </Acc>

      <Acc g="interactions" title={t('interactions.title')}>
        <InteractionControls value={value} onChange={onChange} />
      </Acc>

      {/* Advanced: anchor, extra classes and style classes. */}
      <Acc g="visibility" title={t('dp.section.advanced')}>
        <TextRow
          label={t('dp.lit.anchor_id')}
          value={value.anchorId}
          placeholder={t('ve.nav.anchorPlaceholder')}
          help={t('dp.lit.link_straight_to_this_section_with_your')}
          onChange={(v) => set('anchorId', v.replace(/[^A-Za-z0-9_-]/g, '-').replace(/^[^A-Za-z]+/, '').slice(0, 64) || undefined)}
        />
        <TextRow
          label={t('dp.lit.extra_css_class')}
          value={value.customClass}
          onChange={(v) => set('customClass', v)}
        />
        <StyleClassControls value={value} onChange={onChange} />
        <TextRow
          label={t('ve.lit.dp_make_block_link')}
          value={value.wrapLink}
          placeholder="https://... or /page"
          help={t('ve.lit.dp_block_link_help')}
          onChange={(v) => set('wrapLink', v)}
        />
        {value.wrapLink && (
          <>
            <TextRow
              label={t('ve.lit.dp_link_label_sr')}
              value={value.wrapLinkLabel}
              placeholder={t('ve.x.designPanel.linkLabelExample')}
              onChange={(v) => set('wrapLinkLabel', v)}
            />
            <CheckRow label={t('ve.lit.dp_open_new_tab')} checked={Boolean(value.wrapLinkNewTab)} onChange={(v) => set('wrapLinkNewTab', v || undefined)} />
            <CheckRow label={t('ve.lit.dp_add_nofollow')} checked={Boolean(value.wrapLinkNoFollow)} onChange={(v) => set('wrapLinkNoFollow', v || undefined)} />
            <CheckRow label={t('ve.lit.dp_add_sponsored')} checked={Boolean(value.wrapLinkSponsored)} onChange={(v) => set('wrapLinkSponsored', v || undefined)} />
            <CheckRow label={t('ve.lit.dp_add_ugc')} checked={Boolean(value.wrapLinkUgc)} onChange={(v) => set('wrapLinkUgc', v || undefined)} />
          </>
        )}
        <NumberRow
          label={t('ve.lit.dp_read_more_clamp_height')}
          value={value.collapseHeight}
          min={40}
          max={1200}
          help={t('ve.lit.dp_read_more_clamp_help')}
          onChange={(v) => set('collapseHeight', v)}
        />
        {value.collapseHeight !== undefined && (
          <>
            <TextRow label={t('ve.lit.dp_expand_button_text')} value={value.collapseMore} placeholder={t('ve.lit.dp_read_more')} onChange={(v) => set('collapseMore', v)} />
            <TextRow label={t('ve.lit.dp_collapse_button_text')} value={value.collapseLess} placeholder={t('ve.lit.dp_show_less')} onChange={(v) => set('collapseLess', v)} />
          </>
        )}
      </Acc>
    </div>
    </DesignCtx.Provider>
  )
}

const ALL_DESIGN_KEYS: string[] = Array.from(new Set(Object.values(GROUP_KEYS).flat()))

/* -------------------------------------------------------------------------- */
/* Small control primitives                                                   */
/* -------------------------------------------------------------------------- */

type DesignCtxValue = { value: BlockStyle; onChange: (next: BlockStyle) => void; query: string; only: boolean; blocked: string[] }
const DesignCtx = createContext<DesignCtxValue | null>(null)

/** A top-level Design accordion: modified dot, group Reset, and search / "Only changed" filtering. */
const Acc: React.FC<{ g: string; title: string; defaultOpen?: boolean; children: React.ReactNode }> = ({ g, title, defaultOpen, children }) => {
  const ctx = useContext(DesignCtx)
  const keys = GROUP_KEYS[g] ?? []
  const modified = ctx ? groupModified(ctx.value, keys) : false
  const lockState = ctx && groupFullyBlocked(keys, ctx.blocked) ? 'all' : ctx && keys.some((k) => ctx.blocked.includes(k)) ? 'some' : undefined
  if (ctx) {
    if (!matchesQuery(ctx.query, title, GROUP_SEARCH[g] ?? '')) return null
    if (ctx.only && !modified) return null
  }
  const searching = Boolean(ctx && ctx.query.trim())
  return (
    <Accordion
      title={title}
      defaultOpen={defaultOpen || searching}
      modified={modified}
      locked={lockState}
      onReset={ctx && lockState !== 'all' ? () => ctx.onChange(resetToTheme(ctx.value as Record<string, unknown>, keys, ctx.blocked) as BlockStyle) : undefined}
    >
      {children}
    </Accordion>
  )
}

export const Accordion: React.FC<{
  title: string
  defaultOpen?: boolean
  modified?: boolean
  onReset?: () => void
  /** 'all': every setting here is locked for this person (read only). 'some': a few are. */
  locked?: 'all' | 'some'
  children: React.ReactNode
}> = ({
  title,
  defaultOpen = false,
  modified = false,
  onReset,
  locked,
  children,
}) => {
  const t = useAdminT()
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className={`ve-acc ${open ? 've-acc--open' : ''}`}>
      <button type="button" className="ve-acc__head" onClick={() => setOpen(!open)}>
        <span>
          {title}
          {locked && <Tooltip text={locked === 'all' ? t('ve.lit.dp_locked_all') : t('ve.lit.dp_locked_some')}><span role="img" aria-label={t('ve.nav.locked')} data-testid="ve-setting-lock">{' '}{String.fromCodePoint(0x1f512)}</span></Tooltip>}
          {modified && <Tooltip text={t('dp.changed')}><span className="ve-d51-dot" aria-label={t('dp.changed')} /></Tooltip>}
        </span>
        <span className="ve-acc__chev">{open ? String.fromCodePoint(0x25be) : String.fromCodePoint(0x25b8)}</span>
      </button>
      {modified && onReset && (
        <button type="button" className="ve-d51-reset" onClick={onReset} aria-label={t('ve.lit.dp_reset_named', { name: title })}>
          {t('dp.reset')}
        </button>
      )}
      {open && <div className="ve-acc__body">{locked === 'all' ? <fieldset disabled style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>{children}</fieldset> : children}</div>}
    </div>
  )
}

/** What a responsive control needs to show: which device it edits and whether that device overrides the one above. */
export type RowResp = { device: EditDevice; overridden: boolean; onReset?: () => void }

const DEVICE_LABEL: Record<EditDevice, UiStringKey> = { desktop: 've.top.desktop', tablet: 've.top.tablet', mobile: 've.top.mobile' }
const DEVICE_WORD: Record<EditDevice, UiStringKey> = { desktop: 'dp.lit.desktop', tablet: 'dp.device.tablet', mobile: 'dp.device.mobile' }

/** A small monitor / tablet / phone glyph (inline SVG, no icon dependency). */
export const DeviceIcon: React.FC<{ device: EditDevice }> = ({ device }) => (
  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {device === 'desktop' && (
      <>
        <rect x="3" y="4" width="18" height="12" rx="1.5" />
        <path d="M9 20h6M12 16v4" />
      </>
    )}
    {device === 'tablet' && (
      <>
        <rect x="5" y="3" width="14" height="18" rx="2" />
        <path d="M11 18h2" />
      </>
    )}
    {device === 'mobile' && (
      <>
        <rect x="8" y="3" width="8" height="18" rx="2" />
        <path d="M11 18h2" />
      </>
    )}
  </svg>
)

/**
 * A setting row. `applied` marks a value that is set (the dot) and `onReset` clears just this
 * setting. Responsive rows that already show an inherited-value reset keep that button instead.
 */
export const Row: React.FC<{ label: string; help?: string; resp?: RowResp; applied?: boolean; onReset?: () => void; children: React.ReactNode }> = ({ label, help, resp, applied, onReset, children }) => {
  const t = useAdminT()
  const showApplied = applied === true
  const showSettingReset = showApplied && Boolean(onReset) && !resp?.overridden
  return (
  <label className="ve-row">
    <span className="ve-row__label">
      {label}
      {showApplied && <Tooltip text={t('dp.changed')}><span className="ve-d51-dot" aria-label={t('dp.changed')} role="img" /></Tooltip>}
      {showSettingReset && (
        <Tooltip text={t('dp.resetDefault')}><button
          type="button"
          className="ve-dev__reset"
          onClick={(e) => {
            e.preventDefault()
            onReset?.()
          }}
          aria-label={`${t('dp.resetDefault')}: ${label}`}
        >
          {t('dp.reset')}
        </button></Tooltip>
      )}
      {resp && (
        <Tooltip text={t('tip.appliesTo', { device: t(DEVICE_WORD[resp.device]) })}><span className={`ve-dev ${resp.device !== 'desktop' ? 've-dev--on' : ''}`}>
          <DeviceIcon device={resp.device} />
          <span className="ve-sr">{t(DEVICE_LABEL[resp.device])}</span>
        </span></Tooltip>
      )}
      {resp?.overridden && resp.onReset && (
        <Tooltip text={t('dp.resetInherited')}><button
          type="button"
          className="ve-dev__reset"
          onClick={(e) => {
            e.preventDefault()
            resp.onReset?.()
          }}
          aria-label={t('ve.lit.dp_reset_inherited_named', { name: label })}
        >
          {t('dp.reset')}
        </button></Tooltip>
      )}
    </span>
    {children}
    {help && <span className="ve-row__help">{help}</span>}
  </label>
  )
}

export const OPTION_LABEL_KEYS: Record<string, UiStringKey> = {
  'None': 'dp.opt.none',
  'Aurora': 've.x.designPanel.optAurora',
  'Mesh gradient': 've.x.designPanel.optMeshGradient',
  'Gradient shift': 've.x.designPanel.optGradientShift',
  'Film grain': 've.x.designPanel.optFilmGrain',
  'Dots': 've.x.designPanel.optDots',
  'Grid': 've.x.designPanel.optGrid',
  'Particles': 've.x.designPanel.optParticles',
  'Normal': 'dp.state.normal',
  'Multiply': 'dp.lit.multiply',
  'Screen': 'dp.lit.screen',
  'Overlay': 'dp.lit.overlay',
  'Darken': 've.x.designPanel.optDarken',
  'Lighten': 've.x.designPanel.optLighten',
  'Color dodge': 've.x.designPanel.optColorDodge',
  'Color burn': 've.x.designPanel.optColorBurn',
  'Hard light': 've.x.designPanel.optHardLight',
  'Soft light': 'dp.lit.soft_light',
  'Difference': 've.x.designPanel.optDifference',
  'Exclusion': 've.x.designPanel.optExclusion',
  'Hue': 've.x.designPanel.optHue',
  'Saturation': 've.x.designPanel.optSaturation',
  'Color': 've.x.designPanel.optColor',
  'Luminosity': 'dp.lit.luminosity',
  'Slow': 've.x.designPanel.optSlow',
  'Medium': 'dp.lit.medium',
  'Fast': 've.x.designPanel.optFast',
  'Glow': 've.x.designPanel.optGlow',
  'Conic spin': 've.x.designPanel.optConicSpin',
  'Small': 'dp.lit.small',
  'Large': 'dp.lit.large',
  'Theme heading font': 've.x.designPanel.optThemeHeadingFont',
  'Theme body font': 've.x.designPanel.optThemeBodyFont',
  'Lift': 'dp.lit.lift',
  'Zoom': 'interactions.effect.zoom',
  'Zoom in': 've.x.designPanel.optZoomIn',
  'Zoom out': 've.x.designPanel.optZoomOut',
  'Pan': 've.x.designPanel.optPan',
  'Circle': 'dp.lit.circle',
  'Rounded corners': 've.x.designPanel.optRoundedCorners',
  'Blob': 've.x.designPanel.optBlob',
  'Hexagon': 've.x.designPanel.optHexagon',
  'Diamond': 've.x.designPanel.optDiamond',
  'Arch': 've.x.designPanel.optArch',
  'Triangle': 've.x.designPanel.optTriangle',
  'Wave': 've.x.designPanel.optWave',
  'Morphing blob (animated)': 've.x.designPanel.optMorphingBlob',
  'Repel': 've.x.designPanel.optRepel',
  'Attract': 've.x.designPanel.optAttract',
  'Connect': 'planner.conn.connect',
  'Spotlight': 've.x.designPanel.optSpotlight',
  'Tilt': 've.x.designPanel.optTilt',
  'Magnetic': 've.x.designPanel.optMagnetic',
  'Follow the pointer': 've.x.designPanel.optFollowPointer',
  'Static': 've.x.designPanel.optStatic',
  'Relative': 've.x.designPanel.optRelative',
  'Absolute': 've.x.designPanel.optAbsolute',
  'Fixed': 've.x.designPanel.optFixed',
  'Sticky': 've.x.designPanel.optSticky',
  'Linear': 've.lit.dp_linear',
  'Ease': 've.x.designPanel.optEase',
  'Ease in': 've.x.designPanel.optEaseIn',
  'Ease out': 've.x.designPanel.optEaseOut',
  'Ease in-out': 've.x.designPanel.optEaseInOut',
  'Fade': 've.lit.fp_fade',
  'Fade up': 've.x.designPanel.optFadeUp',
  'Fade down': 've.x.designPanel.optFadeDown',
  'Slide from right': 've.x.designPanel.optSlideFromRight',
  'Slide from left': 've.x.designPanel.optSlideFromLeft',
  'Blur in': 've.x.designPanel.optBlurIn',
  'Slide': 've.x.designPanel.optSlide',
  'Gradient': 'dp.opt.gradient',
  'Outline': 've.x.designPanel.optOutline',
  'Drift': 've.x.designPanel.optDrift',
  'Layers': 've.x.designPanel.optLayers',
  'Float': 've.x.designPanel.optFloat',
  'Layered waves': 've.x.designPanel.optLayeredWaves',
  'Curve': 've.x.designPanel.optCurve',
  'Asymmetric curve': 've.x.designPanel.optAsymmetricCurve',
  'Arrow': 've.x.designPanel.optArrow',
  'Zigzag': 've.x.designPanel.optZigzag',
  'Clouds': 've.x.designPanel.optClouds',
  'Drips': 've.x.designPanel.optDrips',
  'Mountains': 've.x.designPanel.optMountains',
  'Double slant': 've.x.designPanel.optDoubleSlant',
  'Pill': 've.x.designPanel.optPill',
  'Steps': 've.x.designPanel.optSteps',
  'Spikes': 've.x.designPanel.optSpikes',
  'Book': 've.x.designPanel.optBook',
  'Split': 've.x.designPanel.optSplit',
  'Tilt with opacity': 've.x.designPanel.optTiltOpacity',
  'Curve with opacity': 've.x.designPanel.optCurveOpacity',
  'Fan': 've.x.designPanel.optFan',
}

export const localOptions = (options: ReadonlyArray<{ label: string; value: string }>, t: (key: UiStringKey) => string) =>
  options.map((o) => ({ label: OPTION_LABEL_KEYS[o.label] ? t(OPTION_LABEL_KEYS[o.label]!) : o.label, value: o.value }))

const WEEKDAYS: UiStringKey[] = ['ve.x.designPanel.weekdaySun', 've.x.designPanel.weekdayMon', 've.x.designPanel.weekdayTue', 've.x.designPanel.weekdayWed', 've.x.designPanel.weekdayThu', 've.x.designPanel.weekdayFri', 've.x.designPanel.weekdaySat']

const TRIGGER_KEYS = { click: 'interactions.trigger.click', hover: 'interactions.trigger.hover', 'scroll-into-view': 'interactions.trigger.scrollIntoView', 'scroll-position': 'interactions.trigger.scrollPosition' } as const
const ACTION_KEYS = { show: 'interactions.action.show', hide: 'interactions.action.hide', 'toggle-class': 'interactions.action.toggleClass', 'open-popup': 'interactions.action.openPopup', 'open-tab': 'interactions.action.openTab', 'scroll-to-anchor': 'interactions.action.scrollToAnchor', 'play-effect': 'interactions.action.playEffect' } as const
const EFFECT_KEYS = { pulse: 'interactions.effect.pulse', shake: 'interactions.effect.shake', bounce: 'interactions.effect.bounce', flash: 'interactions.effect.flash', zoom: 'interactions.effect.zoom', 'fade-in': 'interactions.effect.fadeIn' } as const

/** Interactions: rows of trigger, action and target picked from lists. Rows are saved as typed; the sanitiser drops half-filled ones. */
const InteractionControls: React.FC<{ value: BlockStyle; onChange: (next: BlockStyle) => void }> = ({ value, onChange }) => {
  const t = useAdminT()
  const anchors = usePageAnchors()
  const rows: Interaction[] = value.interactions ?? []
  const save = (next: Interaction[]) => {
    const updated = { ...value }
    if (next.length) updated.interactions = next
    else delete updated.interactions
    onChange(updated)
  }
  const patch = (i: number, p: Partial<Interaction>) => save(rows.map((r, k) => (k === i ? { ...r, ...p } : r)))
  const add = () => save([...rows, { id: `ix${Date.now().toString(36)}`, trigger: 'click', action: 'hide', target: '' }])
  const targetOptions = [{ label: t('interactions.targetSelf'), value: '' }, ...anchors.map((a) => ({ label: `#${a}`, value: a }))]
  return (
    <>
      <p className="ve-row__help">{t('interactions.help')}</p>
      {rows.map((r, i) => (
        <div key={r.id} className="ve-d51-ixrow">
          <SelectRow
            label={t('interactions.trigger')}
            value={r.trigger}
            options={(Object.keys(TRIGGER_KEYS) as (keyof typeof TRIGGER_KEYS)[]).map((k) => ({ label: t(TRIGGER_KEYS[k]), value: k }))}
            onChange={(v) => patch(i, { trigger: v as Interaction['trigger'] })}
          />
          {r.trigger === 'scroll-position' && (
            <NumberRow label={t('interactions.scrollAt')} value={r.triggerAt} min={0} max={100000} onChange={(v) => patch(i, { triggerAt: v })} />
          )}
          <SelectRow
            label={t('interactions.action')}
            value={r.action}
            options={(Object.keys(ACTION_KEYS) as (keyof typeof ACTION_KEYS)[]).map((k) => ({ label: t(ACTION_KEYS[k]), value: k }))}
            onChange={(v) => patch(i, { action: v as Interaction['action'], ...(v === 'toggle-class' && !r.className ? { className: 'is-active' } : {}), ...(v === 'play-effect' && !r.effect ? { effect: 'pulse' as const } : {}) })}
          />
          <SelectRow
            label={t('interactions.target')}
            value={anchors.includes(r.target) || r.target === '' ? r.target : '__custom'}
            options={r.target && !anchors.includes(r.target) ? [...targetOptions, { label: `#${r.target}`, value: '__custom' }] : targetOptions}
            help={anchors.length ? undefined : t('interactions.noAnchors')}
            onChange={(v) => v !== '__custom' && patch(i, { target: v })}
          />
          {r.action === 'toggle-class' && <TextRow label={t('interactions.className')} value={r.className} onChange={(v) => patch(i, { className: v })} />}
          {r.action === 'play-effect' && (
            <SelectRow
              label={t('interactions.effect')}
              value={r.effect || ''}
              options={[{ label: '', value: '' }, ...(Object.keys(EFFECT_KEYS) as (keyof typeof EFFECT_KEYS)[]).map((k) => ({ label: t(EFFECT_KEYS[k]), value: k }))]}
              onChange={(v) => patch(i, { effect: (v || undefined) as Interaction['effect'] })}
            />
          )}
          {r.action === 'open-tab' && <NumberRow label={t('interactions.tab')} value={r.tab} min={1} max={50} onChange={(v) => patch(i, { tab: v })} />}
          <button type="button" className="ve-d51-reset" onClick={() => save(rows.filter((_, k) => k !== i))}>
            {t('interactions.remove')}
          </button>
        </div>
      ))}
      <button type="button" className="ve-d51-reset" onClick={add}>
        {t('interactions.addRow')}
      </button>
    </>
  )
}

const ConditionControls: React.FC<{ value: BlockStyle; onChange: (next: BlockStyle) => void }> = ({ value, onChange }) => {
  const t = useAdminT()
  const set = (patch: Partial<BlockStyle>) => onChange({ ...value, ...patch })
  return (
    <>
      <p className="ve-row__help">{t('ve.lit.dp_show_block_intro')}</p>
      <TextRow
        label={t('dp.lit.show_from')}
        value={value.showFrom}
        placeholder="YYYY-MM-DD"
        help={value.showFrom && !isIsoDate(value.showFrom) ? t('dp.lit.not_a_valid_date_yet_ignored_until_it_is') : t('dp.lit.date_2026_12_01_or_date_and_time_2026_12')}
        onChange={(v) => set({ showFrom: v ? v.slice(0, 32) : undefined })}
      />
      <TextRow
        label={t('dp.lit.show_until')}
        value={value.showUntil}
        placeholder="YYYY-MM-DD"
        help={value.showUntil && !isIsoDate(value.showUntil) ? t('dp.lit.not_a_valid_date_yet_ignored_until_it_is') : t('dp.lit.a_date_alone_includes_the_whole_day')}
        onChange={(v) => set({ showUntil: v ? v.slice(0, 32) : undefined })}
      />
      <SelectRow
        label={t('dp.lit.visitor')}
        value={value.showAuth || 'any'}
        options={[
          { label: t('dp.lit.anyone'), value: 'any' },
          { label: t('dp.lit.logged_in_only'), value: 'in' },
          { label: t('dp.lit.logged_out_only'), value: 'out' },
        ]}
        applied={value.showAuth !== undefined} onReset={() => set({ showAuth: undefined })} onChange={(v) => set({ showAuth: v === 'in' || v === 'out' ? v : undefined })}
      />
      <TextRow
        label={t('dp.lit.roles')}
        value={value.showRoles}
        placeholder="customer, editor"
        help={t('dp.lit.comma_list_of_role_slugs_any_one_match_s')}
        onChange={(v) => set({ showRoles: v ? v.slice(0, 200) : undefined })}
      />
      <TextRow
        label={t('dp.lit.url_contains')}
        value={value.showUrl}
        placeholder="/pricing or ?ref=news"
        help={t('dp.lit.text_the_page_path_or_query_string_must')}
        onChange={(v) => set({ showUrl: v ? v.slice(0, 120) : undefined })}
      />
      <div className="ve-row" role="group" aria-label={t('ve.lit.dp_weekdays')}>
        <span className="ve-row__label">{t('ve.lit.dp_weekdays')}</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {WEEKDAYS.map((name, i) => {
            const on = cleanDays(value.showDays).includes(i)
            return (
              <button
                key={name}
                type="button"
                className="ve-btn ve-btn--ghost"
                aria-pressed={on}
                style={on ? { outline: '2px solid currentColor', fontWeight: 700 } : undefined}
                onClick={() => {
                  const cur = cleanDays(value.showDays)
                  const next = on ? cur.filter((d) => d !== i) : [...cur, i]
                  set({ showDays: next.length > 0 && next.length < 7 ? next.sort((a, b) => a - b).join(',') : undefined })
                }}
              >
                {t(name)}
              </button>
            )
          })}
        </div>
        <span className="ve-row__help">{t('ve.lit.dp_none_selected_every_day')}</span>
      </div>
      <TextRow
        label={t('ve.lit.dp_show_from_time')}
        value={value.showFromTime}
        placeholder="HH:MM"
        help={value.showFromTime && !cleanTime(value.showFromTime) ? t('ve.lit.dp_time_invalid_help', { example: '09:00' }) : t('ve.lit.dp_daily_start_help')}
        onChange={(v) => set({ showFromTime: v ? v.slice(0, 5) : undefined })}
      />
      <TextRow
        label={t('ve.lit.dp_show_until_time')}
        value={value.showUntilTime}
        placeholder="HH:MM"
        help={value.showUntilTime && !cleanTime(value.showUntilTime) ? t('ve.lit.dp_time_invalid_help', { example: '17:00' }) : t('ve.lit.dp_daily_end_help')}
        onChange={(v) => set({ showUntilTime: v ? v.slice(0, 5) : undefined })}
      />
      <TextRow
        label={t('ve.lit.dp_page_language')}
        value={value.showLang}
        placeholder="en, fr, pt-br"
        help={t('ve.lit.dp_page_language_help')}
        onChange={(v) => set({ showLang: v ? v.slice(0, 120) : undefined })}
      />
      <div className="ve-row" role="group" aria-label={t('ve.lit.dp_devices')}>
        <span className="ve-row__label">{t('ve.lit.dp_devices')}</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {(['mobile', 'tablet', 'desktop'] as const).map((name) => {
            const cur = (value.showDevices ?? '').split(',').filter(Boolean)
            const on = cur.includes(name)
            return (
              <button
                key={name}
                type="button"
                className="ve-btn ve-btn--ghost"
                aria-pressed={on}
                style={on ? { outline: '2px solid currentColor', fontWeight: 700 } : undefined}
                onClick={() => {
                  const next = on ? cur.filter((d) => d !== name) : [...cur, name]
                  set({ showDevices: next.length > 0 && next.length < 3 ? next.join(',') : undefined })
                }}
              >
                {t(DEVICE_WORD[name])}
              </button>
            )
          })}
        </div>
        <span className="ve-row__help">{t('ve.lit.dp_devices_help')}</span>
      </div>
      <TextRow
        label={t('ve.lit.dp_query_parameter')}
        value={value.showParam}
        placeholder="utm_source=news"
        help={t('ve.lit.dp_query_parameter_help')}
        onChange={(v) => set({ showParam: v ? v.slice(0, 100) : undefined })}
      />
      <TextRow
        label={t('ve.lit.dp_cookie')}
        value={value.showCookie}
        placeholder="returning=1"
        help={t('ve.lit.dp_cookie_help')}
        onChange={(v) => set({ showCookie: v ? v.slice(0, 100) : undefined })}
      />
      <TextRow
        label={t('ve.lit.dp_visitor_country')}
        value={value.showCountry}
        placeholder="AU, NZ, GB"
        help={t('ve.lit.dp_visitor_country_help')}
        onChange={(v) => set({ showCountry: v ? v.slice(0, 120) : undefined })}
      />
      <SelectRow
        label={t('ve.lit.dp_cart')}
        value={value.showCart || 'any'}
        options={[{ label: t('cc.lit.any'), value: 'any' }, { label: t('ve.lit.dp_has_items'), value: 'full' }, { label: t('ve.lit.dp_is_empty'), value: 'empty' }]}
        applied={value.showCart !== undefined} onReset={() => set({ showCart: undefined })} onChange={(v) => set({ showCart: v === 'full' || v === 'empty' ? v : undefined })}
      />
      <TextRow
        label={t('ve.lit.dp_membership_levels')}
        value={value.showTiers}
        placeholder="gold, silver"
        help={t('ve.lit.dp_membership_help')}
        onChange={(v) => set({ showTiers: v ? v.slice(0, 120) : undefined })}
      />
      <SelectRow
        label={t('ve.lit.dp_customer_orders')}
        value={value.showOrdered || 'any'}
        options={[{ label: t('cc.lit.any'), value: 'any' }, { label: t('ve.lit.dp_has_ordered_before'), value: 'yes' }, { label: t('ve.lit.dp_has_not_ordered'), value: 'no' }]}
        applied={value.showOrdered !== undefined} onReset={() => set({ showOrdered: undefined })} onChange={(v) => set({ showOrdered: v === 'yes' || v === 'no' ? v : undefined })}
      />
    </>
  )
}

const TextRow: React.FC<{
  label: string
  value?: string
  placeholder?: string
  help?: string
  /** Shows the applied dot and a per-setting reset. Defaults to "set when not empty". */
  applied?: boolean
  onReset?: () => void
  onChange: (v: string | undefined) => void
}> = ({ label, value, placeholder, help, applied, onReset, onChange }) => (
  <Row label={label} help={help} applied={applied ?? (value !== undefined && value !== '')} onReset={onReset ?? (() => onChange(undefined))}>
    <input
      type="text"
      value={value || ''}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value || undefined)}
    />
  </Row>
)

export const NumberRow: React.FC<{
  label: string
  value?: number
  min?: number
  max?: number
  help?: string
  /** Shown while empty - the inherited value on tablet / mobile. */
  placeholder?: string
  resp?: RowResp
  /** Shows the applied dot and a per-setting reset. */
  applied?: boolean
  onReset?: () => void
  onChange: (v: number | undefined) => void
  /** Extra controls beside the number, such as a unit select. */
  children?: React.ReactNode
}> = ({ label, value, min, max, help, placeholder, resp, applied, onReset, onChange, children }) => (
  <Row label={label} help={help} resp={resp} applied={applied ?? typeof value === 'number'} onReset={onReset ?? (() => onChange(undefined))}>
    <input
      type="number"
      min={min}
      max={max}
      placeholder={placeholder}
      value={typeof value === 'number' ? value : ''}
      onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
    />
    {children}
  </Row>
)

export const SelectRow: React.FC<{
  label: string
  value: string
  options: { label: string; value: string }[]
  help?: string
  resp?: RowResp
  /** Shows the applied dot and a per-setting reset. Callers pass it: a select's default value is not "applied". */
  applied?: boolean
  onReset?: () => void
  onChange: (v: string) => void
}> = ({ label, value, options, help, resp, applied, onReset, onChange }) => (
  <Row label={label} help={help} resp={resp} applied={applied} onReset={onReset}>
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  </Row>
)

export const CheckRow: React.FC<{
  label: string
  checked: boolean
  help?: string
  resp?: RowResp
  /** Shows the applied dot (defaults to checked) and, with onReset, a per-setting reset. */
  applied?: boolean
  onReset?: () => void
  disabled?: boolean
  onChange: (v: boolean) => void
}> = ({ label, checked, help, resp, applied, onReset, disabled, onChange }) => {
  const t = useAdminT()
  const showApplied = applied ?? checked
  return (
  <label className="ve-row ve-row--check">
    <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    <span className="ve-row__label">
      {label}
      {showApplied && <Tooltip text={t('dp.changed')}><span className="ve-d51-dot" aria-label={t('dp.changed')} role="img" /></Tooltip>}
      {showApplied && onReset && (
        <Tooltip text={t('dp.resetDefault')}><button type="button" className="ve-dev__reset" onClick={(e) => { e.preventDefault(); onReset() }} aria-label={`${t('dp.resetDefault')}: ${label}`}>
          {t('dp.reset')}
        </button></Tooltip>
      )}
      {resp && (
        <Tooltip text={t('tip.appliesTo', { device: DEVICE_LABEL[resp.device].toLowerCase() })}><span className={`ve-dev ${resp.device !== 'desktop' ? 've-dev--on' : ''}`}>
          <DeviceIcon device={resp.device} />
        </span></Tooltip>
      )}
    </span>
    {help && <span className="ve-row__help">{help}</span>}
  </label>
  )
}

/* -------------------------------------------------------------------------- */
/* Responsive editing: the top bar's device decides which value a control edits */
/* -------------------------------------------------------------------------- */

export type EditDevice = 'desktop' | 'tablet' | 'mobile'
type RespKey = ResponsiveKey | 'hide'
const LEGACY_MOBILE_KEY: Partial<Record<RespKey, keyof BlockStyle>> = {
  paddingTop: 'paddingTopMobile',
  paddingBottom: 'paddingBottomMobile',
  hide: 'hideOnMobile',
}

export type ResponsiveCtl = {
  device: EditDevice
  /** This device's own value (desktop = the base style). */
  own: (key: RespKey) => unknown
  /** What this device falls back to when it has no value of its own (undefined on desktop). */
  inherited: (key: RespKey) => unknown
  /** The value in force on this device: own, else inherited. */
  effective: (key: RespKey) => unknown
  set: (key: RespKey, next: unknown) => void
  /** Several settings in one update (separate set() calls would each start from the same old value). */
  setMany: (patch: Partial<Record<RespKey, unknown>>) => void
  /** Drops this device's value so it inherits again. */
  reset: (key: RespKey) => void
  overridden: (key: RespKey) => boolean
  resp: (key: RespKey) => RowResp
}

/**
 * Reads and writes the value of a responsive setting for one device. Desktop is the base style;
 * tablet and mobile write into `style.tablet` / `style.mobile` (and drop the older mobile-only
 * key for the same setting, so resetting really returns to the inherited value).
 */
export function makeResponsive(value: BlockStyle, onChange: (next: BlockStyle) => void, device: EditDevice): ResponsiveCtl {
  const desktop = device === 'desktop'
  const override = (d: 'tablet' | 'mobile'): DeviceOverride => resolveDeviceOverride(value, d)
  const base = (key: RespKey): unknown => (key === 'hide' ? value.hideOnDesktop : value[key])

  const own = (key: RespKey): unknown => (desktop ? base(key) : override(device)[key])
  const inherited = (key: RespKey): unknown => {
    if (desktop || key === 'hide') return undefined
    if (device === 'tablet') return base(key)
    return override('tablet')[key] ?? base(key)
  }
  const setMany = (patch: Partial<Record<RespKey, unknown>>) => {
    const updated: Record<string, unknown> = { ...value }
    const current: Record<string, unknown> = { ...((desktop ? undefined : (value[device] as Record<string, unknown> | undefined)) ?? {}) }
    for (const [name, next] of Object.entries(patch) as [RespKey, unknown][]) {
      const clear = next === undefined || next === null || next === '' || next === false
      if (desktop) {
        const target = name === 'hide' ? 'hideOnDesktop' : name
        if (clear) delete updated[target]
        else updated[target] = next
        continue
      }
      if (clear) delete current[name]
      else current[name] = next
      if (device === 'mobile') {
        const legacy = LEGACY_MOBILE_KEY[name]
        if (legacy) delete updated[legacy]
      }
    }
    if (!desktop) {
      if (Object.keys(current).length > 0) updated[device] = current
      else delete updated[device]
    }
    onChange(updated as BlockStyle)
  }
  const set = (key: RespKey, next: unknown) => setMany({ [key]: next })
  const overridden = (key: RespKey) => !desktop && own(key) !== undefined
  const reset = (key: RespKey) => set(key, undefined)
  return {
    device,
    own,
    inherited,
    effective: (key) => own(key) ?? inherited(key),
    set,
    setMany,
    reset,
    overridden,
    resp: (key) => ({ device, overridden: overridden(key), onReset: () => reset(key) }),
  }
}

const inheritNote = (device: EditDevice) => (device === 'mobile' ? 'tablet' : 'desktop')

/** A number setting that follows the device toggle, with the inherited value as its placeholder. */
export const RespNumber: React.FC<{ ctl: ResponsiveCtl; k: RespKey; label: string; min?: number; max?: number; help?: string }> = ({
  ctl,
  k,
  label,
  min,
  max,
  help,
}) => {
  const t = useAdminT()
  const own = ctl.own(k)
  const inherited = ctl.inherited(k)
  return (
    <NumberRow
      label={label}
      value={typeof own === 'number' ? own : undefined}
      placeholder={typeof inherited === 'number' ? t('ve.x.designPanel.inheritedFromDevice', { value: String(inherited), device: t(inheritNote(ctl.device) === 'tablet' ? 'dp.lit.tablet' : 'dp.lit.desktop') }) : undefined}
      min={min}
      max={max}
      help={help}
      resp={ctl.resp(k)}
      applied={own !== undefined}
      onReset={() => ctl.reset(k)}
      onChange={(v) => ctl.set(k, v)}
    />
  )
}

export const UNIT_OPTIONS = ['px', '%', 'em', 'rem', 'vw', 'vh'].map((u) => ({ label: u, value: u }))

/** Unit picker for a spacing / size value. Unset means the default unit (px, or % for custom width). */
const UnitRow: React.FC<{ ctl: ResponsiveCtl; k: RespKey; label: string; def?: string }> = ({ ctl, k, label, def = 'px' }) => {
  const own = ctl.own(k)
  const inherited = ctl.inherited(k)
  const shown = typeof own === 'string' ? own : typeof inherited === 'string' ? inherited : def
  return (
    <SelectRow
      label={label}
      value={shown}
      options={UNIT_OPTIONS}
      resp={ctl.resp(k)}
      onChange={(v) => {
        const base = typeof inherited === 'string' ? inherited : def
        ctl.set(k, v === base ? undefined : v)
      }}
    />
  )
}

/** Four sides with an optional "link all sides" mode: one value writes every side in a single update (one undo step). */
const LinkedSides: React.FC<{
  ctl: ResponsiveCtl
  keys: readonly ('paddingTop' | 'paddingBottom' | 'paddingLeft' | 'paddingRight' | 'marginTop' | 'marginBottom' | 'marginLeft' | 'marginRight')[]
  noun: string
  min?: number
}> = ({ ctl, keys, noun, min }) => {
  const t = useAdminT()
  const [linked, setLinked] = useState(false)
  const { same, value } = linkedValue(keys.map((k) => ctl.own(k)))
  const sides: UiStringKey[] = ['ve.x.designPanel.sideTop', 've.x.designPanel.sideBottom', 've.x.designPanel.sideLeft', 've.x.designPanel.sideRight']
  return (
    <>
      <CheckRow label={t('ve.x.designPanel.linkAllSides', { noun })} checked={linked} applied={false} onChange={setLinked} />
      {linked ? (
        <NumberRow
          label={t('ve.x.designPanel.nounAllSides', { noun })}
          value={value}
          placeholder={same ? undefined : t('ve.lit.dp_mixed')}
          min={min}
          resp={ctl.resp(keys[0])}
          onChange={(v) => ctl.setMany(linkedPatch(keys, v))}
        />
      ) : (
        keys.map((k, i) => <RespNumber key={k} ctl={ctl} k={k} label={t('ve.x.designPanel.nounSide', { noun, side: t(sides[i]!) })} min={min} />)
      )}
    </>
  )
}

const CORNER_LABEL_KEYS: UiStringKey[] = ['ve.x.designPanel.cornerTopLeft', 've.x.designPanel.cornerTopRight', 've.x.designPanel.cornerBottomRight', 've.x.designPanel.cornerBottomLeft']

/** Per-corner radius: four inputs, or one when linked (one value writes every corner in a single update). */
const RadiusCorners: React.FC<{ ctl: ResponsiveCtl; linked: boolean; onLinked: (b: boolean) => void }> = ({ ctl, linked, onLinked }) => {
  const t = useAdminT()
  const { same, value } = linkedValue(RADIUS_CORNER_KEYS.map((k) => ctl.own(k)))
  return (
    <>
      <CheckRow label={t('dp.lit.link_all_corners')} checked={linked} onChange={onLinked} />
      {linked ? (
        <NumberRow
          label={t('dp.lit.radius_all_corners_px')}
          value={value}
          placeholder={same ? undefined : t('ve.lit.dp_mixed')}
          min={0}
          resp={ctl.resp(RADIUS_CORNER_KEYS[0])}
          onChange={(v) => ctl.setMany(linkedPatch(RADIUS_CORNER_KEYS, v))}
        />
      ) : (
        RADIUS_CORNER_KEYS.map((k, i) => <RespNumber key={k} ctl={ctl} k={k} label={t('ve.x.designPanel.radiusCorner', { corner: t(CORNER_LABEL_KEYS[i]!) })} min={0} />)
      )}
    </>
  )
}

/** A choice setting that follows the device toggle; tablet / mobile get an "inherited" first option. */
export const RespSelect: React.FC<{
  ctl: ResponsiveCtl
  k: RespKey
  label: string
  options: { label: string; value: string }[]
  /** Label of the unset option on desktop. */
  defaultLabel: string
  help?: string
}> = ({ ctl, k, label, options, defaultLabel, help }) => {
  const t = useAdminT()
  const own = ctl.own(k)
  const inherited = ctl.inherited(k)
  const inheritedLabel = options.find((o) => o.value === inherited)?.label ?? defaultLabel
  const first = ctl.device === 'desktop' ? defaultLabel : t('dp.lit.inherited_from_device_value', { device: t(inheritNote(ctl.device) === 'tablet' ? 'dp.lit.tablet' : 'dp.lit.desktop'), value: inheritedLabel })
  return (
    <SelectRow
      label={label}
      value={typeof own === 'string' ? own : ''}
      options={[{ label: first, value: '' }, ...options]}
      help={help}
      resp={ctl.resp(k)}
      applied={typeof own === 'string' && own !== ''}
      onReset={() => ctl.reset(k)}
      onChange={(v) => ctl.set(k, v || undefined)}
    />
  )
}

/** Height: default, a minimum height, or "fit the screen" (100vh). Responsive. */
export const HeightRows: React.FC<{ ctl: ResponsiveCtl }> = ({ ctl }) => {
  const t = useAdminT()
  const minHeight = ctl.own('minHeight')
  const unit = ctl.own('minHeightUnit')
  const inheritedHeight = ctl.inherited('minHeight')
  const effectiveHeight = ctl.effective('minHeight')
  const effectiveUnit = ctl.effective('minHeightUnit')
  const mode = (h: unknown, u: unknown) => (typeof h !== 'number' || h <= 0 ? 'default' : u === 'vh' && h === 100 ? 'screen' : 'min')
  const current = ctl.device === 'desktop' ? mode(minHeight, unit) : typeof minHeight === 'number' ? mode(minHeight, unit) : 'inherit'
  const label = (m: string) => (m === 'screen' ? t('dp.opt.fitScreen') : m === 'min' ? t('dp.opt.minHeight') : t('dp.opt.default'))
  const options = [
    ...(ctl.device === 'desktop'
      ? []
      : [{ label: t('dp.lit.inherited_from_device_value', { device: t(inheritNote(ctl.device) === 'tablet' ? 'dp.lit.tablet' : 'dp.lit.desktop'), value: label(mode(inheritedHeight, ctl.inherited('minHeightUnit'))) }), value: 'inherit' }]),
    { label: t('dp.opt.default'), value: 'default' },
    { label: t('dp.opt.minHeight'), value: 'min' },
    { label: t('dp.opt.fitScreen'), value: 'screen' },
  ]
  return (
    <>
      <SelectRow
        label={t('dp.lit.height')}
        value={current}
        options={options}
        help={t('dp.lit.fit_to_screen_makes_the_section_at_least')}
        resp={{ device: ctl.device, overridden: ctl.overridden('minHeight'), onReset: () => { ctl.reset('minHeight'); ctl.reset('minHeightUnit') } }}
        onChange={(v) => {
          if (v === 'inherit' || (v === 'default' && ctl.device === 'desktop')) {
            ctl.setMany({ minHeight: undefined, minHeightUnit: undefined })
          } else if (v === 'default') {
            // An explicit 0 switches the inherited minimum off for this device.
            ctl.setMany({ minHeight: 0, minHeightUnit: undefined })
          } else if (v === 'screen') {
            ctl.setMany({ minHeight: 100, minHeightUnit: 'vh' })
          } else {
            ctl.setMany({
              minHeight: typeof effectiveHeight === 'number' && effectiveUnit !== 'vh' && effectiveHeight > 0 ? effectiveHeight : 400,
              minHeightUnit: undefined,
            })
          }
        }}
      />
      {current === 'min' && (
        <>
          <RespNumber ctl={ctl} k="minHeight" label={t('dp.lit.minimum_height')} min={0} />
          <UnitRow ctl={ctl} k="minHeightUnit" label={t('dp.lit.height_unit')} />
        </>
      )}
    </>
  )
}

export const ColorRow: React.FC<{ label: string; value?: string; onChange: (v: string | undefined) => void }> = ({
  label,
  value,
  onChange,
}) => {
  const isSet = value !== undefined && value !== ''
  const t = useAdminT()
  // Tokens are read when the button is clicked, never during render.
  const [tokens, setTokens] = useState<ColourToken[] | null>(null)
  const hex = value && /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#000000'
  return (
    <Row label={label} applied={isSet} onReset={() => onChange(undefined)}>
      <div className="ve-color">
        <input type="color" value={hex} onChange={(e) => onChange(e.target.value)} />
        <input
          type="text"
          placeholder="#000000 / transparent"
          value={value || ''}
          onChange={(e) => onChange(e.target.value || undefined)}
        />
        <Tooltip text={t('dp.theme.pick')}><button
          type="button"
          className="ve-d51-tokbtn"
          aria-label={t('dp.theme.label')}
          onClick={(e) => {
            e.preventDefault()
            setTokens((cur) => (cur ? null : readColourTokens(document)))
          }}
        >
          {t('profile.themeTitle')}
        </button></Tooltip>
        {value && (
          <button type="button" className="ve-color__clear" onClick={() => onChange(undefined)} aria-label={t('dp.color.clear')}>
            &#10005;
          </button>
        )}
      </div>
      {tokens && (
        <div className="ve-d51-tokens">
          {tokens.length === 0 && <span className="ve-row__help">{t('dp.theme.none')}</span>}
          {tokens.map((t) => (
            <Tooltip text={t.name} key={t.name}><button
              type="button"
              className={`ve-d51-swatch ${value === t.css ? 've-d51-swatch--on' : ''}`}
              style={{ background: t.value || undefined }}
              aria-label={t.name}
              onClick={(e) => {
                e.preventDefault()
                onChange(t.css)
              }}
            /></Tooltip>
          ))}
        </div>
      )}
    </Row>
  )
}

const ImageRow: React.FC<{
  label: string
  url?: string | null
  onPick: (id: number, url: string | null) => void
  onClear: () => void
}> = ({ label, url, onPick, onClear }) => {
  const t = useAdminT()
  const [open, setOpen] = useState(false)
  return (
    <Row label={label} applied={Boolean(url)}>
      <div className="ve-media-field">
        {url ? (
          <img src={url} alt="" className="ve-media-field__thumb" />
        ) : (
          <div className="ve-media-field__empty">{t('dp.noImage')}</div>
        )}
        <div className="ve-media-field__actions">
          <button type="button" className="ve-btn ve-btn--ghost" onClick={() => setOpen(true)}>
            {url ? t('dp.lit.change') : t('dp.lit.choose')}
          </button>
          {url && (
            <button type="button" className="ve-btn ve-btn--ghost" onClick={onClear}>
              {t('common.remove')}
            </button>
          )}
        </div>
      </div>
      {open && (
        <MediaPicker
          onClose={() => setOpen(false)}
          onSelect={(id, doc) => {
            onPick(id, doc?.url || null)
            setOpen(false)
          }}
        />
      )}
    </Row>
  )
}

const DividerControls: React.FC<{
  label: string
  shape?: DividerShape
  color?: string
  height?: number
  flip?: boolean
  width?: number
  invert?: boolean
  front?: boolean
  onWidth: (v: number | undefined) => void
  onInvert: (v: boolean | undefined) => void
  onFront: (v: boolean | undefined) => void
  anim?: DividerAnim
  speed?: number
  onAnim: (v: DividerAnim | undefined) => void
  onSpeed: (v: number | undefined) => void
  onShape: (v: DividerShape | undefined) => void
  onColor: (v: string | undefined) => void
  onHeight: (v: number | undefined) => void
  onFlip: (v: boolean | undefined) => void
  device: EditDevice
  pos: 'Top' | 'Bottom'
  styleValue: BlockStyle
  onStyle: (next: BlockStyle) => void
}> = ({ device, pos, styleValue, onStyle, label, shape, color, height, flip, width, invert, front, onWidth, onInvert, onFront, anim, speed, onAnim, onSpeed, onShape, onColor, onHeight, onFlip }) => {
  const t = useAdminT()
  return (
  <div className="ve-divider-group">
    <DividerShapeGrid label={label} shape={shape} onShape={onShape} />
    {shape && shape !== 'none' && (
      <>
        <ColorRow label={t('ve.x.designPanel.labelColour', { label })} value={color} onChange={onColor} />
        {device === 'desktop' ? <NumberRow label={t('ve.x.designPanel.labelHeightPx', { label })} value={height} onChange={onHeight} min={10} max={400} /> : null}
        <DividerDeviceRows value={styleValue} onChange={onStyle} device={device} pos={pos} />
        <CheckRow label={t('ve.x.designPanel.flipLabel', { label })} checked={Boolean(flip)} applied={flip !== undefined} onReset={() => onFlip(undefined)} onChange={(v) => onFlip(v || undefined)} />
        <NumberRow label={t('ve.x.designPanel.labelWidthPct', { label })} value={width} onChange={onWidth} min={100} max={400} />
        <CheckRow label={t('ve.x.designPanel.invertLabel', { label })} checked={Boolean(invert)} applied={invert !== undefined} onReset={() => onInvert(undefined)} onChange={(v) => onInvert(v || undefined)} />
        <CheckRow label={t('ve.x.designPanel.bringToFront', { label })} checked={Boolean(front)} applied={front !== undefined} onReset={() => onFront(undefined)} onChange={(v) => onFront(v || undefined)} />
        <SelectRow
          label={t('ve.x.designPanel.labelAnimation', { label })}
          value={anim || 'none'}
          options={localOptions(DIVIDER_ANIM_OPTIONS, t)}
          help={t('dp.lit.gently_moves_the_divider_pure_css')}
          applied={anim !== undefined}
          onReset={() => onAnim(undefined)}
          onChange={(v) => onAnim(v === 'none' ? undefined : (v as DividerAnim))}
        />
        {anim && anim !== 'none' && (
          <RangeRow label={t('dp.lit.speed_seconds')} value={speed ?? 20} min={4} max={60} help={t('dp.lit.time_for_one_full_cycle_higher_is_slower')} applied={speed !== undefined} onChange={(v) => onSpeed(v)} />
        )}
      </>
    )}
  </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Typography (Elementor-style)                                               */
/* -------------------------------------------------------------------------- */

type ToggleOption = { label: string; value: string; title?: string }

/** A row of toggle buttons for one BlockStyle key; clicking the active one clears it. */
const ToggleRow: React.FC<{
  label: string
  options: ToggleOption[]
  current: string | undefined
  onPick: (v: string | undefined) => void
}> = ({ label, options, current, onPick }) => {
  return (
  <Row label={label} applied={current !== undefined} onReset={() => onPick(undefined)}>
    <div className="ve-color">
      {options.map((o) => {
        const on = current === o.value
        return (
          <Tooltip text={o.title ?? o.label} key={o.value}><button
            type="button"
            className="ve-btn ve-btn--ghost"
            aria-pressed={on}
            style={on ? { outline: '2px solid currentColor', fontWeight: 700 } : undefined}
            onClick={(e) => {
              e.preventDefault()
              onPick(on ? undefined : o.value)
            }}
          >
            {o.label}
          </button></Tooltip>
        )
      })}
    </div>
  </Row>
  )
}

/** Slider + number + reset for a responsive numeric key (follows the device toggle). */
const TypoRange: React.FC<{
  ctl: ResponsiveCtl
  k: RespKey
  label: string
  def: number
  min: number
  max: number
  step: number
  unit?: React.ReactNode
  /** Extra keys cleared by this control's reset. */
  alsoReset?: RespKey[]
}> = ({ ctl, k, label, def, min, max, step, unit, alsoReset }) => {
  const t = useAdminT()
  const own = ctl.own(k)
  const inherited = ctl.inherited(k)
  const current = typeof own === 'number' ? own : typeof inherited === 'number' ? inherited : def
  const write = (n: number | undefined) => ctl.set(k, n === undefined || !Number.isFinite(n) ? undefined : n)
  return (
    <Row label={label} applied={typeof own === 'number'} resp={{ device: ctl.device, overridden: ctl.overridden(k), onReset: () => ctl.reset(k) }}>
      <div className="ve-color">
        <input type="range" min={min} max={max} step={step} value={current} onChange={(e) => write(Number(e.target.value))} />
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={typeof own === 'number' ? own : ''}
          placeholder={String(current)}
          onChange={(e) => write(e.target.value === '' ? undefined : Number(e.target.value))}
        />
        {unit}
        {typeof own === 'number' && ctl.device === 'desktop' && (
          <Tooltip text={t('dp.resetDefault')}><button
            type="button"
            className="ve-btn ve-btn--ghost"
            aria-label={t('ve.lit.dp_reset_named', { name: label })}
            onClick={(e) => {
              e.preventDefault()
              const clear: Partial<Record<RespKey, unknown>> = { [k]: undefined }
              for (const r of alsoReset ?? []) clear[r] = undefined
              ctl.setMany(clear)
            }}
          >
            {String.fromCharCode(0x21BA)}
          </button></Tooltip>
        )}
      </div>
    </Row>
  )
}

const FONT_SIZE_RANGE: Record<string, { min: number; max: number; step: number; def: number }> = {
  px: { min: 8, max: 160, step: 1, def: 16 },
  em: { min: 0.5, max: 10, step: 0.1, def: 1 },
  rem: { min: 0.5, max: 10, step: 0.1, def: 1 },
  vw: { min: 0.5, max: 20, step: 0.1, def: 4 },
}
const LETTER_SPACING_RANGE: Record<string, { min: number; max: number; step: number }> = {
  px: { min: -5, max: 30, step: 0.5 },
  em: { min: -0.2, max: 1, step: 0.01 },
}

const WEIGHT_OPTIONS = [100, 200, 300, 400, 500, 600, 700, 800, 900].map((w) => ({ value: String(w), w }))

/** Shared style class picker and "Create class from this block". Classes live in the theme and are edited there. */
const StyleClassControls: React.FC<{ value: BlockStyle; onChange: (next: BlockStyle) => void }> = ({ value, onChange }) => {
  const t = useAdminT()
  const [classes, refresh] = useThemeClasses()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  // A saved id that no longer exists in the theme stays selectable so it is not silently dropped.
  const options = [
    { label: t('themeClass.none'), value: '' },
    ...classes.map((c) => ({ label: c.name, value: c.id })),
    ...(value.styleClass && !classes.some((c) => c.id === value.styleClass) ? [{ label: value.styleClass, value: value.styleClass }] : []),
  ]
  const create = async () => {
    const name = (await appPrompt(t('themeClass.namePrompt')))?.trim()
    if (!name) return
    setBusy(true)
    setFailed(false)
    const next = await createClassFromBlock(name, 'other', value)
    setBusy(false)
    if (next) {
      onChange(next)
      refresh()
    } else setFailed(true)
  }
  return (
    <>
      <SelectRow
        label={t('themeClass.pick')}
        value={value.styleClass || ''}
        options={options}
        help={t('themeClass.help')}
        applied={value.styleClass !== undefined}
        onReset={() => onChange(omitKey(value, 'styleClass'))}
        onChange={(v) => onChange(v ? { ...value, styleClass: v } : omitKey(value, 'styleClass'))}
      />
      <button type="button" className="ve-d51-reset" disabled={busy} onClick={() => void create()}>
        {t('themeClass.createFromBlock')}
      </button>
      {failed && <p role="alert" className="ve-row__help">{t('themeClass.createFailed')}</p>}
    </>
  )
}

const omitKey = (style: BlockStyle, key: keyof BlockStyle): BlockStyle => {
  const next = { ...style }
  delete next[key]
  return next
}

const TypographyControls: React.FC<{ value: BlockStyle; onChange: (next: BlockStyle) => void; ctl: ResponsiveCtl }> = ({
  value,
  onChange,
  ctl,
}) => {
  const t = useAdminT()
  const siteFonts = useSiteFonts()
  const typePresets = useTypePresets()
  const patch = (changes: Partial<Record<keyof BlockStyle, unknown>>) => {
    const updated: Record<string, unknown> = { ...value }
    for (const [name, next] of Object.entries(changes)) {
      if (next === undefined || next === '') delete updated[name]
      else updated[name] = next
    }
    onChange(updated as BlockStyle)
  }
  const sizeUnit = (ctl.effective('fontSizeUnit') as string | undefined) ?? 'px'
  const sizeRange = FONT_SIZE_RANGE[sizeUnit] ?? FONT_SIZE_RANGE.px
  const lsUnit = value.letterSpacingUnit === 'em' ? 'em' : 'px'
  const lsRange = LETTER_SPACING_RANGE[lsUnit]
  const touched = (['typePreset', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textTransform', 'fontStyle', 'textDecoration', 'wordSpacing', 'textShadow', 'textFx'] as const).some(
    (k) => value[k] !== undefined,
  )
  // A saved id that no longer exists in the theme stays selectable so it is not silently dropped.
  const presetOptions = [
    { label: t('dp.typePreset.custom'), value: '' },
    ...typePresets.map((p) => ({ label: p.name, value: p.id })),
    ...(value.typePreset && !typePresets.some((p) => p.id === value.typePreset) ? [{ label: value.typePreset, value: value.typePreset }] : []),
  ]
  return (
    <>
      <SelectRow
        label={t('dp.typePreset.label')}
        value={value.typePreset || ''}
        options={presetOptions}
        applied={value.typePreset !== undefined}
        onReset={() => patch({ typePreset: undefined })}
        onChange={(v) => patch({ typePreset: v || undefined })}
      />
      <RespSelect
        ctl={ctl}
        k="fontFamily"
        label={t('dp.field.family')}
        defaultLabel={t('dp.lit.site_default')}
        options={[
          ...localOptions(FONT_TOKEN_OPTIONS, t),
          ...BUILT_IN_FONTS.map((font) => ({ label: font.label, value: font.value })),
          ...siteFonts.map((font) => ({ label: t('ve.lit.dp_font_installed', { family: font.family }), value: `family:${font.family}` })),
        ]}
      />
      <TypoRange
        ctl={ctl}
        k="fontSize"
        label={t('dp.field.size')}
        def={sizeRange.def}
        min={sizeRange.min}
        max={sizeRange.max}
        step={sizeRange.step}
        alsoReset={['fontSizeUnit']}
        unit={
          <select
            aria-label={t('dp.sizeUnit')}
            value={sizeUnit}
            onChange={(e) => ctl.set('fontSizeUnit', e.target.value === 'px' && ctl.device === 'desktop' ? undefined : e.target.value)}
          >
            {['px', 'em', 'rem', 'vw'].map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
        }
      />
      <SelectRow
        label={t('dp.field.weight')}
        value={typeof ctl.own('fontWeight') === 'number' ? String(ctl.own('fontWeight')) : ''}
        options={[
          {
            label: ctl.device === 'desktop' || typeof ctl.inherited('fontWeight') !== 'number'
              ? t('dp.opt.default')
              : t('dp.lit.inherited_from_device_value', { device: t(inheritNote(ctl.device) === 'tablet' ? 'dp.lit.tablet' : 'dp.lit.desktop'), value: String(ctl.inherited('fontWeight')) }),
            value: '',
          },
          ...WEIGHT_OPTIONS.map((o) => ({
            value: o.value,
            label: o.w === 400 ? t('ve.x.designPanel.weightNormal', { w: o.w }) : o.w === 700 ? t('ve.x.designPanel.weightBold', { w: o.w }) : String(o.w),
          })),
        ]}
        resp={ctl.resp('fontWeight')}
        applied={ctl.own('fontWeight') !== undefined}
        onReset={() => ctl.reset('fontWeight')}
        onChange={(v) => ctl.set('fontWeight', v ? Number(v) : undefined)}
      />
      <RespSelect
        ctl={ctl}
        k="textTransform"
        label={t('dp.field.transform')}
        defaultLabel={t('dp.lit.default')}
        options={[
          { label: t('dp.opt.none'), value: 'none' },
          { label: t('dp.lit.uppercase'), value: 'uppercase' },
          { label: t('dp.lit.lowercase'), value: 'lowercase' },
          { label: t('dp.lit.capitalize'), value: 'capitalize' },
        ]}
      />
      <RespSelect
        ctl={ctl}
        k="fontStyle"
        label={t('dp.field.style')}
        defaultLabel={t('dp.lit.default')}
        options={[
          { label: t('dp.opt.normal'), value: 'normal' },
          { label: t('dp.lit.italic'), value: 'italic' },
        ]}
      />
      <RespSelect
        ctl={ctl}
        k="textDecoration"
        label={t('dp.field.decoration')}
        defaultLabel={t('dp.lit.default')}
        options={[
          { label: t('dp.opt.none'), value: 'none' },
          { label: t('dp.lit.underline'), value: 'underline' },
          { label: t('dp.lit.strike'), value: 'line-through' },
          { label: t('ve.lit.dp_overline'), value: 'overline' },
        ]}
      />
      <TypoRange ctl={ctl} k="lineHeight" label={t('dp.field.line_height')} def={1.5} min={0.8} max={ctl.effective('lineHeightUnit' as RespKey) ? 200 : 3} step={ctl.effective('lineHeightUnit' as RespKey) ? 1 : 0.05} unit={<UnitSelect ctl={ctl} unitKey={'lineHeightUnit' as RespKey} label={t('ve.lit.dp_line_height_unit')} defaultLabel={String.fromCodePoint(0xd7)} units={['px', 'em', 'rem']} />} />
      <TypoRange
        ctl={ctl}
        k="letterSpacing"
        label={t('dp.field.letter_spacing')}
        def={0}
        min={lsRange.min}
        max={lsRange.max}
        step={lsRange.step}
        unit={
          <select
            aria-label={t('dp.letterSpacingUnit')}
            value={lsUnit}
            onChange={(e) => patch({ letterSpacingUnit: e.target.value === 'em' ? 'em' : undefined })}
          >
            <option value="px">{'px'}</option>
            <option value="em">{'em'}</option>
          </select>
        }
      />
      <TypoRange ctl={ctl} k="wordSpacing" label={t('dp.field.word_spacing')} def={0} min={-10} max={50} step={1} unit={<UnitSelect ctl={ctl} unitKey={'wordSpacingUnit' as RespKey} label={t('ve.lit.dp_word_spacing_unit')} defaultLabel="px" units={['em', 'rem']} />} />
      <SelectRow
        label={t('dp.field.text_shadow')}
        value={value.textShadow || 'none'}
        options={[
          { label: t('dp.opt.none'), value: 'none' },
          { label: t('dp.lit.small'), value: 'sm' },
          { label: t('dp.lit.medium'), value: 'md' },
          { label: t('dp.lit.large'), value: 'lg' },
        ]}
        applied={value.textShadow !== undefined}
        onReset={() => patch({ textShadow: undefined })}
        onChange={(v) => patch({ textShadow: v === 'none' ? undefined : v })}
      />
      <TypographyEffectsPopover value={value} patch={patch} />
      <SelectRow
        label={t('dp.field.text_effect')}
        help={t('dp.lit.applies_to_the_text_inside_this_block')}
        value={value.textFx || 'none'}
        options={localOptions(TEXT_FX_OPTIONS, t)}
        applied={value.textFx !== undefined}
        onReset={() => patch({ textFx: undefined })}
        onChange={(v) => patch({ textFx: v === 'none' ? undefined : v })}
      />
      {value.textFx === 'gradient' && (
        <>
          <ColorRow label={t('dp.field.colour_1')} value={value.textFxColor} onChange={(v) => patch({ textFxColor: v })} />
          <ColorRow label={t('dp.field.colour_2')} value={value.textFxColor2} onChange={(v) => patch({ textFxColor2: v })} />
          <FxRange k="textFxAngle" label={t('dp.field.gradient_angle')} unit="deg" value={value} onChange={onChange} def={90} min={0} max={360} />
          <CheckRow label={t('dp.field.animate_gradient')} checked={value.textFxAnimated === true} onChange={(v) => patch({ textFxAnimated: v ? true : undefined })} />
        </>
      )}
      {value.textFx === 'outline' && (
        <>
          <ColorRow label={t('dp.field.outline_colour')} value={value.textFxColor} onChange={(v) => patch({ textFxColor: v })} />
          <FxRange k="textFxStroke" label={t('dp.field.outline_width')} unit="px" value={value} onChange={onChange} def={2} min={1} max={6} step={0.5} />
        </>
      )}
      {value.textFx === 'shadow-glow' && (
        <ColorRow label={t('dp.field.glow_colour')} value={value.textFxColor} onChange={(v) => patch({ textFxColor: v })} />
      )}
      {touched && (
        <button
          type="button"
          className="ve-btn ve-btn--ghost"
          onClick={() =>
            patch({
              typePreset: undefined, fontFamily: undefined, fontSize: undefined, fontSizeUnit: undefined, fontWeight: undefined, lineHeight: undefined,
              letterSpacing: undefined, letterSpacingUnit: undefined, textTransform: undefined, fontStyle: undefined,
              textDecoration: undefined, wordSpacing: undefined, textShadow: undefined,
              textFx: undefined, textFxColor: undefined, textFxColor2: undefined, textFxAngle: undefined,
              textFxStroke: undefined, textFxAnimated: undefined,
              tablet: stripTypo(value.tablet), mobile: stripTypo(value.mobile),
            })
          }
        >
          {t('ve.lit.dp_reset_all_typography')}
        </button>
      )}
    </>
  )
}

/** A device override without its typography keys (undefined when nothing else is left). */
function stripTypo(o: DeviceOverride | undefined): DeviceOverride | undefined {
  if (!o) return undefined
  const { fontSize: _a, fontSizeUnit: _b, lineHeight: _c, letterSpacing: _d, ...rest } = o
  return Object.keys(rest).length > 0 ? rest : undefined
}

const RangeRow: React.FC<{
  label: string
  value: number
  min: number
  max: number
  help?: string
  /** True when the setting is stored (the dot and reset show). The shown value is the default otherwise. */
  applied?: boolean
  onChange: (v: number | undefined) => void
}> = ({ label, value, min, max, help, applied, onChange }) => (
  <Row label={label} help={help} applied={applied} onReset={() => onChange(undefined)}>
    <div className="ve-color">
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
      />
    </div>
  </Row>
)

/** Elementor-style numeric control: label, slider, number box, unit, and a per-control reset. */
/** Normal / Hover / Focus tabs for the "Hover & focus" accordion. */
const StateTabs: React.FC<{ value: BlockStyle; onChange: (next: BlockStyle) => void }> = ({ value, onChange }) => {
  const t = useAdminT()
  const [state, setState] = useState<DesignState>('hover')
  const set = <K extends keyof BlockStyle>(k: K, v: BlockStyle[K] | undefined) => {
    const next = { ...value } as Record<string, unknown>
    if (v === undefined || v === '') delete next[k]
    else next[k] = v
    onChange(next as BlockStyle)
  }
  return (
    <>
      <div role="tablist" aria-label={t('dp.state.label')} className="ve-segmented">
        {DESIGN_STATES.map((st) => (
          <button
            key={st.value}
            type="button"
            role="tab"
            aria-selected={state === st.value}
            className={`ve-btn${state === st.value ? ' ve-btn--active' : ''}`}
            onClick={() => setState(st.value)}
          >
            {t(st.labelKey)}{stateModified(value, st.value) ? ` ${String.fromCharCode(0x2022)}` : ''}
          </button>
        ))}
      </div>
      {state === 'normal' && (
        <p className="ve-row__help">{t('dp.state.hint')}</p>
      )}
      {state === 'hover' && (
        <>
          <p className="ve-row__help">{t('dp.hover.hint')}</p>
          <p className="ve-row__help">{t('dp.hover.elsewhere')}</p>
          <ColorRow label={t('dp.field.text_colour')} value={value.hoverTextColor} onChange={(v) => set('hoverTextColor', v)} />
          <SelectRow
            label={t('dp.field.transform')}
            value={value.hoverTransform || 'none'}
            options={HOVER_TRANSFORM_OPTIONS.map((o) => ({ label: t(o.labelKey), value: o.value }))}
            applied={value.hoverTransform !== undefined} onReset={() => set('hoverTransform', undefined)} onChange={(v) => set('hoverTransform', v === 'none' ? undefined : (v as HoverTransformPreset))}
          />
          <SelectRow
            label={t('dp.field.blend_mode')}
            value={value.hoverBlendMode ?? 'normal'}
            options={localOptions(BLEND_MODE_OPTIONS, t)}
            applied={value.hoverBlendMode !== undefined} onReset={() => set('hoverBlendMode', undefined)} onChange={(v) => set('hoverBlendMode', v === 'normal' ? undefined : (v as BlendMode))}
          />
          <FxRange k="hoverTextStrokeWidth" label={t('ve.lit.dp_text_stroke_width')} unit="px" value={value} onChange={onChange} def={0} min={0} max={20} />
          <ColorRow label={t('ve.lit.dp_text_stroke_colour')} value={value.hoverTextStrokeColor} onChange={(v) => set('hoverTextStrokeColor', v)} />
          <HoverTextShadowRows value={value} patch={(p) => onChange({ ...value, ...p } as BlockStyle)} />
          <FxRange k="hoverOpacity" label={t('dp.field.opacity')} value={value} onChange={onChange} def={1} min={0} max={1} step={0.05} help={t('dp.lit.the_lift_scale_transform_is_skipped_for')} />
          <FxRange k="hoverTransitionMs" label={t('dp.field.transition')} unit="ms" value={value} onChange={onChange} def={150} min={0} max={2000} step={10} />
        </>
      )}
      {state === 'focus' && (
        <>
          <p className="ve-row__help">{t('dp.focus.hint')}</p>
          <ColorRow label={t('dp.field.focus_ring')} value={value.focusRing} onChange={(v) => set('focusRing', v)} />
        </>
      )}
      {makeFxEditing(value, onChange, t).resetBtn([...STATE_KEYS.hover, ...STATE_KEYS.focus])}
    </>
  )
}

const FxRange: React.FC<{
  k: keyof BlockStyle
  label: string
  value: BlockStyle
  onChange: (next: BlockStyle) => void
  def: number
  min: number
  max: number
  step?: number
  unit?: string
  help?: string
}> = ({ k, label, value, onChange, def, min, max, step = 1, unit, help }) => {
  const raw = value[k]
  const current = typeof raw === 'number' ? raw : def
  const write = (n: number | undefined) => {
    const updated = { ...value } as Record<string, unknown>
    if (n === undefined || !Number.isFinite(n)) delete updated[k]
    else updated[k] = n
    onChange(updated as BlockStyle)
  }
  return (
    <Row label={unit ? `${label} (${unit})` : label} help={help} applied={typeof raw === 'number'} onReset={() => write(undefined)}>
      <div className="ve-color">
        <input type="range" min={min} max={max} step={step} value={current} onChange={(e) => write(Number(e.target.value))} />
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={current}
          onChange={(e) => write(e.target.value === '' ? undefined : Number(e.target.value))}
        />
      </div>
    </Row>
  )
}

/** Effects are not responsive: they always write the base (desktop) value, whatever device is being edited. */
function makeFxEditing(value: BlockStyle, onChange: (next: BlockStyle) => void, t: (key: UiStringKey) => string) {
  const set = <K extends keyof BlockStyle>(key: K, next: BlockStyle[K]) => {
    const updated = { ...value }
    if (next === undefined || (next as unknown) === '' || next === null) delete updated[key]
    else updated[key] = next
    onChange(updated)
  }
  const resetBtn = (keys: (keyof BlockStyle)[]) =>
    keys.some((k) => value[k] !== undefined) ? (
      <button
        type="button"
        className="ve-btn ve-btn--ghost"
        onClick={() => {
          const updated = { ...value }
          for (const k of keys) delete updated[k]
          onChange(updated)
        }}
      >
        {t('dp.reset')}
      </button>
    ) : null
  return { set, resetBtn }
}

/** Background parallax: lives with the Image controls because it only works on a background image. */
/** Slideshow background: up to 6 images (picked like the single background image), timing and transition. */
const SlideshowControls: React.FC<{ value: BlockStyle; onChange: (next: BlockStyle) => void }> = ({ value, onChange }) => {
  const t = useAdminT()
  const { set, resetBtn } = makeFxEditing(value, onChange, t)
  const urls = value.bgSlides ?? []
  const ids = value.bgSlideIds ?? []
  const write = (nextUrls: string[], nextIds: number[]) => {
    const updated = { ...value } as Record<string, unknown>
    if (nextUrls.length > 0) updated.bgSlides = nextUrls
    else delete updated.bgSlides
    if (nextIds.length > 0) updated.bgSlideIds = nextIds
    else delete updated.bgSlideIds
    onChange(updated as BlockStyle)
  }
  return (
    <>
      {urls.map((u, i) => (
        <ImageRow
          key={`${i}-${u}`}
          label={t('ve.lit.dp_slide_n', { n: i + 1 })}
          url={u}
          onPick={(id, url) => {
            if (!url) return
            const nu = urls.slice()
            const ni = ids.slice()
            nu[i] = url
            ni[i] = id
            write(nu, ni)
          }}
          onClear={() => write(urls.filter((_, j) => j !== i), ids.filter((_, j) => j !== i))}
        />
      ))}
      {urls.length < MAX_SLIDES && (
        <ImageRow
          label={urls.length === 0 ? t('dp.lit.first_slide') : t('dp.lit.add_a_slide')}
          url={undefined}
          onPick={(id, url) => {
            if (url) write([...urls, url], [...ids.slice(0, urls.length), id])
          }}
          onClear={() => undefined}
        />
      )}
      <p className="ve-row__help">{t('ve.lit.dp_slides_help', { max: MAX_SLIDES })}</p>
      <FxRange k="slideInterval" label={t('dp.lit.time_per_slide')} unit="s" value={value} onChange={onChange} def={5} min={2} max={30} />
      <SelectRow
        label={t('dp.field.transition')}
        value={value.slideTransition || 'fade'}
        options={localOptions(SLIDE_TRANSITION_OPTIONS, t)}
        applied={value.slideTransition !== undefined} onReset={() => set('slideTransition', undefined)} onChange={(v) => set('slideTransition', v === 'fade' ? undefined : (v as BlockStyle['slideTransition']))}
      />
      {resetBtn(['slideInterval', 'slideTransition'])}
    </>
  )
}

const ParallaxBgControls: React.FC<{ value: BlockStyle; onChange: (next: BlockStyle) => void }> = ({ value, onChange }) => {
  const t = useAdminT()
  const { set, resetBtn } = makeFxEditing(value, onChange, t)
  const on = value.parallax === 'background'
  return (
    <>
      <CheckRow
        label={t('dp.lit.parallax_image_moves_slower_than_the_pag')}
        checked={on}
        help={value.bgImageUrl ? undefined : t('ve.lit.dp_pick_image_first')}
        onChange={(v) => set('parallax', v ? 'background' : undefined)}
      />
      {on && (
        <RangeRow
          label={t('dp.lit.parallax_strength')}
          value={value.parallaxStrength ?? 40}
          min={0}
          max={100}
          help={t('dp.lit.how_far_the_image_drifts_as_you_scroll')}
          applied={value.parallaxStrength !== undefined} onChange={(v) => set('parallaxStrength', v)}
        />
      )}
      {on && (
        <>
          <FxRange k="parallaxDistance" label={t('dp.lit.travel')} unit="px" value={value} onChange={onChange} def={Math.round((value.parallaxStrength ?? 40) * 1.6)} min={0} max={400} help={t('dp.lit.overrides_strength_with_an_exact_distanc')} />
          <SelectRow
            label={t('dp.lit.direction')}
            value={value.parallaxDirection || 'up'}
            options={[
              { label: t('dp.lit.up_slower_than_page'), value: 'up' },
              { label: t('dp.lit.down_reversed'), value: 'down' },
            ]}
            applied={value.parallaxDirection !== undefined} onReset={() => set('parallaxDirection', undefined)} onChange={(v) => set('parallaxDirection', v === 'down' ? 'down' : undefined)}
          />
          {resetBtn(['parallax', 'parallaxStrength', 'parallaxDistance', 'parallaxDirection'])}
        </>
      )}
    </>
  )
}

const BackgroundEffectControls: React.FC<{ value: BlockStyle; onChange: (next: BlockStyle) => void }> = ({ value, onChange }) => {
  const t = useAdminT()
  const { set, resetBtn } = makeFxEditing(value, onChange, t)
  const fx = value.bgEffect || 'none'
  const withColors = ['aurora', 'mesh', 'gradient-shift', 'dots', 'grid', 'particles'].includes(fx)
  const twoColors = ['aurora', 'mesh', 'gradient-shift'].includes(fx)
  const bgKeys: (keyof BlockStyle)[] = ['bgEffect', 'bgEffectColor', 'bgEffectColor2', 'bgEffectIntensity', 'particlesCount', 'particlesInteract',
    'particlesSizeMin', 'particlesSizeMax', 'particlesSpeed', 'particlesOpacity', 'particlesLinks', 'particlesLinkDistance', 'particlesInteractRadius', 'particlesShape',
    'dotSize', 'dotSpacing', 'gridSize', 'gridLineWidth', 'auroraBlur', 'auroraSize', 'auroraSpeed', 'gradientAngle', 'gradientSpeed', 'grainOpacity', 'grainSize']
  const r = { value, onChange }
  return (
    <div className="ve-divider-group">
      <SelectRow
        label={t('dp.lit.background_effect')}
        value={fx}
        options={localOptions(BG_EFFECT_OPTIONS, t)}
        help={t('dp.lit.animated_or_textured_layer_behind_the_co')}
        applied={value.bgEffect !== undefined}
        onReset={() => set('bgEffect', undefined)}
        onChange={(v) => set('bgEffect', v === 'none' ? undefined : (v as BlockStyle['bgEffect']))}
      />
      {fx !== 'none' && (
        <RangeRow label={t('dp.lit.intensity')} value={value.bgEffectIntensity ?? 50} min={0} max={100} help={t('dp.lit.how_strong_the_effect_looks')} applied={value.bgEffectIntensity !== undefined} onChange={(v) => set('bgEffectIntensity', v)} />
      )}
      {withColors && (
        <ColorRow label={twoColors ? t('dp.lit.effect_colour_1') : t('dp.lit.effect_colour')} value={value.bgEffectColor} onChange={(v) => set('bgEffectColor', v)} />
      )}
      {twoColors && <ColorRow label={t('dp.lit.effect_colour_2')} value={value.bgEffectColor2} onChange={(v) => set('bgEffectColor2', v)} />}
      {fx === 'particles' && (
        <>
          <RangeRow label={t('dp.lit.particle_count')} value={value.particlesCount ?? 50} min={10} max={120} applied={value.particlesCount !== undefined} onChange={(v) => set('particlesCount', v)} />
          <SelectRow
            label={t('dp.lit.mouse_interaction')}
            value={value.particlesInteract || 'repel'}
            options={localOptions(PARTICLE_INTERACT_OPTIONS, t)}
            help={t('dp.lit.how_particles_react_to_the_pointer')}
            applied={value.particlesInteract !== undefined} onReset={() => set('particlesInteract', undefined)} onChange={(v) => set('particlesInteract', v as BlockStyle['particlesInteract'])}
          />
          {(value.particlesInteract || 'repel') !== 'none' && (
            <FxRange k="particlesInteractRadius" label={t('dp.lit.interaction_radius')} unit="px" def={120} min={40} max={400} {...r} />
          )}
          <FxRange k="particlesSizeMin" label={t('dp.lit.size_min')} unit="px" def={1} min={0.5} max={10} step={0.5} {...r} />
          <FxRange k="particlesSizeMax" label={t('dp.lit.size_max')} unit="px" def={2.8} min={0.5} max={12} step={0.5} {...r} />
          <FxRange k="particlesSpeed" label={t('dp.lit.speed')} unit="%" def={100} min={0} max={300} {...r} />
          <FxRange k="particlesOpacity" label={t('dp.field.opacity')} unit="%" def={100} min={5} max={100} {...r} />
          <SelectRow
            label={t('dp.lit.shape')}
            value={value.particlesShape || 'circle'}
            options={[
              { label: t('dp.lit.circle'), value: 'circle' },
              { label: t('dp.lit.square'), value: 'square' },
            ]}
            applied={value.particlesShape !== undefined} onReset={() => set('particlesShape', undefined)} onChange={(v) => set('particlesShape', v === 'square' ? 'square' : undefined)}
          />
          <CheckRow label={t('dp.lit.link_nearby_particles')} checked={Boolean(value.particlesLinks) || value.particlesInteract === 'connect'} onChange={(v) => set('particlesLinks', v || undefined)} />
          {(value.particlesLinks || value.particlesInteract === 'connect') && (
            <FxRange k="particlesLinkDistance" label={t('dp.lit.link_distance')} unit="px" def={110} min={40} max={300} {...r} />
          )}
        </>
      )}
      {fx === 'dots' && (
        <>
          <FxRange k="dotSize" label={t('dp.lit.dot_size')} unit="px" def={1.5} min={0.5} max={12} step={0.5} {...r} />
          <FxRange k="dotSpacing" label={t('dp.lit.spacing')} unit="px" def={22} min={8} max={120} {...r} />
        </>
      )}
      {fx === 'grid' && (
        <>
          <FxRange k="gridSize" label={t('dp.lit.cell_size')} unit="px" def={36} min={12} max={200} {...r} />
          <FxRange k="gridLineWidth" label={t('dp.lit.line_width')} unit="px" def={1} min={0.5} max={6} step={0.5} {...r} />
        </>
      )}
      {fx === 'aurora' && (
        <>
          <FxRange k="auroraBlur" label={t('dp.lit.blur')} unit="px" def={40} min={0} max={120} {...r} />
          <FxRange k="auroraSize" label={t('dp.lit.spread')} unit="%" def={30} min={0} max={100} {...r} />
          <FxRange k="auroraSpeed" label={t('dp.lit.loop_time')} unit="s" def={18} min={4} max={80} help={t('dp.lit.higher_is_slower')} {...r} />
        </>
      )}
      {fx === 'gradient-shift' && (
        <>
          <FxRange k="gradientAngle" label={t('dp.lit.angle')} unit="deg" def={90} min={0} max={360} {...r} />
          <FxRange k="gradientSpeed" label={t('dp.lit.loop_time')} unit="s" def={16} min={3} max={60} help={t('dp.lit.higher_is_slower')} {...r} />
        </>
      )}
      {fx === 'grain' && (
        <>
          <FxRange k="grainOpacity" label={t('dp.lit.grain_strength')} unit="%" def={Math.round((value.bgEffectIntensity ?? 50) * 0.6)} min={0} max={100} {...r} />
          <FxRange k="grainSize" label={t('dp.lit.grain_size')} unit="px" def={160} min={40} max={400} {...r} />
        </>
      )}
      {fx === 'particles' && (
        <>
        </>
      )}
      {resetBtn(bgKeys)}
    </div>
  )
}

/* Advanced (Elementor-style). Like Effects, these are base (desktop) values only, not responsive. */

const tfKey = (prefix: 'tf' | 'tfh', suffix: string) => `${prefix}${suffix}` as keyof BlockStyle

/** Transform rows shared by the Normal and Hover groups; `suffix` follows the 'tf' or 'tfh' prefix. */
const TRANSFORM_ROWS: { suffix: string; labelKey: UiStringKey; unit: string; min: number; max: number; def: number }[] = [
  { suffix: 'Rotate', labelKey: 'dp.lit.rotate', unit: 'deg', min: -360, max: 360, def: 0 },
  { suffix: 'Scale', labelKey: 'dp.lit.scale', unit: '%', min: 10, max: 300, def: 100 },
  { suffix: 'TranslateX', labelKey: 'dp.lit.move_x', unit: 'px', min: -600, max: 600, def: 0 },
  { suffix: 'TranslateY', labelKey: 'dp.lit.move_y', unit: 'px', min: -600, max: 600, def: 0 },
  { suffix: 'SkewX', labelKey: 'dp.lit.skew_x', unit: 'deg', min: -60, max: 60, def: 0 },
  { suffix: 'SkewY', labelKey: 'dp.lit.skew_y', unit: 'deg', min: -60, max: 60, def: 0 },
]

const TRANSFORM_POPOVERS: { id: string; labelKey: UiStringKey; suffixes: string[] }[] = [
  { id: 'rotate', labelKey: 'dp.lit.rotate', suffixes: ['Rotate'] },
  { id: 'offset', labelKey: 'dp.lit.move_x', suffixes: ['TranslateX', 'TranslateY'] },
  { id: 'scale', labelKey: 'dp.lit.scale', suffixes: ['Scale'] },
  { id: 'skew', labelKey: 'dp.lit.skew_x', suffixes: ['SkewX', 'SkewY'] },
]

const FILTER_ROWS: { k: keyof BlockStyle; labelKey: UiStringKey; unit: string; min: number; max: number; def: number }[] = [
  { k: 'filterBlur', labelKey: 'dp.lit.blur', unit: 'px', min: 0, max: 40, def: 0 },
  { k: 'filterBrightness', labelKey: 'dp.lit.brightness', unit: '%', min: 0, max: 200, def: 100 },
  { k: 'filterContrast', labelKey: 'dp.lit.contrast', unit: '%', min: 0, max: 200, def: 100 },
  { k: 'filterSaturate', labelKey: 'dp.lit.saturate', unit: '%', min: 0, max: 300, def: 100 },
  { k: 'filterGrayscale', labelKey: 'dp.lit.grayscale', unit: '%', min: 0, max: 100, def: 0 },
  { k: 'filterHue', labelKey: 'dp.lit.hue_rotate', unit: 'deg', min: 0, max: 360, def: 0 },
]

const ADVANCED_KEYS: (keyof BlockStyle)[] = [
  ...TRANSFORM_ROWS.map((r) => tfKey('tf', r.suffix)),
  ...TRANSFORM_ROWS.map((r) => tfKey('tfh', r.suffix)),
  'tfFlipX', 'tfFlipY', 'tfUnit', 'tfEase', 'tfDuration', 'position', 'posUnit', 'posTop', 'posRight', 'posBottom', 'posLeft', 'zIndex',
  'opacity', 'blendMode', ...FILTER_ROWS.map((r) => r.k), 'maskShape', 'maskImageUrl', 'maskImageSize', 'maskImagePosition', 'maskImageRepeat', 'blobMorphSpeed', 'cssClasses', 'customCss', 'customAttrs',
]

const POS_KEYS = ['posTop', 'posRight', 'posBottom', 'posLeft'] as const

/** The four position offsets, with an optional "link all offsets" mode that writes one value to every side in one update. */
const LinkedOffsets: React.FC<{ ctl: ResponsiveCtl }> = ({ ctl }) => {
  const t = useAdminT()
  const [linked, setLinked] = useState(false)
  const { same, value } = linkedValue(POS_KEYS.map((k) => ctl.own(k)))
  const labels = [t('dp.field.top'), t('dp.lit.right'), t('dp.field.bottom'), t('dp.lit.left')]
  return (
    <>
      <CheckRow label={t('dp.fk.link_offsets')} checked={linked} applied={false} onChange={setLinked} />
      {linked ? (
        <NumberRow label={t('dp.fk.all_offsets')} value={value} placeholder={same ? undefined : t('ve.lit.dp_mixed')} min={-2000} max={2000} resp={ctl.resp(POS_KEYS[0])} onChange={(v) => ctl.setMany(linkedPatch(POS_KEYS, v))} />
      ) : (
        POS_KEYS.map((k, i) => <TypoRange key={k} ctl={ctl} k={k} label={labels[i]!} def={0} min={-2000} max={2000} step={1} />)
      )}
    </>
  )
}

const AdvancedControls: React.FC<{ value: BlockStyle; onChange: (next: BlockStyle) => void; ctl: ResponsiveCtl }> = ({ value, onChange, ctl }) => {
  const t = useAdminT()
  const { set, resetBtn } = makeFxEditing(value, onChange, t)
  const positioned = ctl.effective('position') !== undefined && ctl.effective('position') !== 'static'

  return (
    <>
      <p className="ve-row__label">{t('dp.field.transform')}</p>
      {TRANSFORM_POPOVERS.map((g) => {
        const rows = TRANSFORM_ROWS.filter((r) => g.suffixes.includes(r.suffix))
        const setAny = rows.some((r) => ctl.own(tfKey('tf', r.suffix) as RespKey) !== undefined || value[tfKey('tfh', r.suffix)] !== undefined)
        return (
          <PopoverGroup key={g.id} label={t(g.labelKey)} summary={setAny ? t('ve.lit.dp_set_paren') : undefined}>
            <p className="ve-row__label">{t('dp.state.normal')}</p>
            {rows.map((r) => (
              <TypoRange key={r.suffix} ctl={ctl} k={tfKey('tf', r.suffix) as RespKey} label={r.unit ? `${t(r.labelKey)} (${r.unit})` : t(r.labelKey)} def={r.def} min={r.min} max={r.max} step={1} />
            ))}
            {g.id === 'offset' && <div className="ve-row"><UnitSelect ctl={ctl} unitKey={'tfUnit' as RespKey} label={t('dp.fk.offset_unit')} defaultLabel="px" units={['%', 'em', 'rem', 'vw', 'vh']} /></div>}
            {g.id === 'scale' && <FlipRows ctl={ctl} />}
            <p className="ve-row__label">{t('dp.state.hover')}</p>
            {rows.map((r) => (
              <FxRange key={r.suffix} k={tfKey('tfh', r.suffix)} label={t(r.labelKey)} unit={r.unit} value={value} onChange={onChange} def={r.def} min={r.min} max={r.max} />
            ))}
          </PopoverGroup>
        )
      })}
      <SelectRow
        label={t('dp.fk.transform_curve')}
        value={value.tfEase ?? ''}
        options={[{ label: t('dp.fk.curve_ease'), value: '' }, ...localOptions(REVEAL_EASING_OPTIONS, t)]}
        applied={value.tfEase !== undefined}
        onReset={() => set('tfEase', undefined)}
        onChange={(v) => set('tfEase', (v || undefined) as BlockStyle['tfEase'])}
      />
      <FxRange k="tfDuration" label={t('dp.field.transition')} unit="ms" value={value} onChange={onChange} def={250} min={0} max={2000} step={10} help={t('dp.lit.how_long_transform_changes_take')} />

      <p className="ve-row__label">{t('dp.field.position')}</p>
      <div className="ve-divider-group">
        <RespSelect
          ctl={ctl}
          k="position"
          label={t('dp.field.position')}
          options={localOptions(POSITION_OPTIONS, t)}
          defaultLabel={t('dp.opt.default')}
        />
        {positioned && (
          <>
            <div className="ve-row"><UnitSelect ctl={ctl} unitKey={'posUnit' as RespKey} label={t('dp.fk.offset_unit')} defaultLabel="px" units={['%', 'em', 'rem', 'vw', 'vh']} /></div>
            <LinkedOffsets ctl={ctl} />
          </>
        )}
        <RespNumber ctl={ctl} k="zIndex" label={t('dp.lit.z_index')} min={-10} max={9999} />
      </div>

      <p className="ve-row__label">{t('dp.field.appearance')}</p>
      <div className="ve-divider-group">
        <TypoRange ctl={ctl} k="opacity" label={`${t('dp.field.opacity')} (%)`} def={100} min={0} max={100} step={1} />
        <RespSelect ctl={ctl} k="blendMode" label={t('dp.field.blend_mode')} defaultLabel={t('dp.lit.default')} options={localOptions(BLEND_MODE_OPTIONS, t)} />
        {FILTER_ROWS.map((r) => (
          <FxRange key={String(r.k)} k={r.k} label={t(r.labelKey)} unit={r.unit} value={value} onChange={onChange} def={r.def} min={r.min} max={r.max} />
        ))}
      </div>

      <p className="ve-row__label">{t('dp.field.mask')}</p>
      <div className="ve-divider-group">
        <SelectRow
          label={t('dp.lit.shape')}
          value={value.maskShape ?? 'none'}
          options={localOptions(MASK_SHAPE_OPTIONS, t)}
          help={t('dp.lit.clips_the_whole_block_background_and_con')}
          applied={value.maskShape !== undefined} onReset={() => set('maskShape', undefined)} onChange={(v) => set('maskShape', v === 'none' ? undefined : (v as MaskShape))}
        />
        {value.maskShape === 'blob-morph' && (
          <>
            <SelectRow
              label={t('dp.lit.blob_speed')}
              value={value.blobMorphSpeed || 'medium'}
              options={localOptions(BLOB_SPEED_OPTIONS, t)}
              help={t('dp.lit.live_page_only_the_editor_shows_the_rest')}
              applied={value.blobMorphSpeed !== undefined} onReset={() => set('blobMorphSpeed', undefined)} onChange={(v) => set('blobMorphSpeed', v === 'medium' ? undefined : (v as BlockStyle['blobMorphSpeed']))}
            />
          </>
        )}
        <MaskImageRows value={value} set={set} />
        {resetBtn(['maskShape', 'blobMorphSpeed', 'maskImageUrl', 'maskImageSize', 'maskImagePosition', 'maskImageRepeat'])}
      </div>

      <p className="ve-row__label">{t('dp.field.custom')}</p>
      <div className="ve-divider-group">
        <TextRow
          label={t('dp.lit.css_classes')}
          value={value.cssClasses}
          placeholder={t('ve.x.designPanel.cssClassesExample')}
          help={t('dp.lit.up_to_8_class_names_separated_by_spaces')}
          onChange={(v) => set('cssClasses', v)}
        />
        <EffectsPicker
          cssClasses={value.cssClasses}
          customAttrs={value.customAttrs}
          onChange={(next) => onChange({ ...value, ...next })}
        />
        <Row label={t('dp.lit.custom_css')} applied={Boolean(value.customCss)} onReset={() => set('customCss', undefined)} help={t('ve.x.designPanel.customCssHelp', { example: 'selector:hover { opacity: .8 }' })}>
          <textarea
            rows={6}
            maxLength={4000}
            value={value.customCss ?? ''}
            onChange={(e) => set('customCss', e.target.value || undefined)}
          />
        </Row>
        <Row
          label={t('ve.lit.dp_custom_attributes')}
          applied={Boolean(value.customAttrs)}
          onReset={() => set('customAttrs', undefined)}
          help={t('ve.lit.dp_custom_attrs_help')}
        >
          <textarea
            rows={4}
            maxLength={2400}
            spellCheck={false}
            placeholder={'aria-label|Open menu\ndata-track|cta'}
            value={value.customAttrs ?? ''}
            onChange={(e) => set('customAttrs', e.target.value || undefined)}
          />
        </Row>
      </div>

      {ADVANCED_KEYS.some((k) => value[k] !== undefined) && (
        <button
          type="button"
          className="ve-btn ve-btn--ghost"
          onClick={() => {
            const updated = { ...value }
            for (const k of ADVANCED_KEYS) delete updated[k]
            onChange(updated)
          }}
        >
          {t('ve.lit.dp_reset_advanced')}
        </button>
      )}
    </>
  )
}

const EffectsControls: React.FC<{ value: BlockStyle; onChange: (next: BlockStyle) => void; device: EditDevice }> = ({ value, onChange, device }) => {
  const t = useAdminT()
  const { set, resetBtn } = makeFxEditing(value, onChange, t)
  const scroll = value.parallax === 'float-up' || value.parallax === 'float-down' ? value.parallax : 'none'

  return (
    <>
      <div className="ve-divider-group">
        <SelectRow
          label={t('dp.lit.scroll_motion')}
          value={scroll}
          options={[
            { label: t('dp.opt.none'), value: 'none' },
            { label: t('dp.lit.float_up'), value: 'float-up' },
            { label: t('dp.lit.float_down'), value: 'float-down' },
          ]}
          help={t('dp.lit.moves_the_section_content_slightly_as_it')}
          applied={value.parallax !== undefined}
          onReset={() => set('parallax', undefined)}
          onChange={(v) => set('parallax', v === 'none' ? undefined : (v as BlockStyle['parallax']))}
        />
        {scroll !== 'none' && (
          <>
            <RangeRow label={t('dp.lit.strength')} value={value.parallaxStrength ?? 40} min={0} max={100} help={t('dp.lit.how_far_it_moves_as_you_scroll')} applied={value.parallaxStrength !== undefined} onChange={(v) => set('parallaxStrength', v)} />
            <FxRange k="parallaxDistance" label={t('dp.lit.travel')} unit="px" value={value} onChange={onChange} def={Math.round((value.parallaxStrength ?? 40) * 1.6)} min={0} max={400} help={t('dp.lit.overrides_strength_with_an_exact_distanc')} />
          </>
        )}
        {resetBtn(['parallax', 'parallaxStrength', 'parallaxDistance'])}
      </div>

      <div className="ve-divider-group">
        <ScrollEffectsRows value={value} onChange={onChange} device={device} />
        {resetBtn(['scrollY', 'scrollX', 'scrollRotate', 'scrollScale', 'scrollOpacity', 'scrollBlur', 'scrollStart', 'scrollEnd', 'scrollOff'])}
      </div>

      <div className="ve-divider-group">
        <SelectRow
          label={t('dp.lit.entrance_animation')}
          value={value.reveal || 'none'}
          options={localOptions(REVEAL_OPTIONS, t)}
          help={t('dp.lit.plays_as_the_section_scrolls_into_view_p')}
          applied={value.reveal !== undefined} onReset={() => set('reveal', undefined)} onChange={(v) => set('reveal', v === 'none' ? undefined : (v as BlockStyle['reveal']))}
        />
        {value.reveal && value.reveal !== 'none' && (
          <>
            {value.reveal !== 'fade' && <FxRange k="revealDistance" label={t('dp.lit.distance')} unit="px" value={value} onChange={onChange} def={32} min={0} max={200} />}
            <FxRange k="revealDuration" label={t('dp.lit.duration')} unit="% of scroll-in" value={value} onChange={onChange} def={40} min={5} max={100} help={t('dp.lit.scroll_linked_so_this_is_how_much_of_the')} />
            <FxRange k="revealDelay" label={t('dp.lit.delay')} unit="%" value={value} onChange={onChange} def={0} min={0} max={60} />
            <SelectRow
              label={t('dp.lit.easing')}
              value={value.revealEasing || 'linear'}
              options={localOptions(REVEAL_EASING_OPTIONS, t)}
              applied={value.revealEasing !== undefined} onReset={() => set('revealEasing', undefined)} onChange={(v) => set('revealEasing', v === 'linear' ? undefined : (v as BlockStyle['revealEasing']))}
            />
          </>
        )}
        {value.reveal && value.reveal !== 'none' && <DeviceOffRow value={value} onChange={onChange} device={device} k="revealOff" label={t('dp.fk.reveal_off_device')} />}
        {resetBtn(['reveal', 'revealDistance', 'revealDuration', 'revealDelay', 'revealEasing', 'revealOff'])}
      </div>

      <div className="ve-divider-group">
        <SelectRow
          label={t('dp.lit.hover_effect')}
          value={value.hover || 'none'}
          options={localOptions(HOVER_OPTIONS, t)}
          help={t('dp.lit.how_the_section_reacts_when_the_pointer')}
          applied={value.hover !== undefined} onReset={() => set('hover', undefined)} onChange={(v) => set('hover', v === 'none' ? undefined : (v as BlockStyle['hover']))}
        />
        {value.hover === 'lift' && <FxRange k="hoverLift" label={t('dp.lit.lift')} unit="px" value={value} onChange={onChange} def={4} min={0} max={40} />}
        {(value.hover === 'lift' || value.hover === 'zoom') && (
          <FxRange k="hoverScale" label={t('dp.lit.scale')} unit="%" value={value} onChange={onChange} def={value.hover === 'zoom' ? 102 : 100} min={100} max={120} />
        )}
        {resetBtn(['hover', 'hoverLift', 'hoverScale'])}
      </div>

      <div className="ve-divider-group">
        <CheckRow
          label={t('dp.lit.glass')}
          checked={Boolean(value.glass)}
          help={t('dp.lit.frosted_glass_look_works_best_over_an_im')}
          onChange={(v) => set('glass', v || undefined)}
        />
        {value.glass && (
          <>
            <RangeRow label={t('dp.lit.blur_px')} value={value.glassBlur ?? 12} min={0} max={40} applied={value.glassBlur !== undefined} onChange={(v) => set('glassBlur', v)} />
            <FxRange k="glassOpacity" label={t('dp.lit.tint')} unit="%" value={value} onChange={onChange} def={18} min={0} max={100} />
            <FxRange k="glassBorder" label={t('dp.lit.border')} unit="%" value={value} onChange={onChange} def={30} min={0} max={100} />
          </>
        )}
        {resetBtn(['glass', 'glassBlur', 'glassOpacity', 'glassBorder'])}
      </div>

      <div className="ve-divider-group">
        <SelectRow
          label={t('dp.lit.pointer_effect')}
          value={value.pointerFx || 'none'}
          options={localOptions(POINTER_FX_OPTIONS, t)}
          help={t('dp.lit.reacts_to_the_mouse_over_the_block_deskt')}
          applied={value.pointerFx !== undefined} onReset={() => set('pointerFx', undefined)} onChange={(v) => set('pointerFx', v === 'none' ? undefined : (v as BlockStyle['pointerFx']))}
        />
        {value.pointerFx && value.pointerFx !== 'none' && (
          <FxRange k="pointerFxStrength" label={t('dp.lit.strength')} unit="%" value={value} onChange={onChange} def={50} min={0} max={100} help={t('dp.lit.tilt_angle_magnetic_pull_and_spotlight_s')} />
        )}
        {value.pointerFx === 'spotlight' && (
          <ColorRow label={t('dp.lit.spotlight_colour')} value={value.spotlightColor} onChange={(v) => set('spotlightColor', v)} />
        )}
        {resetBtn(['pointerFx', 'pointerFxStrength', 'spotlightColor'])}
      </div>

      <div className="ve-divider-group">
        <SelectRow
          label={t('dp.lit.ken_burns')}
          value={value.kenBurns || 'none'}
          options={localOptions(KEN_BURNS_OPTIONS, t)}
          help={value.bgType === 'image' ? t('dp.lit.slowly_zooms_or_pans_the_background_imag') : t('dp.lit.needs_an_image_background_background_ima')}
          applied={value.kenBurns !== undefined} onReset={() => set('kenBurns', undefined)} onChange={(v) => set('kenBurns', v === 'none' ? undefined : (v as BlockStyle['kenBurns']))}
        />
        {value.kenBurns && value.kenBurns !== 'none' && (
          <FxRange k="kenBurnsDuration" label={t('dp.lit.cycle')} unit="s" value={value} onChange={onChange} def={20} min={5} max={60} help={t('dp.lit.seconds_for_one_full_cycle_higher_is_slo')} />
        )}
        {resetBtn(['kenBurns', 'kenBurnsDuration'])}
      </div>

      <div className="ve-divider-group">
        <SelectRow
          label={t('dp.lit.animated_border')}
          value={value.borderFx || 'none'}
          options={localOptions(BORDER_FX_OPTIONS, t)}
          help={t('dp.lit.a_ring_around_the_block_it_is_drawn_over')}
          applied={value.borderFx !== undefined} onReset={() => set('borderFx', undefined)} onChange={(v) => set('borderFx', v === 'none' ? undefined : (v as BlockStyle['borderFx']))}
        />
        {value.borderFx && value.borderFx !== 'none' && (
          <>
            <ColorRow label={value.borderFx === 'conic-spin' ? t('dp.lit.colour_1') : t('dp.lit.colour')} value={value.borderFxColor} onChange={(v) => set('borderFxColor', v)} />
            {value.borderFx === 'conic-spin' && (
              <ColorRow label={t('dp.field.colour_2')} value={value.borderFxColor2} onChange={(v) => set('borderFxColor2', v)} />
            )}
            <FxRange k="borderFxWidth" label={t('dp.field.width')} unit="px" value={value} onChange={onChange} def={2} min={1} max={8} />
            <FxRange k="borderFxSpeed" label={t('dp.lit.speed')} unit="s" value={value} onChange={onChange} def={8} min={2} max={20} help={t('dp.lit.seconds_per_turn_or_pulse_lower_is_faste')} />
          </>
        )}
        {resetBtn(['borderFx', 'borderFxColor', 'borderFxColor2', 'borderFxWidth', 'borderFxSpeed'])}
      </div>
    </>
  )
}
