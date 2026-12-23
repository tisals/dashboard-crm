import { useEffect, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Building2, Loader2, Search, X } from 'lucide-react'
import {
  buscarEmpresaEnRegistro,
  getCandidatosEnriquecimiento,
  seleccionarCandidatoEnriquecimiento,
} from '../api/crmApi'
import type { CandidatoEnriquecimiento, Entidad } from '../api/types'
import { showToast } from './Toast'

/**
 * Resolving a homonymy.
 *
 * Two ways in, one way out: the user always picks the company's legal
 * name, and the backend confirms it by NIT.
 *
 *   needs_selection → the candidates are already stored: the screen is
 *                     immediate.
 *   failed          → the registry does not have the name: the user
 *                     searches for it. That search takes up to 25 s when
 *                     the company is NOT there, so the wait is announced.
 */
interface Props {
  open: boolean
  entidad: Entidad | null
  onClose: () => void
  onResolved: () => void
}

export function HomonimiaModal({ open, entidad, onClose, onResolved }: Props) {
  const [termino, setTermino] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [resultados, setResultados] = useState<CandidatoEnriquecimiento[]>([])

  const modoBusqueda = entidad?.enrichment_status === 'failed'

  // Los candidatos guardados de la homonimia.
  const candidatos = useQuery({
    queryKey: ['entidad-candidatos', entidad?.id],
    queryFn: async () => {
      const response = await getCandidatosEnriquecimiento(entidad!.id)
      return response.data ?? []
    },
    enabled: open && !!entidad && !modoBusqueda,
  })

  const seleccionar = useMutation({
    mutationFn: async (candidato: CandidatoEnriquecimiento) => {
      const response = await seleccionarCandidatoEnriquecimiento(entidad!.id, {
        razon_social: candidato.razon_social,
        nit: candidato.nit,
      })
      return response.data
    },
    onSuccess: () => {
      showToast('Empresa enriquecida', 'success')
      onResolved()
      onClose()
    },
    onError: (err: unknown) => {
      showToast(err instanceof Error ? err.message : 'No se pudo resolver', 'error')
    },
  })

  /**
   * "Dejarla como está y enriquecer".
   *
   * The person says: this is the company, with THIS name; take the rest
   * of the data. The registry resolves it by the tax id the entity
   * already carries (that lookup is exact), and the name is kept.
   *
   * With no tax id there is nothing to look up: the company stays as it
   * is and stops being offered for retry.
   */
  const dejarComoEsta = useMutation({
    mutationFn: async () => {
      const response = await seleccionarCandidatoEnriquecimiento(entidad!.id, {
        razon_social: entidad!.nombre,
        nit: entidad!.identificacion || entidad!.nit || '',
        dejar_como_esta: true,
      })
      return response.data
    },
    onSuccess: (data: any) => {
      showToast(
        data?.estado === 'skipped'
          ? 'La empresa queda como está'
          : 'Empresa enriquecida con su NIT',
        'success',
      )
      onResolved()
      onClose()
    },
    onError: (err: unknown) => {
      showToast(err instanceof Error ? err.message : 'No se pudo enriquecer', 'error')
    },
  })

  async function buscar() {
    if (!termino.trim()) return
    setBusqueda(termino.trim())
    try {
      const response = await buscarEmpresaEnRegistro(termino.trim())
      setResultados(response.data ?? [])
      if (!response.data?.length) {
        showToast('No encontramos esa razón social en el registro', 'info')
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Falló la búsqueda', 'error')
    }
  }

  useEffect(() => {
    if (!open) {
      setTermino('')
      setBusqueda('')
      setResultados([])
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open || !entidad) return null

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl max-w-lg w-full max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 p-6 pb-4">
          <div className="shrink-0 w-10 h-10 rounded-full bg-teal-500/10 flex items-center justify-center">
            <Building2 size={20} className="text-teal-400" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-semibold text-slate-50">
              {modoBusqueda ? 'Buscar la razón social' : 'Elegir la empresa'}
            </h3>
            <p className="text-sm text-slate-400 mt-1 truncate">{entidad.nombre}</p>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 text-slate-500 hover:text-slate-300 transition-colors"
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        {modoBusqueda && (
          <div className="px-6 pb-4">
            <p className="text-xs text-slate-400 mb-2">
              El registro nacional guarda la razón social (p.ej. «SOCIEDAD COMERCIAL
              X S.A.S»), no la marca. Buscá con la razón social completa.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={termino}
                onChange={(e) => setTermino(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') buscar()
                }}
                placeholder="Razón social de la empresa"
                className="flex-1 px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-slate-200 placeholder-slate-500 focus:outline-none focus:border-teal-500"
              />
              <button
                onClick={buscar}
                disabled={!termino.trim()}
                className="px-3 py-2 bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5"
              >
                <Search size={15} />
                Buscar
              </button>
            </div>
          </div>
        )}

        <div className="px-6 pb-6 overflow-y-auto flex-1">
          {candidatos.isLoading && (
            <div className="flex items-center gap-2 text-sm text-slate-400 py-6 justify-center">
              <Loader2 size={16} className="animate-spin" />
              Cargando candidatos...
            </div>
          )}

          {candidatos.isError && (
            <p className="text-sm text-red-400 py-4">
              No se pudieron cargar los candidatos.
            </p>
          )}

          {modoBusqueda && busqueda && !candidatos.isLoading && (
            <>
              {resultados.length === 0 ? (
                <p className="text-sm text-slate-400 py-4 text-center">
                  Sin resultados para «{busqueda}».
                </p>
              ) : (
                <ul className="space-y-2">
                  {resultados.map((c) => (
                    <li key={`${c.nit}-${c.razon_social}`}>
                      <CandidatoRow
                        candidato={c}
                        loading={seleccionar.isPending}
                        onSelect={() => seleccionar.mutate(c)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {!modoBusqueda && !candidatos.isLoading && (
            <ul className="space-y-2">
              {(candidatos.data ?? []).map((c) => (
                <li key={`${c.nit}-${c.razon_social}`}>
                  <CandidatoRow
                    candidato={c}
                    loading={seleccionar.isPending}
                    onSelect={() => seleccionar.mutate(c)}
                  />
                </li>
              ))}
              {(candidatos.data ?? []).length === 0 && (
                <p className="text-sm text-slate-400 py-4 text-center">
                  No hay candidatos guardados para esta entidad.
                </p>
              )}
            </ul>
          )}

          {/* "Dejarla como está y enriquecer": la empresa es esta, con
              ESTE nombre; el registro se resuelve por el NIT que ya
              tiene (esa consulta es exacta) y el nombre no se toca. */}
          <div className="mt-4 pt-4 border-t border-slate-700">
            <p className="text-xs text-slate-400 mb-2">
              {entidad.identificacion || entidad.nit
                ? `Es esta empresa y solo querés el resto de los datos (CIIU, cámara de comercio, estado). Se resuelve por su NIT ${entidad.identificacion || entidad.nit} y el nombre queda como está.`
                : 'Si esta empresa no aparece en el registro y está bien así, dejala como está: deja de pedirse en cada reintento.'}
            </p>
            <button
              onClick={() => dejarComoEsta.mutate()}
              disabled={dejarComoEsta.isPending || seleccionar.isPending}
              className="w-full px-3 py-2 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-slate-200 text-sm font-medium rounded-lg transition-colors"
            >
              {dejarComoEsta.isPending ? 'Enriqueciendo...' : 'Dejarla como está y enriquecer'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function CandidatoRow({
  candidato,
  loading,
  onSelect,
}: {
  candidato: CandidatoEnriquecimiento
  loading: boolean
  onSelect: () => void
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-800/50 p-3">
      <div className="min-w-0">
        <p className="text-sm text-slate-200 truncate">{candidato.razon_social}</p>
        <p className="text-xs text-slate-500 truncate">
          {candidato.nit ? `NIT ${candidato.nit}` : 'Sin NIT'}
          {candidato.camara_comercio ? ` · ${candidato.camara_comercio}` : ''}
        </p>
      </div>
      <button
        onClick={onSelect}
        disabled={loading}
        className="shrink-0 px-3 py-1.5 bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-medium rounded-lg transition-colors"
      >
        {loading ? 'Guardando...' : 'Es esta'}
      </button>
    </div>
  )
}
