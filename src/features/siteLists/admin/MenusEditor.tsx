'use client'

import React, { useEffect, useMemo, useState } from 'react'

import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

import { Icon, ICON_NAMES } from '@/components/blocks/elements/icons'
import type { Menu, MenuRow } from '../sanitize'
import { flattenMenu, insertRows, moveItem, type FlatItem } from './menuTree'

type PageOption = { id: number; title: string }

/** One row of the tree: sortable, with a handle to drag it (sideways to change level). */
const SortableLi: React.FC<{ id: string; sub: boolean; children: (handle: React.ReactNode) => React.ReactNode }> = ({ id, sub, children }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  const handle = (
    <button type="button" className="menus-editor__handle" aria-label="Drag to move" title="Drag to move. Drag sideways to make it a sub-item." {...attributes} {...listeners}>
      &#x2807;
    </button>
  )
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }} className={`menus-editor__item${sub ? ' menus-editor__item--sub' : ''}`}>
      {children(handle)}
    </li>
  )
}

/** A chip that can be dragged from the "Add menu items" boxes onto the tree. */
const DragChip: React.FC<{ id: string; disabled: boolean; children: React.ReactNode }> = ({ id, disabled, children }) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id, disabled })
  return (
    <div
      ref={setNodeRef}
      className={`menus-editor__chip${disabled ? ' is-disabled' : ''}`}
      style={{ transform: CSS.Translate.toString(transform), opacity: isDragging ? 0.7 : 1 }}
      {...attributes}
      {...listeners}
    >
      <span aria-hidden="true">&#x2807;</span> {children}
    </div>
  )
}

const EndDrop: React.FC<{ empty: boolean }> = ({ empty }) => {
  const { setNodeRef, isOver } = useDroppable({ id: 'end' })
  return (
    <div ref={setNodeRef} className={`menus-editor__end${isOver ? ' is-over' : ''}`}>
      {empty ? 'Drag items here, or use Add to menu' : 'Drop here to add at the end'}
    </div>
  )
}

const blankRow = (patch: Partial<MenuRow> = {}): MenuRow => ({ label: '', linkType: 'custom', customUrl: '', ...patch })

/**
 * Menus screen, laid out like the WordPress menu editor. Pick a menu (or make a new one), add pages (searchable),
 * custom links or anchor links from the left, and shape the tree on the right: open an item to edit its text, link,
 * icon and new-tab setting, and move, indent or remove it. Items go two levels deep. Pick a menu in the Menu element
 * of any page. The main menu is edited under Header settings.
 */
