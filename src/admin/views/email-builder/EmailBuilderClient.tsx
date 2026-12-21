'use client'

import React, { useMemo, useRef, useState } from 'react'
import { useAdminHref } from '@/admin/adminRoute/AdminRouteProvider'
import { lintEmail, type EmailBrand } from '@/features/email/design'
import type { EmailBlock } from '@/features/email/design/types'
import {
  AUTO_LABELS, COLUMN_PRESETS, blankColumns, blankHtml, blankSection, blankTable, childLists, coreBlocks, duplicateBlock, getAt, insertBlock, moveBlock, nudgeBlock, removeBlock, renderAutoEmail, renderAutoRows, resizeColumns, updateBlock, validateAutoBlocks,
  type AutoBlock, type ColumnsBlock, type CoreBlock, type HtmlBlock, type Path, type SectionBlock, type Slot, type TableBlock,
} from '@/features/emailAutomations/blocks'
import { sanitizeEmailHtml } from '@/features/emailAutomations/sanitize'
import { CLIENTS, SAMPLE_VALUES, applyClientRules, clientById, clientReport, htmlKb, type ClientId } from '@/features/emailAutomations/clients'
import { AUTOMATION_EVENTS, eventByKey, tagsInBlocks, type Automation } from '@/features/emailAutomations/model'
import { EMAIL_EXAMPLES, type EmailExample } from '@/features/emailAutomations/examples'
import { PART_KINDS, PART_LABELS, applyPart, newPartId, type EmailPart, type PartKind } from '@/features/emailAutomations/parts'
import { BlockFields } from '../email-designer/BlockFields'
import { ColorField, NumberField } from '../email-designer/fieldControls'
import { createBlock } from '../email-designer/designerModel'
import { emptyHistory, recordEdit, redo, undo, type History } from '../email-designer/designerHistory'
import { MailChrome } from './MailChrome'
import '../email-designer.css'
import '../email-automations.css'
import '../email-builder.css'

/** `partKind` set: the builder is editing a saved header or footer (item holds its id, name and blocks), not an email. */
type Props = { item: Automation; brand: EmailBrand; parts?: EmailPart[]; partKind?: PartKind }
type LeftTab = 'blocks' | 'navigator' | 'examples' | 'parts' | 'tags' | 'edit' | 'checks' | 'html'
const COMMON_TAGS = ['name', 'email', 'siteName']
type Drag = { kind: 'new'; make: () => AutoBlock } | { kind: 'move'; path: Path } | null

const core = (type: Parameters<typeof createBlock>[0]): AutoBlock => createBlock(type) as CoreBlock
const TOP: Slot = { owner: null, slot: 0 }

const PALETTE: Array<{ group: string; items: Array<{ label: string; hint: string; make: () => AutoBlock }> }> = [
  { group: 'Content', items: [
    { label: 'Heading', hint: 'A large title', make: () => core('heading') },
    { label: 'Paragraph', hint: 'Text with bold and links', make: () => core('text') },
    { label: 'Button', hint: 'A link as a button', make: () => core('button') },
    { label: 'Image', hint: 'A picture from a web address', make: () => core('image') },
    { label: 'Social links', hint: 'Links to your pages', make: () => core('social') },
  ] },
  { group: 'Layout', items: [
    { label: 'Section', hint: 'A coloured box that holds other blocks', make: blankSection },
    { label: 'Columns', hint: 'Two to six columns that hold any blocks, stacked on phones', make: () => blankColumns(2) },
    { label: 'Table', hint: 'Rows and columns, such as an order summary', make: blankTable },
    { label: 'Line', hint: 'A thin divider', make: () => core('divider') },
    { label: 'Space', hint: 'Empty height', make: () => core('spacer') },
    { label: 'Small print', hint: 'Grey footer text', make: () => core('footerNote') },
  ] },
  { group: 'Advanced', items: [{ label: 'Code (HTML)', hint: 'Your own HTML, cleaned for email', make: blankHtml }] },
]

