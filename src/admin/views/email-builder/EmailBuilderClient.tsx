'use client'

import React, { useMemo, useRef, useState } from 'react'
import { useAdminHref } from '@/admin/adminRoute/AdminRouteProvider'
import { lintEmail, type EmailBrand } from '@/features/email/design'
import type { EmailBlock } from '@/features/email/design/types'
import {
  AUTO_LABELS, blankHtml, blankSection, blankTable, coreBlocks, duplicateBlock, getAt, insertBlock, moveBlock, nudgeBlock, removeBlock, renderAutoEmail, renderAutoRows, updateBlock,
  type AutoBlock, type Path, type SectionBlock, type TableBlock, type HtmlBlock,
} from '@/features/emailAutomations/blocks'
import { sanitizeEmailHtml } from '@/features/emailAutomations/sanitize'
import { ESPS, toEsp, type EspId } from '@/features/emailAutomations/esp'
import { CLIENTS, SAMPLE_VALUES, clientById, clientPreviewHtml, clientReport, htmlKb, type ClientId } from '@/features/emailAutomations/clients'
import { eventByKey, tagsInBlocks, type Automation } from '@/features/emailAutomations/model'
import { BlockFields } from '../email-designer/BlockFields'
import { ColumnsEditor } from '../email-designer/ColumnsEditor'
import { ColorField, NumberField } from '../email-designer/fieldControls'
import { createBlock } from '../email-designer/designerModel'
import { emptyHistory, recordEdit, redo, undo, type History } from '../email-designer/designerHistory'
import '../email-designer.css'
import '../email-automations.css'
import '../email-builder.css'

type Props = { item: Automation; brand: EmailBrand }
type Drag = { kind: 'new'; make: () => AutoBlock } | { kind: 'move'; path: Path } | null

const PALETTE: Array<{ group: string; items: Array<{ label: string; hint: string; make: () => AutoBlock }> }> = [
  { group: 'Content', items: [
    { label: 'Heading', hint: 'A large title', make: () => createBlock('heading') },
    { label: 'Paragraph', hint: 'Text with bold and links', make: () => createBlock('text') },
    { label: 'Button', hint: 'A link as a button', make: () => createBlock('button') },
    { label: 'Image', hint: 'A picture from a web address', make: () => createBlock('image') },
    { label: 'Social links', hint: 'Links to your pages', make: () => createBlock('social') },
  ] },
  { group: 'Layout', items: [
    { label: 'Section', hint: 'A coloured box that holds other blocks', make: blankSection },
    { label: 'Two columns', hint: 'Side by side, stacked on phones', make: () => createBlock('columns2') },
    { label: 'Table', hint: 'Rows and columns, such as an order summary', make: blankTable },
    { label: 'Line', hint: 'A thin divider', make: () => createBlock('divider') },
    { label: 'Space', hint: 'Empty height', make: () => createBlock('spacer') },
    { label: 'Small print', hint: 'Grey footer text', make: () => createBlock('footerNote') },
  ] },
  { group: 'Advanced', items: [{ label: 'Code (HTML)', hint: 'Your own HTML, cleaned for email', make: blankHtml }] },
]

const same = (a: Path | null, b: Path): boolean => a !== null && a.length === b.length && a.every((n, i) => n === b[i])

/** A block as it will look, drawn from the same renderer the email uses. */
function Preview({ block, brand }: { block: AutoBlock; brand: EmailBrand }) {
  const html = useMemo(() => `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">${renderAutoRows(block, { brand, vars: SAMPLE_VALUES })}</table>`, [block, brand])
  return <div className="eb-preview" dangerouslySetInnerHTML={{ __html: html }} />
}

