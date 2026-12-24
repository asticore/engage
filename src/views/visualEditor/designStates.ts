import type { BlockStyle, HoverTransformPreset } from '@/lib/blockStyle'
import type { UiStringKey } from '@/features/uiStrings'

/** State tabs of the "Hover & focus" accordion. */
export type DesignState = 'normal' | 'hover' | 'focus'

export const DESIGN_STATES: { value: DesignState; label: string; labelKey: UiStringKey }[] = [
  { value: 'normal', label: 'Normal', labelKey: 'dp.state.normal' },
  { value: 'hover', label: 'Hover', labelKey: 'dp.state.hover' },
  { value: 'focus', label: 'Focus', labelKey: 've.x.designStates.focus' },
]

export const HOVER_TRANSFORM_OPTIONS: { label: string; labelKey: UiStringKey; value: HoverTransformPreset }[] = [
  { label: 'None', labelKey: 'dp.opt.none', value: 'none' },
  { label: 'Lift', labelKey: 'dp.lit.lift', value: 'lift' },
  { label: 'Scale', labelKey: 'dp.lit.scale', value: 'scale' },
]

/**
 * Keys edited on each non-normal tab of the Hover & focus group. Hover background, border, corner radius and
 * shadow live only in the Background and Border groups' Hover tabs, so each setting has one place (Task 62i).
 */
export const STATE_KEYS: Record<Exclude<DesignState, 'normal'>, readonly (keyof BlockStyle)[]> = {
  hover: [
    'hoverTextColor', 'hoverTransitionMs', 'hoverOpacity', 'hoverTransform', 'hoverBlendMode', 'hoverTextStrokeWidth',
    'hoverTextStrokeColor',
  ],
  focus: ['focusRing'],
}

/** Whether any key of the given state tab is set (drives the dot on the tab). */
export function stateModified(style: BlockStyle, state: DesignState): boolean {
  if (state === 'normal') return false
  return STATE_KEYS[state].some((k) => style[k] !== undefined)
}
