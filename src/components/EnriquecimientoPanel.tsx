import { AlertTriangle, Building2, RefreshCw, Search, ShieldCheck, Sparkles } from 'lucide-react'
import type { Entidad } from '../api/types'

/**
 * The company's public data, resolved from the national registry.
 *
 * The block adapts to the state of the enrichment:
 *
 *   enriched        → the data (NIT, CIIU, risk class, sector…)
 *   needs_selection → the registry has several companies with that name
 *   failed          → the registry does not have the company's legal name
 *   pending        → nobody enriched it yet
 */
interface Props {
  entidad: Entidad
  /** The user may resolve the homonymy / search the registry. */
  canResolve: boolean
  onResolverHomonimia: () => void
  onBuscarEnRegistro: () => void
  onEnriquecer: () => void
  /** The company is not active in the registry: it can be deactivated. */
  onDarDeBaja?: () => void
  busy?: boolean
}

/** The registry's state: ACTIVA means it is alive, anything else is gone. */
export function estaActiva(entidad: Entidad): boolean {
  const estado = (entidad.estado_registro ?? '').trim().toUpperCase()
  return estado === '' || estado === 'ACTIVA'
}

/** The risk class in colour: I is the lowest risk, V the highest. */
export function riesgoVariant(num: number | undefined): 'emerald' | 'amber' | 'red' | 'slate' {
  if (!num) return 'slate'
  if (num <= 2) return 'emerald'
  if (num === 3) return 'amber'
  return 'red'
}

const riesgoClases = {
  emerald: 'bg-emerald-900/40 text-emerald-300 border-emerald-800/60',
  amber: 'bg-amber-900/40 text-amber-300 border-amber-800/60',
  red: 'bg-red-900/40 text-red-300 border-red-800/60',
  slate: 'bg-slate-700/50 text-slate-300 border-slate-600/50',
}

function Dato({ label, value }: { label: string; value: string | number | null | undefined }) {
  if (value === null || value === undefined || value === '') return null
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="text-sm text-slate-200">{value}</dd>
    </div>
  )
}

export function EnriquecimientoPanel({
  entidad,
  canResolve,
  onResolverHomonimia,
  onBuscarEnRegistro,
  onEnriquecer,
  onDarDeBaja,
  busy = false,
}: Props) {
  const estado = entidad.enrichment_status ?? 'pending'
  const enriched = estado === 'enriched'
  const riesgo = entidad.clase_riesgo_ul_num ?? undefined
  const activa = estaActiva(entidad)

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
          <Building2 size={15} className="text-teal-400" />
          Datos públicos de la empresa
        </h3>
        {enriched && entidad.enriquecido_at && (
          <span className="text-[10px] text-slate-500">
            {new Date(entidad.enriquecido_at).toLocaleDateString('es-CO')}
          </span>
        )}
      </div>

      {/* Estado */}
      {estado === 'needs_selection' && (
        <div className="rounded-xl border border-amber-700/50 bg-amber-900/20 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="text-amber-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-sm text-amber-200 font-medium">
                Hay varias empresas con este nombre en el registro
              </p>
              <p className="text-xs text-amber-300/70 mt-1">
                Elegí la razón social para completar NIT, CIIU y clase de riesgo.
              </p>
              {canResolve && (
                <button
                  onClick={onResolverHomonimia}
                  disabled={busy}
                  className="mt-3 px-3 py-1.5 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-medium rounded-lg transition-colors"
                >
                  Elegir la empresa
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {estado === 'failed' && (
        <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-4">
          <div className="flex items-start gap-3">
            <Search size={18} className="text-slate-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-sm text-slate-200 font-medium">
                No encontramos esta empresa en el registro nacional
              </p>
              <p className="text-xs text-slate-400 mt-1">
                El CRM guarda la marca; el registro guarda la razón social. Buscá la
                razón social para completar los datos.
              </p>
              {canResolve && (
                <button
                  onClick={onBuscarEnRegistro}
                  disabled={busy}
                  className="mt-3 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-slate-100 text-xs font-medium rounded-lg transition-colors"
                >
                  Buscar en el registro
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {estado === 'pending' && (
        <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-4">
          <div className="flex items-start gap-3">
            <Sparkles size={18} className="text-teal-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-sm text-slate-200 font-medium">Todavía sin enriquecer</p>
              <p className="text-xs text-slate-400 mt-1">
                Buscamos NIT, CIIU, clase de riesgo y sector en el registro nacional.
              </p>
              {canResolve && (
                <button
                  onClick={onEnriquecer}
                  disabled={busy}
                  className="mt-3 px-3 py-1.5 bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <RefreshCw size={13} />
                  Enriquecer ahora
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {estado === 'skipped' && (
        <p className="text-xs text-slate-500">
          El enriquecimiento se omitió (datos personales).
        </p>
      )}

      {/* Los datos */}
      {enriched && (
        <>
          {!activa && (
            <div className="rounded-xl border border-red-700/50 bg-red-900/20 p-4 mb-3">
              <p className="text-sm text-red-200 font-medium">
                No está activa en el registro nacional
              </p>
              <p className="text-xs text-red-300/70 mt-1">
                Estado en el registro: {entidad.estado_registro}. Conviene darla de baja
                en el CRM para no seguir perdiendo esfuerzo en ella.
              </p>
              {canResolve && onDarDeBaja && (
                <button
                  onClick={onDarDeBaja}
                  disabled={busy}
                  className="mt-3 px-3 py-1.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-medium rounded-lg transition-colors"
                >
                  Dar de baja en el CRM
                </button>
              )}
            </div>
          )}

          <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-700 bg-slate-800/40 p-4">
            <Dato label="NIT" value={entidad.nit} />
            <Dato label="CIIU principal" value={entidad.ciiu_codigo} />
            <Dato label="Sector económico" value={entidad.sector_economico} />
            <Dato label="Cámara de comercio" value={entidad.camara_comercio} />
            <Dato label="Matrícula" value={entidad.matricula} />
            <Dato label="Forma jurídica" value={entidad.tipo_sociedad} />
          </dl>

          {entidad.ciiu_codigos && entidad.ciiu_codigos.length > 1 && (
            <p className="mt-2 text-xs text-slate-500">
              Actividades registradas: {entidad.ciiu_codigos.join(' · ')}
            </p>
          )}

          {entidad.clase_riesgo_ul_desc && (
            <div className="mt-3 flex items-center gap-2">
              <ShieldCheck size={15} className="text-slate-400" />
              <span className="text-xs text-slate-400">Clase de riesgo ARL</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${riesgoClases[riesgoVariant(riesgo)]}`}
              >
                {entidad.clase_riesgo_ul_desc}
              </span>
              <span className="text-[10px] text-slate-500">
                (1 = mínimo, 5 = máximo)
              </span>
            </div>
          )}
        </>
      )}
    </div>
  )
}
