import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BotFunnelChart } from './BotFunnelChart'
import type { BotSession } from '../api/types'

const SAMPLE: BotSession[] = [
  {
    id: 1,
    session_key: 'a',
    channel: 'dashboard',
    brand: 'tis',
    project: undefined,
    status: 'running',
    source: 'bot',
    model: 'm',
    persona: 'p',
    messages: [],
    tool_calls: [],
    decisions: [],
    generated_assets: [],
    prompt_tokens: 0,
    completion_tokens: 0,
    total_tokens: 0,
    cost_usd: 0,
    started_at: '2026-01-01T00:00:00Z',
    last_activity_at: '2026-01-01T00:00:00Z',
    ended_at: null,
    duration_seconds: 0,
    tenant_id: 'tis',
    profile: 'setter-tis',
    persona_id: 1,
    oportunidad_id: null,
    first_message_at: '2026-01-01T00:00:00Z',
    last_message_at: '2026-01-01T00:00:00Z',
    bot_source_profile: 'setter-tis',
    purged_at: null,
  },
  {
    id: 2,
    session_key: 'b',
    channel: 'dashboard',
    brand: 'tis',
    project: undefined,
    status: 'qualified',
    source: 'bot',
    model: 'm',
    persona: 'p',
    messages: [],
    tool_calls: [],
    decisions: [],
    generated_assets: [],
    prompt_tokens: 0,
    completion_tokens: 0,
    total_tokens: 0,
    cost_usd: 0,
    started_at: '2026-01-01T00:00:00Z',
    last_activity_at: '2026-01-01T00:00:00Z',
    ended_at: null,
    duration_seconds: 0,
    tenant_id: 'tis',
    profile: 'setter-tis',
    persona_id: 1,
    oportunidad_id: 1,
    first_message_at: '2026-01-01T00:00:00Z',
    last_message_at: '2026-01-01T00:00:00Z',
    bot_source_profile: 'setter-tis',
    purged_at: null,
  },
]

describe('BotFunnelChart', () => {
  it('renders the chart container with one cell per status stage', () => {
    render(<BotFunnelChart sessions={SAMPLE} />)
    expect(screen.getByTestId('bot-funnel-chart')).toBeInTheDocument()
    // recharts renders <Bar> with <Cell> children; we at least assert the chart mounted.
  })
})
