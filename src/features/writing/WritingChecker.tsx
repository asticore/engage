'use client'

/**
 * The writing checker on every admin text box: underlines in place, a suggestion card, accept, dismiss,
 * accept all, a score, dictionaries and AI actions. One instance, mounted by the admin layout.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { AI_ACTIONS, MAX_ACTION_TEXT, type AiAction } from './aiActions'
import { applyAll, report, styleIssues, type Issue, type IssueKind } from './checks'
import { addWords, harperIssues } from './engine'
import { Extras } from './Extras'
import { cleanGoals, DEFAULT_GOALS, goalIssues, GOALS, type Goals } from './goals'
import { boxesFor, checkable, frameOffset, replaceRange, selectionOf, textOf, type Box, type Field } from './field'
import type { Snippet } from './snippets'
import './writing.css'

const OFF_KEY = 'eg-writing-off'
const GOALS_KEY = 'eg-writing-goals'
const MAX_CHECK = 20_000
const LABEL: Record<IssueKind, string> = { spelling: 'Spelling', grammar: 'Grammar', clarity: 'Clarity', style: 'Style' }

const keyOf = (text: string, issue: Issue): string => `${issue.kind}:${text.slice(issue.start, issue.end)}:${issue.message}`

export function WritingChecker() {
  const [field, setField] = useState<Field | null>(null)
  const [off, setOff] = useState(true)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<number | null>(null)
  const [text, setText] = useState('')
  const [found, setFound] = useState<Issue[]>([])
  const [boxes, setBoxes] = useState<Box[]>([])
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set())
  const [words, setWords] = useState<Set<string>>(() => new Set())
  const [canAddForSite, setCanAddForSite] = useState(false)
  const [ai, setAi] = useState<{ busy?: boolean; result?: string; error?: string; start?: number; end?: number; from?: string }>({})
  const [goals, setGoals] = useState<Goals>(DEFAULT_GOALS)
  const [snippets, setSnippets] = useState<Snippet[]>([])
  const caret = useRef<{ start: number; end: number } | null>(null)
  const loaded = useRef(false)
  const badge = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setOff(localStorage.getItem(OFF_KEY) === '1')
    try {
      setGoals(cleanGoals(JSON.parse(localStorage.getItem(GOALS_KEY) ?? '{}')))
    } catch {
      // A broken stored value means the defaults.
    }
    const onFocus = (e: FocusEvent) => {
      const target = e.target
      if ((target as Element | null)?.closest?.('.eg-writing')) return
      const next = checkable(target) ? target : null
      setField((prev) => {
        if (prev !== next) {
          setOpen(false)
          setActive(null)
          setFound([])
          setText('')
          setAi({})
        }
        return next
      })
    }
    // Also the documents of same-origin iframes, such as the builder canvas.
    const watched = new Set<Document>()
    const watch = (doc: Document | null | undefined) => {
      if (!doc || watched.has(doc)) return
      watched.add(doc)
      doc.addEventListener('focusin', onFocus)
    }
    const onLoad = (e: Event) => {
      const el = e.target as HTMLIFrameElement
      if (el.tagName === 'IFRAME') watch(el.contentDocument)
    }
    watch(document)
    document.addEventListener('load', onLoad, true)
    document.querySelectorAll('iframe').forEach((frame) => watch(frame.contentDocument))
    return () => {
      document.removeEventListener('load', onLoad, true)
      watched.forEach((doc) => doc.removeEventListener('focusin', onFocus))
    }
  }, [])

  useEffect(() => {
    if (!field || off || loaded.current) return
    loaded.current = true
    void fetch('/api/admin-writing', { cache: 'no-store' })
      .then((r): Promise<unknown> => (r.ok ? r.json() : Promise.resolve(null)))
      .then(async (raw) => {
        const data = raw as { site?: string[]; mine?: string[]; canAddForSite?: boolean; snippets?: Snippet[] } | null
        if (!data) return
        const all = [...(data.site ?? []), ...(data.mine ?? [])]
        setWords(new Set(all.map((w) => w.toLowerCase())))
        setCanAddForSite(Boolean(data.canAddForSite))
        setSnippets(data.snippets ?? [])
        await addWords(all)
      })
      .catch(() => {})
  }, [field, off])

  // Check a moment after typing stops.
  useEffect(() => {
    if (!field || off) return
    let timer = 0
    let latest = 0
    const run = async () => {
      const value = textOf(field).slice(0, MAX_CHECK)
      const turn = ++latest
      setText(value)
      const local = styleIssues(value)
      setFound(local)
      const deep = await harperIssues(value)
      if (turn !== latest || !deep.length) return
      // Harper wins where both point at the same words.
      setFound([...deep, ...local.filter((a) => !deep.some((b) => a.start < b.end && b.start < a.end))].sort((a, b) => a.start - b.start))
    }
    const later = () => {
      setBoxes([])
      setActive(null)
      window.clearTimeout(timer)
      timer = window.setTimeout(function check() {
        void run()
      }, 500)
    }
    void run()
    field.addEventListener('input', later)
    return () => {
      latest += 1
      window.clearTimeout(timer)
      field.removeEventListener('input', later)
    }
  }, [field, off])

  const issues = useMemo(
    () => [...found, ...goalIssues(text, goals)].sort((a, b) => a.start - b.start).filter((i) => !dismissed.has(keyOf(text, i)) && !(i.kind === 'spelling' && words.has(text.slice(i.start, i.end).toLowerCase()))),
    [found, dismissed, words, text, goals],
  )
  const stats = useMemo(() => report(text, issues), [text, issues])

  const place = useCallback(() => {
    if (!field?.isConnected) return setBoxes([])
    setBoxes(off ? [] : boxesFor(field, issues))
    const own = field.getBoundingClientRect()
    const at = frameOffset(field)
    const frame = { right: at.left + own.right * at.scale, bottom: at.top + own.bottom * at.scale }
    if (badge.current) {
      badge.current.style.left = `${Math.max(8, Math.min(frame.right - 40, window.innerWidth - 48))}px`
      badge.current.style.top = `${Math.max(8, Math.min(frame.bottom - 28, window.innerHeight - 32))}px`
    }
  }, [field, issues, off])

  useEffect(() => {
    place()
    let frame = 0
    const soon = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(place)
    }
    window.addEventListener('scroll', soon, true)
    window.addEventListener('resize', soon)
    const inner = field?.ownerDocument === document ? null : field?.ownerDocument
    inner?.addEventListener('scroll', soon, true)
    return () => {
      inner?.removeEventListener('scroll', soon, true)
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', soon, true)
      window.removeEventListener('resize', soon)
    }
  }, [place, field])

  // A click on an underlined word opens its card. The underlines themselves never catch the pointer.
  useEffect(() => {
    if (!field) return
    const onClick = (e: Event) => {
      const { clientX: x, clientY: y } = e as MouseEvent
      const hit = boxes.find((b) => x >= b.left && x <= b.left + b.width && y >= b.top && y <= b.top + b.height)
      if (!hit) return
      setActive(hit.index)
      setOpen(true)
    }
    field.addEventListener('click', onClick)
    return () => field.removeEventListener('click', onClick)
  }, [field, boxes])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setOpen(false)
    }
    const docs = new Set([document, field?.ownerDocument ?? document])
    docs.forEach((doc) => doc.addEventListener('keydown', onKey, true))
    return () => docs.forEach((doc) => doc.removeEventListener('keydown', onKey, true))
  }, [open, field])

  if (!field) return null

  const turn = (value: boolean) => {
    localStorage.setItem(OFF_KEY, value ? '1' : '0')
    setOff(value)
    setOpen(false)
  }
  const accept = (issue: Issue, fix: string) => replaceRange(field, issue.start, issue.end, fix)
  const acceptAll = () => {
    // From the end, so earlier positions stay right. Overlaps keep the first one.
    let limit = Infinity
    for (const issue of issues.filter((i) => i.fixes.length).reverse()) {
      if (issue.end > limit) continue
      replaceRange(field, issue.start, issue.end, issue.fixes[0]!)
      limit = issue.start
    }
  }
  const dismiss = (issue: Issue) => {
    setDismissed((prev) => new Set(prev).add(keyOf(text, issue)))
    setActive(null)
  }
  const learn = async (issue: Issue, scope: 'site' | 'mine') => {
    const word = text.slice(issue.start, issue.end)
    setWords((prev) => new Set(prev).add(word.toLowerCase()))
    setActive(null)
    await addWords([word])
    await fetch('/api/admin-writing', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ word, scope }) }).catch(() => {})
  }
  const runAi = async (action: AiAction) => {
    const range = selectionOf(field) ?? { start: 0, end: textOf(field).length }
    const from = textOf(field).slice(range.start, range.end)
    setAi({ busy: true })
    try {
      const response = await fetch('/api/admin-writing', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, text: from, goals }) })
      const data = (await response.json().catch((): null => null)) as { text?: string; error?: string } | null
      if (response.ok && data?.text) setAi({ result: data.text, from, ...range })
      else setAi({ error: data?.error || 'It could not be done. Try again.' })
    } catch {
      setAi({ error: 'It could not be done. Check your connection and try again.' })
    }
  }
  const useResult = () => {
    if (!ai.result || ai.start === undefined || ai.end === undefined) return
    if (textOf(field).slice(ai.start, ai.end) !== ai.from) return setAi({ error: 'The text changed. Run it again.' })
    replaceRange(field, ai.start, ai.end, ai.result)
    setAi({})
  }

  const setGoal = (key: keyof Goals, value: string) => {
    const next = { ...goals, [key]: value }
    localStorage.setItem(GOALS_KEY, JSON.stringify(next))
    setGoals(next)
  }
  // Read the cursor before focus can move into the panel's own boxes.
  const insert = (value: string) => {
    const at = caret.current ?? { start: textOf(field).length, end: textOf(field).length }
    replaceRange(field, at.start, at.end, value)
    caret.current = { start: at.start + value.length, end: at.start + value.length }
  }
  const saveSnippet = async (name: string, body: string) => {
    const response = await fetch('/api/admin-writing', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ snippet: name, body }) }).catch((): null => null)
    const data = (await response?.json().catch((): null => null)) as { snippets?: Snippet[] } | null | undefined
    if (data?.snippets) setSnippets(data.snippets)
  }
  const selectedText = () => {
    const at = caret.current
    return at ? textOf(field).slice(at.start, at.end) : ''
  }

  const shown = active !== null && issues[active] ? [issues[active]!] : issues
  const fixable = issues.filter((i) => i.fixes.length).length

  return (
    // Buttons must not take focus, or the field loses its selection.
    <div
      className="eg-writing"
      onMouseDown={(e) => {
        const typing = (e.target as Element).closest('input, select, textarea')
        if (field.ownerDocument.activeElement === field) caret.current = selectionOf(field, true)
        if (!typing) e.preventDefault()
      }}
    >
      {boxes.map((b, n) => <span key={n} aria-hidden="true" className={`eg-writing__line eg-writing__line--${issues[b.index]?.kind}`} style={{ left: b.left, top: b.top + b.height - 2, width: b.width }} />)}
      <button
        ref={badge}
        type="button"
        className={`eg-writing__badge${off || !issues.length ? ' eg-writing__badge--clear' : ''}`}
        aria-expanded={open}
        aria-label={off ? 'Writing checker, off' : `Writing checker: ${issues.length} suggestions`}
        onClick={() => {
          setActive(null)
          setOpen((v) => !v)
          place()
        }}
      >
        {off ? '✎' : issues.length || '✓'}
      </button>
      {open && (
        <div ref={panel} className="eg-writing__panel" role="dialog" aria-label="Writing checker">
          <div className="eg-writing__head">
            <strong>{off ? 'Writing checker is off' : `Score ${stats.score}`}</strong>
            <button type="button" className="btn" onClick={() => turn(!off)}>{off ? 'Turn on' : 'Turn off'}</button>
            <button type="button" className="btn" aria-label="Close" onClick={() => setOpen(false)}>×</button>
          </div>
          {!off && (
            <>
              <p className="eg-writing__stats">
                {stats.words} words · Reading ease {stats.readability ?? 'n/a'} · Tone {stats.tone} · AI habits {stats.aiLevel}% (a guide only)
              </p>
              {active !== null && <button type="button" className="btn" onClick={() => setActive(null)}>Show all {issues.length}</button>}
              {active === null && fixable > 1 && <button type="button" className="btn" onClick={acceptAll}>Accept all {fixable}</button>}
              <ul className="eg-writing__list">
                {shown.map((issue) => (
                  <li key={`${issue.start}:${issue.end}:${issue.message}`}>
                    <span className={`eg-writing__kind eg-writing__kind--${issue.kind}`}>{LABEL[issue.kind]}</span> {issue.message}
                    <q>{text.slice(issue.start, Math.min(issue.end, issue.start + 80)).trim()}</q>
                    <div className="eg-writing__row">
                      {issue.fixes.map((fix) => (
                        <button type="button" className="btn btn--primary" key={fix} onClick={() => accept(issue, fix)}>{fix.trim() || (fix ? 'Fix space' : 'Remove')}</button>
                      ))}
                      <button type="button" className="btn" onClick={() => dismiss(issue)}>Dismiss</button>
                      {issue.kind === 'spelling' && <button type="button" className="btn" onClick={() => void learn(issue, 'mine')}>Add to my words</button>}
                      {issue.kind === 'spelling' && canAddForSite && <button type="button" className="btn" onClick={() => void learn(issue, 'site')}>Add for site</button>}
                    </div>
                  </li>
                ))}
                {!issues.length && <li>No suggestions.</li>}
              </ul>
              <details>
                <summary>Goals</summary>
                <div className="eg-writing__row">
                  {(Object.keys(GOALS) as (keyof Goals)[]).map((key) => (
                    <label key={key}>
                      {key[0]!.toUpperCase() + key.slice(1)}{' '}
                      <select value={goals[key]} onChange={(e) => setGoal(key, e.target.value)}>
                        {GOALS[key].map((option) => <option key={option}>{option}</option>)}
                      </select>
                    </label>
                  ))}
                </div>
              </details>
              <Extras snippets={snippets} selected={selectedText} insert={insert} save={saveSnippet} />
              <details>
                <summary>AI help (selected text, or all of it)</summary>
                <div className="eg-writing__row">
                  {(Object.keys(AI_ACTIONS) as AiAction[]).map((action) => (
                    <button type="button" className="btn" key={action} disabled={ai.busy || !text.trim() || text.length > MAX_ACTION_TEXT} onClick={() => void runAi(action)}>{AI_ACTIONS[action].label}</button>
                  ))}
                </div>
                {ai.busy && <p role="status">Working…</p>}
                {ai.error && <p role="alert">{ai.error}</p>}
                {ai.result && (
                  <>
                    <p className="eg-writing__result">{ai.result}</p>
                    <div className="eg-writing__row">
                      <button type="button" className="btn btn--primary" onClick={useResult}>Use this</button>
                      <button type="button" className="btn" onClick={() => setAi({})}>Discard</button>
                    </div>
                  </>
                )}
              </details>
            </>
          )}
        </div>
      )}
    </div>
  )
}