export const MenusEditor: React.FC<{ headerSettingsHref?: string }> = ({ headerSettingsHref }) => {
  const [menus, setMenus] = useState<Menu[] | null>(null)
  const [pages, setPages] = useState<PageOption[]>([])
  const [open, setOpen] = useState(0)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [pageSearch, setPageSearch] = useState('')
  const [picked, setPicked] = useState<Set<number>>(new Set())
  const [custom, setCustom] = useState({ label: '', url: '' })
  const [anchor, setAnchor] = useState({ label: '', id: '', page: '' })
  const [iconSearch, setIconSearch] = useState('')
  const [newName, setNewName] = useState('')

  useEffect(() => {
    void fetch('/api/site-menus', { credentials: 'include' })
      .then((r) => r.json())
      .then((d: { menus?: Menu[] }) => setMenus(d.menus ?? []))
      .catch(() => setMenus([]))
    void fetch('/api/pages?limit=500&depth=0&sort=title', { credentials: 'include' })
      .then((r) => r.json())
      .then((d: { docs?: Array<{ id: number; title?: string }> }) => setPages((d.docs ?? []).map((p) => ({ id: Number(p.id), title: p.title || `Page ${p.id}` }))))
      .catch(() => setPages([]))
  }, [])

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  const shownPages = useMemo(() => {
    const q = pageSearch.trim().toLowerCase()
    return q ? pages.filter((p) => p.title.toLowerCase().includes(q)) : pages
  }, [pages, pageSearch])
  const pageTitle = (id?: number) => pages.find((p) => p.id === id)?.title ?? ''

  if (!menus) return <p role="status">Loading menus...</p>
  const menu = menus[open] as Menu | undefined

  const change = (next: Menu[]) => {
    setMenus(next)
    setState('idle')
  }
  const patchMenu = (patch: Partial<Menu>) => change(menus.map((m, i) => (i === open ? { ...m, ...patch } : m)))
  const items = menu?.items ?? []
  const key = (path: number[]) => path.join('-')
  const toggle = (path: number[]) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(key(path))) next.delete(key(path))
      else next.add(key(path))
      return next
    })

  const patchRow = (path: number[], patch: Partial<MenuRow>) =>
    patchMenu({
      items: items.map((row, i) => {
        if (i !== path[0]) return row
        if (path.length === 1) return { ...row, ...patch }
        return { ...row, children: (row.children ?? []).map((c, j) => (j === path[1] ? { ...c, ...patch } : c)) }
      }),
    })
  const removeRow = (path: number[]) => {
    setExpanded(new Set())
    patchMenu({
      items: items
        .map((row, i) => (i === path[0] && path.length === 2 ? { ...row, children: (row.children ?? []).filter((_, j) => j !== path[1]) } : row))
        .filter((_, i) => !(path.length === 1 && i === path[0])),
    })
  }
  const swap = <T,>(list: T[], i: number, by: -1 | 1): T[] => {
    const j = i + by
    if (j < 0 || j >= list.length) return list
    const copy = list.slice()
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
    return copy
  }
  const moveRow = (path: number[], by: -1 | 1) => {
    setExpanded(new Set())
    if (path.length === 1) patchMenu({ items: swap(items, path[0], by) })
    else patchMenu({ items: items.map((row, i) => (i === path[0] ? { ...row, children: swap(row.children ?? [], path[1], by) } : row)) })
  }
  /** Make a top-level item a sub-item of the one above it (only when it has no sub-items of its own). */
  const indent = (i: number) => {
    const row = items[i]
    if (i === 0 || !row || (row.children ?? []).length > 0) return
    setExpanded(new Set())
    patchMenu({ items: items.filter((_, k) => k !== i).map((r, k) => (k === i - 1 ? { ...r, children: [...(r.children ?? []), row] } : r)) })
  }
  /** Make a sub-item a top-level item, placed right after its parent. */
  const outdent = (i: number, j: number) => {
    const child = items[i]?.children?.[j]
    if (!child) return
    setExpanded(new Set())
    const next: MenuRow[] = []
    items.forEach((row, k) => {
      if (k !== i) return void next.push(row)
      next.push({ ...row, children: (row.children ?? []).filter((_, c) => c !== j) })
      next.push(child)
    })
    patchMenu({ items: next })
  }
  const append = (rows: MenuRow[]) => {
    if (rows.length > 0) patchMenu({ items: [...items, ...rows] })
  }

  const pageRows = (): MenuRow[] => pages.filter((p) => picked.has(p.id)).map((p) => blankRow({ label: p.title, linkType: 'page', page: p.id, customUrl: undefined }))
  const customRows = (): MenuRow[] => (custom.label.trim() ? [blankRow({ label: custom.label.trim(), customUrl: custom.url.trim() })] : [])
  const anchorRows = (): MenuRow[] => {
    const id = anchor.id.trim().replace(/^#/, '')
    if (!anchor.label.trim() || !id) return []
    return [blankRow({ label: anchor.label.trim(), linkType: 'anchor', anchor: id, customUrl: undefined, ...(anchor.page ? { page: Number(anchor.page) } : {}) })]
  }
  const clearForm = (kind: string) => {
    if (kind === 'pages') setPicked(new Set())
    if (kind === 'custom') setCustom({ label: '', url: '' })
    if (kind === 'anchor') setAnchor({ label: '', id: '', page: '' })
  }
  const rowsFor = (kind: string): MenuRow[] => (kind === 'pages' ? pageRows() : kind === 'custom' ? customRows() : kind === 'anchor' ? anchorRows() : [])
  const addPages = () => {
    append(pageRows())
    clearForm('pages')
  }
  const addCustom = () => {
    append(customRows())
    clearForm('custom')
  }
  const addAnchor = () => {
    append(anchorRows())
    clearForm('anchor')
  }

  const flat = flattenMenu(items)
  const onDragEnd = (e: DragEndEvent) => {
    const activeId = String(e.active.id)
    if (!e.over) return
    const overId = String(e.over.id)
    if (activeId.startsWith('new:')) {
      const kind = activeId.slice(4)
      const rows = rowsFor(kind)
      if (rows.length === 0) return
      patchMenu({ items: insertRows(items, rows, overId === 'end' ? null : overId) })
      clearForm(kind)
      return
    }
    if (overId === 'end') return
    setExpanded(new Set())
    patchMenu({ items: moveItem(items, activeId, overId, e.delta.x) })
  }

  const save = async () => {
    setState('saving')
    try {
      const res = await fetch('/api/site-menus', { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ menus }) })
      const data = (await res.json().catch((): null => null)) as { menus?: Menu[] } | null
      if (!res.ok || !data?.menus) throw new Error('save failed')
      setMenus(data.menus)
      setState('saved')
    } catch {
      setState('error')
    }
  }

  const summary = (row: MenuRow): string => {
    if (row.linkType === 'page') return `Page: ${pageTitle(row.page) || 'not chosen'}`
    if (row.linkType === 'anchor') return `Anchor: #${row.anchor ?? ''}${row.page ? ` on ${pageTitle(row.page)}` : ''}`
    return row.customUrl ? `Link: ${row.customUrl}` : 'Link: not set'
  }

  const iconChoices = ICON_NAMES.filter((n) => n.includes(iconSearch.trim().toLowerCase())).slice(0, 60)

  const rowCard = (item: FlatItem) => {
    const row = item.row
    const path = item.id.split('-').map(Number)
    const isOpen = expanded.has(key(path))
    const top = path.length === 1
    const siblings = top ? items.length : (items[path[0]]?.children ?? []).length
    const idx = path[path.length - 1]
    return (
      <SortableLi key={item.id} id={item.id} sub={!top}>
        {(handle) => (
        <div className="menus-editor__card">
          <div className="menus-editor__cardtop">
          {handle}
          <button type="button" className="menus-editor__cardhead" aria-expanded={isOpen} onClick={() => toggle(path)}>
            {row.icon ? <Icon name={row.icon} size={16} /> : null}
            <strong>{row.label || 'Untitled link'}</strong>
            <span className="menus-editor__kind">{summary(row)}</span>
            <span aria-hidden="true">{isOpen ? '\u25B4' : '\u25BE'}</span>
          </button>
          </div>
          {isOpen ? (
            <div className="menus-editor__fields">
              <label>
                Link text
                <input value={row.label} onChange={(e) => patchRow(path, { label: e.target.value })} />
              </label>
              <label>
                Link type
                <select value={row.linkType} onChange={(e) => patchRow(path, { linkType: e.target.value === 'page' ? 'page' : e.target.value === 'anchor' ? 'anchor' : 'custom' })}>
                  <option value="page">A page</option>
                  <option value="anchor">An anchor (jump point)</option>
                  <option value="custom">A web address</option>
                </select>
              </label>
              {row.linkType === 'page' || row.linkType === 'anchor' ? (
                <label>
                  {row.linkType === 'anchor' ? 'On page (optional, blank = same page)' : 'Page'}
                  <select value={row.page ?? ''} onChange={(e) => patchRow(path, { page: Number(e.target.value) || undefined })}>
                    <option value="">{row.linkType === 'anchor' ? 'Same page' : 'Choose a page'}</option>
                    {pages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {row.linkType === 'anchor' ? (
                <label>
                  Anchor id (the id set on a section or an Anchor element, without #)
                  <input value={row.anchor ?? ''} onChange={(e) => patchRow(path, { anchor: e.target.value.replace(/^#/, '') })} />
                </label>
              ) : null}
              {row.linkType === 'custom' ? (
                <label>
                  Web address
                  <input placeholder="/shop or https://example.com" value={row.customUrl ?? ''} onChange={(e) => patchRow(path, { customUrl: e.target.value })} />
                </label>
              ) : null}
              <label className="menus-editor__check">
                <input type="checkbox" checked={row.openInNewTab === true} onChange={(e) => patchRow(path, { openInNewTab: e.target.checked })} /> Open in a new tab
              </label>
              <div className="menus-editor__icons">
                <div className="menus-editor__iconhead">
                  <span>Icon (optional)</span>
                  <input aria-label="Search icons" placeholder="Search icons" value={iconSearch} onChange={(e) => setIconSearch(e.target.value)} />
                  {row.icon ? (
                    <button type="button" onClick={() => patchRow(path, { icon: undefined })}>
                      No icon
                    </button>
                  ) : null}
                </div>
                <div className="menus-editor__icongrid" role="listbox" aria-label="Icons">
                  {iconChoices.map((n) => (
                    <button key={n} type="button" role="option" aria-selected={row.icon === n} title={n} className={row.icon === n ? 'is-active' : ''} onClick={() => patchRow(path, { icon: n })}>
                      <Icon name={n} size={18} />
                    </button>
                  ))}
                </div>
              </div>
              <div className="menus-editor__rowactions">
                <button type="button" onClick={() => moveRow(path, -1)} disabled={idx === 0}>Move up</button>
                <button type="button" onClick={() => moveRow(path, 1)} disabled={idx >= siblings - 1}>Move down</button>
                {top ? (
                  <button type="button" onClick={() => indent(path[0])} disabled={path[0] === 0 || (items[path[0]]?.children ?? []).length > 0}>Make sub-item</button>
                ) : (
                  <button type="button" onClick={() => outdent(path[0], path[1])}>Make top-level</button>
                )}
                <button type="button" className="menus-editor__remove" onClick={() => removeRow(path)}>Remove</button>
              </div>
            </div>
          ) : null}
        </div>
        )}
      </SortableLi>
    )
  }

  const createMenu = () => {
    const name = newName.trim() || `Menu ${menus.length + 1}`
    change([...menus, { id: `menu-${menus.length + 1}`, name, items: [] }])
    setOpen(menus.length)
    setNewName('')
    setExpanded(new Set())
  }

  return (
    <div className="menus-editor">
      <div className="menus-editor__bar">
        <label>
          Select a menu to edit
          <select
            value={menu ? open : ''}
            onChange={(e) => {
              setOpen(Number(e.target.value))
              setExpanded(new Set())
            }}
          >
            {menus.length === 0 ? <option value="">No menus yet</option> : null}
            {menus.map((m, i) => (
              <option key={m.id} value={i}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <span className="menus-editor__or">or</span>
        <label>
          Create a new menu
          <input placeholder="Menu name" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && createMenu()} />
        </label>
        <button type="button" onClick={createMenu}>Create menu</button>
      </div>
      <p className="menus-editor__help">
        Pick a menu in the Menu element of any page.{' '}
        {headerSettingsHref ? (
          <>
            The main menu is edited in <a href={headerSettingsHref}>Header settings</a>.
          </>
        ) : (
          'The main menu is edited in Header settings.'
        )}
      </p>
      {menu ? (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <div className="menus-editor__cols">
          <aside className="menus-editor__add" aria-label="Add menu items">
            <h3>Add menu items</h3>
            <details open>
              <summary>Pages</summary>
              <input aria-label="Search pages" placeholder="Search pages" value={pageSearch} onChange={(e) => setPageSearch(e.target.value)} />
              <div className="menus-editor__pagelist">
                {shownPages.length === 0 ? <p>No pages found.</p> : null}
                {shownPages.map((p) => (
                  <label key={p.id} className="menus-editor__check">
                    <input
                      type="checkbox"
                      checked={picked.has(p.id)}
                      onChange={(e) =>
                        setPicked((prev) => {
                          const next = new Set(prev)
                          if (e.target.checked) next.add(p.id)
                          else next.delete(p.id)
                          return next
                        })
                      }
                    />{' '}
                    {p.title}
                  </label>
                ))}
              </div>
              <button type="button" className="btn btn--style-primary menus-editor__addbtn" disabled={picked.size === 0} onClick={addPages}>Add to menu{picked.size > 0 ? ` (${picked.size})` : ''}</button>
              <DragChip id="new:pages" disabled={picked.size === 0}>Drag {picked.size || 'ticked'} page{picked.size === 1 ? '' : 's'} to the menu</DragChip>
            </details>
            <details>
              <summary>Custom link</summary>
              <input aria-label="Link text" placeholder="Link text" value={custom.label} onChange={(e) => setCustom({ ...custom, label: e.target.value })} />
              <input aria-label="Web address" placeholder="/shop or https://example.com" value={custom.url} onChange={(e) => setCustom({ ...custom, url: e.target.value })} />
              <button type="button" className="btn btn--style-primary menus-editor__addbtn" disabled={!custom.label.trim()} onClick={addCustom}>Add to menu</button>
              <DragChip id="new:custom" disabled={!custom.label.trim()}>Drag link to the menu</DragChip>
            </details>
            <details>
              <summary>Anchor link</summary>
              <input aria-label="Link text" placeholder="Link text" value={anchor.label} onChange={(e) => setAnchor({ ...anchor, label: e.target.value })} />
              <input aria-label="Anchor id" placeholder="Anchor id, for example pricing" value={anchor.id} onChange={(e) => setAnchor({ ...anchor, id: e.target.value })} />
              <select aria-label="On page" value={anchor.page} onChange={(e) => setAnchor({ ...anchor, page: e.target.value })}>
                <option value="">Same page</option>
                {pages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn--style-primary menus-editor__addbtn" disabled={!anchor.label.trim() || !anchor.id.trim()} onClick={addAnchor}>Add to menu</button>
              <DragChip id="new:anchor" disabled={!anchor.label.trim() || !anchor.id.trim()}>Drag anchor to the menu</DragChip>
            </details>
          </aside>
          <section className="menus-editor__structure" aria-label="Menu structure">
            <label className="menus-editor__name">
              Menu name
              <input value={menu.name} onChange={(e) => patchMenu({ name: e.target.value })} />
            </label>
            <h3>Menu structure</h3>
            <SortableContext items={flat.map((f) => f.id)} strategy={verticalListSortingStrategy}>
              <ul className="menus-editor__list">{flat.map((f) => rowCard(f))}</ul>
            </SortableContext>
            <EndDrop empty={items.length === 0} />
            <div className="menus-editor__actions">
              <button type="button" className="btn btn--style-primary" disabled={state === 'saving'} onClick={() => void save()}>
                {state === 'saving' ? 'Saving...' : 'Save menu'}
              </button>
              <span role="status">{state === 'saved' ? 'Saved.' : state === 'error' ? 'Could not save. Only administrators can change menus.' : ''}</span>
              <button
                type="button"
                className="menus-editor__remove"
                onClick={() => {
                  change(menus.filter((_, i) => i !== open))
                  setOpen(0)
                  setExpanded(new Set())
                }}
              >
                Delete this menu
              </button>
            </div>
          </section>
        </div>
        </DndContext>
      ) : (
        <>
          <p>No menus yet. Type a name above and choose Create menu.</p>
          <div className="menus-editor__actions">
            <button type="button" className="btn btn--style-primary" disabled={state === 'saving'} onClick={() => void save()}>Save menu</button>
            <span role="status">{state === 'saved' ? 'Saved.' : ''}</span>
          </div>
        </>
      )}
    </div>
  )
}
