import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ role: { slug: 'super_admin' } }),
}))

import { BotSessionFilters, EMPTY_FILTERS } from './BotSessionFilters'

describe('BotSessionFilters (admin / super_admin)', () => {
  it('shows brand and "Calificadas sin asignar" toggle for admin role', () => {
    render(
      <BotSessionFilters value={EMPTY_FILTERS} onChange={() => undefined} onClear={() => undefined} />,
    )
    expect(screen.getByText('Brand')).toBeInTheDocument()
    expect(screen.getByText(/Calificadas sin asignar/i)).toBeInTheDocument()
    expect(screen.getByTestId('unassigned-toggle')).toBeInTheDocument()
  })

  it('emits onChange with new brand selection', () => {
    const onChange = vi.fn()
    render(
      <BotSessionFilters
        value={EMPTY_FILTERS}
        onChange={onChange}
        onClear={() => undefined}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'tis' }))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0]?.[0]).toMatchObject({ brand: ['tis'] })
  })

  it('emits onClear when "Limpiar filtros" is clicked', () => {
    const onClear = vi.fn()
    render(
      <BotSessionFilters
        value={{ ...EMPTY_FILTERS, brand: ['tis'] }}
        onChange={() => undefined}
        onClear={onClear}
      />,
    )
    fireEvent.click(screen.getByText('Limpiar filtros'))
    expect(onClear).toHaveBeenCalledTimes(1)
  })
})

describe('BotSessionFilters (comercial role)', () => {
  it('hides brand filter and "Calificadas sin asignar" toggle', async () => {
    // Re-mock the hook for this block.
    const comercialMock = await import('../context/AuthContext')
    comercialMock.useAuth = () => ({ role: { slug: 'comercial' } }) as never
    render(
      <BotSessionFilters value={EMPTY_FILTERS} onChange={() => undefined} onClear={() => undefined} />,
    )
    expect(screen.queryByText('Brand')).not.toBeInTheDocument()
    expect(screen.queryByText(/Calificadas sin asignar/i)).not.toBeInTheDocument()
  })
})
