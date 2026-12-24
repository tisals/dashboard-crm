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
 *   - `Authorization: Bearer <jwt>` where the JWT is signed with
 *     MERCURIO_JWT_SECRET and contains a `tenant_id` claim.
 *   - The legacy static SAILUS_API_TOKEN is explicitly rejected (401) — the
 *     dashboard must never use it.
 *
 * Token lifecycle:
 *   - On login, the user POSTs to Mercurio's `/api/v1/auth/login`. Mercurio
 *     acts as a proxy to crm-laravel and returns a wrapped response with
 *     TWO tokens:
 *       `data.access_token` — Mercurio JWT (use this for /api/v1/agents/*).
 *       `data.token`        — crm-laravel Sanctum (legacy, but still used by
 *                              crm-laravel endpoints — the dashboard stores
 *                              it under `auth_token`).
 *   - The dashboard caches both in localStorage. Subsequent calls send
 *     `Authorization: Bearer <mercurio-jwt>`.
 *
 * BASE URL: hardcoded to Mercurio host port 8000 in this dev environment.
 */

const BOT_SESSIONS_API_BASE_URL = 'http://localhost:8000/api/v1'
export const MERCURIO_JWT_STORAGE_KEY = 'mercurio_jwt'

// ── Login (Mercurio proxy to crm-laravel) ─────────────

export interface MercurioLoginResponse {
  /** Always true for a 200 OK; false for any error envelope. */
  success: boolean
  data: {
    /** crm-laravel Sanctum token (legacy). Used for non-Mercurio endpoints. */
    token: string
    /** Mercurio JWT (the one the dashboard uses for /api/v1/agents/*). */
    access_token: string
    expires_in: number
    token_type: 'Bearer'
    user: {
      id: number
      email: string
      name?: string
      nombre?: string
      entidades?: unknown[]
    }
  }
}

/**
 * The login failed, and a failure has two faces: the one the person reads
 * and the one support needs.
 *
 * The server answers with a technical envelope
 * (`{error: CRM_AUTH_FAILED, detail: "Invalid email or password",
 * request_id: "..."}`). Throwing that text on the screen told the user
 * nothing they could act on. The message is now a SENTENCE, and the
 * request id travels next to it for whoever has to read the logs.
 */
export class LoginError extends Error {
  readonly code: string
  readonly requestId: string
  readonly status: number
  /** The sentence the server sent (the CRM knows more than the code). */
  readonly detalle?: string

  constructor(code: string, requestId: string, status: number, detalle?: string) {
    super(mensajeDeLogin(code, status))
    this.name = 'LoginError'
    this.code = code
    this.requestId = requestId
    this.status = status
    this.detalle = detalle
  }
}

/**
 * What the person on the other side reads.
 *
 * The code of the server decides the sentence; the status covers the
 * cases where there is no code at all (a network failure, a timeout, a
 * server that fell over).
 */
function mensajeDeLogin(code: string, status: number): string {
  switch (code) {
    case 'CRM_AUTH_FAILED':
    case 'invalid_credentials':
    case 'UNAUTHORIZED':
      return 'El correo o la contraseña no son correctos. Revísalos e inténtalo de nuevo.'
    case 'USER_INACTIVE':
    case 'Usuario inactivo':
      return 'Tu usuario está inactivo. Escríbele a administración para reactivarlo.'
    case 'VALIDATION_ERROR':
      return 'Revisa los datos: el correo debe ser válido y la contraseña tener al menos 8 caracteres.'
    case 'RATE_LIMITED':
      return 'Demasiados intentos. Espera un momento antes de volver a intentarlo.'
    case 'two_factor_required':
      return 'Te enviamos un código de verificación. Escríbelo abajo para entrar.'
    case 'two_factor_rate_limited':
      return 'Te enviamos demasiados códigos. Espera unos minutos antes de pedir otro.'
    case 'CRM_UNAVAILABLE':
      return 'El servidor de acceso no está disponible. Inténtalo de nuevo en un momento.'
    default:
      break
  }

  if (status === 0) {
    return 'No pudimos conectarnos con el servidor. Revisa tu conexión e inténtalo de nuevo.'
  }

  if (status === 422) {
    return 'Revisa los datos: el correo debe ser válido y la contraseña tener al menos 8 caracteres.'
  }

  if (status === 429) {
    return 'Demasiados intentos. Espera un momento antes de volver a intentarlo.'
  }

  if (status >= 500) {
    return 'El servidor tuvo un problema al responder. Inténtalo de nuevo en un momento.'
  }

  return 'No pudimos iniciar la sesión. Inténtalo de nuevo.'
}

/**
 * POST /api/v1/auth/login against Mercurio. Returns the wrapped
 * `{success, data: {token, access_token, ...}}` envelope.
 *
 * The identifier is EITHER the email OR the phone: they travel apart so
 * the CRM resolves against the right column without guessing.
 */
export async function loginMercurio(payload: {
  email?: string
  telefono?: string
  password: string
  /** The code of the second factor: only in the retry, after the challenge. */
  code?: string
}): Promise<MercurioLoginResponse> {
  // We bypass `mercuryApi` here on purpose — at login time the JWT is not
  // yet cached, and the request needs no Authorization header.
  let resp: Response

  try {
    resp = await fetch(`${BOT_SESSIONS_API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch {
    // The network never answered: that is not a wrong password, and
    // saying so would send the user looking in the wrong place.
    throw new LoginError('NETWORK_ERROR', '', 0)
  }

  let body: (Partial<MercurioLoginResponse> & { detail?: unknown }) | null = null

  try {
    body = (await resp.json()) as Partial<MercurioLoginResponse> | { detail?: unknown }
  } catch {
    body = null
  }

  if (!resp.ok) {
    // Error envelope shape per routers/crm_auth.py: `{detail: {success, error, detail, request_id, _upstream}}`
    const detail =
      typeof body === 'object' && body && 'detail' in body
        ? (body as { detail?: { error?: string; detail?: string; request_id?: string } }).detail
        : undefined
    throw new LoginError(
      detail?.error ?? 'LOGIN_FAILED',
      detail?.request_id ?? '',
      resp.status,
      detail?.detail,
    )
  }

  if (
    typeof body !== 'object' ||
    !body ||
    !('success' in body) ||
    body.success !== true ||
    !('data' in body) ||
    !body.data ||
    typeof body.data !== 'object'
  ) {
    throw new LoginError('BAD_RESPONSE', '', resp.status)
  }

  return body as MercurioLoginResponse
}

/** Drop the cached Mercurio JWT (called by AuthContext.logout). */
export function clearMercurioToken(): void {
  try {
    localStorage.removeItem(MERCURIO_JWT_STORAGE_KEY)
  } catch {
    /* SSR / sandbox */
  }
}

function readCachedMercurioToken(): string | null {
  try {
    return localStorage.getItem(MERCURIO_JWT_STORAGE_KEY)
  } catch {
    return null
  }
}

const mercuryApi = axios.create({
  baseURL: BOT_SESSIONS_API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
})

// Request interceptor: inject the cached Mercurio JWT.
// Login itself does NOT go through this instance (it uses fetch above).
mercuryApi.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const jwt = readCachedMercurioToken()
  if (jwt && config.headers) {
    config.headers.set('Authorization', `Bearer ${jwt}`)
  }
  return config
})

// Response interceptor: 401 just rejects — the cached token is cleared by
// AuthContext when the user logs out. We don't auto-relogin because the
// Sanctum session (separate) might still be valid.
mercuryApi.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => Promise.reject(error),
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
