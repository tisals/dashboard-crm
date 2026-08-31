import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import type {
  BotSession,
  BotSessionKPIs,
  BotSessionDetailResponse,
  BotSessionMessagesResponse,
  BotSessionsListResponse,
} from './types'

/**
 * Mercury setter-bot gateway (Phase 6 of iter 4).
 *
 * Mirrors `crmApi.ts:42-73` — same Bearer-from-localStorage pattern, same 401 → redirect
 * behavior. Tenant scoping is server-enforced via JWT; the dashboard NEVER sends
 * `tenant_id` from the client.
 *
 * Base URL precedence: `VITE_MERCURY_API_BASE_URL` → `http://localhost:8002/api/v1`.
 */

const MERCURY_API_BASE_URL =
  import.meta.env.VITE_MERCURY_API_BASE_URL ?? 'http://localhost:8002/api/v1'

const mercuryApi = axios.create({
  baseURL: MERCURY_API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
})

// Request interceptor: inject Bearer token from localStorage
mercuryApi.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem('auth_token')
  if (token && config.headers) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }
  return config
})

// Response interceptor: handle 401 → clear token + redirect
mercuryApi.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('auth_token')
      localStorage.removeItem('auth_user')
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  },
)

// ── Endpoints (locked contract per spec R1-R3) ────────────

export interface BotSessionsFilter {
  brand?: string
  status?: string
  source?: 'bot' | 'human'
  from?: string
  to?: string
  limit?: number
  offset?: number
  page?: number
}

export async function getBotSessions(
  filters: BotSessionsFilter = {},
): Promise<{ rows: BotSession[]; total: number; page: number; per_page: number }> {
  const { data } = await mercuryApi.get<BotSessionsListResponse>('/agents/sessions', {
    params: filters,
  })
  return {
    rows: data.data,
    total: data.total,
    page: data.page,
    per_page: data.per_page,
  }
}

export async function getBotSessionDetail(sessionKey: string): Promise<BotSession> {
  const { data } = await mercuryApi.get<BotSessionDetailResponse>(
    `/agents/sessions/${encodeURIComponent(sessionKey)}`,
  )
  return data.session
}

export async function getBotSessionMessages(
  sessionKey: string,
): Promise<BotSessionMessagesResponse> {
  const { data } = await mercuryApi.get<BotSessionMessagesResponse>(
    `/agents/sessions/${encodeURIComponent(sessionKey)}/messages`,
  )
  return data
}

export async function getBotKPIs(
  filters: Omit<BotSessionsFilter, 'page' | 'offset' | 'limit' | 'status' | 'source'> = {},
): Promise<BotSessionKPIs> {
  const { data } = await mercuryApi.get<{ data: BotSessionKPIs }>('/agents/kpis', {
    params: filters,
  })
  return data.data
}

/**
 * Health probe — separate axios instance so the global 401 interceptor does not
 * fire while we are just checking service availability (mirrors design §Health-probe).
 *
 * Returns 'ok' on 200 + valid envelope, 'unauth' on 401, 'down' otherwise.
 */
const mercuryHealthApi = axios.create({
  baseURL: MERCURY_API_BASE_URL,
  timeout: 3000,
  headers: { Accept: 'application/json' },
})

export type MercuryHealthState = 'ok' | 'unauth' | 'down'

export async function checkMercuryHealth(): Promise<MercuryHealthState> {
  try {
    const { data } = await mercuryHealthApi.get('/agents/health', { timeout: 3000 })
    return data?.success === true ? 'ok' : 'unauth'
  } catch (e: unknown) {
    const status = (e as { response?: { status?: number } })?.response?.status
    if (status === 401) return 'unauth'
    return 'down'
  }
}

export default mercuryApi