const same = (a: Path | null, b: Path): boolean => a !== null && a.length === b.length && a.every((n, i) => n === b[i])
const pathIn = (where: Slot, index: number): Path => (where.owner ? [...where.owner, where.slot, index] : [index])
const zoneId = (where: Slot, index: number): string => `${where.owner ? where.owner.join('.') : 'top'}:${where.slot}:${index}`
const listAt = (blocks: AutoBlock[], where: Slot): AutoBlock[] => {
  if (!where.owner) return blocks
  const owner = getAt(blocks, where.owner)
  return (owner ? childLists(owner)[where.slot] : undefined) ?? []
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

/** A block as it will look, drawn from the same renderer the email uses. */
function Preview({ block, brand }: { block: AutoBlock; brand: EmailBrand }) {
  const html = useMemo(() => `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">${renderAutoRows(block, { brand, vars: SAMPLE_VALUES })}</table>`, [block, brand])
  return <div className="eb-preview" dangerouslySetInnerHTML={{ __html: html }} />
}

export function EmailBuilderClient({ item, brand, parts: initialParts = [], partKind }: Props) {
  const adminHref = useAdminHref()
  const [blocks, setBlocks] = useState<AutoBlock[]>(item.blocks)
  const [saved, setSaved] = useState<AutoBlock[]>(item.blocks)
  const [history, setHistory] = useState<History<AutoBlock[]>>(emptyHistory())
  const [selected, setSelected] = useState<Path | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [mode, setMode] = useState<'design' | 'preview'>('design')
  const [clientId, setClientId] = useState<ClientId>('gmail')
  const [dark, setDark] = useState(false)
  const [left, setLeft] = useState<LeftTab>('blocks')
  const [parts, setParts] = useState<EmailPart[]>(initialParts)
  const [partName, setPartName] = useState('')
  const [partSave, setPartSave] = useState<PartKind>('header')
  const [partSource, setPartSource] = useState<'selected' | 'all'>('all')
  const [name, setName] = useState(item.name)
  const [savedName, setSavedName] = useState(item.name)
  const [pasted, setPasted] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const drag = useRef<Drag>(null)
  const lastField = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)
  const event = eventByKey(item.event)
  const dirty = JSON.stringify(blocks) !== JSON.stringify(saved) || name !== savedName

  const edit = (next: AutoBlock[]) => {
    setHistory((h) => recordEdit(h, blocks, Date.now()))
    setBlocks(next)
    setNotice(null)
  }
  const step = (dir: 'undo' | 'redo') => {
    const r = (dir === 'undo' ? undo : redo)(history, blocks)
    if (!r) return
    setHistory(r.history)
    setBlocks(r.value)
    setSelected(null)
  }

  const drop = (where: Slot, index: number) => {
    const d = drag.current
    drag.current = null
    setOver(null)
    if (!d) return
    if (d.kind === 'new') {
      const next = insertBlock(blocks, where, index, d.make())
      if (next === blocks) return setNotice({ tone: 'error', text: 'Blocks can only be nested three levels deep.' })
      edit(next)
      setSelected(pathIn(where, Math.min(index, listAt(blocks, where).length)))
    } else {
      const next = moveBlock(blocks, d.path, where, index)
      if (next === blocks) return setNotice({ tone: 'error', text: 'A block cannot go inside itself, or past three levels deep.' })
      edit(next)
      setSelected(null)
    }
  }
  const addEnd = (make: () => AutoBlock) => {
    const next = insertBlock(blocks, TOP, blocks.length, make())
    if (next === blocks) return
    edit(next)
    setSelected([next.length - 1])
  }

  const zone = (where: Slot, index: number, tall?: boolean) => {
    const id = zoneId(where, index)
    return (
      <div
        key={`zone-${id}`}
        className={`eb-zone${over === id ? ' eb-zone--over' : ''}${tall ? ' eb-zone--tall' : ''}`}
        onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); if (over !== id) setOver(id) }}
        onDragLeave={() => setOver((o) => (o === id ? null : o))}
        onDrop={(e) => { e.preventDefault(); e.stopPropagation(); drop(where, index) }}
        aria-label="Drop a block here"
      >
        {tall && <span>Drag a block here</span>}
      </div>
    )
  }

  const frame = (block: AutoBlock, path: Path, children?: React.ReactNode) => (
    <div
      key={`block-${path.join('.')}`}
      className={`eb-block${same(selected, path) ? ' eb-block--on' : ''}`}
      draggable
      onDragStart={(e) => { e.stopPropagation(); drag.current = { kind: 'move', path }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'block') }}
      onDragEnd={() => { drag.current = null; setOver(null) }}
      onClick={(e) => { e.stopPropagation(); setSelected(path); setLeft('edit') }}
    >
      <span className="eb-block__tag">{AUTO_LABELS[block.type] ?? block.type}</span>
      {children ?? <Preview block={block} brand={brand} />}
    </div>
  )

  /** One list of blocks with a drop zone before, between and after them. Nested lists call this again. */
  const list = (items: AutoBlock[], where: Slot): React.ReactNode[] => {
    const out: React.ReactNode[] = [zone(where, 0, items.length === 0)]
    items.forEach((block, i) => {
      const path = pathIn(where, i)
      let inner: React.ReactNode
      if (block.type === 'section') {
        inner = <div className="eb-section" style={{ background: block.background || undefined, padding: block.padding }}>{list(block.children, { owner: path, slot: 0 })}</div>
      } else if (block.type === 'columns') {
        inner = (
          <div className="eb-cols">
            {block.cells.map((cell, c) => (
              <div key={c} className="eb-col" style={{ flex: `${block.widths[c] ?? 1} 1 0` }}>{list(cell, { owner: path, slot: c })}</div>
            ))}
          </div>
        )
      }
      out.push(frame(block, path, inner))
      out.push(zone(where, i + 1))
    })
    return out
  }

  const html = useMemo(() => renderAutoEmail(blocks, brand, { preheader: item.subject || name, title: item.subject || name, vars: SAMPLE_VALUES }), [blocks, brand, item.subject, name])
  const warnings = useMemo(() => lintEmail(coreBlocks(blocks), { brand }), [blocks, brand])
  const issues = useMemo(() => clientReport(blocks, html), [blocks, html])
  const warnCount = warnings.length + issues.filter((i) => i.level === 'warn').length
  const tags = partKind ? COMMON_TAGS : (event?.tags ?? [])
  const unknown = [...new Set(tagsInBlocks(blocks))].filter((t) => !tags.includes(t))
  const client = clientById(clientId)
  const preview = useMemo(() => applyClientRules(html, clientId, dark), [html, clientId, dark])
  const sel = selected ? getAt(blocks, selected) : undefined

  const insertTag = (tag: string) => {
    const el = lastField.current
    if (!el || !document.body.contains(el)) return setNotice({ tone: 'error', text: 'Click into a text box first, then pick a tag.' })
    const start = el.selectionStart ?? el.value.length
    el.focus()
    el.setRangeText(`{{${tag}}}`, start, el.selectionEnd ?? start, 'end')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    setLeft('edit')
  }

  /** Examples add to the end or replace the whole email. Replace can be undone. Copies, so editing never changes the example. */
  const applyExample = (ex: EmailExample, how: 'add' | 'replace') => {
    const copy = JSON.parse(JSON.stringify(ex.blocks)) as AutoBlock[]
    const next = how === 'replace' ? copy : [...blocks, ...copy]
    const checked = validateAutoBlocks(next)
    if (checked.ok === false) return setNotice({ tone: 'error', text: checked.error })
    edit(checked.blocks)
    setSelected(null)
    setNotice({ tone: 'ok', text: how === 'replace' ? `Started from "${ex.name}". Undo brings your design back.` : `"${ex.name}" added at the end.` })
  }

  const insertPart = (part: EmailPart) => {
    const at = selected ? selected[0]! + 1 : blocks.length
    const checked = validateAutoBlocks(applyPart(blocks, part, at))
    if (checked.ok === false) return setNotice({ tone: 'error', text: checked.error })
    edit(checked.blocks)
    setSelected(null)
    setNotice({ tone: 'ok', text: `${PART_LABELS[part.kind]} "${part.name}" added ${part.kind === 'header' ? 'at the top' : part.kind === 'footer' ? 'at the end' : selected ? 'after the selected block' : 'at the end'}.` })
  }

  const savePartFromEmail = async () => {
    const source = partSource === 'selected' && sel ? [sel] : blocks
    if (!partName.trim()) return setNotice({ tone: 'error', text: 'Give the saved part a name.' })
    if (source.length === 0) return setNotice({ tone: 'error', text: 'Add some blocks first.' })
    setBusy(true)
    try {
      const response = await fetch('/api/admin-email-parts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'save', item: { id: newPartId(), name: partName.trim(), kind: partSave, blocks: source } }), cache: 'no-store' })
      const data = (await response.json().catch((): null => null)) as { error?: string; list?: EmailPart[] } | null
      if (!response.ok) return setNotice({ tone: 'error', text: data?.error || 'It could not be saved. Try again.' })
      if (data?.list) setParts(data.list)
      setPartName('')
      setNotice({ tone: 'ok', text: `Saved as a ${partSave}. Find it under Templates, Email headers and footers.` })
    } finally {
      setBusy(false)
    }
  }

  const save = async () => {
    setBusy(true)
    try {
      const endpoint = partKind ? '/api/admin-email-parts' : '/api/admin-email-automations'
      const payload = partKind ? { id: item.id, name, kind: partKind, blocks } : { ...item, blocks }
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'save', item: payload }), cache: 'no-store' })
      const data = (await response.json().catch((): null => null)) as { error?: string; list?: Array<{ id: string; blocks: AutoBlock[] }> } | null
      if (!response.ok) return setNotice({ tone: 'error', text: data?.error || 'It could not be saved. Try again.' })
      const stored = data?.list?.find((a) => a.id === item.id)
      if (stored) { setBlocks(stored.blocks); setSaved(stored.blocks) } else setSaved(blocks)
      setSavedName(name)
      setNotice({ tone: 'ok', text: 'Saved. Code blocks were cleaned the way an email service cleans them.' })
    } finally {
      setBusy(false)
    }
  }

  const copy = (text: string, what: string) => navigator.clipboard.writeText(text).then(() => setNotice({ tone: 'ok', text: `${what} copied.` }), () => setNotice({ tone: 'error', text: 'Copy failed. Select the text and copy it yourself.' }))
  const fileName = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'email'

  /** Pasted or uploaded HTML becomes one cleaned Code block at the end. Pasted design JSON replaces the design. */
  const importText = (text: string) => {
    const value = text.trim()
    if (!value) return setNotice({ tone: 'error', text: 'Paste some HTML first, or choose a file.' })
    if (value.startsWith('[')) {
      let parsed: unknown
      try { parsed = JSON.parse(value) } catch { return setNotice({ tone: 'error', text: 'That is not valid design data.' }) }
      const result = validateAutoBlocks(parsed)
      if (!result.ok) return setNotice({ tone: 'error', text: result.error })
      edit(result.blocks)
      setSelected(null)
      setPasted('')
      return setNotice({ tone: 'ok', text: 'Design imported.' })
    }
    const cleaned = sanitizeEmailHtml(value.length > 20000 ? value.slice(0, 20000) : value)
    const next = insertBlock(blocks, TOP, blocks.length, { type: 'html', html: cleaned.html })
    if (next === blocks) return setNotice({ tone: 'error', text: 'Too many blocks to add more.' })
    edit(next)
    setSelected([next.length - 1])
    setPasted('')
    setNotice({ tone: 'ok', text: cleaned.removed.length > 0 ? `HTML added as a Code block. Removed: ${cleaned.removed.join('; ')}.` : 'HTML added as a Code block.' })
  }

  const inspector = () => {
    if (!sel || !selected) return <p className="ed-muted">Click a block in the email to edit it, or drag one in from the left.</p>
    const set = (next: AutoBlock) => edit(updateBlock(blocks, selected, next))
    return (
      <div className="eb-inspector">
        <h3 className="ea-h3">{AUTO_LABELS[sel.type] ?? sel.type}</h3>
        <div className="ed-actions">
          <button type="button" className="ed-button ed-button--quiet" onClick={() => edit(nudgeBlock(blocks, selected, -1))}>Up</button>
          <button type="button" className="ed-button ed-button--quiet" onClick={() => edit(nudgeBlock(blocks, selected, 1))}>Down</button>
          <button type="button" className="ed-button ed-button--quiet" onClick={() => edit(duplicateBlock(blocks, selected))}>Duplicate</button>
          <button type="button" className="ed-button ed-button--danger" onClick={() => { edit(removeBlock(blocks, selected)); setSelected(null) }}>Delete</button>
        </div>
        {sel.type === 'section' ? <SectionFields block={sel} onChange={set} />
          : sel.type === 'columns' ? <ColumnsFields block={sel} onChange={set} />
          : sel.type === 'table' ? <TableFields block={sel} onChange={set} />
          : sel.type === 'html' ? <HtmlFields block={sel} onChange={set} />
          : <BlockFields block={sel as EmailBlock} onChange={(n) => set(n as AutoBlock)} />}
      </div>
    )
  }

  const navLabel = (b: AutoBlock): string => {
    const raw = 'text' in b ? b.text : 'label' in b ? b.label : b.type === 'html' ? b.html.replace(/<[^>]*>/g, ' ') : b.type === 'table' ? (b.rows[0] ?? []).join(' ') : ''
    const t = String(raw).replace(/\s+/g, ' ').trim()
    return t.length > 24 ? `${t.slice(0, 24)}\u2026` : t
  }
  const navRows = (items: AutoBlock[], base: Path, depth = 0): React.ReactNode[] =>
    items.flatMap((b, i) => {
      const path = [...base, i]
      const on = same(selected, path)
      const kids = childLists(b)
      const row = (
        <li key={`nav-${path.join('.')}`} role="treeitem" aria-selected={on} className="eb-nav__row">
          <span className="eb-nav__line" style={{ paddingLeft: depth * 14 }}>
            <button type="button" className={`eb-nav__item${on ? ' eb-nav__item--on' : ''}`} onClick={() => { setSelected(path) }}>
              <strong>{AUTO_LABELS[b.type] ?? b.type}</strong> <span className="ed-muted">{navLabel(b)}</span>
            </button>
            {on && (
              <span className="eb-nav__tools">
                <button type="button" className="ed-button ed-button--quiet" aria-label="Move up" onClick={() => edit(nudgeBlock(blocks, path, -1))}>Up</button>
                <button type="button" className="ed-button ed-button--quiet" aria-label="Move down" onClick={() => edit(nudgeBlock(blocks, path, 1))}>Down</button>
                <button type="button" className="ed-button ed-button--quiet" onClick={() => setLeft('edit')}>Edit</button>
              </span>
            )}
          </span>
        </li>
      )
      const nested = kids.flatMap((list, c) => (list.length > 0 ? navRows(list, [...path, c], depth + 1) : []))
      return [row, ...nested]
    })

  const tabButton = (key: LeftTab, label: string) => (
    <button key={key} type="button" role="tab" id={`eb-tab-${key}`} aria-selected={left === key} aria-controls={`eb-panel-${key}`} className={`eb-tab${left === key ? ' eb-tab--on' : ''}`} onClick={() => setLeft(key)}>{label}</button>
  )
  /** Every panel stays mounted, only hidden, so a text box picked in Edit is still there when a merge tag is clicked in Tags. */
  const panel = (key: LeftTab, children: React.ReactNode) => (
    <div key={key} role="tabpanel" id={`eb-panel-${key}`} aria-labelledby={`eb-tab-${key}`} hidden={left !== key} className="eb-panel__body">{children}</div>
  )
  const tagChips = (
    <div className="ed-tags">
      {tags.map((t) => <button key={t} type="button" className="ed-tag ea-tag" onClick={() => insertTag(t)} title={`Adds {{${t}}} where you last typed. Example: ${SAMPLE_VALUES[t] ?? t}`}>{`{{${t}}}`}</button>)}
    </div>
  )
  const tabKeys: Array<[LeftTab, string]> = [['blocks', 'Blocks'], ['navigator', 'Navigator'], ...(partKind ? [] : ([['examples', 'Examples'], ['parts', 'Parts']] as Array<[LeftTab, string]>)), ['tags', 'Tags'], ['edit', sel ? 'Edit \u2022' : 'Edit'], ['checks', `Checks (${warnCount})`], ['html', 'HTML']]

  return (
    <div
      className="ed-page eb-page"
      onFocusCapture={(e) => { const t = e.target as HTMLElement; if (/^(INPUT|TEXTAREA)$/.test(t.tagName) && (t as HTMLInputElement).type !== 'checkbox' && t.closest('.eb-side')) lastField.current = t as HTMLInputElement | HTMLTextAreaElement }}
      onKeyDown={(e) => {
        const t = e.target as HTMLElement
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || !(e.ctrlKey || e.metaKey)) return
        const k = e.key.toLowerCase()
        if (k === 'z') { e.preventDefault(); step(e.shiftKey ? 'redo' : 'undo') } else if (k === 'y') { e.preventDefault(); step('redo') }
      }}
    >
      <header className="eb-top">
        <div>
          <a className="ea-link" href={partKind ? adminHref('/templates?view=email') : adminHref('/settings/marketing#email-designer')}>{partKind ? 'Back to Templates' : 'Back to Emails & SMS'}</a>
          {partKind ? (
            <>
              <h2 className="ed-title">{PART_LABELS[partKind]} template</h2>
              <label className="ed-field">
                <span className="ed-field__label">Name</span>
                <input className="ed-input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
              </label>
            </>
          ) : (
            <>
              <h2 className="ed-title">{item.name}</h2>
              <p className="ed-muted">Subject: {item.subject}</p>
            </>
          )}
        </div>
        <div className="ed-actions">
          <button type="button" className="ed-button ed-button--quiet" disabled={history.past.length === 0} onClick={() => step('undo')}>Undo</button>
          <button type="button" className="ed-button ed-button--quiet" disabled={history.future.length === 0} onClick={() => step('redo')}>Redo</button>
          <div className="ed-segment" role="group" aria-label="View">
            <button type="button" className="ed-button ed-button--quiet" aria-pressed={mode === 'design'} onClick={() => setMode('design')}>Design</button>
            <button type="button" className="ed-button ed-button--quiet" aria-pressed={mode === 'preview'} onClick={() => setMode('preview')}>Preview</button>
          </div>
          <button type="button" className="ed-button ed-button--primary" disabled={busy || !dirty} onClick={save}>{busy ? 'Saving...' : dirty ? 'Save' : 'Saved'}</button>
        </div>
      </header>
      {notice && <p className={`ed-notice ed-notice--${notice.tone}`} role="status">{notice.text}</p>}

      <div className="eb-layout">
        <aside className="eb-side" aria-label="Builder tools">
          <div className="eb-tabs" role="tablist" aria-label="Builder tools">
            {tabKeys.map(([key, label]) => tabButton(key, label))}
          </div>
          <div className="eb-panel">
          {panel('blocks', (
            <>
              <p className="ed-muted">Drag a block into the email, or click it to add it at the end.</p>
              {PALETTE.map((g) => (
                <div key={g.group}>
                  <h3 className="eb-group">{g.group}</h3>
                  <div className="eb-tiles">
                    {g.items.map((p) => (
                      <button key={p.label} type="button" className="eb-tile" draggable title={`${p.hint}. Drag it into the email, or click to add it at the end.`}
                        onDragStart={(e) => { drag.current = { kind: 'new', make: p.make }; e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData('text/plain', p.label) }}
                        onDragEnd={() => { drag.current = null; setOver(null) }}
                        onClick={() => addEnd(p.make)}>{p.label}</button>
                    ))}
                  </div>
                </div>
              ))}
            </>
          ))}
          {panel('navigator', (
            <>
              <p className="ed-muted">Every block in the email, in order. Click one to select it.</p>
              {blocks.length === 0 ? <p className="ed-muted">The email is empty.</p> : <ul className="eb-nav" role="tree">{navRows(blocks, [])}</ul>}
            </>
          ))}
          {!partKind && panel('examples', (
            <>
              <p className="ed-muted">Ready-made layouts for common emails. Add one to the end, or start from it. Start from replaces the design, and Undo brings it back.</p>
              <ul className="eb-list">
                {EMAIL_EXAMPLES.map((ex) => {
                  const fits = ex.suits.length === 0 || ex.suits.includes(item.event)
                  const suits = ex.suits.map((k) => AUTOMATION_EVENTS.find((e) => e.key === k)?.label).filter(Boolean).join(', ')
                  return (
                    <li key={ex.id} className="eb-card">
                      <strong>{ex.name}</strong>
                      <span className="ed-muted">{ex.useCase}</span>
                      {suits && <span className="ed-muted">Suits: {suits}{fits ? '' : ' (not this email\u2019s event, so some tags may be empty)'}</span>}
                      <span className="ed-actions">
                        <button type="button" className="ed-button ed-button--quiet" onClick={() => applyExample(ex, 'add')}>Add to end</button>
                        <button type="button" className="ed-button ed-button--quiet" onClick={() => applyExample(ex, 'replace')}>Start from</button>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </>
          ))}
          {!partKind && panel('parts', (
            <>
              <p className="ed-muted">Saved headers, footers and sections. A header goes at the top of the email, a footer at the end, a section after the selected block (or at the end). To save a section: click it, then choose Section and The selected block below. Manage them under <a className="ea-link" href={adminHref('/templates?view=email')}>Templates</a>.</p>
              {PART_KINDS.map((kind) => (
                <div key={kind}>
                  <h3 className="eb-group">{PART_LABELS[kind]}s</h3>
                  {parts.filter((p) => p.kind === kind).length === 0 && <p className="ed-muted">None saved yet.</p>}
                  <ul className="eb-list">
                    {parts.filter((p) => p.kind === kind).map((p) => (
                      <li key={p.id} className="eb-card">
                        <strong>{p.name}</strong>
                        <span className="ed-actions">
                          <button type="button" className="ed-button ed-button--quiet" onClick={() => insertPart(p)}>{kind === 'header' ? 'Insert at top' : kind === 'footer' ? 'Insert at end' : selected ? 'Insert after selected' : 'Insert at end'}</button>
                          <a className="ed-button ed-button--quiet" href={`${adminHref('/email-builder')}?part=${encodeURIComponent(p.id)}`}>Edit</a>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <h3 className="eb-group">Save from this email</h3>
              <label className="ed-field"><span className="ed-field__label">Name</span><input className="ed-input" value={partName} maxLength={80} onChange={(e) => setPartName(e.target.value)} /></label>
              <label className="ed-field"><span className="ed-field__label">Save as</span>
                <select className="ed-input" value={partSave} onChange={(e) => setPartSave(e.target.value as PartKind)}><option value="header">Header</option><option value="footer">Footer</option><option value="section">Section (insert anywhere)</option></select>
              </label>
              <label className="ed-field"><span className="ed-field__label">What to save</span>
                <select className="ed-input" value={partSource} onChange={(e) => setPartSource(e.target.value as 'selected' | 'all')}><option value="all">The whole email</option><option value="selected" disabled={!sel}>The selected block{sel ? '' : ' (click one first)'}</option></select>
              </label>
              <button type="button" className="ed-button ed-button--primary" disabled={busy} onClick={savePartFromEmail}>Save</button>
            </>
          ))}
          {panel('tags', (
            <>
              <p className="ed-muted">Click into a text box on the Edit tab, come back here and pick a tag. It is added where you last typed and filled in when the email sends.</p>
              {tagChips}
              <dl className="eb-defs">
                {tags.map((t) => <React.Fragment key={t}><dt>{`{{${t}}}`}</dt><dd>{SAMPLE_VALUES[t] ?? t}</dd></React.Fragment>)}
              </dl>
              {unknown.length > 0 && <p className="ed-notice ed-notice--error">{unknown.map((t) => `{{${t}}}`).join(', ')} not available for this event.</p>}
            </>
          ))}
          {panel('edit', (
            <>
              {tagChips}
              {unknown.length > 0 && <p className="ed-notice ed-notice--error">{unknown.map((t) => `{{${t}}}`).join(', ')} not available for this event.</p>}
              {inspector()}
            </>
          ))}
          {panel('checks', (
            <>
              {warnCount === 0 && <p className="ed-muted">No problems found.</p>}
              <ul className="ed-checks">
                {warnings.map((w) => <li key={w.message}>{w.message}</li>)}
                {issues.map((i) => <li key={`${i.clientId}-${i.message}`} className={i.level === 'warn' ? 'ea-warn' : undefined}><strong>{clientById(i.clientId).label}:</strong> {i.message}</li>)}
              </ul>
            </>
          ))}
          {panel('html', (
            <div className="eb-sub">
              <h3 className="eb-group">Export</h3>
              <p className="ed-muted">The finished email as plain HTML, with sample values filled in for the tags.</p>
              <div className="ed-actions">
                <button type="button" className="ed-button ed-button--quiet" onClick={() => copy(html, 'HTML')}>Copy HTML</button>
                <button type="button" className="ed-button ed-button--quiet" onClick={() => download(`${fileName}.html`, html, 'text/html')}>Download .html</button>
                <button type="button" className="ed-button ed-button--quiet" onClick={() => download(`${fileName}.json`, JSON.stringify(blocks, null, 2), 'application/json')}>Download design</button>
              </div>
              <h3 className="eb-group">Import</h3>
              <p className="ed-muted">Paste HTML, or choose a .html file. It is cleaned and added as a Code block. Design data from Download design replaces the design.</p>
              <textarea className="ed-input ed-input--long eb-code" aria-label="HTML to import" value={pasted} onChange={(e) => setPasted(e.target.value)} spellCheck={false} />
              <div className="ed-actions">
                <button type="button" className="ed-button ed-button--primary" onClick={() => importText(pasted)}>Import</button>
                <label className="ed-button ed-button--quiet eb-file">
                  Choose file
                  <input type="file" accept=".html,.htm,.json,text/html,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) f.text().then((t) => importText(t), () => setNotice({ tone: 'error', text: 'That file could not be read.' })) }} />
                </label>
              </div>
            </div>
          ))}
          </div>
        </aside>

        <main className="eb-main">
          {mode === 'design' ? (
            <div className="eb-stage" style={{ background: brand.background }} onClick={() => setSelected(null)}>
              <div className="eb-sheet" style={{ background: brand.contentBackground }}>
                {brand.logoUrl && <div className="eb-logo"><img src={brand.logoUrl} alt="" width={brand.logoWidth} /></div>}
                {list(blocks, TOP)}
              </div>
            </div>
          ) : (
            <div className="ed-preview">
              <div className="ed-preview__toolbar" role="group" aria-label="Preview options">
                <label className="ed-field">
                  <span className="ed-field__label">Preview in</span>
                  <select className="ed-input" value={clientId} onChange={(e) => setClientId(e.target.value as ClientId)}>{CLIENTS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
                </label>
                <div className="ed-segment">
                  <button type="button" className="ed-button ed-button--quiet" aria-pressed={!dark} onClick={() => setDark(false)}>Light</button>
                  <button type="button" className="ed-button ed-button--quiet" aria-pressed={dark} onClick={() => setDark(true)}>Dark</button>
                </div>
              </div>
              <MailChrome client={client} subject={item.subject || name} preheader={item.subject || name} dark={dark} senderName="Your site">
                <iframe title={`Preview in ${client.label}`} sandbox="" srcDoc={preview.html} className="mc-frame" />
              </MailChrome>
              <p className="ed-muted">An approximation of {client.label}, {htmlKb(html)} KB. Real apps can differ a little.</p>
              {preview.notes.length > 0 && <p className="ed-notice ed-notice--error" role="status">{client.label} removes from this email: {preview.notes.join('; ')}.</p>}
              <ul className="ed-checks">{client.gaps.map((g) => <li key={g}>{g}</li>)}{issues.filter((i) => i.clientId === clientId).map((i) => <li key={i.message} className={i.level === 'warn' ? 'ea-warn' : undefined}>{i.message}</li>)}</ul>
            </div>
          )}
        </main>

      </div>
    </div>
  )
}

function SectionFields({ block, onChange }: { block: SectionBlock; onChange: (b: AutoBlock) => void }) {
  return (
    <>
      <ColorField label="Background colour" value={block.background || '#ffffff'} onChange={(background) => onChange({ ...block, background })} hint="Outlook (Windows) shows the colour but not rounded corners." />
      <label className="ea-switch"><input type="checkbox" checked={block.background === ''} onChange={(e) => onChange({ ...block, background: e.target.checked ? '' : '#f7f7f7' })} /> <span>No background colour</span></label>
      <NumberField label="Padding (pixels)" value={block.padding} min={0} max={60} onChange={(padding) => onChange({ ...block, padding })} />
      <p className="ed-muted">Drag any blocks into the section, including columns and other sections.</p>
    </>
  )
}

function ColumnsFields({ block, onChange }: { block: ColumnsBlock; onChange: (b: AutoBlock) => void }) {
  const n = block.cells.length
  const presets = COLUMN_PRESETS[n] ?? []
  return (
    <>
      <NumberField label="Number of columns" value={n} min={2} max={6} onChange={(count) => onChange(resizeColumns(block, count))} hint="Removing a column moves its blocks into the last one." />
      {presets.length > 1 && (
        <div>
          <span className="ed-field__label">Widths</span>
          <div className="ed-actions">
            {presets.map((w) => (
              <button key={w.join('-')} type="button" className="ed-button ed-button--quiet" aria-pressed={w.join() === block.widths.join()} onClick={() => onChange({ ...block, widths: w })}>{w.join(' / ')}</button>
            ))}
          </div>
        </div>
      )}
      <p className="ed-muted">Drag any blocks into each column. Phones show the columns one under the other.</p>
    </>
  )
}

function TableFields({ block, onChange }: { block: TableBlock; onChange: (b: AutoBlock) => void }) {
  const set = (rows: string[][]) => onChange({ ...block, rows })
  const cols = block.rows[0]?.length ?? 1
  return (
    <>
      <label className="ea-switch"><input type="checkbox" checked={block.header} onChange={(e) => onChange({ ...block, header: e.target.checked })} /> <span>First row is a heading</span></label>
      <ColorField label="Border colour" value={block.borderColor} onChange={(borderColor) => onChange({ ...block, borderColor })} />
      <ColorField label="Heading colour" value={block.headerBackground} onChange={(headerBackground) => onChange({ ...block, headerBackground })} />
      <div className="eb-grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {block.rows.map((r, i) => r.map((c, j) => (
          <input key={`${i}-${j}`} className="ed-input" aria-label={`Row ${i + 1}, column ${j + 1}`} value={c} maxLength={500} onChange={(e) => set(block.rows.map((row, ri) => (ri === i ? row.map((cell, ci) => (ci === j ? e.target.value : cell)) : row)))} />
        )))}
      </div>
      <div className="ed-actions">
        <button type="button" className="ed-button ed-button--quiet" disabled={block.rows.length >= 12} onClick={() => set([...block.rows, Array(cols).fill('')])}>Add row</button>
        <button type="button" className="ed-button ed-button--quiet" disabled={block.rows.length <= 1} onClick={() => set(block.rows.slice(0, -1))}>Remove row</button>
        <button type="button" className="ed-button ed-button--quiet" disabled={cols >= 6} onClick={() => set(block.rows.map((r) => [...r, '']))}>Add column</button>
        <button type="button" className="ed-button ed-button--quiet" disabled={cols <= 1} onClick={() => set(block.rows.map((r) => r.slice(0, -1)))}>Remove column</button>
      </div>
      <p className="ed-muted">Cells take {'{{tags}}'}, **bold** and [links](https://...).</p>
    </>
  )
}

function HtmlFields({ block, onChange }: { block: HtmlBlock; onChange: (b: AutoBlock) => void }) {
  const cleaned = useMemo(() => sanitizeEmailHtml(block.html), [block.html])
  return (
    <>
      <label className="ed-field">
        <span className="ed-field__label">HTML</span>
        <textarea className="ed-input ed-input--long eb-code" value={block.html} maxLength={20000} rows={10} spellCheck={false} onChange={(e) => onChange({ ...block, html: e.target.value })} />
        <span className="ed-field__hint">Use tables and inline styles. The code is cleaned like Mailchimp and Campaign Monitor clean it. Tags such as {'{{name}}'} work.</span>
      </label>
      {cleaned.removed.length > 0 ? (
        <div className="ed-notice ed-notice--error">
          <strong>Removed when sent:</strong>
          <ul className="ed-checks">{cleaned.removed.map((r) => <li key={r}>{r}</li>)}</ul>
          <button type="button" className="ed-button ed-button--quiet" onClick={() => onChange({ ...block, html: cleaned.html })}>Clean the code now</button>
        </div>
      ) : <p className="ed-muted">Nothing needs removing.</p>}
    </>
  )
}
