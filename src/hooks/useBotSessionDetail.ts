import { useQuery } from '@tanstack/react-query'
import { getBotSessionDetail, getBotSessionMessages } from '../api/mercuryApi'
import type { BotSession, BotSessionMessagesResponse } from '../api/types'
import { MODULES, canAccessModule } from '../config/roles'
import { useAuth } from '../context/AuthContext'

export const BOT_SESSIONS_DETAIL_KEY = 'bot-sessions-detail' as const
export const BOT_SESSIONS_MESSAGES_KEY = 'bot-sessions-messages' as const

export interface UseBotSessionDetailResult {
  detail: BotSession | undefined
  messages: BotSessionMessagesResponse | undefined
  purged: boolean
  purgedAt: string | null
  isLoading: boolean
  isFetching: boolean
  isError: boolean
  error: unknown
  refetch: () => void
}

/**
 * Detail + messages pair for a single bot session.
 *
 *  - No polling (60s `staleTime` only); user-driven fetch.
 *  - Messages query is `enabled` only when the session is non-purged; if the detail
 *    response says `purged_at` is set, we short-circuit and render the locked Timeline.
 *  - Gated by `MODULES.BOT_SESSIONS` access + a non-empty key.
 */
export function useBotSessionDetail(sessionKey: string): UseBotSessionDetailResult {
  const { role } = useAuth()
  const accessGranted =
    !!role &&
    (canAccessModule(role.slug, MODULES.BOT_SESSIONS) || role.slug === 'super_admin')
  const enabled = accessGranted && sessionKey.length > 0

  const detailQuery = useQuery({
    queryKey: [BOT_SESSIONS_DETAIL_KEY, sessionKey] as const,
    queryFn: () => getBotSessionDetail(sessionKey),
    enabled,
    staleTime: 60_000,
  })

  const detail = detailQuery.data
  const purged = !!detail?.purged_at

  const messagesQuery = useQuery({
    queryKey: [BOT_SESSIONS_MESSAGES_KEY, sessionKey] as const,
    queryFn: () => getBotSessionMessages(sessionKey),
    enabled: enabled && !purged,
    staleTime: 60_000,
  })

  return {
    detail: detail,
    messages: messagesQuery.data,
    purged,
    purgedAt: detail?.purged_at ?? null,
    isLoading: detailQuery.isLoading,
    isFetching: detailQuery.isFetching,
    isError: detailQuery.isError || messagesQuery.isError,
    error: detailQuery.error ?? messagesQuery.error,
    refetch: () => {
      detailQuery.refetch()
      messagesQuery.refetch()
    },
  }
}
