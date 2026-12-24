// Email designer, Brand look: a colour follows the theme until one is picked, and can go back.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ThemeColorField } from '@/admin/views/email-designer/fieldControls'

afterEach(cleanup)

describe('ThemeColorField', () => {
  it('shows the theme colour while blank and offers no way back', () => {
    const onChange = vi.fn()
    render(<ThemeColorField label="Text colour" value="" theme="#112233" onChange={onChange} />)
    expect((screen.getByLabelText('Text colour') as HTMLInputElement).value).toBe('#112233')
    expect((screen.getByLabelText('Text colour, colour code') as HTMLInputElement).value).toBe('')
    expect(screen.queryByRole('button')).toBeNull()
    fireEvent.change(screen.getByLabelText('Text colour'), { target: { value: '#445566' } })
    expect(onChange).toHaveBeenCalledWith('#445566')
  })

  it('goes back to the theme colour from an override', () => {
    const onChange = vi.fn()
    render(<ThemeColorField label="Text colour" value="#445566" theme="#112233" onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Text colour: use the theme colour' }))
    expect(onChange).toHaveBeenCalledWith('')
  })
})
