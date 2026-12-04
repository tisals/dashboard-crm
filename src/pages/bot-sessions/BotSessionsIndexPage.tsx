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
 * - CQRS read-side: backend is crm-laravel (Mercury snapshot proxy).
 */
export default function BotSessionsIndexPage() {
  const navigate = useNavigate()
  const { role } = useAuth()
  const { state: healthState, refresh: refreshHealth } = useBackendHealth()
  const [filters, setFilters] = useState<BotSessionFiltersValue>(EMPTY_FILTERS)
  const [offset, setOffset] = useState(0)
  const limit = 50

  const apiFilters = useMemo(
    () => ({
      limit,
      offset,
      ...(filters.brand.length > 0 ? { brand: filters.brand.join(',') } : {}),
      ...(filters.status.length > 0 ? { status: filters.status.join(',') as BotSessionStatus } : {}),
      ...(filters.source ? { source: filters.source } : {}),
      ...(filters.from ? { from: filters.from } : {}),
      ...(filters.to ? { to: filters.to } : {}),
    }),
    [filters, limit, offset],
  )

  const { data, isLoading, isError, error } = useBotSessions(apiFilters)
  const { data: kpis } = useBotKPIs({
    brand: filters.brand[0],
    window: '30d',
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
        r.oportunidad_id === null,
    )
  }, [data, filters.unassignedOnly])

  return (
    <div className="space-y-4" data-testid="bot-sessions-index">
      <BotKPIs data={kpis} />

      <BotSessionFilters
        value={filters}
        onChange={(next: BotSessionFiltersValue) => {
          setFilters(next)
          setOffset(0)
        }}
        onClear={() => {
          setFilters(EMPTY_FILTERS)
          setOffset(0)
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
              onClick={() => navigate(`/bot-sessions/${encodeURIComponent(s.session_key)}`)}
            />
          ))}
        </div>
      )}

      {isError ? (
        <div
          className="bg-amber-950/30 border border-amber-900/50 text-amber-200 text-sm rounded-xl p-3"
          role="status"
        >
          Read-side no disponible — mostrando datos en caché.
          <span className="text-amber-300/70 ml-2">{(error as Error | undefined)?.message}</span>
        </div>
      ) : null}

      {healthState === 'down' && <ServiceUnavailable onRetry={refreshHealth} />}
    </div>
  )
}
