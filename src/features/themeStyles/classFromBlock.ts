/**
 * "Create class from this block": turns the visual part of a block's style into class declarations and
 * returns the block's style without the settings that were copied (so the class, not the block, owns them).
 * Pure.
 */
import { asBlockStyle, blockStyleToCss, type BlockStyle } from '@/lib/blockStyle'

import { sanitizeClassValue } from './sanitize'
import { CLASS_PROPS, type ClassProp, type ThemeClass } from './types'

const UNITLESS = new Set<string>(['opacity', 'font-weight', 'line-height'])
const kebab = (name: string): string => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

/** The class properties a block's style produces right now (kebab-case name to sanitised value). */
export function classDeclarationsOf(style: BlockStyle): Partial<Record<ClassProp, string>> {
  const css = blockStyleToCss(style) as Record<string, unknown>
  const out: Partial<Record<ClassProp, string>> = {}
  for (const [name, raw] of Object.entries(css)) {
    const prop = kebab(name)
    if (!(CLASS_PROPS as readonly string[]).includes(prop)) continue
    const value = sanitizeClassValue(typeof raw === 'number' && !UNITLESS.has(prop) ? `${raw}px` : raw)
    if (value) out[prop as ClassProp] = value
  }
  return out
}

/**
 * Splits a block style into the class declarations it produces and what is left on the block.
 * A style key is moved to the class when removing it changes at least one class property.
 */
export function splitStyleForClass(input: unknown): { declarations: Partial<Record<ClassProp, string>>; remaining: BlockStyle } {
  const style = asBlockStyle(input)
  const declarations = classDeclarationsOf(style)
  const remaining: Record<string, unknown> = { ...style }
  const names = Object.keys(declarations) as ClassProp[]
  if (names.length === 0) return { declarations, remaining: remaining as BlockStyle }
  for (const key of Object.keys(style)) {
    if (key === 'tablet' || key === 'mobile' || key === 'styleClass') continue
    const without = { ...style } as Record<string, unknown>
    delete without[key]
    const after = classDeclarationsOf(without as BlockStyle)
    if (names.some((n) => after[n] !== declarations[n])) delete remaining[key]
  }
  return { declarations, remaining: remaining as BlockStyle }
}

/** Slug for a new class from its name, made unique among `taken`. */
export function newClassId(name: string, taken: readonly string[]): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28) || 'class'
  let id = base
  for (let n = 2; taken.includes(id); n += 1) id = `${base}-${n}`.slice(0, 32)
  return id
}

export function makeThemeClass(name: string, kind: ThemeClass['kind'], declarations: ThemeClass['declarations'], taken: readonly string[]): ThemeClass {
  const id = newClassId(name, taken)
  return { id, slug: id, name: name.trim().slice(0, 40) || id, kind, declarations }
}
