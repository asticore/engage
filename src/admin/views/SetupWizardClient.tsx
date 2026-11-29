'use client'

import { useState } from 'react'

import type { PlannedPage, WizardState, WizardStep } from '@/features/setup/wizard'

type Props = {
  scope: string
  steps: WizardStep[]
  initialState: WizardState
  userId: number | string
  email: string
  dashboardHref: string
}

const TITLES: Record<WizardStep, string> = {
  account: 'Your login',
  connections: 'Connect your core apps',
  company: 'About your company',
  images: 'Your images',
  references: 'Reference websites',
  content: 'Your content',
  style: 'Style',
  generate: 'Page plan',
  review: 'Review and build',
}

const TEMPLATE_DOC = (pages: string[]) =>
  pages.map((p) => `# ${p}\nPurpose of this page:\nKey messages:\nText:\nImages to use:\nCalls to action:\n`).join('\n')

async function post(url: string, body: unknown): Promise<{ ok: boolean; [k: string]: unknown }> {
  const r = await fetch(url, { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  return (await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }))) as { ok: boolean }
}

export function SetupWizardClient({ scope, steps, initialState, userId, email: startEmail, dashboardHref }: Props) {
  const flow = scope === 'install' ? 'install' : 'site'
  const [state, setState] = useState<WizardState>(initialState)
  const [index, setIndex] = useState(() => Math.max(0, steps.findIndex((s) => !(initialState.done ?? []).includes(s))))
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [aiProvider, setAiProvider] = useState<'gemini' | 'claude' | 'openai'>('gemini')
  const [aiKey, setAiKey] = useState('')
  const [cfToken, setCfToken] = useState('')
  const [cfZone, setCfZone] = useState('')
  const [ghRepo, setGhRepo] = useState('')
  const [ghToken, setGhToken] = useState('')
  const [urls, setUrls] = useState((initialState.references?.urls ?? []).join('\n'))
  const [liked, setLiked] = useState((initialState.references?.likedExamples ?? []).join(', '))
  const [notes, setNotes] = useState(initialState.content?.notes ?? '')
  const [pages, setPages] = useState<PlannedPage[]>(initialState.review?.pages ?? initialState.generate?.pages ?? [])
  const [newPage, setNewPage] = useState('')

  const step = steps[index]!
  const company = (state.company ?? {}) as Record<string, string>

  const save = async (patch: Partial<WizardState>, done?: WizardStep) => {
    setBusy(true)
    setMsg('')
    const result = await post('/api/admin-setup', { scope, patch, ...(done ? { done } : {}) })
    setBusy(false)
    if (result.state) setState(result.state as WizardState)
    if (!result.ok) {
      setMsg(((result.blockers as string[] | undefined)?.join(' ') ?? (result.error as string)) || 'Could not save.')
      return false
    }
    if (done) setIndex((i) => Math.min(i + 1, steps.length - 1))
    return true
  }

  const saveAccount = async () => {
    if (!email.trim() || !password) return setMsg('Enter your new email and a new password.')
    if (password !== confirm) return setMsg('The passwords do not match.')
    setBusy(true)
    const r = await fetch(`/api/users/${userId}`, { method: 'PATCH', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: email.trim(), password }) })
    setBusy(false)
    if (!r.ok) {
      const j = (await r.json().catch(() => ({}))) as { errors?: { message?: string }[]; message?: string }
      return setMsg(j.errors?.[0]?.message || j.message || `HTTP ${r.status}`)
    }
    await save({ account: { emailChanged: true, passwordChanged: true } }, 'account')
  }

  const saveAi = async () => {
    setBusy(true)
    const r = await post('/api/admin-setup-connect', { ai: { provider: aiProvider, key: aiKey } })
    setBusy(false)
    if (!r.ok) return setMsg((r.error as string) || 'Could not save the key.')
    setAiKey('')
    const ai = [...new Set([...(state.connections?.ai ?? []), aiProvider])]
    await save({ connections: { ...state.connections, ai } })
    setMsg('AI key saved.')
  }
  const saveCf = async () => {
    setBusy(true)
    const r = await post('/api/admin-setup-connect', { cloudflare: { token: cfToken, zoneId: cfZone } })
    setBusy(false)
    if (!r.ok) return setMsg((r.error as string) || 'Could not save Cloudflare.')
    setCfToken('')
    await save({ connections: { ...state.connections, cloudflare: true } })
    setMsg('Cloudflare saved.')
  }
  const saveGh = async () => {
    setBusy(true)
    const r = await post('/api/admin-update-connect', { repo: ghRepo, token: ghToken })
    setBusy(false)
    if (!r.ok) return setMsg(((r as { message?: string }).message) || 'Could not connect GitHub.')
    setGhToken('')
    await save({ connections: { ...state.connections, github: true } })
    setMsg('GitHub connected.')
  }

  const generate = async () => {
    setBusy(true)
    setMsg('')
    const r = await post('/api/admin-setup-plan', { scope })
    setBusy(false)
    if (!r.ok) return setMsg((r.error as string) || 'Could not make the plan.')
    const list = r.pages as PlannedPage[]
    setPages(list)
    setState((s) => ({ ...s, generate: { pages: list } }))
    setMsg(r.source === 'ai' ? 'AI proposed this page list. Check it on the next step.' : 'No AI key found, so a starter list is used. Edit it on the next step.')
  }

  const download = () => {
    const blob = new Blob([TEMPLATE_DOC((state.review?.pages ?? state.generate?.pages ?? pages).map((p) => p.title).concat(pages.length ? [] : ['Home', 'About', 'Contact']))], { type: 'text/markdown' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'page-info-template.md'
    a.click()
    URL.revokeObjectURL(a.href)
    void save({ content: { ...state.content, templateDownloaded: true } })
  }

  const finish = async () => {
    const ok = await save({ review: { pages, confirmed: true } }, 'review')
    if (!ok) return
    const r = await post('/api/admin-setup', { scope, complete: true })
    if (!r.ok) return setMsg(((r.blockers as string[] | undefined)?.join(' ') ?? (r.error as string)) || 'Could not finish.')
    window.location.href = dashboardHref
  }

  const addPage = () => {
    const title = newPage.trim()
    if (!title) return
    setPages((p) => [...p, { slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), title }])
    setNewPage('')
  }

  const next = (patch: Partial<WizardState>) => save(patch, step)

  return (
    <div className="card" style={{ maxWidth: 720, margin: '24px auto' }} data-testid="setup-wizard">
      <div className="card-body stack">
        <h1>{flow === 'install' ? 'Set up your site' : `Add a website: ${scope}`}</h1>
        <p className="doc-muted">
          Step {index + 1} of {steps.length}: <strong>{TITLES[step]}</strong>
          {flow === 'install' ? ' This setup runs once and is locked when you finish.' : ''}
        </p>
        <ol className="doc-muted" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, listStyle: 'none', padding: 0 }}>
          {steps.map((s, i) => (
            <li key={s}>
              <button type="button" disabled={i > index && !(state.done ?? []).includes(steps[i - 1]!)} onClick={() => setIndex(i)} aria-current={i === index}>
                {(state.done ?? []).includes(s) ? '✓ ' : ''}{TITLES[s]}
              </button>
            </li>
          ))}
        </ol>

        {step === 'account' && (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); void saveAccount() }}>
            <p>Replace the start login ({startEmail || 'example@example.com'}) with your own.</p>
            <label htmlFor="sw-email">New email</label>
            <input id="sw-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <label htmlFor="sw-pw">New password</label>
            <input id="sw-pw" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <label htmlFor="sw-pw2">Confirm password</label>
            <input id="sw-pw2" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
            <button type="submit" disabled={busy}>Save login and continue</button>
          </form>
        )}

        {step === 'connections' && (
          <div className="stack">
            <p>Connect at least one AI provider (needed). Cloudflare and GitHub are optional now and can be added later in Integrations.</p>
            <label htmlFor="sw-ai">AI provider</label>
            <select id="sw-ai" value={aiProvider} onChange={(e) => setAiProvider(e.target.value as 'gemini' | 'claude' | 'openai')}>
              <option value="gemini">Google (Gemini)</option>
              <option value="claude">Claude (Anthropic)</option>
              <option value="openai">OpenAI</option>
            </select>
            <input aria-label="AI API key" type="password" autoComplete="off" placeholder="API key" value={aiKey} onChange={(e) => setAiKey(e.target.value)} />
            <button type="button" disabled={busy || !aiKey} onClick={() => void saveAi()}>Save AI key</button>
            <p className="doc-muted">Connected: {(state.connections?.ai ?? []).join(', ') || 'none yet'}</p>
            <hr />
            <strong>Cloudflare (cache and control)</strong>
            <input aria-label="Cloudflare API token" type="password" autoComplete="off" placeholder="API token" value={cfToken} onChange={(e) => setCfToken(e.target.value)} />
            <input aria-label="Cloudflare zone ID" placeholder="Zone ID" value={cfZone} onChange={(e) => setCfZone(e.target.value)} />
            <button type="button" disabled={busy || !cfToken || !cfZone} onClick={() => void saveCf()}>Save Cloudflare</button>
            <hr />
            <strong>GitHub (one-click updates)</strong>
            <input aria-label="GitHub repository" placeholder="owner/repository" value={ghRepo} onChange={(e) => setGhRepo(e.target.value)} />
            <input aria-label="GitHub token" type="password" autoComplete="off" placeholder="Fine-grained token" value={ghToken} onChange={(e) => setGhToken(e.target.value)} />
            <button type="button" disabled={busy || !ghRepo || !ghToken} onClick={() => void saveGh()}>Connect GitHub</button>
            <button type="button" disabled={busy} onClick={() => void next({})}>Continue</button>
          </div>
        )}

        {step === 'company' && (
          <div className="stack">
            <p>Tell us about the company. The answers are stored with your site and shape the page plan.</p>
            {(
              [
                ['name', 'Company name'],
                ['businessType', 'What kind of business is it?'],
                ['audience', 'Who are your customers?'],
                ['offer', 'What do you sell or offer?'],
                ['tone', 'How should the site sound?'],
              ] as const
            ).map(([k, label]) => (
              <div key={k} className="stack">
                <label htmlFor={`sw-c-${k}`}>{label}</label>
                <input id={`sw-c-${k}`} value={company[k] ?? ''} onChange={(e) => setState((s) => ({ ...s, company: { ...s.company, [k]: e.target.value } }))} />
              </div>
            ))}
            <button type="button" disabled={busy} onClick={() => void next({ company: state.company ?? {} })}>Save and continue</button>
          </div>
        )}

        {step === 'images' && (
          <div className="stack">
            <p>Upload every image you want to use (logo, photos, product shots) to the media library. Open it in a new tab, then come back.</p>
            <a href={`${dashboardHref}/collections/media`} target="_blank" rel="noreferrer">Open the media library</a>
            <button type="button" disabled={busy} onClick={() => void next({ images: { skipped: false } })}>I have uploaded my images</button>
            <button type="button" disabled={busy} onClick={() => void next({ images: { skipped: true } })}>Skip for now</button>
          </div>
        )}

        {step === 'references' && (
          <div className="stack">
            <label htmlFor="sw-urls">Your old or reference websites (one per line)</label>
            <textarea id="sw-urls" rows={4} value={urls} onChange={(e) => setUrls(e.target.value)} />
            <label htmlFor="sw-liked">No reference site? Name sites or styles you like (comma separated)</label>
            <input id="sw-liked" value={liked} onChange={(e) => setLiked(e.target.value)} />
            <button type="button" disabled={busy} onClick={() => void next({ references: { urls: urls.split('\n'), likedExamples: liked.split(',').map((s) => s.trim()).filter(Boolean) } })}>Save and continue</button>
          </div>
        )}

        {step === 'content' && (
          <div className="stack">
            <p>Give us everything you know about the new site. Paste it here, or download the per-page template, fill it in and paste or upload it to the media library.</p>
            <textarea aria-label="Site information" rows={8} value={notes} onChange={(e) => setNotes(e.target.value)} />
            <button type="button" onClick={download}>Download the page info template</button>
            <button type="button" disabled={busy} onClick={() => void next({ content: { ...state.content, notes } })}>Save and continue</button>
          </div>
        )}

        {step === 'style' && (
          <div className="stack">
            {flow === 'site' && (
              <fieldset>
                <legend>Look and feel</legend>
                <label><input type="radio" name="theme" checked={state.style?.theme === 'same'} onChange={() => setState((s) => ({ ...s, style: { ...s.style, theme: 'same' } }))} /> Keep the same theme as my current site</label>
                <label><input type="radio" name="theme" checked={state.style?.theme === 'new'} onChange={() => setState((s) => ({ ...s, style: { ...s.style, theme: 'new' } }))} /> Go in a new direction</label>
              </fieldset>
            )}
            {flow === 'install' && (
              <p className="doc-muted">Choose a direction. You can fine-tune colours later in Theming.</p>
            )}
            {(flow === 'install' || state.style?.theme === 'new') && (
              <>
                <label htmlFor="sw-pal">Colours (for example: deep green and warm cream)</label>
                <input id="sw-pal" value={state.style?.palette ?? ''} onChange={(e) => setState((s) => ({ ...s, style: { ...s.style, theme: s.style?.theme ?? 'new', palette: e.target.value } }))} />
                <label htmlFor="sw-mood">Mood (for example: calm, bold, playful)</label>
                <input id="sw-mood" value={state.style?.mood ?? ''} onChange={(e) => setState((s) => ({ ...s, style: { ...s.style, theme: s.style?.theme ?? 'new', mood: e.target.value } }))} />
                <p className="doc-muted">Have a style guide? Upload it to the media library and mention its name in the notes on the previous step.</p>
              </>
            )}
            <button type="button" disabled={busy} onClick={() => void next({ style: { ...state.style, theme: state.style?.theme ?? 'new' } })}>Save and continue</button>
          </div>
        )}

        {step === 'generate' && (
          <div className="stack">
            <p>We will propose a rough list of pages (count and titles only). Nothing is built yet.</p>
            <button type="button" disabled={busy} onClick={() => void generate()}>{pages.length ? 'Propose again' : 'Propose my pages'}</button>
            <ul>{pages.map((p) => <li key={p.slug}>{p.parent ? '- ' : ''}{p.title}</li>)}</ul>
            <button type="button" disabled={busy || pages.length === 0} onClick={() => void next({ generate: { pages } })}>Continue to review</button>
          </div>
        )}

        {step === 'review' && (
          <div className="stack">
            <p>Add or delete pages. When you build, the pages are made from everything you gave us.</p>
            <ul>
              {pages.map((p) => (
                <li key={p.slug}>
                  {p.title} <button type="button" aria-label={`Delete ${p.title}`} onClick={() => setPages((l) => l.filter((x) => x.slug !== p.slug && x.parent !== p.slug))}>Delete</button>
                </li>
              ))}
            </ul>
            <input aria-label="New page title" placeholder="New page title" value={newPage} onChange={(e) => setNewPage(e.target.value)} />
            <button type="button" onClick={addPage}>Add page</button>
            <button type="button" disabled={busy || pages.length === 0} onClick={() => void finish()}>Confirm and finish setup</button>
          </div>
        )}

        {msg && <p role="status">{msg}</p>}
        {index > 0 && <button type="button" onClick={() => setIndex((i) => i - 1)}>Back</button>}
      </div>
    </div>
  )
}
