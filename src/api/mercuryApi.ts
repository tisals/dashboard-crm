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
 * Bot-sessions gateway — Phase 6 of iter 4.
 *
 * Path prefix: `/api/v1/agents/*`. Tenant isolation is enforced server-side
 * via the JWT `tenant_id` claim inside the Mercurio JWT (H-7); the dashboard
 * NEVER passes `tenant_id` from the client.
 *
 * Auth (per Mercurio `routers/agents_sessions.py:resolve_tenant_id`):
 *   - `Authorization: Bearer <jwt>` or `X-API-Key: <jwt>`
 *   - JWT must be signed with MERCURIO_JWT_SECRET and contain `tenant_id`.
 *   - The legacy static SAILUS_API_TOKEN is explicitly rejected (401) — the
 *     dashboard must never use it.
 *
 * Token lifecycle (per ADD §13.8 `crm_client.exchange_token`):
 *   1. User logs in via crm-laravel `/auth/login` → Sanctum token in
 *      `localStorage.auth_token`.
 *   2. On first Mercurio call, the dashboard posts the Sanctum token to
 *      Mercurio's `POST /api/v1/token-exchange` (header `X-API-Key`)
 *      and caches the returned JWT in `localStorage.mercurio_token`.
 *   3. Subsequent calls reuse the cached JWT. If Mercurio returns 401
 *      (expired or invalid) the cache is invalidated and step 2 retries.
 *
 * BASE URL: hardcoded to Mercurio host port 8000 in this dev environment.
 */

const BOT_SESSIONS_API_BASE_URL = 'http://localhost:8000/api/v1'
const MERCURIO_TOKEN_STORAGE_KEY = 'mercurio_token'

/**
 * Lazily fetch + cache the Mercurio JWT.
 *
 * Promise caching: concurrent first calls share the same in-flight promise
 * (avoids stampede of exchange-token requests). Result cached in module
 * scope and localStorage.
 */
let tokenPromise: Promise<string> | null = null

function invalidateMercurioToken(): void {
  tokenPromise = null
  try {
    localStorage.removeItem(MERCURIO_TOKEN_STORAGE_KEY)
  } catch {
    /* SSR / sandbox */
  }
}

async function exchangeSanctumForMercurio(sanctumToken: string): Promise<string> {
  const resp = await fetch(`${BOT_SESSIONS_API_BASE_URL}/token-exchange`, {
    method: 'POST',
    headers: {
      'X-API-Key': sanctumToken,
      Accept: 'application/json',
    },
  })
  if (!resp.ok) {
    throw new Error(`Mercurio token-exchange failed: HTTP ${resp.status}`)
  }
  const payload: unknown = await resp.json()
  // Confirmed 2026-09-01: response is wrapped `{ success: boolean, data: {...} }`.
  // The JWT sits somewhere inside `data` (key candidates: token, jwt, access_token).
  const data = (typeof payload === 'object' && payload && 'data' in payload
    ? (payload as { data?: unknown }).data
    : payload) as Record<string, unknown> | undefined
  const jwt =
    (typeof data === 'object' && data && 'token' in data && (data as { token?: unknown }).token) ||
    (typeof data === 'object' && data && 'jwt' in data && (data as { jwt?: unknown }).jwt) ||
    (typeof data === 'object' && data && 'access_token' in data && (data as { access_token?: unknown }).access_token)
  if (typeof jwt !== 'string' || jwt.length === 0) {
    throw new Error('Mercurio token-exchange: no JWT in response.data')
  }
  return jwt
}

export async function getMercurioToken(): Promise<string> {
  if (tokenPromise) return tokenPromise

  // Fast path: already cached from a previous call this session
  try {
    const cached = localStorage.getItem(MERCURIO_TOKEN_STORAGE_KEY)
    if (cached) {
      tokenPromise = Promise.resolve(cached)
      return cached
    }
  } catch {
    /* ignore */
  }

  const sanctum = (() => {
    try {
      return localStorage.getItem('auth_token')
    } catch {
      return null
    }
  })()
  if (!sanctum) {
    throw new Error('Mercurio auth: no Sanctum token in localStorage — user must log in')
  }

  tokenPromise = exchangeSanctumForMercurio(sanctum)
    .then((jwt) => {
      try {
        localStorage.setItem(MERCURIO_TOKEN_STORAGE_KEY, jwt)
      } catch {
        /* ignore */
      }
      return jwt
    })
    .catch((err) => {
      // Allow a retry on next call
      tokenPromise = null
      throw err
    })
  return tokenPromise
}

/** Called by AuthContext on logout — drop the cached Mercurio JWT. */
export function clearMercurioToken(): void {
  invalidateMercurioToken()
}

const mercuryApi = axios.create({
  baseURL: BOT_SESSIONS_API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
})

// Request interceptor: inject the Mercurio JWT (exchanged from Sanctum).
// Async because the first call may need to mint the Mercurio JWT.
mercuryApi.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  try {
    const jwt = await getMercurioToken()
    if (config.headers) {
      config.headers.set('Authorization', `Bearer ${jwt}`)
    }
  } catch (err) {
    // Surface in console so a missing Sanctum token is visible during dev.
    // The request will likely 401 server-side; surface the cause clearly.
    // eslint-disable-next-line no-console
    console.error('[mercuryApi] failed to obtain Mercurio JWT', err)
  }
  return config
})

// Response interceptor: on 401 invalidate the cached JWT so the next call
// re-exchanges. We DO NOT auto-logout here (the user is authenticated against
// crm-laravel; a Mercurio 401 might just be an expired Mercurio key).
mercuryApi.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      invalidateMercurioToken()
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

// ── Endpoints (locked contract, Mercurio read-side) ───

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
