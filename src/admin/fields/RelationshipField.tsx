'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { FieldLabel, useField } from '@/engine/ui'
import { resolveLabel } from '@/admin/ui/FieldLabel'
import type { Field } from '@/engine'
import { fieldLabel, fieldRequired } from './shared'
import { MediaUploader } from '@/views/media/MediaUploader'

type ScalarFieldRendererProps = {
  field: Field
  path: string
  readOnly?: boolean
}

type RelDoc = { id: number | string; [key: string]: unknown }

const LABEL_FIELD_CANDIDATES = ['title', 'name', 'filename', 'email', 'slug', 'label']

function labelFor(doc: RelDoc): string {
  for (const key of LABEL_FIELD_CANDIDATES) {
    const v = doc[key]
    if (typeof v === 'string' && v) return v
  }
  return `#${doc.id}`
}

function relationTo(field: Field): string | undefined {
  const r = (field as { relationTo?: unknown }).relationTo
  return typeof r === 'string' ? r : undefined
}

/**
 * Real search-select picker for `relationship`/`upload` fields (Stage 11
 * Phase 3) - replaces the by-ID text-input stopgap. This app's own field-type
 * inventory confirms every relationship/upload field here uses a single
 * (non-polymorphic) `relationTo`, so this component only ever handles that
 * shape - a the reference engine polymorphic `relationTo: string[]` field (none
 * exist in this app today) would need a collection-picker dropdown added on
 * top of this, not supported here.
 *
 * SEARCH IS CLIENT-SIDE, not a server `where` query - deliberately. An
 * earlier version of this component searched via
 * `GET /api/<relationTo>?where[or][<i>][<field>][contains]=<q>` over a fixed
 * candidate field list (title/name/filename/email/slug/label), matching
 * `sanitizeFieldsForClient`'s convention of not threading target-collection
 * admin config (`useAsTitle`) into the client bundle. That 500'd for any
 * collection missing ALL of those columns (`users` has none of them) -
 * `src/cms/db/where.ts`'s `buildWhere` deliberately THROWS on an unmapped
 * field key rather than silently matching nothing (see its own doc comment),
 * and the fetch here swallows a non-2xx into an empty result, so the search
 * box just silently never found anything on affected collections. Found live
 * via `/admin/content/posts/create`'s `author` (relationTo: 'users')
 * field. Fixed by fetching one unfiltered page (`limit=100&depth=0`) per
 * collection and filtering client-side by `labelFor()`/id substring match -
 * no `where` clause is ever sent, so this can't hit that throw for any
 * collection shape. Traded off: only the first 100 docs of a collection are
 * searchable at all; a real fix would need each target collection's actual
 * `useAsTitle` field threaded through (not done - same tier as the rest of
 * Phase 3's rough-but-functional stopgaps).
 */
function useRelationOptions(collection: string | undefined): { all: RelDoc[]; loading: boolean } {
  const [all, setAll] = useState<RelDoc[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!collection) return
    let cancelled = false
    const handle = setTimeout(() => {
      setLoading(true)
      fetch(`/api/${collection}?limit=100&depth=0`, { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : { docs: [] as RelDoc[] }))
        .then((body: { docs?: RelDoc[] }) => {
          if (!cancelled) setAll(Array.isArray(body.docs) ? body.docs : [])
        })
        .catch(() => {
          if (!cancelled) setAll([])
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }, 0)
    return () => {
      cancelled = true
      clearTimeout(handle)
    }
  }, [collection])

  return { all, loading }
}

function filterOptions(all: RelDoc[], query: string): RelDoc[] {
  const q = query.trim().toLowerCase()
  const matches = q ? all.filter((doc) => labelFor(doc).toLowerCase().includes(q) || String(doc.id).toLowerCase().includes(q)) : all
  return matches.slice(0, 20)
}

function thumbFor(doc: RelDoc | undefined): string | undefined {
  if (!doc) return undefined
  const sizes = doc.sizes as { thumbnail?: { url?: unknown } } | undefined
  const url = sizes?.thumbnail?.url ?? doc.thumbnailURL ?? doc.url
  const mime = typeof doc.mimeType === 'string' ? doc.mimeType : ''
  return typeof url === 'string' && url && (!mime || mime.startsWith('image/')) ? url : undefined
}

const CloseIcon = () => (
  <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
)

/** One chosen item: thumbnail (media), its name, and a remove button. */
function ChosenItem({ doc, id, readOnly, onRemove }: { doc: RelDoc | undefined; id: number | string; readOnly?: boolean; onRemove: () => void }) {
  const name = doc ? labelFor(doc) : `#${id}`
  const thumb = thumbFor(doc)
  return (
    <span className="field-relationship-chip">
      {thumb ? <img src={thumb} alt="" width={28} height={28} loading="lazy" /> : null}
      <span className="field-relationship-chip__name">{name}</span>
      {!readOnly && (
        <button type="button" aria-label={`Remove ${name}`} onClick={onRemove}>
          <CloseIcon />
        </button>
      )}
    </span>
  )
}

