'use client'

import { useEffect, useState } from 'react'

import { SetupQuestionnaire } from '@/admin/views/setup/SetupQuestionnaire'
import type { FeatureFlags } from '@/features/registry'
import type { SetupAnswers } from '@/features/setup/questionnaire'
import type { PlannedPage, WizardState, WizardStep } from '@/features/setup/wizard'

type Props = {
  scope: string
  steps: WizardStep[]
  initialState: WizardState
  userId: number | string
  email: string
  dashboardHref: string
  currentFlags: Partial<FeatureFlags>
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

/** Opens GitHub's new fine-grained token page with the name and Contents read and write already chosen. */
const GITHUB_TOKEN_LINK = 'https://github.com/settings/personal-access-tokens/new?name=engage-updates&description=Engage+one-click+updates&contents=write'

/** Sends files to the media library one by one (folder "setup"). Returns how many went in and the first refusal, if any. */
async function uploadFiles(files: FileList | null, folder = 'setup'): Promise<{ sent: number; error: string }> {
  let sent = 0
  let error = ''
  for (const file of Array.from(files ?? [])) {
    const form = new FormData()
    form.set('file', file)
    form.set('folder', folder)
    const r = await fetch('/api/admin-media-upload', { method: 'POST', credentials: 'include', body: form })
    if (r.ok) sent += 1
    else if (!error) error = ((await r.json().catch(() => ({}))) as { error?: string }).error ?? `${file.name}: HTTP ${r.status}`
  }
  return { sent, error }
}

const TEMPLATE_DOC = (pages: string[]) =>
  pages.map((p) => `# ${p}\nPurpose of this page:\nKey messages:\nText:\nImages to use:\nCalls to action:\n`).join('\n')

async function post(url: string, body: unknown): Promise<{ ok: boolean; [k: string]: unknown }> {
  const r = await fetch(url, { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  return (await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }))) as { ok: boolean }
}

