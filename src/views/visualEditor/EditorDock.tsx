'use client'

import type { TemplateInsertMode } from './TemplateBrowser'
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'

import type { SectionNode } from '@/lib/sectionTree'
import type { Locks } from '@/features/roles/locks'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'

import { AiBuilderPanel, type AiBuilderPanelProps } from './AiBuilderPanel'
import type { BlockDef } from './blockSchemas'
import { ElementLibrary } from './ElementLibrary'
import dynamic from 'next/dynamic'

/** The field panel and the design panel it holds are large; they load as their own chunk when the dock needs them. */
const FieldPanel = dynamic(() => import('./FieldPanel').then((mod) => mod.FieldPanel), { ssr: false })
import type { EditDevice } from './DesignPanel'
import { AbIdeasPanel, AbVariantNotice } from './AbIdeasPanel'
import { collectWarnings, indexNodePaths, type DesignWarning } from './designWarnings'
import type { LockUi } from './LockControls'
import { SelectionPath } from './SelectionPath'
import type { NodePath } from './treeOps'
import { applyDockLayout, EMPTY_DOCK_LAYOUT, sanitizeDockLayout, type DockLayout } from '@/features/editorDock/dockLayout'
import './editorWarnings.css'

export type DockTab = 'elements' | 'settings' | 'form' | 'navigator' | 'history'

const GEAR = String.fromCharCode(0x2699)
const PAGE_ICON = String.fromCodePoint(0x1f4c4)
const CLOCK_ICON = String.fromCodePoint(0x1f552)
const SPARKLE = String.fromCharCode(0x2728)

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Focus trap step for the Build with AI dialog: the index to focus after a Tab press. `current` is the
 * focused item's index in the dialog's focusable list, or -1 when focus sits on the dialog itself.
 * Wraps at both ends, so Tab never leaves the dialog.
 */
export function nextFocusIndex(current: number, count: number, backwards: boolean): number {
  if (count <= 0) return -1
  if (backwards) return current <= 0 ? count - 1 : current - 1
  return current < 0 || current >= count - 1 ? 0 : current + 1
}

/**
 * Modal shell for the Build with AI panel. Same pattern as ImportExportModal (overlay, role="dialog",
 * Escape, backdrop click), plus a Tab focus trap and focus return to the opening button. It is always
 * mounted and hidden with the `hidden` attribute, so a half-written brief survives close and reopen.
 */
const AiBuildDialog: React.FC<{
  open: boolean
  onClose: () => void
  returnFocusTo: React.RefObject<HTMLButtonElement | null>
  panel: AiBuilderPanelProps
}> = ({ open, onClose, returnFocusTo, panel }) => {
  const t = useAdminT()
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const opener = returnFocusTo.current
    dialogRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const dialog = dialogRef.current
      if (!dialog) return
      event.preventDefault()
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE))
      if (items.length === 0) {
        dialog.focus()
        return
      }
      const index = items.indexOf(document.activeElement as HTMLElement)
      items[nextFocusIndex(index, items.length, event.shiftKey)]?.focus()
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      opener?.focus()
    }
  }, [open, onClose, returnFocusTo])

  return (
    <div
      className="ve-ai-modal"
      role="presentation"
      hidden={!open}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div ref={dialogRef} className="ve-ai-modal__dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="ve-ai-modal__header">
          <h2 id={titleId} className="ve-ai-modal__title">
            {t('ve.ai.buildWithAi')}
          </h2>
          <button type="button" className="ve-btn ve-btn--ghost" onClick={onClose}>
            {t('common.close')}
          </button>
        </div>
        <div className="ve-ai-modal__body">
          <AiBuilderPanel {...panel} showTitle={false} />
        </div>
      </div>
    </div>
  )
}

/**
 * Collapsed "Checks" list under the Navigator: design warnings for the page. Clicking one selects its
 * node. Closed by default, with a badge that shows how many there are.
 */
