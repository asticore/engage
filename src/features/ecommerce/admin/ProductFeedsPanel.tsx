'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { appConfirm } from '@/admin/components/AppDialog'
import { FieldHelp } from '@/admin/fields/FieldHelp'
import { CUSTOMER_VARIABLE, FEED_MAP_DEFAULTS } from '../lib/feedCustomers'
import { FEED_MAP_FIELDS, FEED_MAP_LABELS, REFRESH_CHOICES, type FeedMapping } from '../lib/feedMapping'
import { FEED_CHANNELS, FEED_CHANNEL_LABELS, type FeedChannel, type FeedProblem } from '../lib/feedRecords'
import './product-feeds.css'

type Person = { id: number; name: string; url?: string }
type Feed = { id: number; name: string; channel: FeedChannel; currency: string; priceTier: string; category: string; tag: string; includeOutOfStock: boolean; enabled: boolean; mapping: FeedMapping; refreshMinutes: number; url: string; lastBuiltAt: number | null; customer: { addressName: string; customers: Person[] } | null }
type Preview = { total: number; problems: FeedProblem[]; sample: string }
type Form = { id: number; name: string; channel: FeedChannel; currency: string; priceTier: string; category: string; tag: string; includeOutOfStock: boolean; enabled: boolean; mapping: FeedMapping; refreshMinutes: number; perCustomer: boolean; addressName: string; people: Person[] }

const blank: Form = { id: 0, name: '', channel: 'google', currency: '', priceTier: '', category: '', tag: '', includeOutOfStock: false, enabled: true, mapping: {}, refreshMinutes: 60, perCustomer: true, addressName: CUSTOMER_VARIABLE, people: [] }

/** The one ready-made feed of a channel: named after the channel and not split by customer. */
const isMain = (feed: Feed): boolean => !feed.customer && feed.name === FEED_CHANNEL_LABELS[feed.channel]
const every = (minutes: number): string => (minutes >= 60 ? `${minutes / 60} hour${minutes === 60 ? '' : 's'}` : `${minutes} minutes`)
const toForm = (f: Feed): Form => ({ id: f.id, name: f.name, channel: f.channel, currency: f.currency, priceTier: f.priceTier, category: f.category, tag: f.tag, includeOutOfStock: f.includeOutOfStock, enabled: f.enabled, mapping: f.mapping ?? {}, refreshMinutes: f.refreshMinutes, perCustomer: Boolean(f.customer), addressName: f.customer?.addressName ?? CUSTOMER_VARIABLE, people: f.customer?.customers ?? [] })

