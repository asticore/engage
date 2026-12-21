'use client'

import React, { useEffect, useRef } from 'react'

type Props = {
  sticky: boolean
  transparentAtTop: boolean
  threshold: number
  scrolledBackground: string
  shadow: boolean
  shrink: boolean
  hideOnScrollDown: boolean
}

/**
 * Draws nothing. It finds the <header> that holds it (the site wraps the header template in one) and switches classes
 * on it: hb-sticky, hb-transparent (floats over the page), hb-scrolled after the threshold, hb-shrink, hb-shadow and
 * hb-hidden (scrolling down). The look of each class is in siteChrome.css. A visitor who prefers reduced motion gets
 * the same states without the transitions.
 */
export const HeaderBehaviorClient: React.FC<Props> = ({ sticky, transparentAtTop, threshold, scrolledBackground, shadow, shrink, hideOnScrollDown }) => {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const header = ref.current?.closest('header')
    if (!header) return
    header.classList.add('hb')
    header.classList.toggle('hb-sticky', sticky && !transparentAtTop)
    header.classList.toggle('hb-transparent', transparentAtTop)
    header.classList.toggle('hb-shadow', shadow)
    header.classList.toggle('hb-shrink', shrink)
    header.style.setProperty('--hb-bg', scrolledBackground)
    let last = window.scrollY
    let frame = 0
    const update = () => {
      frame = 0
      const y = window.scrollY
      header.classList.toggle('hb-scrolled', y > threshold)
      if (hideOnScrollDown) header.classList.toggle('hb-hidden', y > last && y > threshold * 2)
      last = y
    }
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (frame) window.cancelAnimationFrame(frame)
      header.classList.remove('hb', 'hb-sticky', 'hb-transparent', 'hb-shadow', 'hb-shrink', 'hb-scrolled', 'hb-hidden')
      header.style.removeProperty('--hb-bg')
    }
  }, [sticky, transparentAtTop, threshold, scrolledBackground, shadow, shrink, hideOnScrollDown])
  return <span ref={ref} hidden aria-hidden="true" />
}