export function EmailBuilderClient({ item, brand }: Props) {
  const adminHref = useAdminHref()
  const [blocks, setBlocks] = useState<AutoBlock[]>(item.blocks)
  const [saved, setSaved] = useState<AutoBlock[]>(item.blocks)
  const [history, setHistory] = useState<History<AutoBlock[]>>(emptyHistory())
  const [selected, setSelected] = useState<Path | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [mode, setMode] = useState<'design' | 'preview'>('design')
  const [clientId, setClientId] = useState<ClientId>('gmail')
  const [dark, setDark] = useState(false)
  const [panel, setPanel] = useState<'edit' | 'checks' | 'export'>('edit')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const [esp, setEsp] = useState<EspId>('mailchimp')
  const drag = useRef<Drag>(null)
  const lastField = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)
  const event = eventByKey(item.event)
  const dirty = JSON.stringify(blocks) !== JSON.stringify(saved)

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

  const drop = (container: number | null, index: number) => {
    const d = drag.current
    drag.current = null
    setOver(null)
    if (!d) return
    if (d.kind === 'new') {
      const block = d.make()
      const next = insertBlock(blocks, container, index, block)
      if (next === blocks) return setNotice({ tone: 'error', text: 'Sections cannot hold sections or columns.' })
      edit(next)
      setSelected(container === null ? [Math.min(index, blocks.length)] : [container, Math.min(index, (blocks[container] as SectionBlock).children.length)])
    } else {
      const next = moveBlock(blocks, d.path, container, index)
      if (next === blocks) return
      edit(next)
      setSelected(null)
    }
  }
  const addEnd = (make: () => AutoBlock) => {
    const next = insertBlock(blocks, null, blocks.length, make())
    edit(next)
    setSelected([next.length - 1])
  }

  const zone = (container: number | null, index: number, tall?: boolean) => {
    const id = `${container ?? 'top'}-${index}`
    return (
      <div
        key={`zone-${id}`}
        className={`eb-zone${over === id ? ' eb-zone--over' : ''}${tall ? ' eb-zone--tall' : ''}`}
        onDragOver={(e) => { e.preventDefault(); if (over !== id) setOver(id) }}
        onDragLeave={() => setOver((o) => (o === id ? null : o))}
        onDrop={(e) => { e.preventDefault(); e.stopPropagation(); drop(container, index) }}
        aria-label="Drop a block here"
      >
        {tall && <span>Drag a block here</span>}
      </div>
    )
  }

  const frame = (block: AutoBlock, path: Path, children?: React.ReactNode) => (
    <div
      key={path.join('.')}
      className={`eb-block${same(selected, path) ? ' eb-block--on' : ''}`}
      draggable
      onDragStart={(e) => { e.stopPropagation(); drag.current = { kind: 'move', path }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'block') }}
      onDragEnd={() => { drag.current = null; setOver(null) }}
      onClick={(e) => { e.stopPropagation(); setSelected(path); setPanel('edit') }}
    >
      <span className="eb-block__tag">{AUTO_LABELS[block.type] ?? block.type}</span>
      {children ?? <Preview block={block} brand={brand} />}
    </div>
  )

  const html = useMemo(() => renderAutoEmail(blocks, brand, { preheader: item.subject, title: item.subject, vars: SAMPLE_VALUES }), [blocks, brand, item.subject])
  const warnings = useMemo(() => lintEmail(coreBlocks(blocks), { brand }), [blocks, brand])
  const issues = useMemo(() => clientReport(blocks, html), [blocks, html])
  const tags = event?.tags ?? []
  const unknown = [...new Set(tagsInBlocks(blocks))].filter((t) => !tags.includes(t))
  const client = clientById(clientId)
  const sel = selected ? getAt(blocks, selected) : undefined

  const insertTag = (tag: string) => {
    const el = lastField.current
    if (!el || !document.body.contains(el)) return setNotice({ tone: 'error', text: 'Click into a text box first, then pick a tag.' })
    const start = el.selectionStart ?? el.value.length
    el.focus()
    el.setRangeText(`{{${tag}}}`, start, el.selectionEnd ?? start, 'end')
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }

  const save = async () => {
    setBusy(true)
    try {
      const response = await fetch('/api/admin-email-automations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'save', item: { ...item, blocks } }), cache: 'no-store' })
      const data = (await response.json().catch((): null => null)) as { error?: string; list?: Automation[] } | null
      if (!response.ok) return setNotice({ tone: 'error', text: data?.error || 'It could not be saved. Try again.' })
      const stored = data?.list?.find((a) => a.id === item.id)
      if (stored) { setBlocks(stored.blocks); setSaved(stored.blocks) } else setSaved(blocks)
      setNotice({ tone: 'ok', text: 'Saved. Code blocks were cleaned the way an email service cleans them.' })
    } finally {
      setBusy(false)
    }
  }

  const exported = useMemo(() => toEsp(html, esp), [html, esp])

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
        {sel.type === 'section' ? <SectionFields block={sel} onChange={set} /> : sel.type === 'table' ? <TableFields block={sel} onChange={set} /> : sel.type === 'html' ? <HtmlFields block={sel} onChange={set} /> : sel.type === 'columns2' ? <ColumnsEditor block={sel} onChange={(n) => set(n as AutoBlock)} /> : <BlockFields block={sel as EmailBlock} onChange={(n) => set(n as AutoBlock)} />}
      </div>
    )
  }

  return (
    <div
      className="ed-page eb-page"
      onFocusCapture={(e) => { const t = e.target as HTMLElement; if (/^(INPUT|TEXTAREA)$/.test(t.tagName) && (t as HTMLInputElement).type !== 'checkbox' && t.closest('.eb-side, .eb-main')) lastField.current = t as HTMLInputElement | HTMLTextAreaElement }}
      onKeyDown={(e) => {
        const t = e.target as HTMLElement
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || !(e.ctrlKey || e.metaKey)) return
        const k = e.key.toLowerCase()
        if (k === 'z') { e.preventDefault(); step(e.shiftKey ? 'redo' : 'undo') } else if (k === 'y') { e.preventDefault(); step('redo') }
      }}
    >
      <header className="eb-top">
        <div>
          <a className="ea-link" href={adminHref('/settings/marketing#email-designer')}>Back to Automated emails</a>
          <h2 className="ed-title">{item.name}</h2>
          <p className="ed-muted">Subject: {item.subject}</p>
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
        <aside className="eb-palette" aria-label="Blocks">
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
        </aside>

        <main className="eb-main">
          {mode === 'design' ? (
            <div className="eb-stage" style={{ background: brand.background }} onClick={() => setSelected(null)}>
              <div className="eb-sheet" style={{ background: brand.contentBackground }}>
                {brand.logoUrl && <div className="eb-logo"><img src={brand.logoUrl} alt="" width={brand.logoWidth} /></div>}
                {blocks.length === 0 && zone(null, 0, true)}
                {blocks.length > 0 && zone(null, 0)}
                {blocks.map((block, i) => (
                  <React.Fragment key={i}>
                    {block.type === 'section'
                      ? frame(block, [i], (
                        <div className="eb-section" style={{ background: block.background || undefined, padding: block.padding }}>
                          {block.children.length === 0 && zone(i, 0, true)}
                          {block.children.length > 0 && zone(i, 0)}
                          {block.children.map((child, j) => (
                            <React.Fragment key={j}>
                              {frame(child, [i, j])}
                              {zone(i, j + 1)}
                            </React.Fragment>
                          ))}
                        </div>
                      ))
                      : frame(block, [i])}
                    {zone(null, i + 1)}
                  </React.Fragment>
                ))}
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
              <div className={`ed-preview__frame ed-preview__frame--${client.device === 'phone' ? 'mobile' : 'desktop'}`} style={{ width: client.width, maxWidth: '100%', margin: '0 auto' }}>
                <iframe title={`Preview in ${client.label}`} sandbox="" srcDoc={clientPreviewHtml(html, clientId, dark)} className="ed-preview__iframe eb-frame" />
              </div>
              <p className="ed-muted">An approximation of {client.label}, {htmlKb(html)} KB.</p>
              <ul className="ed-checks">{client.gaps.map((g) => <li key={g}>{g}</li>)}{issues.filter((i) => i.clientId === clientId).map((i) => <li key={i.message} className={i.level === 'warn' ? 'ea-warn' : undefined}>{i.message}</li>)}</ul>
            </div>
          )}
        </main>

        <aside className="eb-side">
          <div className="ed-segment" role="group" aria-label="Panel">
            {(['edit', 'checks', 'export'] as const).map((p) => (
              <button key={p} type="button" className="ed-button ed-button--quiet" aria-pressed={panel === p} onClick={() => setPanel(p)}>{p === 'edit' ? 'Edit' : p === 'checks' ? `Checks (${warnings.length + issues.filter((i) => i.level === 'warn').length})` : 'Export'}</button>
            ))}
          </div>
          {panel === 'edit' && (
            <>
              <div className="ed-tags">
                <span className="ed-field__label">Merge tags</span>
                {tags.map((t) => <button key={t} type="button" className="ed-tag ea-tag" onClick={() => insertTag(t)} title={`Adds {{${t}}} where you last typed. Example: ${SAMPLE_VALUES[t] ?? t}`}>{`{{${t}}}`}</button>)}
              </div>
              {unknown.length > 0 && <p className="ed-notice ed-notice--error">{unknown.map((t) => `{{${t}}}`).join(', ')} not available for this event.</p>}
              {inspector()}
            </>
          )}
          {panel === 'checks' && (
            <div>
              {warnings.length + issues.filter((i) => i.level === 'warn').length === 0 && <p className="ed-muted">No problems found.</p>}
              <ul className="ed-checks">
                {warnings.map((w) => <li key={w.message}>{w.message}</li>)}
                {issues.map((i) => <li key={`${i.clientId}-${i.message}`} className={i.level === 'warn' ? 'ea-warn' : undefined}><strong>{clientById(i.clientId).label}:</strong> {i.message}</li>)}
              </ul>
            </div>
          )}
          {panel === 'export' && (
            <div className="ed-section">
              <p className="ed-muted">Copy the finished HTML into an email service. Merge tags are changed to that service&apos;s own, and its unsubscribe link is added.</p>
              <div className="ed-segment">{ESPS.map((e) => <button key={e.id} type="button" className="ed-button ed-button--quiet" aria-pressed={esp === e.id} onClick={() => setEsp(e.id)}>{e.label}</button>)}</div>
              <ul className="ed-checks">{ESPS.find((e) => e.id === esp)?.notes.map((n) => <li key={n}>{n}</li>)}{exported.unmapped.length > 0 && <li className="ea-warn">No match in {ESPS.find((e) => e.id === esp)?.label} for {exported.unmapped.map((t) => `{{${t}}}`).join(', ')}. Map them there.</li>}</ul>
              <button type="button" className="ed-button ed-button--primary" onClick={() => navigator.clipboard.writeText(exported.html).then(() => setNotice({ tone: 'ok', text: 'HTML copied.' }), () => setNotice({ tone: 'error', text: 'Copy failed. Select the text below instead.' }))}>Copy HTML</button>
              <textarea className="ed-input ed-input--long eb-code" readOnly value={exported.html} />
            </div>
          )}
        </aside>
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
      <p className="ed-muted">Drag blocks into the section. A section cannot hold another section or columns.</p>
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
