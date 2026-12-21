'use client'

import React, { useEffect, useState } from 'react'

import type { Menu, MenuRow } from '../sanitize'

type PageOption = { id: number; title: string }

const blankRow = (): MenuRow => ({ label: '', linkType: 'page' })

/**
 * Named menus: make menu lists (a footer menu, a sidebar menu) and pick one in the Menu element of any page.
 * Two levels: a link can have sub-links that open under it. Saved together; the main menu stays in Header settings.
 */
export const MenusEditor: React.FC = () => {
  const [menus, setMenus] = useState<Menu[] | null>(null)
  const [pages, setPages] = useState<PageOption[]>([])
  const [open, setOpen] = useState(0)
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')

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

  if (!menus) return <p role="status">Loading menus...</p>
  const menu = menus[open] as Menu | undefined

  const change = (next: Menu[]) => {
    setMenus(next)
    setState('idle')
  }
  const patchMenu = (patch: Partial<Menu>) => change(menus.map((m, i) => (i === open ? { ...m, ...patch } : m)))
  const patchRow = (path: number[], patch: Partial<MenuRow>) => {
    const items = (menu?.items ?? []).map((row, i) => {
      if (i !== path[0]) return row
      if (path.length === 1) return { ...row, ...patch }
      return { ...row, children: (row.children ?? []).map((c, j) => (j === path[1] ? { ...c, ...patch } : c)) }
    })
    patchMenu({ items })
  }
  const removeRow = (path: number[]) => {
    const items = (menu?.items ?? [])
      .map((row, i) => (i === path[0] && path.length === 2 ? { ...row, children: (row.children ?? []).filter((_, j) => j !== path[1]) } : row))
      .filter((_, i) => !(path.length === 1 && i === path[0]))
    patchMenu({ items })
  }
  const moveRow = (path: number[], by: -1 | 1) => {
    const swap = <T,>(list: T[], i: number): T[] => {
      const j = i + by
      if (j < 0 || j >= list.length) return list
      const copy = list.slice()
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
      return copy
    }
    if (path.length === 1) patchMenu({ items: swap(menu?.items ?? [], path[0]) })
    else patchMenu({ items: (menu?.items ?? []).map((row, i) => (i === path[0] ? { ...row, children: swap(row.children ?? [], path[1]) } : row)) })
  }
  const addRow = (parent?: number) => {
    if (parent === undefined) patchMenu({ items: [...(menu?.items ?? []), blankRow()] })
    else patchMenu({ items: (menu?.items ?? []).map((row, i) => (i === parent ? { ...row, children: [...(row.children ?? []), blankRow()] } : row)) })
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

  const rowEditor = (row: MenuRow, path: number[]) => (
    <li key={path.join('-')} className="menus-editor__row" style={{ marginLeft: path.length === 2 ? 28 : 0 }}>
      <input aria-label="Link text" placeholder="Link text" value={row.label} onChange={(e) => patchRow(path, { label: e.target.value })} />
      <select aria-label="Link to" value={row.linkType} onChange={(e) => patchRow(path, { linkType: e.target.value === 'page' ? 'page' : 'custom' })}>
        <option value="page">A page</option>
        <option value="custom">A web address</option>
      </select>
      {row.linkType === 'page' ? (
        <select aria-label="Page" value={row.page ?? ''} onChange={(e) => patchRow(path, { page: Number(e.target.value) || undefined })}>
          <option value="">Choose a page</option>
          {pages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      ) : (
        <input aria-label="Web address" placeholder="/shop or https://example.com" value={row.customUrl ?? ''} onChange={(e) => patchRow(path, { customUrl: e.target.value })} />
      )}
      <label className="menus-editor__check">
        <input type="checkbox" checked={row.openInNewTab === true} onChange={(e) => patchRow(path, { openInNewTab: e.target.checked })} /> New tab
      </label>
      <button type="button" aria-label="Move up" onClick={() => moveRow(path, -1)}>&uarr;</button>
      <button type="button" aria-label="Move down" onClick={() => moveRow(path, 1)}>&darr;</button>
      {path.length === 1 ? <button type="button" onClick={() => addRow(path[0])}>Add sub-link</button> : null}
      <button type="button" aria-label="Remove link" onClick={() => removeRow(path)}>Remove</button>
    </li>
  )

  return (
    <div className="menus-editor">
      <p className="menus-editor__help">Make menu lists here, then pick one in the Menu element on any page. The main menu stays under Header.</p>
      <div className="menus-editor__tabs" role="tablist" aria-label="Menus">
        {menus.map((m, i) => (
          <button key={m.id} type="button" role="tab" aria-selected={i === open} className={i === open ? 'is-active' : ''} onClick={() => setOpen(i)}>
            {m.name}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            change([...menus, { id: `menu-${menus.length + 1}`, name: `Menu ${menus.length + 1}`, items: [blankRow()] }])
            setOpen(menus.length)
          }}
        >
          + New menu
        </button>
      </div>
      {menu ? (
        <div className="menus-editor__body">
          <label className="menus-editor__name">
            Menu name
            <input value={menu.name} onChange={(e) => patchMenu({ name: e.target.value })} />
          </label>
          <ul className="menus-editor__list">
            {menu.items.flatMap((row, i) => [rowEditor(row, [i]), ...(row.children ?? []).map((c, j) => rowEditor(c, [i, j]))])}
          </ul>
          <div className="menus-editor__actions">
            <button type="button" onClick={() => addRow()}>Add link</button>
            <button
              type="button"
              onClick={() => {
                change(menus.filter((_, i) => i !== open))
                setOpen(0)
              }}
            >
              Delete this menu
            </button>
          </div>
        </div>
      ) : (
        <p>No menus yet. Choose New menu.</p>
      )}
      <div className="menus-editor__save">
        <button type="button" className="btn btn--style-primary" disabled={state === 'saving'} onClick={() => void save()}>
          {state === 'saving' ? 'Saving...' : 'Save menus'}
        </button>
        <span role="status">{state === 'saved' ? 'Saved.' : state === 'error' ? 'Could not save. Only administrators can change menus.' : ''}</span>
      </div>
    </div>
  )
}