export function SetupWizardClient({ scope, steps, initialState, userId, email: startEmail, dashboardHref, currentFlags }: Props) {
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
  const [askingCompany, setAskingCompany] = useState(false)
  const [examples, setExamples] = useState<{ key: string; title: string; previewUrl: string }[]>([])
  const [likedPicked, setLikedPicked] = useState<string[]>([])
  const [cfLink, setCfLink] = useState('')
  const [cfZones, setCfZones] = useState<{ id: string; name: string; account: string }[]>([])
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
  useEffect(() => {
    if (step !== 'connections') return
    fetch('/api/admin-setup-cloudflare', { credentials: 'include' }).then((r) => r.json()).then((j: { tokenLink?: string }) => setCfLink(j.tokenLink ?? '')).catch((): void => undefined)
  }, [step])

  useEffect(() => {
    if (step !== 'references') return
    fetch('/api/template-libraries', { credentials: 'include' })
      .then((r) => r.json())
      .then((j: { ok?: boolean; items?: { key: string; kind: string; title: string; previewUrl: string }[] }) => setExamples(j.ok ? (j.items ?? []).filter((i) => i.kind === 'page').slice(0, 24) : []))
      .catch((): void => undefined)
  }, [step])

  /** Cloudflare: paste one token (made from the pre-filled link), then pick the website from the list. */
  const listCf = async () => {
    setBusy(true)
    const r = await post('/api/admin-setup-cloudflare', { action: 'zones', token: cfToken })
    setBusy(false)
    if (!r.ok) return setMsg((r.error as string) || 'Could not check the token.')
    const zones = r.zones as { id: string; name: string; account: string }[]
    setCfZones(zones)
    setCfZone(zones[0]?.id ?? '')
    setMsg('Pick your website below.')
  }
  const saveCf = async () => {
    setBusy(true)
    const r = await post('/api/admin-setup-cloudflare', { action: 'save', token: cfToken, zoneId: cfZone })
    setBusy(false)
    if (!r.ok) return setMsg((r.error as string) || 'Could not save Cloudflare.')
    setCfToken('')
    setCfZones([])
    await save({ connections: { ...state.connections, cloudflare: true } })
    setMsg('Cloudflare connected.')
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

  const upload = async (files: FileList | null, apply: (sent: number) => Partial<WizardState>) => {
    if (!files || files.length === 0) return
    setBusy(true)
    setMsg('')
    const { sent, error } = await uploadFiles(files)
    setBusy(false)
    if (sent > 0) await save(apply(sent))
    setMsg(error ? `${sent} uploaded. ${error}` : `${sent} uploaded to the media library (folder "setup").`)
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
    const built = await post('/api/admin-setup-build', { scope })
    if (!built.ok) return setMsg((built.error as string) || 'Could not build the pages.')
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
            <p>Connect an AI provider, Cloudflare and GitHub. All three are needed before you can continue. For Cloudflare and GitHub, follow the link and the steps under each.</p>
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
            <strong>Cloudflare (needed)</strong>
            <p className="doc-muted">Engage needs a Cloudflare token to clear the cache for you. Do this once. {state.connections?.cloudflare ? 'Connected.' : ''}</p>
            <ol className="stack doc-muted" style={{ paddingLeft: 18 }}>
              <li>{cfLink ? <a href={cfLink} target="_blank" rel="noopener noreferrer">Open Cloudflare to create the token</a> : 'Open Cloudflare, My Profile, API Tokens, Create Token.'} The permissions are filled in for you; if they are not, add Zone, Cache Purge, Edit and Zone, Zone, Read.</li>
              <li>Under Zone Resources choose your website (or All zones), then Continue to summary and Create Token.</li>
              <li>Copy the token once and paste it below. Never share it in chat or email.</li>
              <li>Press the check button, then pick your website from the list.</li>
            </ol>
            <input aria-label="Cloudflare API token" type="password" autoComplete="off" placeholder="Paste the token" value={cfToken} onChange={(e) => setCfToken(e.target.value)} />
            {cfZones.length === 0 ? (
              <button type="button" disabled={busy || !cfToken} onClick={() => void listCf()}>Check token and list my websites</button>
            ) : (
              <>
                <label htmlFor="sw-cf-zone">Website</label>
                <select id="sw-cf-zone" value={cfZone} onChange={(e) => setCfZone(e.target.value)}>
                  {cfZones.map((z) => (
                    <option key={z.id} value={z.id}>{z.name}{z.account ? ` (${z.account})` : ''}</option>
                  ))}
                </select>
                <button type="button" disabled={busy || !cfZone} onClick={() => void saveCf()}>Connect this website</button>
              </>
            )}
            <hr />
            <strong>GitHub (needed, for one-click updates)</strong>
            <p className="doc-muted">Engage needs a GitHub token for your install repository so it can update itself. Do this once. {state.connections?.github ? 'Connected.' : ''}</p>
            <ol className="stack doc-muted" style={{ paddingLeft: 18 }}>
              <li><a href={GITHUB_TOKEN_LINK} target="_blank" rel="noopener noreferrer">Open GitHub to create the token</a>. The name and Contents permission are filled in for you.</li>
              <li>Resource owner: the account that owns your install repository.</li>
              <li>Repository access: Only select repositories, then choose only your install repository.</li>
              <li>Check that Contents is Read and write, then Generate token. Copy it once and paste it below.</li>
              <li>Type the repository as owner/name (for example acme/my-site).</li>
            </ol>
            <input aria-label="GitHub repository" placeholder="owner/repository" value={ghRepo} onChange={(e) => setGhRepo(e.target.value)} />
            <input aria-label="GitHub token" type="password" autoComplete="off" placeholder="Fine-grained token" value={ghToken} onChange={(e) => setGhToken(e.target.value)} />
            <button type="button" disabled={busy || !ghRepo || !ghToken} onClick={() => void saveGh()}>Connect GitHub</button>
            <hr />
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
            <p className="doc-muted">{company.questionnaireDone ? 'Feature questions answered: the matching sections are switched on.' : 'Optional but recommended: answer the feature questions so the right sections (shop, events, blog, forms, languages) are switched on, and pick a starter page.'}</p>
            <button type="button" disabled={busy} onClick={() => setAskingCompany(true)}>{company.questionnaireDone ? 'Answer the feature questions again' : 'Answer the feature questions'}</button>
            {askingCompany ? (
              <SetupQuestionnaire
                currentFlags={currentFlags}
                onClose={() => setAskingCompany(false)}
                onDone={(answers: SetupAnswers) => {
                  setState((s) => ({ ...s, company: { ...s.company, questionnaireDone: 'yes', features: JSON.stringify(answers).slice(0, 2000) } }))
                }}
              />
            ) : null}
            <button type="button" disabled={busy} onClick={() => void next({ company: state.company ?? {} })}>Save and continue</button>
          </div>
        )}

        {step === 'images' && (
          <div className="stack">
            <p>Upload every image you want to use (logo, photos, product shots). They go into the media library, in a folder called setup.</p>
            <label htmlFor="sw-images">Choose images</label>
            <input id="sw-images" type="file" accept="image/*" multiple disabled={busy} onChange={(e) => void upload(e.target.files, (n) => ({ images: { uploaded: (state.images?.uploaded ?? 0) + n, skipped: false } }))} />
            <p className="doc-muted">Uploaded so far: {state.images?.uploaded ?? 0}</p>
            <button type="button" disabled={busy} onClick={() => void next({ images: { ...state.images, skipped: false } })}>Continue</button>
            <button type="button" disabled={busy} onClick={() => void next({ images: { skipped: true } })}>Skip for now</button>
          </div>
        )}

        {step === 'references' && (
          <div className="stack">
            <label htmlFor="sw-urls">Your old or reference websites (one per line)</label>
            <textarea id="sw-urls" rows={4} value={urls} onChange={(e) => setUrls(e.target.value)} />
            <label htmlFor="sw-liked">No reference site? Name sites or styles you like (comma separated)</label>
            <input id="sw-liked" value={liked} onChange={(e) => setLiked(e.target.value)} />
            {examples.length > 0 ? (
              <fieldset>
                <legend>Or tick example pages you like from our template libraries</legend>
                {examples.map((ex) => (
                  <label key={ex.key} className="cluster">
                    <input type="checkbox" checked={likedPicked.includes(ex.title)} onChange={() => setLikedPicked((l) => (l.includes(ex.title) ? l.filter((t) => t !== ex.title) : [...l, ex.title]))} />
                    <span>{ex.title}</span>
                    {ex.previewUrl ? <a href={ex.previewUrl} target="_blank" rel="noopener noreferrer">Preview</a> : null}
                  </label>
                ))}
              </fieldset>
            ) : null}
            <button type="button" disabled={busy} onClick={() => void next({ references: { urls: urls.split('\n'), likedExamples: [...new Set([...liked.split(',').map((s) => s.trim()).filter(Boolean), ...likedPicked])] } })}>Save and continue</button>
          </div>
        )}

        {step === 'content' && (
          <div className="stack">
            <p>Give us everything you know about the new site. Paste it here, or download the per-page template, fill it in and paste or upload it to the media library.</p>
            <textarea aria-label="Site information" rows={8} value={notes} onChange={(e) => setNotes(e.target.value)} />
            <button type="button" onClick={download}>Download the page info template</button>
            <label htmlFor="sw-docs">Upload your filled-in template or other documents (PDF, Word, text)</label>
            <input id="sw-docs" type="file" accept=".pdf,.doc,.docx,.txt,.rtf,.csv" multiple disabled={busy} onChange={(e) => void upload(e.target.files, (n) => ({ content: { ...state.content, notes, uploads: (state.content?.uploads ?? 0) + n } }))} />
            <p className="doc-muted">Documents uploaded: {state.content?.uploads ?? 0}</p>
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
                <label htmlFor="sw-guide">Have a style guide? Upload it (PDF, Word, text or a picture)</label>
                <input id="sw-guide" type="file" accept=".pdf,.doc,.docx,.txt,.rtf,image/*" disabled={busy} onChange={(e) => void upload(e.target.files, () => ({ style: { ...state.style, theme: state.style?.theme ?? 'new', guideUploaded: true } }))} />
                {state.style?.guideUploaded ? <p className="doc-muted">Style guide uploaded.</p> : null}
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
