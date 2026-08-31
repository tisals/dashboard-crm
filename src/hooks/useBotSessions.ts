import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { getBotSessions, type BotSessionsFilter } from '../api/mercuryApi'
import type { BotSession } from '../api/types'
import { MODULES, canAccessModule } from '../config/roles'
import { useAuth } from '../context/AuthContext'

export const BOT_SESSIONS_LIST_KEY = 'bot-sessions' as const

/**
 * Paginated, filterable list of bot sessions.
 *
 * - 60s polling (`refetchInterval`) matches the design §Query Layer contract.
 * - `staleTime: 30_000` keeps the cached data usable across quick filter toggles.
 * - `placeholderData: keepPreviousData` prevents flash-of-empty when changing filters.
 * - Multi-tenant scoping is server-enforced (H-7); the hook never sends `tenant_id`.
 * - Comercial sees only `comercial_asignado_id === current_user.id` (server-enforced).
 *
 * @param filters query-string params (brand, status, source, from, to, page, per_page).
 * @param page 1-indexed page number.
 * @param perPage page size (default 50, max 200 per spec R1).
 * @param userId optional user id (when available from auth context) — used by tests;
 *               when omitted, the hook falls back to `useAuth().user?.id`.
 */
export function useBotSessions(filters: BotSessionsFilter = {}, page = 1, perPage = 50) {
  const { role, user } = useAuth()
  const enabled =
    !!role &&
    (canAccessModule(role.slug, MODULES.BOT_SESSIONS) || role.slug === 'super_admin')

  const params: BotSessionsFilter = {
    ...filters,
    page,
    limit: perPage,
  }

  const query = useQuery({
    queryKey: [BOT_SESSIONS_LIST_KEY, 'list', params, user?.id ?? null] as const,
    queryFn: () => getBotSessions(params),
    refetchInterval: 60_000,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    enabled,
  })

  return {
    data: query.data?.rows as BotSession[] | undefined,
    total: query.data?.total,
    page: query.data?.page,
    perPage: query.data?.per_page,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  }
}
