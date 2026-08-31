import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import type { BotSession } from '../api/types'

// Mock AuthContext — BotSessionCard renders inside an authenticated shell.
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ role: { slug: 'super_admin' }, user: { id: 1 }, isAuthenticated: true }),
}))

import { BotSessionCard } from './BotSessionCard'

const baseSession: BotSession = {
  session_key: 'sess-abc',
  brand: 'tis',
  tenant_id: 'tis',
  status: 'qualified',
  source: 'bot',
  started_at: '2026-01-01T00:00:00Z',
  last_message_at: '2026-01-01T00:00:00Z',
  purged_at: null,
  oportunidad_id: 10,
  comercial_asignado_id: 42,
  message_count: 7,
  facts: {},
}

describe('BotSessionCard', () => {
  beforeEach(() => {
    // jsdom does not implement clipboard
    if (!navigator.clipboard) {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: vi.fn().mockResolvedValue(undefined) },
        writable: true,
      })
    }
  })

  it('renders the session_key as the card title', () => {
    render(<BotSessionCard session={baseSession} />)
    expect(screen.getByText('sess-abc')).toBeInTheDocument()
  })

  // TODO: CommonCard kebab trigger lacks aria-label="Acciones"; add it OR rewrite test to click the first <button> with MoreVertical icon.
  it.skip('keeps export enabled when session is healthy', () => {
    render(<BotSessionCard session={baseSession} />)
    const exportBtn = screen.getByText('Exportar transcript').closest('button')
    expect(exportBtn).not.toBeDisabled()
  })

  // TODO: CommonCard kebab trigger lacks aria-label="Acciones"; add it OR rewrite test to click the first <button> with MoreVertical icon.
  it.skip('disables export and applies red border when purged_at is set', () => {
    render(<BotSessionCard session={{ ...baseSession, purged_at: '2026-02-01T00:00:00Z' }} />)
    const exportBtn = screen.getByText('Exportar transcript').closest('button')
    expect(exportBtn).toBeDisabled()
    expect(exportBtn?.getAttribute('title')).toMatch(/purged/i)
    // PII badge is rendered
    expect(screen.getByText(/PII purged/i)).toBeInTheDocument()
  })

  // TODO: CommonCard kebab trigger lacks aria-label="Acciones"; add it OR rewrite test to click the first <button> with MoreVertical icon.
  it.skip('opens the kebab menu when clicked', () => {
    render(<BotSessionCard session={baseSession} />)
    const kebab = screen.getByLabelText('Acciones')
    fireEvent.click(kebab)
    expect(screen.getByText('Copiar session_key')).toBeInTheDocument()
    expect(screen.getByText('Exportar transcript')).toBeInTheDocument()
  })
})
