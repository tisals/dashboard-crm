import { useEffect, useMemo, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { AlertTriangle, Building2, CheckCircle2, Loader2, X } from 'lucide-react'
import { fusionarEntidades } from '../api/crmApi'
import type { Entidad, EntidadDuplicada } from '../api/types'
import { showToast } from './Toast'

/**
 * Unificar dos fichas que son la misma empresa.
 *
 * El par con el mismo NIT del registro es, casi siempre, la misma
 * empresa en dos fichas. La unificacion NO es borrar una: la que
 * sobrevive se queda con los contactos, las oportunidades y el
 * enriquecimiento (lo que le falte lo hereda de la otra). La que se
 * elimina queda enterrada de forma suave: se puede deshacer.
 *
 * La eleccion es de la persona: la ficha que tiene la forma juridica
 * (la que trae la identificacion) suele ser la que sobrevive, pero la
 * que tiene mas trabajo hecho tambien.
 */
interface Props {
  open: boolean
  /** La ficha de la que se abrio la accion. */
  entidad: Entidad | null
  /** Las otras fichas del par (mismo NIT del registro). */
  duplicadas: EntidadDuplicada[]
  onClose: () => void
  onResolved: () => void
}

interface Ficha {
  id: number
  nombre: string
  identificacion: string
  estado: string
  contactos: number
  oportunidades: number
  ciiu_codigo?: string | null
  clase_riesgo_ul_desc?: string | null
  matricula?: string | null
  camara_comercio?: string | null
  dominio?: string | null
  cantidad_empleados?: number | null
}

function aFicha(entidad: Entidad): Ficha {
  return {
    id: entidad.id,
    nombre: entidad.nombre,
    identificacion: entidad.identificacion ?? '',
    estado: entidad.estado,
    contactos: entidad.contactos_count ?? 0,
    oportunidades: entidad.oportunidades_count ?? 0,
    ciiu_codigo: entidad.ciiu_codigo,
    clase_riesgo_ul_desc: entidad.clase_riesgo_ul_desc,
    matricula: entidad.matricula,
    camara_comercio: entidad.camara_comercio,
    dominio: entidad.dominio,
    cantidad_empleados: entidad.cantidad_empleados,
  }
}

function aFichaDuplicada(duplicada: EntidadDuplicada): Ficha {
  return {
    id: duplicada.id,
    nombre: duplicada.nombre,
    identificacion: duplicada.identificacion ?? '',
    estado: duplicada.estado,
    contactos: duplicada.contactos_count ?? 0,
    oportunidades: duplicada.oportunidades_count ?? 0,
    ciiu_codigo: duplicada.ciiu_codigo,
    clase_riesgo_ul_desc: duplicada.clase_riesgo_ul_desc,
    matricula: duplicada.matricula,
    camara_comercio: duplicada.camara_comercio,
    dominio: duplicada.dominio,
    cantidad_empleados: duplicada.cantidad_empleados,
  }
}

/**
 * The fields the survivor may take from the other one: the ones it does
 * not have. The modal shows them so the choice is informed.
 */
function datosQueFaltan(ganadora: Ficha, perdedora: Ficha): string[] {
  const campos: [keyof Ficha, string][] = [
    ['identificacion', 'el NIT con dígito de verificación'],
    ['ciiu_codigo', 'el CIIU'],
    ['clase_riesgo_ul_desc', 'la clase de riesgo'],
    ['matricula', 'la matrícula'],
    ['camara_comercio', 'la cámara de comercio'],
    ['dominio', 'el dominio'],
    ['cantidad_empleados', 'la cantidad de empleados'],
  ]

  return campos
    .filter(([campo]) => {
      const propio = ganadora[campo]
      const otro = perdedora[campo]
      const vacio = propio === null || propio === undefined || propio === '' || propio === 0
      return vacio && otro !== null && otro !== undefined && otro !== '' && otro !== 0
    })
    .map(([, etiqueta]) => etiqueta)
}

export function UnificarEntidadesModal({ open, entidad, duplicadas, onClose, onResolved }: Props) {
  const fichas = useMemo<Ficha[]>(() => {
    if (!entidad) return []
    return [aFicha(entidad), ...duplicadas.map(aFichaDuplicada)]
  }, [entidad, duplicadas])

  // Por defecto sobrevive la que tiene la forma juridica (la que trae la
  // identificacion): es la que el registro reconoce.
  const [ganadoraId, setGanadoraId] = useState<number | null>(null)

  useEffect(() => {
    if (!open) return
    const conIdentificacion = fichas.find((f) => f.identificacion)
    setGanadoraId(conIdentificacion?.id ?? fichas[0]?.id ?? null)
  }, [open, fichas])

  const perdedoras = fichas.filter((f) => f.id !== ganadoraId)
  const ganadora = fichas.find((f) => f.id === ganadoraId)

  // Los dominios que se contradicen: la ficha que queda solo puede
  // tener uno (el otro se queda en la ficha enterrada).
  const dominios = Array.from(
    new Set(
      fichas
        .map((f) => f.dominio?.trim())
        .filter((d): d is string => !!d),
    ),
  )
  const dominiosDistintos = dominios.length > 1 ? dominios : []

  const fusionar = useMutation({
    mutationFn: async () => {
      // La que sobrevive se queda con todo: se fusiona con cada una de
      // las otras, una por una (cada fusion es su propia transaccion).
      for (const perdedora of perdedoras) {
        await fusionarEntidades(ganadoraId!, perdedora.id)
      }
      return perdedoras.length
    },
    onSuccess: (cuantas) => {
      showToast(
        cuantas === 1
          ? 'Las dos fichas quedaron unificadas'
          : `Las ${cuantas + 1} fichas quedaron unificadas`,
        'success',
      )
      onResolved()
      onClose()
    },
    onError: (err: unknown) => {
      showToast(err instanceof Error ? err.message : 'No se pudo unificar', 'error')
    },
  })

  useEffect(() => {
    if (!open) return
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !fusionar.isPending) {
        e.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open, onClose, fusionar.isPending])

  if (!open || !entidad) return null

  const heredados = ganadora
    ? perdedoras.flatMap((p) => datosQueFaltan(ganadora, p))
    : []

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={() => !fusionar.isPending && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="unificar-modal-title"
    >
      <div
        className="bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-4 p-6 pb-4">
          <div className="shrink-0 w-10 h-10 rounded-full bg-amber-500/10 flex items-center justify-center">
            <AlertTriangle size={20} className="text-amber-400" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 id="unificar-modal-title" className="text-lg font-semibold text-slate-50">
              Unificar las fichas
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              Las dos comparten el NIT del registro: es la misma empresa en dos fichas.
              Elegí cuál queda: se queda con los contactos, las oportunidades y la
              información del registro que le falte.
            </p>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 text-slate-500 hover:text-slate-300 transition-colors"
            aria-label="Cerrar"
            disabled={fusionar.isPending}
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-6 pb-4 space-y-3">
          {fichas.map((ficha) => {
            const queda = ficha.id === ganadoraId
            return (
              <button
                key={ficha.id}
                type="button"
                onClick={() => setGanadoraId(ficha.id)}
                className={`w-full text-left rounded-xl border p-4 transition-colors ${
                  queda
                    ? 'border-teal-500 bg-teal-500/10'
                    : 'border-slate-700 bg-slate-800/60 hover:border-slate-600'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 shrink-0 w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      queda ? 'border-teal-400' : 'border-slate-600'
                    }`}
                  >
                    {queda && <CheckCircle2 size={12} className="text-teal-400" />}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-100 truncate">{ficha.nombre}</span>
                      <span
                        className={`shrink-0 text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                          queda
                            ? 'bg-teal-900/40 text-teal-300 border-teal-800/60'
                            : 'bg-slate-700/50 text-slate-400 border-slate-600/50'
                        }`}
                      >
                        {queda ? 'Esta queda' : 'Esta se elimina'}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-400">
                      {ficha.identificacion ? `NIT ${ficha.identificacion}` : 'Sin NIT con dígito de verificación'}
                      {' · '}
                      {ficha.estado}
                    </div>
                    <div className="mt-1.5 text-xs text-slate-400 flex flex-wrap gap-x-4 gap-y-1">
                      <span>
                        {ficha.contactos} contacto{ficha.contactos === 1 ? '' : 's'}
                      </span>
                      <span>
                        {ficha.oportunidades} oportunidad{ficha.oportunidades === 1 ? '' : 'es'}
                      </span>
                      {ficha.ciiu_codigo && <span>CIIU {ficha.ciiu_codigo}</span>}
                      {ficha.clase_riesgo_ul_desc && <span>Riesgo {ficha.clase_riesgo_ul_desc}</span>}
                      {ficha.matricula && <span>Matrícula {ficha.matricula}</span>}
                      {ficha.dominio && <span>{ficha.dominio}</span>}
                    </div>
                  </div>
                </div>
              </button>
            )
          })}
        </div>

        {heredados.length > 0 && (
          <div className="mx-6 mb-4 rounded-xl border border-teal-800/60 bg-teal-900/20 p-3">
            <div className="flex items-start gap-2">
              <Building2 size={16} className="text-teal-400 mt-0.5 shrink-0" />
              <p className="text-xs text-teal-200">
                La ficha que queda va a heredar de la otra:{' '}
                <span className="font-medium">{heredados.join(', ')}</span>. Lo que ya tiene no se
                toca.
              </p>
            </div>
          </div>
        )}

        {dominiosDistintos.length > 0 && (
          <div className="mx-6 mb-4 rounded-xl border border-amber-800/60 bg-amber-900/20 p-3">
            <div className="flex items-start gap-2">
              <AlertTriangle size={16} className="text-amber-400 mt-0.5 shrink-0" />
              <p className="text-xs text-amber-200">
                Las dos fichas tienen dominios distintos ({dominiosDistintos.join(' y ')}): solo
                queda el de la ficha que sobrevive. El otro no se borra (la ficha enterrada lo
                conserva y la unificación se puede deshacer), pero la ficha viva solo tendra uno.
              </p>
            </div>
          </div>
        )}

        <div className="flex gap-2 px-6 pb-6">
          <button
            onClick={onClose}
            disabled={fusionar.isPending}
            className="flex-1 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-300 text-sm font-medium rounded-lg transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={() => fusionar.mutate()}
            disabled={fusionar.isPending || !ganadoraId}
            className="flex-1 py-2 bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            {fusionar.isPending && <Loader2 size={16} className="animate-spin" />}
            {fusionar.isPending ? 'Unificando...' : 'Unificar'}
          </button>
        </div>
      </div>
    </div>
  )
}
