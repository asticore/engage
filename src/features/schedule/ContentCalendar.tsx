'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { DndContext, KeyboardSensor, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { AdminLink } from '@/admin/adminRoute/AdminLink'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { collectionRoute } from '@/admin/adminPaths'
import {
  CALENDAR_COLLECTIONS,
  filterItems,
  groupByDay,
  isDraggable,
  monthGrid,
  shiftMonth,
  zonedParts,
  type CalendarItem,
  type CalendarKind,
} from './calendarCore'
import './content-calendar.css'

type Props = {
  /** Collections the calendar shows. One for a list's Calendar tab, several for the All content screen. */
  collections?: string[]
  /** Show the type filter (the All content screen). */
  showTypeFilter?: boolean
}

const KINDS: CalendarKind[] = ['published', 'scheduled', 'unpublish', 'release']
const monthKey = (y: number, m: number): string => `${y}-${String(m).padStart(2, '0')}`

function Chip({ item, label, draggable }: { item: CalendarItem; label: string; draggable: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: item.key, disabled: !draggable })
  const time = new Date(item.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  const body = (
    <>
      <span className="cc-chip__time">{time}</span> <span className="cc-chip__title">{item.title}</span>
      {item.held ? <span aria-hidden="true"> 🔒</span> : null}
    </>
  )
  const cls = `cc-chip cc-chip--${item.kind} cc-chip--${item.collection}${isDragging ? ' cc-chip--drag' : ''}`
  const title = `${label}: ${item.title}`
  return (
    <div ref={setNodeRef} className={cls} title={title} {...(draggable ? { ...attributes, ...listeners } : {})}>
      {item.collection === 'releases' ? (
        <span>{body}</span>
      ) : (
        <AdminLink path={`${collectionRoute(item.collection)}/${item.docId}`} className="cc-chip__link" draggable={false}>
          {body}
        </AdminLink>
      )}
    </div>
  )
}

function Day({ dayKey, children, inMonth, today, num }: { dayKey: string; children: React.ReactNode; inMonth: boolean; today: boolean; num: number }) {
  const { setNodeRef, isOver } = useDroppable({ id: dayKey })
  return (
    <div ref={setNodeRef} role="gridcell" aria-label={dayKey} className={`cc-day${inMonth ? '' : ' cc-day--out'}${today ? ' cc-day--today' : ''}${isOver ? ' cc-day--over' : ''}`}>
      <span className="cc-day__num">{num}</span>
      {children}
    </div>
  )
}

