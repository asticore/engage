import React from 'react'

import { contentAvailableHere } from '@/features/domains/request'
import { getEngine } from '@/lib/engine'
import { applyTranslations, currentRequestLocale } from '@/features/multilingual/applyTranslations'
import { canExpandReusableSection, reusableSectionIdOf, tagReusableSections } from '@/lib/reusableSection'
import { applyParams, findParamDecls, resolveParamValues } from '@/lib/sectionParams'
import type { SectionNode } from '@/lib/sectionTree'

import { StyledBlock } from './StyledBlock'

/**
 * Renders a reusable section: the blocks of one `reusable-sections` document, live. Editing that
 * document changes every page that points at it.
 *
 * `chain` lists the sections already open above this one. A section already in the chain, or a
 * chain at the depth limit, renders nothing, so a section that contains itself cannot loop. A
 * missing or deleted section also renders nothing.
 */
export async function ReusableSectionBlock({
  section,
  chain = [],
  values,
  renderNode,
}: {
  section?: unknown
  chain?: number[]
  /** Values an instance sets for the section's declared inputs (Task 13 / 32c). Others follow the declared defaults. */
  values?: unknown
  renderNode: (node: SectionNode, key: string) => React.ReactNode
}) {
  const sectionId = reusableSectionIdOf(section)
  if (!canExpandReusableSection(sectionId, chain)) return null

  const engine = await getEngine()
  let blocks: SectionNode[] = []
  try {
    const found = await engine.findByID({ collection: 'reusable-sections' as never, id: sectionId, depth: 1, overrideAccess: true })
    // Translated text of this section, in the page's language. Unchanged when there is none.
    const doc = found ? await applyTranslations(found, 'reusable-sections', await currentRequestLocale()) : found
    if (doc && !(await contentAvailableHere((doc as { availableDomains?: unknown }).availableDomains))) return null
    blocks = (doc?.blocks as SectionNode[] | undefined) || []
  } catch {
    // A deleted section should leave a gap, not break the whole page.
    return null
  }
  if (blocks.length === 0) return null

  // Inputs: {{param:key}} in the section's content becomes the instance's value, or the declared default.
  const decls = findParamDecls(blocks)
  if (decls.length > 0) blocks = applyParams(blocks, resolveParamValues(decls, values))

  const nested = tagReusableSections(blocks, [...chain, sectionId])
  return (
    <>
      {nested.map((node, index) => {
        const key = node._id || `reusable-${sectionId}-${index}`
        return (
          <StyledBlock key={key} style={node.design} index={index}>
            {renderNode(node, key)}
          </StyledBlock>
        )
      })}
    </>
  )
}
