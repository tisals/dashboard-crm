import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ role: { slug: 'super_admin' }, user: { id: 1 }, isAuthenticated: true }),
}))

const detailMock = vi.fn()
const messagesMock = vi.fn()
vi.mock('../api/mercuryApi', () => ({
  getBotSessionDetail: (...args: unknown[]) => detailMock(...args),
  getBotSessionMessages: (...args: unknown[]) => messagesMock(...args),
}))

import { useBotSessionDetail } from './useBotSessionDetail'

function makeWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  })
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
}

const PURGED_SESSION_DATA = {
  id: 1,
  session_key: 'sess-1',
  channel: 'dashboard',
  brand: 'tis',
  project: 'tgr-2026',
  status: 'qualified' as const,
  source: 'bot' as const,
  model: 'minimax-text-01',
  persona: 'setter-tis',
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
  purged_at: '2026-02-01T00:00:00Z',
}

const HEALTHY_SESSION_DATA = { ...PURGED_SESSION_DATA, purged_at: null }

describe('useBotSessionDetail', () => {
  beforeEach(() => {
    detailMock.mockReset()
    messagesMock.mockReset()
  })

  it('marks purged sessions and surfaces purgedAt', async () => {
    // The mock returns what the function returns (the unwrapped BotSession),
    // because the function does `data.data` extraction itself.
    detailMock.mockResolvedValueOnce(PURGED_SESSION_DATA)
    const { result } = renderHook(() => useBotSessionDetail('sess-1'), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.detail).toBeDefined())
    expect(result.current.purged).toBe(true)
    expect(result.current.purgedAt).toBe('2026-02-01T00:00:00Z')
  })

  it('returns detail when session is healthy and skips messages short-circuit', async () => {
    detailMock.mockResolvedValueOnce(HEALTHY_SESSION_DATA)
    messagesMock.mockResolvedValueOnce({ messages: [], purged: false, purged_at: null })
    const { result } = renderHook(() => useBotSessionDetail('sess-1'), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.detail).toBeDefined())
    expect(result.current.purged).toBe(false)
    expect(detailMock).toHaveBeenCalledWith('sess-1')
  })
})