export function ContentCalendar({ collections, showTypeFilter = false }: Props) {
  const t = useAdminT()
  const cols = useMemo(() => (collections?.length ? collections : [...CALENDAR_COLLECTIONS]), [collections])
  const [ym, setYm] = useState<{ year: number; month: number } | null>(null)
  const [timeZone, setTimeZone] = useState('UTC')
  const [items, setItems] = useState<CalendarItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<'month' | 'agenda'>('month')
  const [kinds, setKinds] = useState<CalendarKind[]>([])
  const [types, setTypes] = useState<string[]>([])
  const [category, setCategory] = useState('')

  // Agenda is the default on a phone.
  useEffect(() => {
    try {
      if (window.matchMedia('(max-width: 700px)').matches) setMode('agenda')
    } catch {
      /* keep month */
    }
  }, [])

  const load = useCallback(
    async (target: { year: number; month: number } | null) => {
      setLoading(true)
      setError(null)
      try {
        const qs = new URLSearchParams({ collections: cols.join(',') })
        if (target) qs.set('month', monthKey(target.year, target.month))
        const res = await fetch(`/api/admin-calendar?${qs.toString()}`)
        if (!res.ok) throw new Error('load')
        const data = (await res.json()) as { timeZone: string; month: string; items: CalendarItem[] }
        setTimeZone(data.timeZone)
        setItems(data.items)
        const [y, m] = data.month.split('-').map(Number)
        setYm({ year: y, month: m })
      } catch {
        setError(t('cal.error'))
      } finally {
        setLoading(false)
      }
    },
    [cols, t],
  )

  useEffect(() => {
    void load(null)
  }, [load])

  const go = (delta: number) => {
    if (ym) void load(shiftMonth(ym.year, ym.month, delta))
  }
  const today = (): void => void load(null)

  const categories = useMemo(() => [...new Set(items.flatMap((i) => i.categories ?? []))].sort(), [items])
  const shown = useMemo(() => filterItems(items, { statuses: kinds, types, category: category || null }), [items, kinds, types, category])
  const byDay = useMemo(() => groupByDay(shown, timeZone), [shown, timeZone])
  const kindLabel = (k: CalendarKind): string => t(`cal.kind.${k}` as 'cal.kind.published')
  const todayKey = useMemo(() => {
    const p = zonedParts(new Date().toISOString(), timeZone)
    return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`
  }, [timeZone])

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor))
  const onDragEnd = async (event: DragEndEvent) => {
    const day = event.over?.id
    const item = items.find((i) => i.key === event.active.id)
    if (!item || typeof day !== 'string' || !isDraggable(item)) return
    setError(null)
    try {
      const res = await fetch('/api/admin-calendar', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ collection: item.collection, id: item.docId, kind: item.kind, day }),
      })
      const data = (await res.json().catch((): { error?: string } => ({}))) as { error?: string }
      if (!res.ok) throw new Error(data.error ?? t('cal.moveError'))
      if (ym) await load(ym)
    } catch (e) {
      setError(e instanceof Error ? e.message : t('cal.moveError'))
    }
  }

  const toggle = <T extends string>(list: T[], set: (v: T[]) => void, v: T) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
  const monthTitle = ym ? new Date(Date.UTC(ym.year, ym.month - 1, 1)).toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' }) : ''
  const weekdays = Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2026, 0, 5 + i)).toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' }))
  const agendaDays = [...byDay.keys()].sort()

  return (
    <section className="cc" aria-label={t('cal.title')}>
      <div className="cc-bar">
        <div className="cc-nav">
          <button type="button" className="cc-btn" onClick={() => go(-1)} aria-label={t('cal.prev')} disabled={!ym}>‹</button>
          <button type="button" className="cc-btn" onClick={today}>{t('cal.today')}</button>
          <button type="button" className="cc-btn" onClick={() => go(1)} aria-label={t('cal.next')} disabled={!ym}>›</button>
          <h2 className="cc-title" aria-live="polite">{monthTitle}</h2>
        </div>
        <div className="cc-modes" role="group" aria-label={t('cal.title')}>
          {(['month', 'agenda'] as const).map((m) => (
            <button key={m} type="button" className={`cc-btn${mode === m ? ' cc-btn--on' : ''}`} aria-pressed={mode === m} onClick={() => setMode(m)}>
              {t(m === 'month' ? 'cal.month' : 'cal.agenda')}
            </button>
          ))}
        </div>
      </div>

      <div className="cc-filters">
        <fieldset className="cc-fs">
          <legend>{t('cal.status')}</legend>
          {KINDS.map((k) => (
            <label key={k} className="cc-check">
              <input type="checkbox" checked={kinds.includes(k)} onChange={() => toggle(kinds, setKinds, k)} /> {kindLabel(k)}
            </label>
          ))}
        </fieldset>
        {showTypeFilter ? (
          <fieldset className="cc-fs">
            <legend>{t('cal.type')}</legend>
            {cols.map((c) => (
              <label key={c} className="cc-check">
                <input type="checkbox" checked={types.includes(c)} onChange={() => toggle(types, setTypes, c)} /> <span className={`cc-dot cc-dot--${c}`} aria-hidden="true" /> {c}
              </label>
            ))}
          </fieldset>
        ) : null}
        {categories.length > 0 ? (
          <label className="cc-fs">
            {t('cal.category')}{' '}
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">{t('cal.all')}</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      <p className="cc-hint">{t('cal.dragHint')} {t('cal.timeZone', { zone: timeZone })}</p>
      {error ? <p className="cc-error" role="alert">{error}</p> : null}
      {loading ? <p className="cc-hint" role="status">{t('cal.loading')}</p> : null}

      <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragEnd={(e) => void onDragEnd(e)}>
        {mode === 'month' && ym ? (
          <div role="grid" aria-label={monthTitle} className="cc-grid">
            <div role="row" className="cc-row cc-row--head">
              {weekdays.map((w) => (
                <div key={w} role="columnheader" className="cc-head">{w}</div>
              ))}
            </div>
            {monthGrid(ym.year, ym.month).map((week) => (
              <div role="row" className="cc-row" key={week[0].key}>
                {week.map((cell) => (
                  <Day key={cell.key} dayKey={cell.key} num={cell.day} inMonth={cell.inMonth} today={cell.key === todayKey}>
                    {(byDay.get(cell.key) ?? []).map((item) => (
                      <Chip key={item.key} item={item} label={kindLabel(item.kind)} draggable={isDraggable(item)} />
                    ))}
                  </Day>
                ))}
              </div>
            ))}
          </div>
        ) : null}
        {mode === 'agenda' ? (
          <div className="cc-agenda">
            {agendaDays.length === 0 && !loading ? <p className="cc-empty">{t('cal.empty')}</p> : null}
            {agendaDays.map((d) => (
              <div key={d} className="cc-agenda__day">
                <h3>{new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}</h3>
                {(byDay.get(d) ?? []).map((item) => (
                  <div key={item.key} className="cc-agenda__item">
                    <Chip item={item} label={kindLabel(item.kind)} draggable={false} />
                    <span className="cc-agenda__meta">{kindLabel(item.kind)}{item.collection === 'releases' ? ` · ${t('cal.releaseItems', { count: item.count ?? 0 })}` : ` · ${item.collection}`}{item.held ? ` · ${t('cal.held')}` : ''}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : null}
      </DndContext>
      {mode === 'month' && !loading && shown.length === 0 ? <p className="cc-empty">{t('cal.empty')}</p> : null}
    </section>
  )
}