const ChecksList: React.FC<{ warnings: DesignWarning[]; onSelect: (nodeId: string) => void }> = ({ warnings, onSelect }) => {
  const t = useAdminT()
  const count = warnings.length
  return (
    <details className="ve-checks">
      <summary className="ve-checks__summary">
        Checks
        <span className="ve-checks__badge">
          {count}
          <span className="ve-checks__sr"> {count === 1 ? 'issue' : 'issues'}</span>
        </span>
      </summary>
      {count === 0 ? (
        <p className="ve-checks__none">{t('ve.checks.none')}</p>
      ) : (
        <ul className="ve-checks__list">
          {warnings.map((warning) => (
            <li key={warning.id}>
              <button
                type="button"
                className={`ve-checks__item ve-checks__item--${warning.level}`}
                onClick={() => onSelect(warning.nodeId)}
              >
                <span className="ve-checks__level">{warning.level === 'warn' ? t('ve.checks.warning') : t('ve.checks.info')}</span>
                <span>{warning.message}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </details>
  )
}

/**
 * The persistent left dock - Elementor's left sidebar, not a popup: Elements
 * (browse/search blocks and templates, click to insert) and Settings (the
 * selected block's Content/Design fields) share one panel with a tab
 * switcher instead of a modal-for-adding plus a separate right-hand panel
 * for editing. See VisualEditor.tsx for how the two tabs get driven -
 * selecting a block on the canvas switches here automatically, and so does
 * clicking any "+".
 */
export const EditorDock: React.FC<{
  collapsed: boolean
  tab: DockTab
  onTabChange: (tab: DockTab) => void
  targetLabel: string
  onPickBlock: (blockType: string) => void
  onPickTemplate: (blocks: SectionNode[], locks?: Locks, mode?: TemplateInsertMode) => void
  selectedNode: Record<string, unknown> | undefined
  selectedDef: BlockDef | undefined
  onChangeSelected: (next: Record<string, unknown>) => void
  onCloseSelected: () => void
  onDeleteSelected: () => void
  onDuplicateSelected: () => void
  userPermissions?: { canEditStyle: boolean; canEditLayout: boolean } | null
  lockUi?: LockUi
  /** Form builder: the Form settings tab body. Its presence also puts the dock in form mode. */
  formPanel?: React.ReactNode
  /** Page-level settings (title, slug, SEO); shown in the Settings tab when no block is selected. */
  pagePanel?: React.ReactNode
  /** Translate mode: replaces the dock body while a non-default language is being edited. */
  translatePanel?: React.ReactNode
  /** The device being edited (top bar toggle); responsive settings in the panels follow it. */
  device?: EditDevice
  /** Settings for the column selected on the canvas; shown in place of a block's settings. */
  columnPanel?: React.ReactNode
  /** Opens a column of the selected section in the column panel. */
  onSelectColumn?: (index: number) => void
  /** Navigator panel showing all pages/posts/products/events/FAQs in tree view. */
  navigatorPanel?: React.ReactNode
  /** History panel (this session's actions and the saved revisions). Omit to hide the History tab. */
  historyPanel?: React.ReactNode
  /** Converts the selected legacy block into editable sections (shown in its settings). */
  onConvertLegacy?: () => void
  /**
   * Build with AI. Its button sits at the top of the Elements tab and opens a dialog. Omit it in form
   * mode. The dialog stays mounted even when the dock is collapsed, so the brief is kept.
   */
  aiBuilder?: AiBuilderPanelProps
  /** The page's block tree. With onSelectPath it enables the selection breadcrumb and the Checks list. */
  tree?: SectionNode[]
  /** The saved page id when the editor is on a page: turns on the A/B tests panel (Task 21a). */
  abPageId?: number
  /** The section template or page being edited when it may be a variant of an A/B test. */
  abVariantTemplateId?: number
  abVariantPageId?: number
  /** The selected node's path (null = nothing selected); drives the breadcrumb. */
  selectedPath?: NodePath | null
  /** Selects a path: a block, a column, or null for the page. Used by the breadcrumb and the Checks list. */
  onSelectPath?: (path: NodePath | null) => void
  /** Shown under the selected block's settings (a Form block lists its fields here). */
  selectedExtraPanel?: React.ReactNode
  /** Multi-selection: replaces the settings body with the bulk actions. */
  multiPanel?: React.ReactNode
}> = ({
  collapsed,
  tab,
  onTabChange,
  targetLabel,
  onPickBlock,
  onPickTemplate,
  selectedNode,
  selectedDef,
  onChangeSelected,
  onCloseSelected,
  onDeleteSelected,
  onDuplicateSelected,
  userPermissions,
  lockUi,
  formPanel,
  pagePanel,
  translatePanel,
  device,
  columnPanel,
  onSelectColumn,
  navigatorPanel,
  historyPanel,
  onConvertLegacy,
  aiBuilder,
  tree,
  abPageId,
  abVariantTemplateId,
  abVariantPageId,
  selectedPath = null,
  onSelectPath,
  selectedExtraPanel,
  multiPanel,
}) => {
  const t = useAdminT()
  const [aiOpen, setAiOpen] = useState(false)
  const buildButtonRef = useRef<HTMLButtonElement>(null)

  const closeAi = useCallback(() => setAiOpen(false), [])
  // Opened from the site planner's Fill this page with AI: open the dialog once, with the planned page's brief in it.
  const plannerBrief = aiBuilder?.plannerFill?.brief ?? null
  useEffect(() => {
    if (plannerBrief) setAiOpen(true)
  }, [plannerBrief])

  // The tabs this editor has, in the person's saved order (My preferences > Editor tabs), minus the ones they hid.
  const [dockLayout, setDockLayout] = useState<DockLayout>(EMPTY_DOCK_LAYOUT)
  useEffect(() => {
    let live = true
    fetch('/api/editor-dock-layout', { credentials: 'same-origin' })
      .then((res): Promise<{ layout?: unknown } | null> => (res.ok ? res.json() : Promise.resolve(null)))
      .then((body) => {
        if (live && body) setDockLayout(sanitizeDockLayout(body.layout))
      })
      .catch((): void => undefined)
    return () => {
      live = false
    }
  }, [])
  const hasHistory = Boolean(historyPanel)
  const hasForm = Boolean(formPanel)
  const visibleTabs = useMemo(() => {
    const available: DockTab[] = ['elements', 'settings', 'navigator']
    if (hasHistory) available.push('history')
    if (hasForm) available.push('form')
    return applyDockLayout(available, dockLayout, false)
  }, [dockLayout, hasHistory, hasForm])
  // A tab the person hid is never left open (for example when the editor starts on it).
  useEffect(() => {
    if (!translatePanel && !visibleTabs.some((entry) => entry.id === tab)) onTabChange('settings')
  }, [translatePanel, visibleTabs, tab, onTabChange])

  const warnings = useMemo(() => (tree ? collectWarnings(tree) : []), [tree])
  const nodePaths = useMemo(() => (tree ? indexNodePaths(tree) : new Map<string, NodePath>()), [tree])
  const selectWarningNode = useCallback(
    (nodeId: string) => {
      const path = nodePaths.get(nodeId)
      if (path && onSelectPath) onSelectPath(path)
    },
    [nodePaths, onSelectPath],
  )

  // The dialog closes itself after a successful insert; the panel and its state stay mounted either way.
  const aiPanel: AiBuilderPanelProps | null = aiBuilder
    ? {
        ...aiBuilder,
        onInsertAtEnd: (sections) => {
          const ok = aiBuilder.onInsertAtEnd(sections)
          if (ok) setAiOpen(false)
          return ok
        },
        onReplaceSelected: (sections, sectionId) => {
          const ok = aiBuilder.onReplaceSelected(sections, sectionId)
          if (ok) setAiOpen(false)
          return ok
        },
      }
    : null

  // Collapsed = the topbar's "/" toggle hid the whole dock so the canvas can use the full width, same as
  // Elementor's panel-collapse. Only the dock markup is hidden; this component stays mounted, so the
  // Build with AI dialog and its draft survive a collapse.
  // While the translate panel replaces the dock body, no tab is the active one.
  const shownTab = translatePanel ? null : tab
  const tabLabel = (id: DockTab): string =>
    id === 'elements'
      ? `+ ${t('ve.tab.elements')}`
      : id === 'settings'
        ? `${GEAR} ${t('ve.tab.settings')}`
        : id === 'navigator'
          ? `${PAGE_ICON} ${t('ve.tab.navigator')}`
          : id === 'history'
            ? `${CLOCK_ICON} ${t('ve.tab.history')}`
            : t('ve.tab.form')
  const dock = collapsed ? null : (
    <div className="ve-dock">
      {tree && onSelectPath && <SelectionPath tree={tree} selectedPath={selectedPath} onSelectPath={onSelectPath} />}
      <div
        className="ve-dock__tabs"
        role="tablist"
        aria-label={t('ve.dock.tabs')}
        onKeyDown={(e) => {
          // Arrow keys, Home and End move between the dock tabs (Elements, Settings, ...) like any ARIA tab list.
          const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']
          if (!keys.includes(e.key)) return
          const tabs = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
          const at = tabs.indexOf(document.activeElement as HTMLButtonElement)
          if (at < 0 || !tabs.length) return
          e.preventDefault()
          const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (at + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
          tabs[next]!.focus()
          tabs[next]!.click()
        }}
      >
        {visibleTabs.map(({ id }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={shownTab === id}
            className={`ve-dock__tab ${shownTab === id ? 've-dock__tab--active' : ''}`}
            onClick={() => onTabChange(id)}
          >
            {tabLabel(id)}
          </button>
        ))}
      </div>

      <div className="ve-dock__body">
        {translatePanel ? (
          translatePanel
        ) : tab === 'form' && formPanel ? (
          formPanel
        ) : tab === 'history' && historyPanel ? (
          historyPanel
        ) : tab === 'navigator' ? (
          <>
            {navigatorPanel || <p className="ve-dock__empty">{t('ve.dock.navigatorUnavailable')}</p>}
            {tree && onSelectPath && <ChecksList warnings={warnings} onSelect={selectWarningNode} />}
            {tree && abPageId ? <AbIdeasPanel tree={tree} pageId={abPageId} /> : null}
            {abVariantTemplateId || abVariantPageId ? <AbVariantNotice templateId={abVariantTemplateId} variantPageId={abVariantPageId} /> : null}
          </>
        ) : tab === 'elements' ? (
          <>
            {aiBuilder && (
              <div className="ve-dock__ai">
                <button
                  ref={buildButtonRef}
                  type="button"
                  className="ve-dock__ai-btn"
                  aria-haspopup="dialog"
                  onClick={() => setAiOpen(true)}
                >
                  <span className="ve-dock__ai-glyph" aria-hidden="true">
                    {SPARKLE}
                  </span>
                  {t('ve.ai.buildWithAi')}
                </button>
                {aiBuilder.plannerFill?.nextHref ? (
                  <p className="ve-dock__ai-next">
                    <a href={aiBuilder.plannerFill.nextHref}>{t('planner.nextPage', { title: aiBuilder.plannerFill.nextTitle })}</a> {t('planner.saveFirst')}
                  </p>
                ) : null}
              </div>
            )}
            <ElementLibrary targetLabel={targetLabel} onPickBlock={onPickBlock} onPickTemplate={onPickTemplate} formMode={Boolean(formPanel)} />
          </>
        ) : multiPanel ? (
          multiPanel
        ) : columnPanel ? (
          columnPanel
        ) : selectedNode && selectedDef ? (
          <>
            <FieldPanel
              blockDef={selectedDef}
              data={selectedNode}
              onChange={onChangeSelected}
              onClose={onCloseSelected}
              onDelete={onDeleteSelected}
              onDuplicate={onDuplicateSelected}
              onAiEdit={aiBuilder ? () => setAiOpen(true) : undefined}
              userPermissions={userPermissions}
              lockUi={lockUi}
              device={device}
              onSelectColumn={onSelectColumn}
              onConvertLegacy={onConvertLegacy}
            />
            {selectedExtraPanel}
          </>
        ) : (
          <>
            {pagePanel}
            <p className="ve-dock__empty">{t('ve.dock.selectBlock')}</p>
          </>
        )}
      </div>
    </div>
  )

  return (
    <>
      {dock}
      {aiPanel && <AiBuildDialog open={aiOpen} onClose={closeAi} returnFocusTo={buildButtonRef} panel={aiPanel} />}
    </>
  )
}
