'use client'

import React, { useMemo, useRef, useState } from 'react'
import { lintEmail, type EmailBrand } from '@/features/email/design'
import { useAdminHref } from '@/admin/adminRoute/AdminRouteProvider'
import { coreBlocks, renderAutoEmail, AUTO_LABELS } from '@/features/emailAutomations/blocks'
import {
  AUTOMATION_EVENTS,
  MAX_OFFSET,
  MAX_SMS,
  MAX_SUBJECT,
  blankAutomation,
  describeTiming,
  eventByKey,
  newId,
  smsLength,
  tagsIn,
  tagsInBlocks,
  type Automation,
  type Channel,
  type OffsetDirection,
  type OffsetUnit,
} from '@/features/emailAutomations/model'
import { CLIENTS, SAMPLE_VALUES, clientById, clientPreviewHtml, clientReport, fillSample, htmlKb, smsPreviewLines, type ClientId } from '@/features/emailAutomations/clients'
import '../email-designer.css'
import '../email-automations.css'

type Props = { initial: Automation[]; brand: EmailBrand; smsConnected: boolean }
type Notice = { tone: 'ok' | 'error'; text: string } | null

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

const post = async (payload: Record<string, unknown>): Promise<{ error: string | null; list?: Automation[] }> => {
  try {
    const response = await fetch('/api/admin-email-automations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), cache: 'no-store' })
    const data = (await response.json().catch((): null => null)) as { error?: string; list?: Automation[] } | null
    if (response.ok) return { error: null, list: data?.list }
    return { error: data?.error || 'It could not be saved. Try again.' }
  } catch {
    return { error: 'It could not be saved. Check your connection and try again.' }
  }
}

/** Automated emails: a list of emails and texts, each with the event that starts it, when it goes out, and its design. */
export function EmailAutomationsClient({ initial, brand, smsConnected }: Props) {
  const adminHref = useAdminHref()
  const [list, setList] = useState<Automation[]>(initial)
  const [editing, setEditing] = useState<Automation | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  const [busy, setBusy] = useState(false)

  const start = (channel: Channel) => {
    setEditing(blankAutomation(channel))
    setIsNew(true)
    setNotice(null)
  }
  const openItem = (item: Automation) => {
    setEditing(structuredClone(item))
    setIsNew(false)
    setNotice(null)
  }
  const send = async (payload: Record<string, unknown>, okText: string): Promise<boolean> => {
    setBusy(true)
    const result = await post(payload)
    setBusy(false)
    if (result.error) {
      setNotice({ tone: 'error', text: result.error })
      return false
    }
    if (result.list) setList(result.list)
    setNotice({ tone: 'ok', text: okText })
    return true
  }
  const toggle = async (item: Automation) => {
    await send({ kind: 'save', item: { ...item, enabled: !item.enabled } }, item.enabled ? `${item.name} is switched off.` : `${item.name} is switched on.`)
  }
  const duplicate = async (item: Automation) => {
    await send({ kind: 'save', item: { ...structuredClone(item), id: newId(), name: `${item.name} (copy)`, enabled: false } }, 'Copied. The copy is switched off.')
  }
  const remove = async (item: Automation) => {
    if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) return
    await send({ kind: 'delete', id: item.id }, 'Deleted.')
  }

  if (editing) {
    return (
      <Editor
        key={editing.id}
        value={editing}
        isNew={isNew}
        brand={brand}
        smsConnected={smsConnected}
        busy={busy}
        notice={notice}
        onCancel={() => { setEditing(null); setNotice(null) }}
        onSave={async (item, thenBuilder) => {
          const ok = await send({ kind: 'save', item }, 'Saved.')
          if (ok && thenBuilder) { window.location.assign(adminHref(`/email-builder?id=${encodeURIComponent(item.id)}`)); return }
          if (ok) setEditing(null)
        }}
      />
    )
  }

  return (
    <div className="ed-page ea-page">
      <header className="ed-header">
        <h2 className="ed-title">Automated emails</h2>
        <p className="ed-intro">Each automated email is an email or a text, the event that starts it, and how long before or after that event it goes out. For example: a reminder 2 days before a booking, or a thank you 1 week after checkout.</p>
      </header>
      <div className="ed-actions">
        <button type="button" className="ed-button ed-button--primary" onClick={() => start('email')}>New email</button>
        <button type="button" className="ed-button ed-button--quiet" onClick={() => start('sms')}>New text message</button>
      </div>
      {notice && <p className={`ed-notice ed-notice--${notice.tone}`} role="status">{notice.text}</p>}
      {list.length === 0 ? (
        <p className="ed-muted">Nothing here yet. Press New email to make the first one.</p>
      ) : (
        <ul className="ea-list">
          {list.map((item) => (
            <li key={item.id} className="ea-card">
              <div className="ea-card__main">
                <span className={`ea-badge ea-badge--${item.channel}`}>{item.channel === 'email' ? 'Email' : 'Text'}</span>
                <strong className="ea-card__name">{item.name}</strong>
                <span className="ed-muted">{describeTiming(item)}</span>
              </div>
              <div className="ed-actions">
                <label className="ea-switch">
                  <input type="checkbox" checked={item.enabled} disabled={busy} onChange={() => toggle(item)} />
                  <span>{item.enabled ? 'On' : 'Off'}</span>
                </label>
                <button type="button" className="ed-button ed-button--quiet" onClick={() => openItem(item)}>Edit</button>
                <button type="button" className="ed-button ed-button--quiet" disabled={busy} onClick={() => duplicate(item)}>Duplicate</button>
                <button type="button" className="ed-button ed-button--danger" disabled={busy} onClick={() => remove(item)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

type EditorProps = { value: Automation; isNew: boolean; brand: EmailBrand; smsConnected: boolean; busy: boolean; notice: Notice; onCancel: () => void; onSave: (item: Automation, thenBuilder?: boolean) => void | Promise<void> }

function Editor({ value, isNew, brand, smsConnected, busy, notice, onCancel, onSave }: EditorProps) {
  const [draft, setDraft] = useState<Automation>(value)
  const [saved] = useState<Automation>(value)
  const [clientId, setClientId] = useState<ClientId>('gmail')
  const [dark, setDark] = useState(false)
  const [phoneStyle, setPhoneStyle] = useState<'ios' | 'android'>('ios')
  const lastField = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)
  const patch = (next: Partial<Automation>) => setDraft((current) => ({ ...current, ...next }))
  const event = eventByKey(draft.event)
  const dirty = !same(draft, saved)
  const tags = event?.tags ?? []

  const html = useMemo(() => (draft.channel === 'email' ? renderAutoEmail(draft.blocks, brand, { preheader: fillSample(draft.subject, SAMPLE_VALUES), title: draft.subject, vars: SAMPLE_VALUES }) : ''), [draft.channel, draft.blocks, draft.subject, brand])
  const preview = useMemo(() => clientPreviewHtml(html, clientId, dark), [html, clientId, dark])
  const warnings = useMemo(() => (draft.channel === 'email' ? lintEmail(coreBlocks(draft.blocks), { brand }) : []), [draft.channel, draft.blocks, brand])
  const issues = useMemo(() => (draft.channel === 'email' ? clientReport(draft.blocks, html) : []), [draft.channel, draft.blocks, html])
  const client = clientById(clientId)
  const sms = smsLength(draft.sms)
  const used = draft.channel === 'email' ? tagsInBlocks(draft.blocks).concat(tagsIn(draft.subject)) : tagsIn(draft.sms)
  const unknown = [...new Set(used)].filter((tag) => !tags.includes(tag))

  /** Puts {{tag}} where the cursor last was in the builder, or on the end of the subject / text. */
  const insertTag = (tag: string) => {
    const text = `{{${tag}}}`
    const el = lastField.current
    if (el && document.body.contains(el)) {
      const start = el.selectionStart ?? el.value.length
      const end = el.selectionEnd ?? start
      el.focus()
      el.setRangeText(text, start, end, 'end')
      el.dispatchEvent(new Event('input', { bubbles: true }))
      return
    }
    if (draft.channel === 'sms') patch({ sms: `${draft.sms}${text}` })
    else patch({ subject: `${draft.subject}${text}` })
  }

  const setDirection = (direction: OffsetDirection) => patch({ offset: { ...draft.offset, direction, amount: direction === 'at' ? 0 : Math.max(1, draft.offset.amount) } })

  return (
    <div className="ed-page ea-page" onFocusCapture={(e) => { const t = e.target as HTMLElement; if (/^(INPUT|TEXTAREA)$/.test(t.tagName) && !t.closest('.ea-when') && (t as HTMLInputElement).type !== 'checkbox') lastField.current = t as HTMLInputElement | HTMLTextAreaElement }}>
      <header className="ed-header">
        <h2 className="ed-title">{isNew ? 'New' : 'Edit'} {draft.channel === 'email' ? 'email' : 'text message'}</h2>
        <p className="ed-intro"><button type="button" className="ea-link" onClick={onCancel}>Back to the list</button></p>
      </header>

      <div className="ed-layout">
        <div className="ed-main">
          <section className="ed-section ea-when" aria-label="When it is sent">
            <label className="ed-field">
              <span className="ed-field__label">Name</span>
              <input className="ed-input" type="text" maxLength={120} value={draft.name} onChange={(e) => patch({ name: e.target.value })} placeholder="Booking reminder" />
            </label>
            <label className="ed-field">
              <span className="ed-field__label">What starts it</span>
              <select className="ed-input" value={draft.event} onChange={(e) => { const next = eventByKey(e.target.value); patch({ event: e.target.value, offset: next && !next.hasDate && draft.offset.direction === 'before' ? { ...draft.offset, direction: 'after' } : draft.offset }) }}>
                {[...new Set(AUTOMATION_EVENTS.map((x) => x.group))].map((group) => (
                  <optgroup key={group} label={group}>
                    {AUTOMATION_EVENTS.filter((x) => x.group === group).map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            <div className="ed-field">
              <span className="ed-field__label">When it goes out</span>
              <div className="ea-timing">
                <select className="ed-input" aria-label="Before, at or after" value={draft.offset.direction} onChange={(e) => setDirection(e.target.value as OffsetDirection)}>
                  <option value="at">At the time</option>
                  <option value="before" disabled={!event?.hasDate}>Before</option>
                  <option value="after">After</option>
                </select>
                {draft.offset.direction !== 'at' && (
                  <>
                    <input className="ed-input ed-input--short" type="number" min={1} max={MAX_OFFSET} aria-label="How many" value={draft.offset.amount} onChange={(e) => patch({ offset: { ...draft.offset, amount: Math.min(MAX_OFFSET, Math.max(0, Math.floor(Number(e.target.value) || 0))) } })} />
                    <select className="ed-input" aria-label="Minutes, hours, days or weeks" value={draft.offset.unit} onChange={(e) => patch({ offset: { ...draft.offset, unit: e.target.value as OffsetUnit } })}>
                      <option value="minutes">minutes</option>
                      <option value="hours">hours</option>
                      <option value="days">days</option>
                      <option value="weeks">weeks</option>
                    </select>
                  </>
                )}
              </div>
              <span className="ed-field__hint">{describeTiming(draft)}.{event && !event.hasDate ? ' This event has no future date, so it can only go out at the time or after it.' : ''}</span>
            </div>
            <div className="ed-field">
              <span className="ed-field__label">Sent as</span>
              <div className="ed-segment" role="group" aria-label="Email or text">
                <button type="button" className="ed-button ed-button--quiet" aria-pressed={draft.channel === 'email'} onClick={() => patch({ channel: 'email', subject: draft.subject, blocks: draft.blocks.length ? draft.blocks : blankAutomation('email').blocks })}>Email</button>
                <button type="button" className="ed-button ed-button--quiet" aria-pressed={draft.channel === 'sms'} onClick={() => patch({ channel: 'sms' })}>Text message</button>
              </div>
            </div>
          </section>

          <section className="ed-section" aria-label="Merge tags">
            <div className="ed-tags">
              <span className="ed-field__label">Merge tags</span>
              {tags.map((tag) => (
                <button key={tag} type="button" className="ed-tag ea-tag" title={`Put {{${tag}}} where your cursor is. It is replaced with ${SAMPLE_VALUES[tag] ?? tag} (an example) when sent.`} onClick={() => insertTag(tag)}>{`{{${tag}}}`}</button>
              ))}
            </div>
            <span className="ed-field__hint">Click a tag to add it where you were typing. Each tag is replaced with the real value when the {draft.channel === 'email' ? 'email' : 'text'} is sent.</span>
            {unknown.length > 0 && <p className="ed-notice ed-notice--error">{unknown.map((t) => `{{${t}}}`).join(', ')} {unknown.length === 1 ? 'is' : 'are'} not available for this event, so would show blank. Choose a tag from the list.</p>}
          </section>

          {draft.channel === 'email' ? (
            <>
              <section className="ed-section" aria-label="Subject">
                <label className="ed-field">
                  <span className="ed-field__label">Subject line</span>
                  <input className="ed-input" type="text" maxLength={MAX_SUBJECT} value={draft.subject} onChange={(e) => patch({ subject: e.target.value })} />
                </label>
              </section>
              <section className="ed-section" aria-label="Email design">
                <h3 className="ea-h3">Email design</h3>
                <p className="ed-muted">Design the email in the visual builder: drag blocks, sections, tables and your own HTML into place, and see how it looks in each mail app.</p>
                <p className="ed-muted">{draft.blocks.length === 0 ? 'No design yet.' : `${draft.blocks.length} blocks: ${draft.blocks.slice(0, 6).map((b) => AUTO_LABELS[b.type] ?? b.type).join(', ')}${draft.blocks.length > 6 ? '...' : ''}.`}</p>
                <div className="ed-actions">
                  <button type="button" className="ed-button ed-button--primary" disabled={busy || !draft.name.trim() || !draft.subject.trim()} onClick={() => onSave(draft, true)}>Open the email builder</button>
                  {(!draft.name.trim() || !draft.subject.trim()) && <span className="ed-muted">Add a name and subject line first. It saves, then opens the builder.</span>}
                </div>
              </section>
              <section className="ed-section" aria-label="Checks">
                <h3 className="ea-h3">Checks ({warnings.length + issues.filter((i) => i.level === 'warn').length})</h3>
                {warnings.length === 0 && issues.filter((i) => i.level === 'warn').length === 0 ? <p className="ed-muted">No problems found.</p> : (
                  <ul className="ed-checks">
                    {warnings.map((w) => <li key={`${w.code}-${w.message}`}>{w.message}</li>)}
                    {issues.filter((i) => i.level === 'warn').map((i) => <li key={`${i.clientId}-${i.message}`}><strong>{clientById(i.clientId).label}:</strong> {i.message}</li>)}
                  </ul>
                )}
              </section>
            </>
          ) : (
            <section className="ed-section" aria-label="Text message">
              <label className="ed-field">
                <span className="ed-field__label">Message</span>
                <textarea className="ed-input ed-input--long" maxLength={MAX_SMS} value={draft.sms} onChange={(e) => patch({ sms: e.target.value })} placeholder="Hi {{name}}, a reminder that {{bookingTitle}} is on {{bookingDate}}. Reply STOP to opt out." />
                <span className="ed-field__hint">{sms.chars} characters, {sms.segments} {sms.segments === 1 ? 'message' : 'messages'} per person. {sms.unicode ? 'An emoji or special letter is used, so each message holds only 70 characters instead of 160.' : 'Plain text holds 160 characters in one message.'}</span>
              </label>
              {!/stop/i.test(draft.sms) && draft.sms && <p className="ed-notice ed-notice--error">Marketing texts must say how to opt out, such as &ldquo;Reply STOP to opt out&rdquo;.</p>}
              {!smsConnected && <p className="ed-muted">No text provider is connected yet, so texts cannot be sent. You can still write and preview them. Connect one under System &gt; Integrations.</p>}
            </section>
          )}

          <div className="ed-actions">
            <button type="button" className="ed-button ed-button--primary" disabled={busy || !draft.name.trim() || (!dirty && !isNew)} onClick={() => onSave(draft)}>{busy ? 'Saving...' : 'Save'}</button>
            <button type="button" className="ed-button ed-button--quiet" disabled={busy} onClick={onCancel}>{dirty ? 'Discard changes' : 'Close'}</button>
          </div>
          {notice && <p className={`ed-notice ed-notice--${notice.tone}`} role="status">{notice.text}</p>}
        </div>

        <aside className="ed-side">
          {draft.channel === 'email' ? (
            <div className="ed-preview">
              <div className="ed-preview__toolbar" role="group" aria-label="Preview options">
                <label className="ed-field">
                  <span className="ed-field__label">Preview in</span>
                  <select className="ed-input" value={clientId} onChange={(e) => setClientId(e.target.value as ClientId)}>
                    {CLIENTS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                </label>
                <div className="ed-segment">
                  <button type="button" className="ed-button ed-button--quiet" aria-pressed={!dark} onClick={() => setDark(false)}>Light</button>
                  <button type="button" className="ed-button ed-button--quiet" aria-pressed={dark} onClick={() => setDark(true)}>Dark</button>
                </div>
              </div>
              <div className={`ed-preview__frame ed-preview__frame--${client.device === 'phone' ? 'mobile' : 'desktop'}`} style={{ width: client.width, maxWidth: '100%' }}>
                <iframe title={`Email preview in ${client.label}`} sandbox="" srcDoc={preview} className="ed-preview__iframe" />
              </div>
              <p className="ed-muted">An approximation of {client.label}, {htmlKb(html)} KB. Real apps can differ a little.</p>
              <ul className="ed-checks ea-gaps">
                {client.gaps.map((g) => <li key={g}>{g}</li>)}
                {issues.filter((i) => i.clientId === clientId).map((i) => <li key={i.message} className={i.level === 'warn' ? 'ea-warn' : undefined}>{i.message}</li>)}
              </ul>
            </div>
          ) : (
            <div className="ed-preview">
              <div className="ed-segment" role="group" aria-label="Phone style">
                <button type="button" className="ed-button ed-button--quiet" aria-pressed={phoneStyle === 'ios'} onClick={() => setPhoneStyle('ios')}>iPhone</button>
                <button type="button" className="ed-button ed-button--quiet" aria-pressed={phoneStyle === 'android'} onClick={() => setPhoneStyle('android')}>Android</button>
              </div>
              <div className={`ea-phone ea-phone--${phoneStyle}`} aria-label="Text message preview">
                <div className="ea-phone__from">{brand.footerText ? 'Your site' : 'Your site'}</div>
                <div className="ea-bubble">
                  {draft.sms ? smsPreviewLines(fillSample(draft.sms, SAMPLE_VALUES)).map((line, i) => <div key={i}>{line || '\u00a0'}</div>) : <span className="ed-muted">Your message shows here.</span>}
                </div>
              </div>
              <p className="ed-muted">Example values replace the tags. Long messages are sent as {sms.segments || 1} linked parts and shown as one by most phones.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
