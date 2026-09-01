import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ role: { slug: 'super_admin' }, user: { id: 1 }, isAuthenticated: true }),
}))

const getBotKPIsMock = vi.fn()
vi.mock('../api/mercuryApi', () => ({
  getBotKPIs: (...args: unknown[]) => getBotKPIsMock(...args),
}))

import { useBotKPIs } from './useBotKPIs'

function makeWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  })
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
}

describe('useBotKPIs', () => {
  beforeEach(() => {
    getBotKPIsMock.mockReset()
  })

  it('calls getBotKPIs with brand + window params', async () => {
    getBotKPIsMock.mockResolvedValueOnce({
      conversion_form_to_qualified_pct: 12.4,
      median_time_to_qualify_min: 3.1,
      offer_acceptance_pct: null,
      escalation_rate_pct: null,
      window_used: '30d',
      tenant_id: 'tis',
    })
    const { result } = renderHook(
      () => useBotKPIs({ brand: 'tis', window: '30d' }),
      { wrapper: makeWrapper() },
    )
    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(getBotKPIsMock).toHaveBeenCalledTimes(1)
    const arg = getBotKPIsMock.mock.calls[0]?.[0] as Record<string, unknown>
    expect(arg.brand).toBe('tis')
    expect(arg.window).toBe('30d')
  })

  it('returns the four locked KPI fields directly from the flat response', async () => {
    getBotKPIsMock.mockResolvedValueOnce({
      conversion_form_to_qualified_pct: 12.4,
      median_time_to_qualify_min: 3.1,
      offer_acceptance_pct: null,
      escalation_rate_pct: null,
      window_used: '30d',
    })
    const { result } = renderHook(() => useBotKPIs({}), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(result.current.data?.conversion_form_to_qualified_pct).toBe(12.4)
    expect(result.current.data?.median_time_to_qualify_min).toBe(3.1)
    expect(result.current.data?.offer_acceptance_pct).toBeNull()
    expect(result.current.data?.escalation_rate_pct).toBeNull()
  })
})
