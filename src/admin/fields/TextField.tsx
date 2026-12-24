'use client'

import React from 'react'
import { FieldLabel, TextInput, useField } from '@/engine/ui'
import type { Field } from '@/engine'
import { draftKindForPath } from '@/features/ai/writing/fieldPrompt'

import { FormDraftButton } from './DraftWithAi'
import { fieldLabel, fieldRequired } from './shared'

type ScalarFieldRendererProps = {
  field: Field
  path: string
  readOnly?: boolean
}

export const TextFieldRenderer: React.FC<ScalarFieldRendererProps> = ({ field, path, readOnly }) => {
  const { setValue, value } = useField<string>({ path })
  const kind = draftKindForPath(path)

  return (
    <div className="field-type text">
      <FieldLabel htmlFor={`field-${path}`} label={fieldLabel(field)} name={field.name} path={path} required={fieldRequired(field)} />
      <TextInput
        path={path}
        value={value || ''}
        readOnly={readOnly}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
          setValue(e.target.value)
        }}
      />
      {kind && !value && !readOnly && <FormDraftButton kind={kind} onDraft={setValue} />}
    </div>
  )
}
