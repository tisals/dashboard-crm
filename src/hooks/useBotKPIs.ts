import { useQuery } from '@tanstack/react-query'
import { getBotKPIs } from '../api/mercuryApi'
import type { BotSessionKPIs } from '../api/types'
import { MODULES, canAccessModule } from '../config/roles'
import { useAuth } from '../context/AuthContext'

export const BOT_SESSIONS_KPIS_KEY = 'bot-sessions-kpis' as const

export interface BotKPIFilters {
  /** Time window applied server-side; defaults to '30d' if omitted. */
  window?: '7d' | '14d' | '30d' | '90d'
  brand?: string
}

/**
 * Bot-session KPIs (4 locked metrics per spec R3):
 *  - conversion_form_to_qualified_pct
 *  - median_time_to_qualify_min
 *  - offer_acceptance_pct
 *  - escalation_rate_pct
 *
 * Reads from `GET /api/v1/agents/kpis` (CQRS read-side, crm-laravel proxy).
 * Polls every 60s. `null` values are returned as-is and rendered as "—" in the UI.
 */
export function useBotKPIs(filters: BotKPIFilters = {}) {
  const { role } = useAuth()
  const enabled =
    !!role &&
    (canAccessModule(role.slug, MODULES.BOT_SESSIONS) || role.slug === 'super_admin')

  const query = useQuery<BotSessionKPIs>({
    queryKey: [BOT_SESSIONS_KPIS_KEY, filters] as const,
    queryFn: () => getBotKPIs(filters),
    refetchInterval: 60_000,
    staleTime: 30_000,
    enabled,
  })

  return {
    data: query.data,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  }
}
