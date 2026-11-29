import { cache } from 'react'

import { getEngine } from '@/lib/engine'

import { findTranslations, type TranslationRow } from './store'

/**
 * One bulk read of a locale's collection rows, memoised for the request. Shared by
 * the overlay (applyTranslations.ts) and the translated-slug index (slugIndex.ts),
 * so a page that needs both still reads the table once.
 */
export const loadLocaleRows = cache(async (locale: string): Promise<TranslationRow[]> => {
  const engine = await getEngine()
  const reader = engine as unknown as Parameters<typeof findTranslations>[0]
  // Documents and site-wide text (header, footer, site name: globalText.ts) both overlay from this read.
  const [documents, globals] = await Promise.all([
    findTranslations(reader, { locale, sourceKind: 'collection' }),
    findTranslations(reader, { locale, sourceKind: 'global' }),
  ])
  return [...documents, ...globals]
})
