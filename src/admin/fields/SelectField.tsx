'use client'

import React, { useId, useMemo, useState } from 'react'
import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import { FieldLabel, useField } from '@/engine/ui'
import type { Field } from '@/engine'
import { fieldLabel, fieldRequired } from './shared'

type ScalarFieldRendererProps = {
  field: Field
  path: string
  readOnly?: boolean
}

type Option = { label: string; value: string }

const REGION_NAMES: Record<string, string> = { America: 'Americas', Pacific: 'Pacific', Australia: 'Australia', Asia: 'Asia', Africa: 'Africa', Europe: 'Europe', Atlantic: 'Atlantic', Indian: 'Indian Ocean', Antarctica: 'Antarctica' }

/**
 * A long time zone list reads easier in region groups (Modern Web Guidance: group long option lists).
 * Returns the groups in first-seen order when every value is an IANA zone (`Region/City`) or `UTC`, else null.
 */
export function timeZoneGroups(options: Option[]): Array<{ label: string; options: Option[] }> | null {
  if (options.length < 12) return null
  if (!options.every((opt) => opt.value === 'UTC' || /^[A-Z][A-Za-z]+\/[A-Za-z_]+/.test(opt.value))) return null
  const groups = new Map<string, Option[]>()
  for (const opt of options) {
    const region = opt.value === 'UTC' ? 'Other' : (REGION_NAMES[opt.value.split('/')[0] ?? ''] ?? 'Other')
    groups.set(region, [...(groups.get(region) ?? []), opt])
  }
  return [...groups].map(([label, list]) => ({ label, options: list }))
}

const SingleSelect: React.FC<{ field: Field; path: string; readOnly?: boolean; options: Option[] }> = ({ field, path, readOnly, options }) => {
  const { setValue, value } = useField<string>({ path })
  const placeholder = (field as { admin?: { placeholder?: string } }).admin?.placeholder || 'Select'
  const groups = timeZoneGroups(options)

  return (
    <div className="field-type select">
      <FieldLabel htmlFor={`field-${path}`} label={fieldLabel(field)} name={field.name} path={path} required={fieldRequired(field)} />
      <select
        id={`field-${path}`}
        name={path}
        disabled={readOnly}
        value={value || ''}
        onChange={(e) => setValue(e.target.value)}
      >
        <option value="">{placeholder}</option>
        {groups
          ? groups.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </optgroup>
            ))
          : options.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
      </select>
    </div>
  )
}

/** Long multi-pick lists (languages) become a filterable checkbox list: Ctrl-click in a 130-row native list is hard to use and hides what is chosen. */
export const LONG_MULTI_LIST = 12

const MultiSelect: React.FC<{ field: Field; path: string; readOnly?: boolean; options: Option[] }> = ({ field, path, readOnly, options }) => {
  const { setValue, value } = useField<string[]>({ path })
  const t = useAdminT()
  const listId = useId()
  const [query, setQuery] = useState('')
  const chosen = useMemo(() => (Array.isArray(value) ? value : []), [value])
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? options.filter((opt) => opt.label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q)) : options
  }, [options, query])

  if (options.length <= LONG_MULTI_LIST) {
    return (
      <div className="field-type select">
        <FieldLabel htmlFor={`field-${path}`} label={fieldLabel(field)} name={field.name} path={path} required={fieldRequired(field)} />
        <select
          id={`field-${path}`}
          name={path}
          multiple
          disabled={readOnly}
          value={chosen}
          onChange={(e) => {
            setValue(Array.from(e.target.selectedOptions).map((o) => o.value))
          }}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>
    )
  }

  const toggle = (val: string, on: boolean) => setValue(on ? [...chosen.filter((v) => v !== val), val] : chosen.filter((v) => v !== val))
  const labelOf = (val: string) => options.find((opt) => opt.value === val)?.label ?? val

  return (
    <div className="field-type select field-multi-pick">
      <FieldLabel htmlFor={`field-${path}`} label={fieldLabel(field)} name={field.name} path={path} required={fieldRequired(field)} />
      <div className="field-multi-pick__chosen" aria-live="polite">
        {chosen.length === 0 ? (
          <span className="field-multi-pick__empty">{t('select.noneSelected')}</span>
        ) : (
          chosen.map((val) => (
            <span key={val} className="field-multi-pick__chip">
              {labelOf(val)}
              {!readOnly && (
                <button type="button" aria-label={`${t('common.remove')}: ${labelOf(val)}`} onClick={() => toggle(val, false)}>
                  <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
                </button>
              )}
            </span>
          ))
        )}
      </div>
      <input
        id={`field-${path}`}
        type="search"
        className="field-multi-pick__search"
        placeholder={t('select.filterOptions')}
        aria-controls={listId}
        disabled={readOnly}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div id={listId} className="field-multi-pick__list" role="group" aria-label={t('select.selectedCount', { count: String(chosen.length) })}>
        {shown.length === 0 ? <p className="field-multi-pick__empty">{t('list.noResults')}</p> : null}
        {shown.map((opt) => (
          <label key={opt.value} className="field-multi-pick__row">
            <input type="checkbox" name={path} value={opt.value} disabled={readOnly} checked={chosen.includes(opt.value)} onChange={(e) => toggle(opt.value, e.target.checked)} />
            <span>{opt.label}</span>
          </label>
        ))}
      </div>
    </div>
  )
}

export const SelectFieldRenderer: React.FC<ScalarFieldRendererProps> = ({ field, path, readOnly }) => {
  const rawOptions = (field as { options?: Array<Option | string> }).options ?? []
  const options: Option[] = rawOptions.map((opt) => (typeof opt === 'string' ? { label: opt, value: opt } : opt))
  const hasMany = Boolean((field as { hasMany?: boolean }).hasMany)

  if (hasMany) {
    return <MultiSelect field={field} path={path} readOnly={readOnly} options={options} />
  }

  return <SingleSelect field={field} path={path} readOnly={readOnly} options={options} />
}
