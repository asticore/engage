import React from 'react'

import { parseTemplatePartId, stripPartNesting } from '@/features/siteTemplates/nodes'
import { renderTemplateBlocks } from '@/features/siteTemplates/render'
import { loadSiteTemplate, prepareTemplateBlocks } from '@/features/siteTemplates/resolve'

import { DropdownPanelClient } from './DropdownPanelClient'
import { str } from './elementUtil'

type P = Record<string, unknown>

/** The panel's template blocks, or null: no id, template off or missing, or any read problem (the button still draws). */
async function panelBlocks(templateId: unknown): Promise<unknown[] | null> {
  try {
    const id = parseTemplatePartId(templateId)
    if (id === null) return null
    const template = await loadSiteTemplate(id)
    if (!template || template.enabled === false) return null
    const blocks = stripPartNesting(await prepareTemplateBlocks(template))
    return blocks.length > 0 ? blocks : null
  } catch {
    return null
  }
}

/** Server half of `dropdown-panel`: the panel content is a site template drawn on the server, the open and close is client side. */
export async function DropdownPanelElement(props: P): Promise<React.ReactElement> {
  const blocks = await panelBlocks(props.templateId)
  return (
    <DropdownPanelClient
      label={str(props.label)}
      icon={str(props.icon) || 'none'}
      badge={str(props.badge) || 'none'}
      mode={str(props.mode) || 'dropdown'}
      openOn={str(props.openOn) || 'click'}
      align={str(props.align) || 'right'}
      width={Number(props.width) || 280}
      style={str(props.style) || 'link'}
      ariaLabel={str(props.ariaLabel)}
    >
      {blocks ? renderTemplateBlocks(blocks) : null}
    </DropdownPanelClient>
  )
}

export const DROPDOWN_PANEL_COMPONENTS: Record<string, React.ComponentType<P>> = {
  'dropdown-panel': DropdownPanelElement as never,
}
