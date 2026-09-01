import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import type {
  BotSession,
  BotSessionKPIs,
  BotSessionDetailResponse,
  BotSessionMessagesResponse,
  BotSessionsListResponse,
} from './types'

/**
 * Bot-sessions read-side gateway — Phase 6 of iter 4.
 *
 * NOTE: CQRS pivot 2026-09-01 — the read-side queries previously went to
 * Mercurio at :8000 (gateway). They now consume the read-side snapshot
 * in crm-laravel (Minerva) at :8001 via the new endpoints under
 * `/api/v1/bot-sessions/*`. Mercurio still owns the write-side
 * (setter bot save_fact etc.) but is no longer the read-side for the
 * dashboard. See OQ-6 CQRS pattern in
 * `Mercury/docs/design/ADD-PLATFORM-001-ITER-4-multi-agent-saas.md`.
 *
 * Mirrors `crmApi.ts:42-73` — same Bearer-from-localStorage pattern, same
 * 401 → clear+redirect behavior. Tenant scoping is server-enforced via JWT;
 * the dashboard NEVER sends `tenant_id` from the client.
 *
 * BASE URL: hardcoded for the live dev container (`minerva-dashboard` was
 * built earlier with a stale `.env` pointing at the now-removed Mercury
 * write-side port :8002; the read-side lives in crm-laravel :8001).
 *
 * To override in a future build pointing elsewhere:
 *   - Re-introduce `import.meta.env.VITE_MERCURY_API_BASE_URL` below
 *   - Update `.env` / `.env.dev`
 *   - Rebuild the container (Vite bakes at build time)
 */

const BOT_SESSIONS_API_BASE_URL = 'http://localhost:8001/api/v1'

const mercuryApi = axios.create({
  baseURL: BOT_SESSIONS_API_BASE_URL,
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
  const { data } = await mercuryApi.get<BotSessionsListResponse>('/bot-sessions/sessions', {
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
    `/bot-sessions/sessions/${encodeURIComponent(sessionKey)}`,
  )
  return data.session
}

export async function getBotSessionMessages(
  sessionKey: string,
): Promise<BotSessionMessagesResponse> {
  const { data } = await mercuryApi.get<BotSessionMessagesResponse>(
    `/bot-sessions/sessions/${encodeURIComponent(sessionKey)}/messages`,
  )
  return data
}

export async function getBotKPIs(
  filters: Omit<BotSessionsFilter, 'page' | 'offset' | 'limit' | 'status' | 'source'> = {},
): Promise<BotSessionKPIs> {
  const { data } = await mercuryApi.get<{ data: BotSessionKPIs }>('/bot-sessions/kpis', {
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
  baseURL: BOT_SESSIONS_API_BASE_URL,
  timeout: 3000,
  headers: { Accept: 'application/json' },
})

export type MercuryHealthState = 'ok' | 'unauth' | 'down'

export async function checkMercuryHealth(): Promise<MercuryHealthState> {
  try {
    const { data } = await mercuryHealthApi.get('/bot-sessions/health', { timeout: 3000 })
    return data?.success === true ? 'ok' : 'unauth'
  } catch (e: unknown) {
    const status = (e as { response?: { status?: number } })?.response?.status
    if (status === 401) return 'unauth'
    return 'down'
  }
}

export default mercuryApi
