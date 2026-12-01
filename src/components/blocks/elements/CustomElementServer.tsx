import React from 'react'

import { composeFromProps } from '@/features/customElements/compose'
import { getBlockContext } from '@/lib/blockContext'
import { embedHeight, safePagePath, snippetHash } from '@/lib/embedCode'

import { EmbedCodeFrame } from './EmbedCodeFrame'

type P = Record<string, unknown>

const CATEGORIES = ['necessary', 'marketing', 'analytics', 'preferences'] as const

/**
 * Server half of `custom-element`. The saved code is composed here and hashed; the page HTML carries only the hash
 * and the page path. The frame route re-reads the PUBLISHED page and composes the same document, so a draft or
 * unpublished page never serves the custom JavaScript. Nothing shows without a saved element or a page path.
 */
export async function CustomElementBlock(props: P): Promise<React.ReactElement | null> {
  const path = safePagePath(getBlockContext().path)
  if (!path) return null
  const composed = await composeFromProps(props)
  if (!composed) return null
  const category = (CATEGORIES as readonly string[]).includes(String(props.consentCategory)) ? (props.consentCategory as (typeof CATEGORIES)[number]) : 'necessary'
  return <EmbedCodeFrame hash={await snippetHash(composed.snippet)} path={path} title={composed.title} category={category} height={embedHeight(props.height)} slot={composed.slot} />
}

export const CUSTOM_ELEMENT_COMPONENTS: Record<string, React.ComponentType<P>> = {
  'custom-element': CustomElementBlock as never,
}
