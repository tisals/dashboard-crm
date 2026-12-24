import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, Lock } from 'lucide-react'
import { useBotSessionDetail } from '../../hooks/useBotSessionDetail'
import { BotSessionTimeline } from '../../components/BotSessionTimeline'
import { BotKPIs } from '../../components/BotKPIs'
import { BotFunnelChart } from '../../components/BotFunnelChart'

/**
 * Bot Session Detail (spec R2, R3, R6, R8).
 *
 *  - Header shows the session_key + a red "PII purged" badge when applicable.
 *  - Timeline is rendered with `locked={purged}` — no further /messages refetch.
 *  - KPIs + Funnel are read-only.
 *  - No destructive actions (R8): no delete/close/reassign/escalate buttons.
 *  - Fact panel is omitted if the session has no structured facts (the ITER-4
 *    enriched BotSession shape does not include `facts`; if Mercurio later
 *    exposes them, re-enable the panel).
 */
export default function BotSessionDetailPage() {
  const { key = '' } = useParams<{ key: string }>()
  const sessionKey = decodeURIComponent(key)
  const { detail, messages, purged, purgedAt, isLoading, isError, error } =
    useBotSessionDetail(sessionKey)

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 bg-slate-800 border border-slate-700 rounded-lg animate-pulse w-1/3" />
        <div className="h-64 bg-slate-800 border border-slate-700 rounded-xl animate-pulse" />
      </div>
    )
  }

  if (isError || !detail) {
    return (
      <div className="space-y-4">
        <Link
          to="/bot-sessions"
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200"
        >
          <ArrowLeft size={14} />
          Volver al listado
        </Link>
        <div
          className="bg-amber-950/30 border border-amber-900/50 text-amber-200 text-sm rounded-xl p-4"
          role="alert"
          data-testid="bot-session-detail-error"
        >
          No se pudo cargar la sesión.
          <span className="text-amber-300/70 ml-2">{(error as Error | undefined)?.message}</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4" data-testid="bot-session-detail">
      <Link
        to="/bot-sessions"
        className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200"
      >
        <ArrowLeft size={14} />
        Volver al listado
      </Link>

      <header className="bg-slate-800 border border-slate-700 rounded-xl p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-100 truncate" title={detail.session_key}>
              {detail.session_key}
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              {detail.brand ?? '—'} · {detail.tenant_id} · {detail.status} · {detail.source}
            </p>
            {purged && purgedAt && (
              <p className="text-xs text-red-300 mt-2 inline-flex items-center gap-1.5">
                <Lock size={12} />
                Transcript purged at {new Date(purgedAt).toLocaleString()}
              </p>
            )}
          </div>
          {purged ? (
            <span
              className="px-2 py-1 rounded-full text-[10px] font-medium border bg-red-900/40 text-red-300 border-red-800/60 flex items-center gap-1.5"
              data-testid="bot-session-purged-badge"
            >
              <Lock size={10} />
              PII purged
            </span>
          ) : null}
        </div>
      </header>

      <BotKPIs data={undefined} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section>
          <h3 className="text-sm font-medium text-slate-200 mb-2">Transcript</h3>
          <BotSessionTimeline
            messages={messages?.messages ?? []}
            locked={purged}
            purgedAt={purgedAt}
          />
        </section>
        <section className="bg-slate-800 border border-slate-700 rounded-xl p-4">
          <h3 className="text-sm font-medium text-slate-200 mb-2">Resumen</h3>
          <dl className="text-xs space-y-1 text-slate-300">
            <div className="flex justify-between">
              <dt className="text-slate-500">Channel</dt>
              <dd>{detail.channel ?? '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Profile</dt>
              <dd>{detail.profile ?? '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Model</dt>
              <dd>{detail.model ?? '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Total tokens</dt>
              <dd>{detail.total_tokens ?? '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Cost (USD)</dt>
              <dd>{detail.cost_usd !== undefined ? `$${detail.cost_usd.toFixed(4)}` : '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Duration (s)</dt>
              <dd>{detail.duration_seconds ?? '—'}</dd>
            </div>
          </dl>
        </section>
      </div>

      <BotFunnelChart sessions={[detail]} />
    </div>
  )
}
