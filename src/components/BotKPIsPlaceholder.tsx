import { useBotKPIs } from '../hooks/useBotKPIs'

/**
 * Placeholder KPI block — full implementation lands in commit 7 (T-07.4)
 * with 4 locked-order tiles and `null → "—"` rendering.
 */
export function BotKPIsPlaceholder() {
  const { data, isError } = useBotKPIs()
  if (isError) {
    return (
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-3 text-sm text-slate-400">
        No se pudieron cargar los KPIs.
      </div>
    )
  }
  if (!data) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-slate-800 border border-slate-700 rounded-xl p-4 h-20 animate-pulse"
          />
        ))}
      </div>
    )
  }
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-3 text-xs text-slate-400">
      KPIs loaded — full tile block arrives in commit 7.
    </div>
  )
}
