import { useCallback, useEffect, useRef, useState } from 'react'
import { checkMercuryHealth, type HealthState } from '../api/healthCheck'

const POLL_INTERVAL_MS = 60_000

export interface UseBackendHealth {
  state: HealthState
  /** Re-runs checkMercuryHealth immediately. Resumes polling when the result is 'ok'. */
  refresh: () => Promise<void>
  /** Timestamp of the last successful checkMercuryHealth call (any state). */
  lastCheckedAt: Date
}

/**
 * Polls the Mercury health probe every 60s.
 *
 * Behaviour:
 *  - On mount: state stays 'ok' until the first probe resolves (avoids UI flicker).
 *    `lastCheckedAt` is initialized to `new Date()` so consumers can render immediately.
 *  - Every 60s: probes again. If the probe returns 'down', polling pauses.
 *    The user must call `refresh()` (e.g. via the "Reintentar" button) to retry.
 *  - `refresh()` always re-runs the probe. On 'ok', polling resumes.
 *  - 'unauth' is treated like 'ok' for polling purposes — the mercuryApi 401 interceptor
 *    handles token-clear + redirect separately.
 *  - Safe to mount/unmount multiple times (React 18 StrictMode, concurrent renders).
 */
export function useBackendHealth(): UseBackendHealth {
  const [state, setState] = useState<HealthState>('ok')
  const [lastCheckedAt, setLastCheckedAt] = useState<Date>(() => new Date())
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const stateRef = useRef<HealthState>('ok')

  const runProbe = useCallback(async (): Promise<HealthState> => {
    const next = await checkMercuryHealth()
    stateRef.current = next
    setState(next)
    setLastCheckedAt(new Date())
    return next
  }, [])

  const startPolling = useCallback(() => {
    if (intervalRef.current !== null) return
    intervalRef.current = setInterval(() => {
      void runProbe().then((result) => {
        if (result === 'down') {
          if (intervalRef.current !== null) {
            clearInterval(intervalRef.current)
            intervalRef.current = null
          }
        }
      })
    }, POLL_INTERVAL_MS)
  }, [runProbe])

  useEffect(() => {
    let cancelled = false
    void runProbe().then((result) => {
      if (cancelled) return
      if (result !== 'down') startPolling()
    })
    return () => {
      cancelled = true
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    }
  }, [runProbe, startPolling])

  const refresh = useCallback(async () => {
    const result = await runProbe()
    if (result !== 'down') startPolling()
  }, [runProbe, startPolling])

  return { state, refresh, lastCheckedAt }
}
