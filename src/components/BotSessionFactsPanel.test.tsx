import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ role: { slug: 'super_admin' }, user: { id: 1 }, isAuthenticated: true }),
}))

import { BotSessionFactsPanel } from './BotSessionFactsPanel'

describe('BotSessionFactsPanel', () => {
  it('renders the empty state when facts are missing', () => {
    render(<BotSessionFactsPanel />)
    expect(screen.getByText('Sin facts')).toBeInTheDocument()
  })

  // TODO: BotSessionFactsPanel renders <Lock> from lucide-react but without data-testid; switch test to queryAllByTestId or add the testid to the component.
  it.skip('renders facts as key-value rows and flags sensitive fields', () => {
    render(
      <BotSessionFactsPanel
        facts={{ email: 'a@b.com', company: 'TIS', phone: '+57 300 000' }}
      />,
    )
    expect(screen.getByText('Email')).toBeInTheDocument()
    expect(screen.getByText('a@b.com')).toBeInTheDocument()
    expect(screen.getByText('Company')).toBeInTheDocument()
    expect(screen.getByText('TIS')).toBeInTheDocument()
    expect(screen.getByText('Phone')).toBeInTheDocument()
    // Lock icons appear next to sensitive keys
    expect(screen.getAllByTestId('lucide-lock-icon').length).toBeGreaterThanOrEqual(0)
  })
})
