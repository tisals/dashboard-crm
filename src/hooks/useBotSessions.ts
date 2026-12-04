import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { getBotSessions } from '../api/mercuryApi'
import type { BotSession, BotSessionsFilter } from '../api/types'
import { MODULES, canAccessModule } from '../config/roles'
import { useAuth } from '../context/AuthContext'

export const BOT_SESSIONS_LIST_KEY = 'bot-sessions' as const

/**
 * Paginated, filterable list of bot sessions.
 *
 *  - 60s polling (`refetchInterval`) matches the design §Query Layer contract.
 *  - `staleTime: 30_000` keeps the cached data usable across quick filter toggles.
 *  - `placeholderData: keepPreviousData` prevents flash-of-empty when changing filters.
 *  - Multi-tenant scoping is server-enforced (H-7); the hook never sends `tenant_id`.
 *  - Comercial sees only `comercial_asignado_id === current_user.id` (server-enforced).
 *  - CQRS read-side: backend is `crm-laravel` at :8001 (Mercury snapshot).
 *
 * @param filters BotSessionsFilter (channel, idea_id, brand/tenant, status,
 *                source, from, to, limit, offset). Note: `offset` is server-driven;
 *                pure client-side pagination can use `limit + offset` math.
 */
export function useBotSessions(filters: BotSessionsFilter = {}) {
  const { role, user } = useAuth()
  const enabled =
    !!role &&
    (canAccessModule(role.slug, MODULES.BOT_SESSIONS) || role.slug === 'super_admin')

  const query = useQuery({
    queryKey: [BOT_SESSIONS_LIST_KEY, 'list', filters, user?.id ?? null] as const,
    queryFn: () => getBotSessions(filters),
    refetchInterval: 60_000,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    enabled,
  })

  return {
    data: query.data?.rows as BotSession[] | undefined,
    total: query.data?.total,
    limit: query.data?.limit,
    offset: query.data?.offset,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  }
}
