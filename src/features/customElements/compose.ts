/** Turns a `custom-element` block's props into the document the sandbox frame serves. Server only; never throws. */
import { composeCustomElement, parsePropValues } from '@/lib/customElement'

import { getCustomElement, type ElementsD1 } from './store'

export type ComposedCustomElement = { snippet: string; title: string; slot: boolean }

export async function composeFromProps(props: Record<string, unknown>, d1?: ElementsD1): Promise<ComposedCustomElement | null> {
  const id = typeof props.elementId === 'string' ? props.elementId : ''
  const el = id ? await getCustomElement(id, d1) : null
  if (!el) return null
  return {
    snippet: composeCustomElement(el, parsePropValues(el.props, props.propValues)),
    title: typeof props.title === 'string' && props.title.trim() ? props.title.trim().slice(0, 200) : el.name,
    slot: props.slot === true,
  }
}
