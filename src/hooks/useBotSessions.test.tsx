import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

// Mock the AuthContext to return a role that grants BOT_SESSIONS access.
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    role: { slug: 'super_admin' },
    user: { id: 1 },
    isAuthenticated: true,
  }),
}))

const getBotSessionsMock = vi.fn()
vi.mock('../api/mercuryApi', () => ({
  getBotSessions: (...args: unknown[]) => getBotSessionsMock(...args),
}))

import { useBotSessions, BOT_SESSIONS_LIST_KEY } from './useBotSessions'

function makeWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  })
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
}

describe('useBotSessions', () => {
  beforeEach(() => {
    getBotSessionsMock.mockReset()
  })

  it('calls getBotSessions with the full filters object (offset/limit pass through)', async () => {
    getBotSessionsMock.mockResolvedValueOnce({ rows: [], total: 0, limit: 50, offset: 0 })
    const { result } = renderHook(
      () => useBotSessions({ brand: 'tis', status: 'running', limit: 50, offset: 0 }),
      { wrapper: makeWrapper() },
    )
    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(getBotSessionsMock).toHaveBeenCalledTimes(1)
    const callArg = getBotSessionsMock.mock.calls[0]?.[0] as Record<string, unknown>
    expect(callArg.brand).toBe('tis')
    expect(callArg.status).toBe('running')
    expect(callArg.limit).toBe(50)
    expect(callArg.offset).toBe(0)
  })

  it('uses the bot-sessions list query key prefix', async () => {
    getBotSessionsMock.mockResolvedValueOnce({ rows: [], total: 0, limit: 50, offset: 0 })
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    })
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useBotSessions({ limit: 50, offset: 0 }), { wrapper })
    await waitFor(() => expect(result.current.isFetching).toBe(false))
    // Inspect the cache key.
    const cache = client.getQueryCache().getAll()
    const found = cache.find((q) => Array.isArray(q.queryKey) && q.queryKey[0] === BOT_SESSIONS_LIST_KEY)
    expect(found).toBeDefined()
    expect(found?.queryKey[1]).toBe('list')
  })
})
