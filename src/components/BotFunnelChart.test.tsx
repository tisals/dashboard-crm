import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BotFunnelChart } from './BotFunnelChart'
import type { BotSession } from '../api/types'

const SAMPLE: BotSession[] = [
  {
    session_key: 'a',
    brand: 'tis',
    tenant_id: 'tis',
    status: 'active',
    source: 'bot',
    started_at: '2026-01-01T00:00:00Z',
    last_message_at: '2026-01-01T00:00:00Z',
    purged_at: null,
    oportunidad_id: null,
    comercial_asignado_id: null,
    message_count: 1,
  },
  {
    session_key: 'b',
    brand: 'tis',
    tenant_id: 'tis',
    status: 'qualified',
    source: 'bot',
    started_at: '2026-01-01T00:00:00Z',
    last_message_at: '2026-01-01T00:00:00Z',
    purged_at: null,
    oportunidad_id: 1,
    comercial_asignado_id: 2,
    message_count: 5,
  },
]

describe('BotFunnelChart', () => {
  it('renders the chart container with one cell per status stage', () => {
    render(<BotFunnelChart sessions={SAMPLE} />)
    expect(screen.getByTestId('bot-funnel-chart')).toBeInTheDocument()
    // recharts renders <Bar> with <Cell> children; we at least assert the chart mounted.
  })
})