/** Search box whose result list opens while the box has focus or text, so the screen is not filled with a list nobody asked for. */
function RelationSearch({ inputId, collection, all, loading, isChosen, onPick }: { inputId: string; collection?: string; all: RelDoc[]; loading: boolean; isChosen: (id: RelDoc['id']) => boolean; onPick: (doc: RelDoc) => void }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const options = useMemo(() => filterOptions(all, query), [all, query])
  const listId = `${inputId}-results`
  return (
    <div className="field-relationship-search" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false) }}>
      <input
        id={inputId}
        className="field-type text"
        placeholder={`Search ${collection ?? 'documents'}...`}
        type="search"
        autoComplete="off"
        aria-controls={listId}
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
        onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}
      />
      {open ? (
        <div id={listId} className="field-relationship-options" role="group" aria-label={`Matching ${collection ?? 'documents'}`}>
          {loading && <div className="field-relationship-options__note">Loading...</div>}
          {!loading && options.length === 0 && <div className="field-relationship-options__note">No matches.</div>}
          {!loading &&
            options.map((doc) => {
              const thumb = thumbFor(doc)
              return (
                <button
                  key={String(doc.id)}
                  type="button"
                  disabled={isChosen(doc.id)}
                  onClick={() => {
                    onPick(doc)
                    setQuery('')
                    setOpen(false)
                  }}
                >
                  {thumb ? <img src={thumb} alt="" width={28} height={28} loading="lazy" /> : null}
                  <span>{labelFor(doc)}</span>
                </button>
              )
            })}
          {!loading && all.length >= 100 && !query ? <div className="field-relationship-options__note">Showing the first 100. Type to narrow the list.</div> : null}
        </div>
      ) : null}
    </div>
  )
}

/** Single-value picker (`hasMany` false/absent): the chosen item (name and thumbnail) with a remove button, an upload button for media, and a search box. */
function SingleRelationPicker({ field, path, readOnly }: ScalarFieldRendererProps) {
  const { value, setValue } = useField<number | string | undefined>({ path })
  const collection = relationTo(field)
  const { all, loading } = useRelationOptions(collection)
  const hasValue = value !== undefined && value !== null && value !== ''
  const chosen = hasValue ? all.find((doc) => String(doc.id) === String(value)) : undefined

  return (
    <div className="field-type relationship">
      <FieldLabel htmlFor={`field-${path}`} label={fieldLabel(field)} name={field.name} path={path} required={fieldRequired(field)} />
      {hasValue && (
        <div className="field-relationship-chips">
          <ChosenItem doc={chosen} id={value as number | string} readOnly={readOnly} onRemove={() => setValue(undefined)} />
        </div>
      )}
      {!readOnly && collection === 'media' && (
        <MediaUploader scope="inline" multiple={false} label="Upload a file" fieldName={resolveLabel(fieldLabel(field)) ?? field.name} onUploaded={(docs) => setValue(docs[0]?.id)} />
      )}
      {!readOnly && (
        <RelationSearch inputId={`field-${path}`} collection={collection} all={all} loading={loading} isChosen={(id) => String(id) === String(value)} onPick={(doc) => setValue(doc.id)} />
      )}
    </div>
  )
}

/** Multi-value picker (`hasMany` true): chosen items as removable chips; picking a search result ADDS to the array (no duplicates). */
function MultiRelationPicker({ field, path, readOnly }: ScalarFieldRendererProps) {
  const { value, setValue } = useField<Array<number | string>>({ path })
  const collection = relationTo(field)
  const { all, loading } = useRelationOptions(collection)
  const selected = Array.isArray(value) ? value : []

  return (
    <div className="field-type relationship">
      <FieldLabel htmlFor={`field-${path}`} label={fieldLabel(field)} name={field.name} path={path} required={fieldRequired(field)} />
      {selected.length > 0 && (
        <div className="field-relationship-chips">
          {selected.map((id) => (
            <ChosenItem key={String(id)} doc={all.find((doc) => String(doc.id) === String(id))} id={id} readOnly={readOnly} onRemove={() => setValue(selected.filter((v) => v !== id))} />
          ))}
        </div>
      )}
      {!readOnly && collection === 'media' && (
        <MediaUploader scope="inline" label="Upload files" fieldName={resolveLabel(fieldLabel(field)) ?? field.name} onUploaded={(docs) => setValue([...selected, ...docs.map((d) => d.id).filter((id) => !selected.includes(id))])} />
      )}
      {!readOnly && (
        <RelationSearch inputId={`field-${path}`} collection={collection} all={all} loading={loading} isChosen={(id) => selected.includes(id)} onPick={(doc) => { if (!selected.includes(doc.id)) setValue([...selected, doc.id]) }} />
      )}
    </div>
  )
}

export const RelationshipFieldRenderer: React.FC<ScalarFieldRendererProps> = (props) => {
  const hasMany = Boolean((props.field as { hasMany?: boolean }).hasMany)
  return hasMany ? <MultiRelationPicker {...props} /> : <SingleRelationPicker {...props} />
}
