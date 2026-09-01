import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import type {
  BotSession,
  BotSessionKPIs,
  BotSessionDetailResponse,
  BotSessionMessagesResponse,
  BotSessionsListResponse,
  BotSessionsFilter,
  BotSessionUpsertResponse,
} from './types'

/**
 * Bot-sessions read-side gateway — Phase 6 of iter 4, CQRS realization.
 *
 * Read-side (this file): every GET goes through the crm-laravel (Minerva)
 * proxy that fronts Mercurio's `mercurio_personas_snapshot` table. Path
 * prefix: `/api/v1/agents/*`. Tenant isolation is enforced server-side via
 * the JWT `tenant_id` claim (H-7); the dashboard NEVER passes `tenant_id`
 * from the client.
 *
 * Write-side (handled by Mercurio's setter bot, not the dashboard): POST
 * `/api/v1/agents/sessions` and PATCH `/api/v1/agents/sessions/{session_key}`
 * are listed here for parity / future use but the dashboard does not yet
 * call them.
 *
 * Mirrors `crmApi.ts:42-73` — Bearer-from-localStorage + 401 → clear +
 * redirect. Token comes from crm-laravel's `/auth/login`.
 *
 * BASE URL: hardcoded to crm-laravel (Minerva) host port 8001 in this dev
 * environment. Mercurio still owns the write-side elsewhere (host :8000).
 *
 * To override in a future build: re-introduce `import.meta.env` below and
 * update `.env` / `.env.dev`. Vite bakes env vars at build time.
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

// ── Query helpers ──────────────────────────────────

/** Strip undefined/null/'' values before sending to the server. */
function cleanParams(input: object): Record<string, string | number> {
  const out: Record<string, string | number> = {}
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (v === undefined || v === null || v === '') continue
    if (typeof v === 'string' || typeof v === 'number') out[k] = v
  }
  return out
}

// ── Endpoints (locked contract, CQRS read-side) ───

/**
 * GET /api/v1/agents/sessions — paginated list with filters.
 * Backend returns `{ success, data: BotSession[], pagination: {total, limit, offset} }`.
 */
export async function getBotSessions(
  filters: BotSessionsFilter = {},
): Promise<{ rows: BotSession[]; total: number; limit: number; offset: number }> {
  const { data } = await mercuryApi.get<BotSessionsListResponse>('/agents/sessions', {
    params: cleanParams(filters),
  })
  return {
    rows: data.data,
    total: data.pagination.total,
    limit: data.pagination.limit,
    offset: data.pagination.offset,
  }
}

/**
 * GET /api/v1/agents/sessions/{session_key} — single session in full
 * (includes messages, tool_calls, decisions, generated_assets, tokens, cost).
 */
export async function getBotSessionDetail(sessionKey: string): Promise<BotSession> {
  const { data } = await mercuryApi.get<BotSessionDetailResponse>(
    `/agents/sessions/${encodeURIComponent(sessionKey)}`,
  )
  return data.data
}

/**
 * GET /api/v1/agents/sessions/{session_key}/messages — flat envelope shape.
 * Returns `{ messages, purged, purged_at? }`. When `purged === true` the
 * messages array is empty (60-day cron). Caller must handle gracefully.
 */
export async function getBotSessionMessages(
  sessionKey: string,
): Promise<BotSessionMessagesResponse> {
  const { data } = await mercuryApi.get<BotSessionMessagesResponse>(
    `/agents/sessions/${encodeURIComponent(sessionKey)}/messages`,
  )
  return data
}

/**
 * GET /api/v1/agents/kpis — aggregate KPIs over a window. The dashboard
 * currently reads these with `window=30d` (per profile / site default).
 */
export async function getBotKPIs(
  filters: { window?: '7d' | '14d' | '30d' | '90d'; brand?: string } = {},
): Promise<BotSessionKPIs> {
  const { data } = await mercuryApi.get<BotSessionKPIs>('/agents/kpis', {
    params: cleanParams(filters),
  })
  return data
}

/**
 * POST /api/v1/agents/sessions — write-side (Mercurio setter bot, NOT the
 * dashboard yet). Listed for API parity; see `crm-laravel-iter4-persona`
 * for who creates sessions today.
 */
export async function createBotSession(payload: {
  session_key: string
  channel?: string
  brand?: string
  source?: 'bot' | 'human'
  profile?: string
}): Promise<BotSessionUpsertResponse> {
  const { data } = await mercuryApi.post<BotSessionUpsertResponse>(
    '/agents/sessions',
    payload,
  )
  return data
}

/**
 * PATCH /api/v1/agents/sessions/{session_key} — write-side. Used by the
 * setter bot `save_fact` skill on Mercury; not by the dashboard.
 */
export async function updateBotSession(
  sessionKey: string,
  payload: Partial<BotSession>,
): Promise<BotSessionUpsertResponse> {
  const { data } = await mercuryApi.patch<BotSessionUpsertResponse>(
    `/agents/sessions/${encodeURIComponent(sessionKey)}`,
    payload,
  )
  return data
}

export default mercuryApi