/** Product feeds: the main channels are always listed; each opens in a popup. Custom feeds can give every customer their own priced address. */
export function ProductFeedsPanel() {
  const [feeds, setFeeds] = useState<Feed[]>([])
  const [form, setForm] = useState<Form | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [query, setQuery] = useState('')
  const [matches, setMatches] = useState<Person[]>([])
  const dialog = useRef<HTMLDialogElement>(null)

  const load = useCallback(async (): Promise<Feed[]> => {
    const res = await fetch('/api/admin-product-feeds')
    const body = (await res.json().catch(() => ({}))) as { feeds?: Feed[]; error?: string }
    if (!res.ok) setMessage(body.error ?? 'Could not load the feeds.')
    setFeeds(body.feeds ?? [])
    return body.feeds ?? []
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  const open = (next: Form) => {
    setForm(next)
    setMessage('')
    setPreview(null)
    setQuery('')
    setMatches([])
  }
  const shown = form !== null
  useEffect(() => {
    if (shown && !dialog.current?.open) dialog.current?.showModal()
  }, [shown])

  const post = async (payload: Record<string, unknown>): Promise<number | null> => {
    setBusy(true)
    setMessage('')
    try {
      const res = await fetch('/api/admin-product-feeds', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const body = (await res.json().catch(() => ({}))) as { id?: number; error?: string }
      if (!res.ok) {
        setMessage(body.error ?? 'That did not work.')
        return null
      }
      return body.id ?? 0
    } finally {
      setBusy(false)
    }
  }

  const save = async (next: Form): Promise<void> => {
    const id = await post({ ...next, id: next.id || undefined, customerIds: next.people.map((p) => p.id) })
    if (id === null) return
    const saved = (await load()).find((f) => f.id === id)
    if (saved) open(toForm(saved))
    setMessage('Saved.')
  }

  /** A main channel that has never been opened is created on the first click, so it has an address to copy. */
  const openChannel = async (channel: FeedChannel): Promise<void> => {
    const found = feeds.find((f) => isMain(f) && f.channel === channel)
    if (found) return open(toForm(found))
    const next: Form = { ...blank, channel, name: FEED_CHANNEL_LABELS[channel], perCustomer: false }
    open(next)
    await save(next)
  }

  const search = async (value: string): Promise<void> => {
    setQuery(value)
    const res = await fetch(`/api/admin-product-feeds?customers=${encodeURIComponent(value)}`)
    const body = (await res.json().catch(() => ({}))) as { customers?: Person[] }
    setMatches(res.ok ? (body.customers ?? []) : [])
  }

  const runPreview = async (id: number): Promise<void> => {
    const res = await fetch(`/api/admin-product-feeds?preview=${id}`)
    const body = (await res.json().catch(() => ({}))) as Preview & { error?: string }
    if (res.ok) setPreview(body)
    else setMessage(body.error ?? 'Could not build the preview.')
  }

  const set = <K extends keyof Form>(key: K, value: Form[K]): void => setForm((current) => (current ? { ...current, [key]: value } : current))
  const current = form?.id ? feeds.find((f) => f.id === form.id) : undefined
  const main = form ? form.name === FEED_CHANNEL_LABELS[form.channel] && !form.perCustomer : false

  const row = (key: string | number, title: string, feed: Feed | undefined, onClick: () => void) => (
    <li key={key}>
      <button type="button" className="product-feeds__row" aria-haspopup="dialog" onClick={onClick}>
        <strong>{title}</strong>
        <span className="text-muted">{!feed ? 'Not set up yet' : !feed.enabled ? 'Off' : `Rebuilt every ${every(feed.refreshMinutes)}`}</span>
      </button>
    </li>
  )

  return (
    <div className="stack">
      {!form && message ? <p role="alert" className="badge">{message}</p> : null}
      <ul className="product-feeds__list">
        {FEED_CHANNELS.map((c) => row(c, FEED_CHANNEL_LABELS[c], feeds.find((f) => isMain(f) && f.channel === c), () => void openChannel(c)))}
        {feeds.filter((f) => !isMain(f)).map((f) => row(f.id, f.name, f, () => open(toForm(f))))}
      </ul>
      <div className="cluster">
        <button type="button" className="btn" onClick={() => open(blank)}>Add custom feed</button>
      </div>

      <dialog ref={dialog} className="product-feeds__dialog" aria-label={form?.name || 'New custom feed'} onClose={() => setForm(null)}>
        {form ? (
          <div className="stack">
            <h3>{form.id ? form.name : 'New custom feed'}</h3>
            {message ? <p role="status" className="badge">{message}</p> : null}
            {current && !current.customer ? <input className="input" readOnly value={current.url} onFocus={(e) => e.currentTarget.select()} aria-label="Feed address" /> : null}
            {current ? <p className="text-muted">Rebuilt every {every(current.refreshMinutes)} and when a product is saved. {current.lastBuiltAt ? `Last built ${new Date(current.lastBuiltAt).toLocaleString()}.` : 'Not built yet.'}</p> : null}

            {!main ? (
              <>
                <label className="field">Name<input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} /></label>
                <label className="field">Channel
                  <select className="input" value={form.channel} onChange={(e) => set('channel', e.target.value as FeedChannel)}>
                    {FEED_CHANNELS.map((c) => <option key={c} value={c}>{FEED_CHANNEL_LABELS[c]}</option>)}
                  </select>
                </label>
                <label className="field"><span><input type="checkbox" checked={form.perCustomer} onChange={(e) => set('perCustomer', e.target.checked)} /> Give each customer their own address and prices</span></label>
              </>
            ) : null}

            {form.perCustomer ? (
              <fieldset className="stack">
                <legend>Customers</legend>
                <label className="field">File name in the address<input className="input" value={form.addressName} onChange={(e) => set('addressName', e.target.value)} /></label>
                <p className="text-muted">{CUSTOMER_VARIABLE} is replaced with the customer&apos;s name. Each address also holds a secret code. Prices follow the customer&apos;s role: price tiers and pricing rules.</p>
                <label className="field">Add a customer<input className="input" type="search" value={query} placeholder="Name or email" onChange={(e) => void search(e.target.value)} /></label>
                {query && matches.filter((m) => !form.people.some((p) => p.id === m.id)).map((m) => (
                  <button key={m.id} type="button" className="btn" onClick={() => { set('people', [...form.people, m]); setQuery('') }}>Add {m.name}</button>
                ))}
                {form.people.map((p) => (
                  <div key={p.id} className="stack">
                    <div className="cluster">
                      <strong>{p.name}</strong>
                      <button type="button" className="btn" onClick={() => set('people', form.people.filter((x) => x.id !== p.id))}>Remove</button>
                    </div>
                    {p.url ? <input className="input" readOnly value={p.url} onFocus={(e) => e.currentTarget.select()} aria-label={`Feed address for ${p.name}`} /> : <span className="text-muted">Save to get the address.</span>}
                  </div>
                ))}
              </fieldset>
            ) : null}

            <label className="field"><span><input type="checkbox" checked={form.enabled} onChange={(e) => set('enabled', e.target.checked)} /> Feed is on</span></label>
            <label className="field"><span><input type="checkbox" checked={form.includeOutOfStock} onChange={(e) => set('includeOutOfStock', e.target.checked)} /> Include out of stock</span></label>
            <label className="field">Rebuild at most every
              <select className="input" value={form.refreshMinutes} onChange={(e) => set('refreshMinutes', Number(e.target.value))}>
                {REFRESH_CHOICES.map((m) => <option key={m} value={m}>{every(m)}</option>)}
              </select>
            </label>

            <details>
              <summary>Optional data</summary>
              <div className="stack">
                <p className="text-muted">Use {'{field}'} for a product field, for example {'{brand} {title}'}. Blank keeps the default.</p>
                <label className="field">Currency <FieldHelp text="Default: the shop currency." /><input className="input" maxLength={3} value={form.currency} onChange={(e) => set('currency', e.target.value)} /></label>
                {!form.perCustomer ? <label className="field">Price tier (customer type) <FieldHelp text="Default: the normal price." /><input className="input" value={form.priceTier} onChange={(e) => set('priceTier', e.target.value)} /></label> : null}
                <label className="field">Only this category (slug) <FieldHelp text="Default: every category." /><input className="input" value={form.category} onChange={(e) => set('category', e.target.value)} /></label>
                <label className="field">Only this tag (slug) <FieldHelp text="Default: every tag." /><input className="input" value={form.tag} onChange={(e) => set('tag', e.target.value)} /></label>
                {FEED_MAP_FIELDS.map((field) => (
                  <label key={field} className="field">{FEED_MAP_LABELS[field]} <FieldHelp text={FEED_MAP_DEFAULTS[field]} />
                    <input className="input" maxLength={300} value={form.mapping[field] ?? ''} onChange={(e) => set('mapping', { ...form.mapping, [field]: e.target.value })} />
                  </label>
                ))}
              </div>
            </details>

            {preview ? (
              <div className="stack">
                <p>{preview.total} rows. {preview.problems.length === 0 ? 'Nothing the channel would reject.' : `${preview.problems.length} problems:`}</p>
                {preview.problems.slice(0, 20).map((p, i) => <p key={i} className="text-muted">{p.id}: {p.message}</p>)}
                <pre className="text-muted product-feeds__sample">{preview.sample}</pre>
              </div>
            ) : null}

            <div className="cluster">
              <button type="button" className="btn btn--primary" disabled={busy} onClick={() => void save(form)}>Save</button>
              <button type="button" className="btn" onClick={() => setForm({ ...blank, id: form.id, name: form.name, channel: form.channel, perCustomer: form.perCustomer, addressName: form.addressName, people: form.people })}>Reset</button>
              {form.id ? <button type="button" className="btn" onClick={() => void runPreview(form.id)}>Preview</button> : null}
              {form.id ? <button type="button" className="btn" disabled={busy} onClick={async () => { if (!(await appConfirm('Make a new address? The old one stops working.'))) return; if ((await post({ id: form.id, action: 'rotate' })) !== null) { const f = (await load()).find((x) => x.id === form.id); if (f) open(toForm(f)) } }}>New address</button> : null}
              {form.id && !main ? <button type="button" className="btn" disabled={busy} onClick={async () => { if (!(await appConfirm(`Delete "${form.name}"? This cannot be undone.`, { danger: true }))) return; if ((await post({ id: form.id, action: 'delete' })) !== null) { await load(); dialog.current?.close() } }}>Delete</button> : null}
              <button type="button" className="btn" onClick={() => dialog.current?.close()}>Close</button>
            </div>
            <p className="text-muted">Reset puts these settings back to the defaults. Press Save to keep them.</p>
          </div>
        ) : null}
      </dialog>
    </div>
  )
}
