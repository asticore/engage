'use client'

import { useEffect, useRef, useState, type ComponentType } from 'react'

import { CELEBRATE_EVENT, shouldCelebrate, type Celebration } from './celebrate'
import type { CelebrationToastProps } from './CelebrationToast'

type Shown = { id: number; detail: Celebration; Toast: ComponentType<CelebrationToastProps> }

/** Mounted once in the admin layout. Listens, and loads the card only when one is going to show. */
export function CelebrationHost() {
  const [shown, setShown] = useState<Shown | null>(null)
  const busy = useRef(false)
  const nextId = useRef(0)

  useEffect(() => {
    let mounted = true
    const onCelebrate = (event: Event) => {
      const detail = (event as CustomEvent<Celebration>).detail
      if (!shouldCelebrate(detail, busy.current)) return
      busy.current = true
      const id = ++nextId.current
      import('./CelebrationToast').then(async ({ CelebrationToast, loadMascot }) => {
        await loadMascot()
        return CelebrationToast
      }).then(
        (CelebrationToast) => {
          // A newer one was asked for while this loaded: that one wins.
          if (mounted && id === nextId.current) setShown({ id, detail, Toast: CelebrationToast })
        },
        () => {
          // Offline, or an old tab after an update. A celebration is never worth an error.
          if (id === nextId.current) busy.current = false
        },
      )
    }
    window.addEventListener(CELEBRATE_EVENT, onCelebrate)
    return () => {
      mounted = false
      window.removeEventListener(CELEBRATE_EVENT, onCelebrate)
    }
  }, [])

  if (!shown) return null
  const { id, detail, Toast } = shown
  return (
    <Toast
      key={id}
      detail={detail}
      onDone={() => {
        // A milestone may already be loading behind this card; it keeps its place.
        if (id === nextId.current) busy.current = false
        setShown((current) => (current?.id === id ? null : current))
      }}
    />
  )
}
