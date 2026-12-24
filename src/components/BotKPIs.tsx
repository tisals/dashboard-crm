import type { BotSessionKPIs } from '../api/types'

interface BotKPIsProps {
  data?: BotSessionKPIs
}

/**
 * 4-tile KPI block in LOCKED ORDER per spec R3 (Mercury iter 4 contract):
 *
 *   1. conversion_form_to_qualified_pct   → "Conversión form→qualified (%)"
 *   2. median_time_to_qualify_min         → "Mediana time-to-qualify (min)"
 *   3. offer_acceptance_pct               → "Offer acceptance (%)"
 *   4. escalation_rate_pct                → "Escalation rate (%)"
 *
 * `null` values render as "—" (not 0). This is enforced by tests.
 */
const TILES: Array<{
  key: keyof BotSessionKPIs
  label: string
  suffix?: string
  /** When true, treat null as "—" with no suffix. */
  isTime?: boolean
}> = [
  { key: 'conversion_form_to_qualified_pct', label: 'Conversión form→qualified', suffix: '%' },
  { key: 'median_time_to_qualify_min', label: 'Mediana time-to-qualify', suffix: ' min' },
  { key: 'offer_acceptance_pct', label: 'Offer acceptance', suffix: '%' },
  { key: 'escalation_rate_pct', label: 'Escalation rate', suffix: '%' },
]

export function BotKPIs({ data }: BotKPIsProps) {
  return (
    <div
      className="grid grid-cols-2 md:grid-cols-4 gap-3"
      data-testid="bot-kpis"
    >
      {TILES.map((tile) => {
        const raw = data?.[tile.key]
        const display = raw === null || raw === undefined ? '—' : `${raw}${tile.suffix ?? ''}`
        return (
          <div
            key={tile.key}
            className="bg-slate-800 border border-slate-700 rounded-xl p-4 flex flex-col gap-1"
            data-testid={`kpi-tile-${tile.key}`}
          >
            <span className="text-xs text-slate-400">{tile.label}</span>
            <span className="text-2xl font-semibold text-slate-100" data-testid={`kpi-value-${tile.key}`}>
              {display}
            </span>
          </div>
        )
      })}
    </div>
  )
}
