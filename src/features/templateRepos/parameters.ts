import type { TemplateNode } from './types'

/**
 * Template parameters (Task 14, 33 leftover 3). A library item may list up to 12 inputs in `meta.parameters`; each says
 * which places in the tree it fills (`targets`, dotted paths such as `tree.0.columns.0.blocks.2.props.columns`).
 * On insert the editor shows them as a small form, and the chosen values are written into those places before the
 * tree is imported. Pure functions: a bad definition is dropped, a bad value falls back to the default.
 */

export const PARAMETER_TYPES = ['text', 'link', 'image', 'colour', 'number', 'choice'] as const
export type ParameterType = (typeof PARAMETER_TYPES)[number]
export type ParameterValue = string | number

export type TemplateParameter = {
  name: string
  type: ParameterType
  label: string
  default?: ParameterValue
  options?: string[]
  targets: string[]
}

export const MAX_PARAMETERS = 12
const NAME_RE = /^[a-zA-Z][a-zA-Z0-9]{0,39}$/
const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype'])
const DANGEROUS = /<\s*(script|iframe|object|embed)\b|javascript\s*:|data\s*:\s*text\/html|vbscript\s*:/i
const CONTROL = /[\u0000-\u001f\u007f]/

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** A safe target path under `tree.`, or null. */
function cleanTarget(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 200 || !value.startsWith('tree.')) return null
  const parts = value.split('.')
  if (parts.length < 3 || parts.some((p) => !p || FORBIDDEN.has(p) || !/^[A-Za-z0-9_-]+$/.test(p))) return null
  return value
}

/** Reads `meta.parameters` of an item file. Entries that are not valid are left out. */
export function cleanParameters(raw: unknown): TemplateParameter[] {
  if (!Array.isArray(raw)) return []
  const out: TemplateParameter[] = []
  const seen = new Set<string>()
  for (const entry of raw.slice(0, MAX_PARAMETERS)) {
    if (!isObj(entry)) continue
    const name = typeof entry.name === 'string' && NAME_RE.test(entry.name) ? entry.name : ''
    const type = (PARAMETER_TYPES as readonly string[]).includes(entry.type as string) ? (entry.type as ParameterType) : null
    const label = typeof entry.label === 'string' ? entry.label.trim().slice(0, 80) : ''
    const targets = Array.isArray(entry.targets) ? entry.targets.map(cleanTarget).filter((t): t is string => !!t).slice(0, 10) : []
    if (!name || seen.has(name) || !type || !label || targets.length === 0) continue
    let options: string[] | undefined
    if (type === 'choice') {
      options = Array.isArray(entry.options) ? entry.options.filter((o): o is string => typeof o === 'string' && o.length > 0 && o.length <= 80).slice(0, 30) : []
      if (options.length === 0) continue
    }
    const parameter: TemplateParameter = { name, type, label, targets, ...(options ? { options } : {}) }
    const fallback = coerce(parameter, entry.default)
    if (fallback !== undefined) parameter.default = fallback
    seen.add(name)
    out.push(parameter)
  }
  return out
}

/** A value made safe for its type, or undefined when it is not usable. */
export function coerce(parameter: Pick<TemplateParameter, 'type' | 'options'>, value: unknown): ParameterValue | undefined {
  if (parameter.type === 'number') {
    const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
    return Number.isFinite(n) ? Math.min(Math.max(n, -1_000_000), 1_000_000) : undefined
  }
  if (typeof value !== 'string') return undefined
  const text = value.trim()
  if (text.length > 500 || CONTROL.test(text) || DANGEROUS.test(text)) return undefined
  if (parameter.type === 'choice') return parameter.options?.includes(text) ? text : undefined
  if (parameter.type === 'colour') return /^#[0-9a-fA-F]{3,8}$/.test(text) || /^var\(--[a-z0-9-]+\)$/i.test(text) ? text : undefined
  if (parameter.type === 'link') return /^(https:\/\/|\/(?!\/)|#|mailto:|tel:)/i.test(text) ? text : undefined
  if (parameter.type === 'image') return /^(https:\/\/|\/(?!\/))/i.test(text) ? text : undefined
  return text
}

function setAt(root: unknown, path: string[], value: ParameterValue): boolean {
  let node: unknown = root
  for (let i = 0; i < path.length - 1; i++) {
    if (node === null || typeof node !== 'object') return false
    node = (node as Record<string, unknown>)[path[i]]
  }
  const last = path[path.length - 1]
  if (node === null || typeof node !== 'object' || !(last in (node as object))) return false
  ;(node as Record<string, unknown>)[last] = value
  return true
}

/**
 * Writes the values (or the defaults where a value is missing or not usable) into a copy of the tree. A target that
 * does not exist is skipped. Returns the new tree and how many places were filled.
 */
export function applyParameters(tree: TemplateNode[], parameters: TemplateParameter[], values: Record<string, unknown>): { tree: TemplateNode[]; applied: number } {
  const copy = structuredClone(tree)
  let applied = 0
  for (const parameter of parameters) {
    const value = coerce(parameter, values[parameter.name]) ?? parameter.default
    if (value === undefined) continue
    for (const target of parameter.targets) {
      // `tree.0.columns...` is relative to the item, so drop the first part and walk the tree array.
      if (setAt(copy, target.split('.').slice(1), value)) applied += 1
    }
  }
  return { tree: copy, applied }
}
