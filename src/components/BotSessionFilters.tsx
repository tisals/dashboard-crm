import type { BotSessionSource, BotSessionStatus } from '../api/types'
import { useAuth } from '../context/AuthContext'

export interface BotSessionFiltersValue {
  brand: string[]
  status: BotSessionStatus[]
  source: BotSessionSource | ''
  from: string
  to: string
  unassignedOnly: boolean
}

export const EMPTY_FILTERS: BotSessionFiltersValue = {
  brand: [],
  status: [],
  source: '',
  from: '',
  to: '',
  unassignedOnly: false,
}

interface BotSessionFiltersProps {
  value: BotSessionFiltersValue
  onChange: (next: BotSessionFiltersValue) => void
  onClear: () => void
}

// In the ITER-4 enriched status enum the agent adds handoff/offer_sent/offer_accepted
// alongside the historic 5. We expose all 7 to admin/super_admin.
const BRANDS: string[] = ['tis', 'safe-health', 'alejandro']
const STATUSES: BotSessionStatus[] = [
  'running',
  'qualified',
  'offer_sent',
  'offer_accepted',
  'handoff',
  'escalated',
  'abandoned',
]
const SOURCES: { value: BotSessionSource; label: string }[] = [
  { value: 'bot', label: 'Bot' },
  { value: 'human', label: 'Humano' },
]

/**
 * Role-aware filter bar for the bot-sessions list (spec R1, R4, R5).
 *
 *  - comercial: sees only source + from + to (brand + status are admin concerns;
 *               comercial cannot filter by brand because their visibility is
 *               server-enforced per `comercial_asignado_id`).
 *  - admin/super_admin: full set, plus the "Calificadas sin asignar" toggle.
 *  - operaciones: would normally not see this page (guard at /bot-sessions).
 */
export function BotSessionFilters({ value, onChange, onClear }: BotSessionFiltersProps) {
  const { role } = useAuth()
  const slug = role?.slug
  const showBrand = slug === 'super_admin' || slug === 'admin'
  const showStatus = slug === 'super_admin' || slug === 'admin'
  const showUnassigned = slug === 'super_admin' || slug === 'admin'

  function toggleBrand(b: string) {
    const next = value.brand.includes(b) ? value.brand.filter((x) => x !== b) : [...value.brand, b]
    onChange({ ...value, brand: next })
  }

  function toggleStatus(s: BotSessionStatus) {
    const next = value.status.includes(s) ? value.status.filter((x) => x !== s) : [...value.status, s]
    onChange({ ...value, status: next })
  }

  return (
    <div
      className="bg-slate-800 rounded-xl border border-slate-700 p-4 flex flex-wrap items-end gap-3"
      data-testid="bot-session-filters"
    >
      {showBrand && (
        <div className="flex flex-col gap-1 min-w-40">
          <label className="text-xs text-slate-400">Brand</label>
          <div className="flex flex-wrap gap-1">
            {BRANDS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => toggleBrand(b)}
                className={`px-2 py-1 rounded-md text-xs border transition-colors ${
                  value.brand.includes(b)
                    ? 'bg-teal-700 text-teal-100 border-teal-600'
                    : 'bg-slate-900 text-slate-400 border-slate-700 hover:border-slate-500'
                }`}
                aria-pressed={value.brand.includes(b)}
              >
                {b}
              </button>
            ))}
          </div>
        </div>
      )}

      {showStatus && (
        <div className="flex flex-col gap-1 min-w-60">
          <label className="text-xs text-slate-400">Status</label>
          <div className="flex flex-wrap gap-1">
            {STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => toggleStatus(s)}
                className={`px-2 py-1 rounded-md text-xs border transition-colors ${
                  value.status.includes(s)
                    ? 'bg-teal-700 text-teal-100 border-teal-600'
                    : 'bg-slate-900 text-slate-400 border-slate-700 hover:border-slate-500'
                }`}
                aria-pressed={value.status.includes(s)}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-1">
        <label className="text-xs text-slate-400">Source</label>
        <select
          value={value.source}
          onChange={(e) =>
            onChange({ ...value, source: e.target.value as BotSessionSource | '' })
          }
          className="px-2 py-1.5 bg-slate-900 border border-slate-700 rounded-md text-slate-200 text-sm focus:outline-none focus:border-teal-500"
        >
          <option value="">Todos</option>
          {SOURCES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-slate-400">Desde</label>
        <input
          type="date"
          value={value.from}
          onChange={(e) => onChange({ ...value, from: e.target.value })}
          className="px-2 py-1.5 bg-slate-900 border border-slate-700 rounded-md text-slate-200 text-sm focus:outline-none focus:border-teal-500"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-slate-400">Hasta</label>
        <input
          type="date"
          value={value.to}
          onChange={(e) => onChange({ ...value, to: e.target.value })}
          className="px-2 py-1.5 bg-slate-900 border border-slate-700 rounded-md text-slate-200 text-sm focus:outline-none focus:border-teal-500"
        />
      </div>

      {showUnassigned && (
        <div className="flex items-center gap-2 ml-2">
          <input
            id="unassigned-only"
            type="checkbox"
            checked={value.unassignedOnly}
            onChange={(e) => onChange({ ...value, unassignedOnly: e.target.checked })}
            className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-teal-500 focus:ring-teal-500"
            data-testid="unassigned-toggle"
          />
          <label htmlFor="unassigned-only" className="text-sm text-slate-300">
            Calificadas sin asignar
          </label>
        </div>
      )}

      <button
        type="button"
        onClick={onClear}
        className="ml-auto px-3 py-1.5 text-xs text-slate-300 hover:text-slate-100 border border-slate-600 hover:border-slate-500 rounded-md transition-colors"
      >
        Limpiar filtros
      </button>
    </div>
  )
}
