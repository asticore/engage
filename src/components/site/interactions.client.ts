import {
  initiallyHiddenTargets,
  resolveInteraction,
  sanitizeInteractions,
  scrollPositionReached,
  type Interaction,
  type InteractionStep,
} from '@/lib/interactions'

/**
 * Browser runtime for block Interactions (trigger plus action, no code). Loaded only on pages that have a
 * block with `data-eg-ix` (see StyledBlock and InteractionsRuntime). The decision of what to do lives in the
 * pure `resolveInteraction`; this file only finds elements and applies the step.
 */

export const HIDDEN_CLASS = 'eg-ix-hidden'

const byId = (id: string): HTMLElement | null => (id ? document.getElementById(id) : null)

function setOpen(box: HTMLElement | null) {
  const toggle = box?.querySelector<HTMLInputElement>('.be-modal__toggle')
  if (!toggle || toggle.checked) return
  toggle.checked = true
  toggle.dispatchEvent(new Event('change', { bubbles: true }))
}

function openTab(box: HTMLElement | null, tab: number) {
  if (!box) return
  const radios = box.querySelectorAll<HTMLInputElement>('.be-tabs__radio')
  const radio = radios[tab - 1]
  if (radio) {
    radio.checked = true
    radio.dispatchEvent(new Event('change', { bubbles: true }))
    return
  }
  const items = box.querySelectorAll<HTMLDetailsElement>('details.be-acc__item')
  if (items[tab - 1]) items[tab - 1].open = true
}

/** Applies one step. `self` is the element that owns the row (used when the target is empty). */
export function applyStep(step: InteractionStep, self: HTMLElement): void {
  const el = step.target ? byId(step.target) : self
  if (!el) return
  switch (step.op) {
    case 'hide':
      el.classList.add(HIDDEN_CLASS)
      break
    case 'show':
      el.classList.remove(HIDDEN_CLASS)
      break
    case 'add-class':
      el.classList.add(step.className)
      break
    case 'remove-class':
      el.classList.remove(step.className)
      break
    case 'open-popup':
      setOpen(el)
      break
    case 'open-tab':
      openTab(el, step.tab)
      break
    case 'scroll-to': {
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
      break
    }
    case 'play-effect': {
      const cls = `eg-ix-fx-${step.effect}`
      el.classList.remove(cls)
      void el.offsetWidth
      el.classList.add(cls)
      el.addEventListener('animationend', () => el.classList.remove(cls), { once: true })
      break
    }
  }
}

function run(ix: Interaction, self: HTMLElement) {
  const el = ix.target ? byId(ix.target) : self
  const step = resolveInteraction(ix, { hidden: Boolean(el?.classList.contains(HIDDEN_CLASS)), hasClass: Boolean(ix.className && el?.classList.contains(ix.className)) })
  applyStep(step, self)
}

/** Wires every [data-eg-ix] element once. Returns a cleanup that removes the listeners. */
export function startInteractions(root: ParentNode = document): () => void {
  const cleanups: Array<() => void> = []
  const owners = Array.from(root.querySelectorAll<HTMLElement>('[data-eg-ix]'))
  const rows: Array<{ el: HTMLElement; ix: Interaction }> = []
  for (const el of owners) {
    let parsed: unknown
    try {
      parsed = JSON.parse(el.getAttribute('data-eg-ix') || '[]')
    } catch {
      continue
    }
    for (const ix of sanitizeInteractions(parsed) ?? []) rows.push({ el, ix })
  }
  // Things a "show" row reveals start hidden.
  for (const id of initiallyHiddenTargets(rows.map((r) => r.ix))) byId(id)?.classList.add(HIDDEN_CLASS)

  const scrollRows: Array<{ el: HTMLElement; ix: Interaction; fired: boolean }> = []
  for (const { el, ix } of rows) {
    if (ix.trigger === 'click' || ix.trigger === 'hover') {
      const type = ix.trigger === 'click' ? 'click' : 'mouseenter'
      const handler = (e: Event) => {
        if (ix.trigger === 'click' && (e.target as HTMLElement | null)?.closest('a[href]')) e.preventDefault()
        run(ix, el)
      }
      el.addEventListener(type, handler)
      cleanups.push(() => el.removeEventListener(type, handler))
    } else if (ix.trigger === 'scroll-into-view' && typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect()
          run(ix, el)
        }
      })
      io.observe(el)
      cleanups.push(() => io.disconnect())
    } else if (ix.trigger === 'scroll-position') {
      scrollRows.push({ el, ix, fired: false })
    }
  }
  if (scrollRows.length) {
    const onScroll = () => {
      for (const r of scrollRows) {
        if (!r.fired && scrollPositionReached(window.scrollY, r.ix.triggerAt)) {
          r.fired = true
          run(r.ix, r.el)
        }
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    cleanups.push(() => window.removeEventListener('scroll', onScroll))
    onScroll()
  }
  return () => cleanups.forEach((fn) => fn())
}
