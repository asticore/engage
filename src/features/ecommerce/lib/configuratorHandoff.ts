/**
 * Product configurator cart hand-off (34d2). Pure, no I/O.
 *
 * The configurator sends each chosen option as a product add-on answer named by its group ("label:Case"), so the
 * server prices it from the product's own drop-down choices ("Armour = 15", see lib/addOns.ts) and stores the
 * accepted answers as the line's notes. The browser's own total is display only; it never sets the price.
 */
import type { AddOnInput } from './addOns'

export type HandoffGroup = { name: string; options: Array<{ name: string; image: string }> }

/** One answer per group for the picked option. Groups with no options are skipped. */
export function configuratorAddOns(groups: HandoffGroup[], picked: number[]): AddOnInput[] {
  const out: AddOnInput[] = []
  for (const [index, group] of groups.entries()) {
    const option = group.options[picked[index] ?? 0]
    if (!option || !group.name) continue
    out.push({ id: `label:${group.name.slice(0, 56)}`, value: option.name, ...(option.image ? { image: option.image } : {}) })
  }
  return out
}

/** The configurator's choice as one plain object, for the try-on slot: { Case: "Armour", Body: "Black" }. */
export function selectionOf(groups: HandoffGroup[], picked: number[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [index, group] of groups.entries()) {
    const option = group.options[picked[index] ?? 0]
    if (option && group.name) out[group.name] = option.name
  }
  return out
}

/** Name of the event the configurator fires when the choice changes, and a custom element's slot listens for. */
export const CONFIGURATOR_EVENT = 'eg-configurator-selection'
