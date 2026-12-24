import axios from 'axios'

/**
 * Backend health probe used by the Bot Sessions layout overlay.
 *
 * Behaviour (mirrors design §Health-probe pattern from feat/erp-phase-3-reportes):
 *  - 'ok'      → Mercury reachable + token still valid (200 + `{success:true}`)
 *  - 'unauth'  → Mercury reachable but token rejected (200 + `{success:false}` OR 401)
 *  - 'down'    → 5xx, network error, or timeout (>3s)
 *
 * Implementation notes:
 *  - Uses a DEDICATED axios instance (NOT `mercuryApi`) so the global 401 interceptor
 *    does not clear localStorage or navigate to /login while we're just probing.
 *  - 3s timeout enforced per request; long-poll is impossible.
 *  - The probe is idempotent and side-effect-free: safe to call every 60s.
 */
const TIMEOUT_MS = 3000

const mercuryHealthApi = axios.create({
  baseURL: import.meta.env.VITE_MERCURY_API_BASE_URL ?? 'http://localhost:8002/api/v1',
  timeout: TIMEOUT_MS,
  headers: { Accept: 'application/json' },
})

export type HealthState = 'ok' | 'unauth' | 'down'

export async function checkMercuryHealth(): Promise<HealthState> {
  try {
    const { data } = await mercuryHealthApi.get('/agents/health', { timeout: TIMEOUT_MS })
    // 200 + success:true → token valid + endpoint reachable
    // 200 + success:false → token expired/revoked
    return data?.success ? 'ok' : 'unauth'
  } catch (e: unknown) {
    const status = (e as { response?: { status?: number } })?.response?.status
    if (status === 401) return 'unauth'
    return 'down' // 5xx, network error, timeout, CORS, anything else
  }
}
