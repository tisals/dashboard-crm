import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useBotSessions } from '../../hooks/useBotSessions'
import { useBotKPIs } from '../../hooks/useBotKPIs'
import { useBackendHealth } from '../../hooks/useBackendHealth'
import { BotSessionCard } from '../../components/BotSessionCard'
import {
  BotSessionFilters,
  EMPTY_FILTERS,
  type BotSessionFiltersValue,
} from '../../components/BotSessionFilters'
import { BotKPIs } from '../../components/BotKPIs'
import { ServiceUnavailable } from '../../components/ServiceUnavailable'
import type { BotSession, BotSessionStatus } from '../../api/types'

/**
 * Bot Sessions Index (spec R1, R5, R7).
 *
 * - Renders KPIs + filters + grid.
 * - 503 / network error: shows `ServiceUnavailable` overlay but keeps cached data
 *   (react-query `keepPreviousData`).
 * - "Calificadas sin asignar" toggle: client-side filter on cached list (R5).
 * - Comercial empty state: "No tenés sesiones asignadas todavía".
 */
export default function BotSessionsIndexPage() {
  const navigate = useNavigate()
  const { role } = useAuth()
  const { state: healthState, refresh: refreshHealth } = useBackendHealth()
  const [filters, setFilters] = useState<BotSessionFiltersValue>(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const perPage = 50

  const apiFilters = useMemo(() => {
    const f: Parameters<typeof useBotSessions>[0] = {
      page,
      limit: perPage,
    }
    if (filters.brand.length > 0) f.brand = filters.brand.join(',')
    if (filters.status.length > 0) f.status = filters.status.join(',')
    if (filters.source) f.source = filters.source
    if (filters.from) f.from = filters.from
    if (filters.to) f.to = filters.to
    return f
  }, [filters, page])

  const { data, isLoading, isError, error } = useBotSessions(apiFilters, page, perPage)
  const { data: kpis } = useBotKPIs({
    brand: filters.brand[0],
    from: filters.from || undefined,
    to: filters.to || undefined,
  })

  const slug = role?.slug
  const isComercial = slug === 'comercial'

  // Client-side filter for "Calificadas sin asignar" (R5): zero new requests.
  const filteredRows = useMemo<BotSession[]>(() => {
    const rows = (data ?? []) as BotSession[]
    if (!filters.unassignedOnly) return rows
    return rows.filter(
      (r) =>
        r.status === ('qualified' as BotSessionStatus) &&
        (r.oportunidad_id === null || r.comercial_asignado_id === null),
    )
  }, [data, filters.unassignedOnly])

  return (
    <div className="space-y-4" data-testid="bot-sessions-index">
      <BotKPIs data={kpis} />

      <BotSessionFilters
        value={filters}
        onChange={(next: BotSessionFiltersValue) => {
          setFilters(next)
          setPage(1)
        }}
        onClear={() => {
          setFilters(EMPTY_FILTERS)
          setPage(1)
        }}
      />

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-36 bg-slate-800 border border-slate-700 rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : filteredRows.length === 0 ? (
        <div
          className="bg-slate-800 border border-slate-700 rounded-xl p-8 text-center text-sm text-slate-400"
          data-testid="bot-sessions-empty"
        >
          {isComercial
            ? 'No tenés sesiones asignadas todavía'
            : 'Sin sesiones para los filtros aplicados'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredRows.map((s) => (
            <BotSessionCard
              key={s.session_key}
              session={s}
              onClick={() => navigate(`/crm/bot-sessions/${encodeURIComponent(s.session_key)}`)}
            />
          ))}
        </div>
      )}

      {isError ? (
        <div
          className="bg-amber-950/30 border border-amber-900/50 text-amber-200 text-sm rounded-xl p-3"
          role="status"
        >
          Mercury no disponible — mostrando datos en caché.
          <span className="text-amber-300/70 ml-2">{(error as Error | undefined)?.message}</span>
        </div>
      ) : null}

      {healthState === 'down' && <ServiceUnavailable onRetry={refreshHealth} />}
    </div>
  )
}
