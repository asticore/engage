'use client'

import React, { createContext, useContext } from 'react'

import { useAdminT } from '@/admin/i18n/AdminUiProvider'
import type { ConditionOperator, FormFieldOption } from '@/features/forms/types'
import type { UiStringKey } from '@/features/uiStrings'

/** The other fields in the form being edited, so a logic rule can point at one. Empty outside the form builder. */
type FormFieldChoice = { name: string; label: string }
export const FormEditorContext = createContext<{ fields: FormFieldChoice[] }>({ fields: [] })

const OPERATORS: { value: ConditionOperator; labelKey: UiStringKey; needsValue: boolean }[] = [
  { value: 'equals', labelKey: 've.fsp.is', needsValue: true },
  { value: 'notEquals', labelKey: 've.x.formInputs.isNot', needsValue: true },
  { value: 'contains', labelKey: 'list.op.contains', needsValue: true },
  { value: 'notContains', labelKey: 've.x.formInputs.doesNotContain', needsValue: true },
  { value: 'greaterThan', labelKey: 've.x.formInputs.isGreaterThan', needsValue: true },
  { value: 'lessThan', labelKey: 've.x.formInputs.isLessThan', needsValue: true },
  { value: 'isEmpty', labelKey: 've.x.formInputs.isEmpty', needsValue: false },
  { value: 'isNotEmpty', labelKey: 've.x.formInputs.isNotEmpty', needsValue: false },
]

type Rule = { field?: string; operator?: ConditionOperator; value?: string }
type Logic = { enabled?: boolean; action?: 'show' | 'hide'; match?: 'all' | 'any'; rules?: Rule[] }

/** The rule builder behind "Conditional logic": show or hide a field depending on other answers. */
export const FormLogicInput: React.FC<{ value: unknown; onChange: (next: unknown) => void }> = ({ value, onChange }) => {
  const t = useAdminT()
  const { fields } = useContext(FormEditorContext)
  const logic: Logic = value && typeof value === 'object' ? (value as Logic) : {}
  const rules = Array.isArray(logic.rules) ? logic.rules : []
  const set = (patch: Partial<Logic>) => onChange({ ...logic, ...patch })
  const setRule = (index: number, patch: Rule) => set({ rules: rules.map((rule, i) => (i === index ? { ...rule, ...patch } : rule)) })

  return (
    <div className="ve-field ve-field--full">
      <label className="ve-field--checkbox">
        <input type="checkbox" checked={Boolean(logic.enabled)} onChange={(event) => set({ enabled: event.target.checked, rules: rules.length ? rules : [{ operator: 'equals' }] })} />
        <span>{t('ve.lit.fs_conditional_logic')}</span>
      </label>
      {logic.enabled && (
        <div className="ve-section-fields">
          <div className="ve-col-row">
            <select aria-label={t('ve.lit.fs_show_or_hide')} value={logic.action === 'hide' ? 'hide' : 'show'} onChange={(event) => set({ action: event.target.value as 'show' | 'hide' })}>
              <option value="show">{t('ve.lit.fs_show_this_field')}</option>
              <option value="hide">{t('ve.lit.fs_hide_this_field')}</option>
            </select>
            <span>{t('ve.lit.fs_if')}</span>
            <select aria-label={t('ve.lit.fs_match_all_any')} value={logic.match === 'any' ? 'any' : 'all'} onChange={(event) => set({ match: event.target.value as 'all' | 'any' })}>
              <option value="all">{t('ve.lit.fs_all_lc')}</option>
              <option value="any">{t('ve.lit.fs_any_lc')}</option>
            </select>
            <span>{t('ve.lit.fs_of_these_match')}</span>
          </div>
          {rules.map((rule, index) => {
            const operator = OPERATORS.find((entry) => entry.value === (rule.operator || 'equals')) || OPERATORS[0]
            return (
              <div className="ve-col-row" key={index}>
                <select aria-label={t('al.field')} value={rule.field || ''} onChange={(event) => setRule(index, { field: event.target.value })}>
                  <option value="">{t('ve.lit.fs_choose_a_field')}</option>
                  {fields.map((field) => (
                    <option key={field.name} value={field.name}>
                      {field.label || field.name}
                    </option>
                  ))}
                </select>
                <select aria-label={t('al.condition')} value={operator.value} onChange={(event) => setRule(index, { operator: event.target.value as ConditionOperator })}>
                  {OPERATORS.map((entry) => (
                    <option key={entry.value} value={entry.value}>
                      {t(entry.labelKey)}
                    </option>
                  ))}
                </select>
                {operator.needsValue && <input type="text" aria-label={t('ve.form.value')} value={rule.value || ''} onChange={(event) => setRule(index, { value: event.target.value })} />}
                <button type="button" className="ve-icon-btn" aria-label={t('al.removeRule')} onClick={() => set({ rules: rules.filter((_, i) => i !== index) })}>
                  &#10005;
                </button>
              </div>
            )
          })}
          <button type="button" className="ve-btn ve-btn--ghost" onClick={() => set({ rules: [...rules, { operator: 'equals' }] })} disabled={rules.length >= 10}>
            {t('ve.lit.fs_add_rule')}
          </button>
        </div>
      )}
    </div>
  )
}

/** An editable list of choices: label, stored value and (on a purchasable form) a price. */
export const FormOptionsInput: React.FC<{ label: string; value: unknown; onChange: (next: unknown) => void }> = ({ label, value, onChange }) => {
  const t = useAdminT()
  const options: FormFieldOption[] = Array.isArray(value) ? (value as FormFieldOption[]) : []
  const setOption = (index: number, patch: FormFieldOption) => onChange(options.map((option, i) => (i === index ? { ...option, ...patch } : option)))

  return (
    <div className="ve-field ve-field--full">
      <span>{label}</span>
      {options.map((option, index) => (
        <div className="ve-col-row" key={index}>
          <input
            type="text"
            aria-label={t('ve.lit.fs_choice_n_label', { n: index + 1 })}
            placeholder={t('ve.lit.fs_label')}
            value={option.label || ''}
            onChange={(event) => {
              const text = event.target.value
              // The stored value follows the label until the author edits it on purpose.
              const followsLabel = !option.value || option.value === option.label
              setOption(index, { label: text, ...(followsLabel ? { value: text } : {}) })
            }}
          />
          <input type="text" aria-label={t('ve.lit.fs_choice_n_value', { n: index + 1 })} placeholder={t('ve.form.value')} value={option.value || ''} onChange={(event) => setOption(index, { value: event.target.value })} />
          <input
            type="number"
            aria-label={t('ve.lit.fs_choice_n_price', { n: index + 1 })}
            placeholder={t('label.field.price')}
            value={typeof option.price === 'number' ? option.price : ''}
            onChange={(event) => setOption(index, { price: event.target.value === '' ? undefined : Number(event.target.value) })}
          />
          <button type="button" className="ve-icon-btn" aria-label={t('ve.lit.fs_remove_choice_n', { n: index + 1 })} onClick={() => onChange(options.filter((_, i) => i !== index))}>
            &#10005;
          </button>
        </div>
      ))}
      <button type="button" className="ve-btn ve-btn--ghost" onClick={() => onChange([...options, { label: `Option ${options.length + 1}`, value: `Option ${options.length + 1}` }])} disabled={options.length >= 100}>
        {t('ve.lit.fs_add_choice')}
      </button>
    </div>
  )
}
