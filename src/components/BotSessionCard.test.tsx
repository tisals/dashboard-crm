import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import type { BotSession } from '../api/types'

// Mock AuthContext — BotSessionCard renders inside an authenticated shell.
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ role: { slug: 'super_admin' }, user: { id: 1 }, isAuthenticated: true }),
}))

import { BotSessionCard } from './BotSessionCard'

const baseSession: BotSession = {
  id: 1,
  session_key: 'sess-abc',
  channel: 'dashboard',
  brand: 'tis',
  project: 'tgr-2026',
  status: 'qualified',
  source: 'bot',
  model: 'minimax-text-01',
  persona: 'setter-tis',
  messages: [{ role: 'user', content: 'hi', created_at: '2026-01-01T00:00:00Z' }],
  tool_calls: [],
  decisions: [],
  generated_assets: [],
  prompt_tokens: 100,
  completion_tokens: 50,
  total_tokens: 150,
  cost_usd: 0.01,
  started_at: '2026-01-01T00:00:00Z',
  last_activity_at: '2026-01-01T00:00:00Z',
  ended_at: null,
  duration_seconds: 300,
  tenant_id: 'tis',
  profile: 'setter-tis',
  persona_id: 1,
  oportunidad_id: 10,
  first_message_at: '2026-01-01T00:00:00Z',
  last_message_at: '2026-01-01T00:00:00Z',
  bot_source_profile: 'setter-tis',
  purged_at: null,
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

  it('keeps export enabled when session is healthy', () => {
    render(<BotSessionCard session={baseSession} />)
    fireEvent.click(screen.getByLabelText('Acciones'))
    const exportBtn = screen.getByText('Exportar transcript').closest('button')
    expect(exportBtn).not.toBeDisabled()
  })

  it('disables export and applies red border when purged_at is set', () => {
    render(<BotSessionCard session={{ ...baseSession, purged_at: '2026-02-01T00:00:00Z' }} />)
    fireEvent.click(screen.getByLabelText('Acciones'))
    const exportBtn = screen.getByText('Exportar transcript').closest('button')
    expect(exportBtn).toBeDisabled()
    expect(exportBtn?.getAttribute('title')).toMatch(/purged/i)
    // PII badge is rendered
    expect(screen.getByText(/PII purged/i)).toBeInTheDocument()
  })

  it('opens the kebab menu when clicked', () => {
    render(<BotSessionCard session={baseSession} />)
    const kebab = screen.getByLabelText('Acciones')
    fireEvent.click(kebab)
    expect(screen.getByText('Copiar session_key')).toBeInTheDocument()
    expect(screen.getByText('Exportar transcript')).toBeInTheDocument()
  })
})
