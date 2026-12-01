import { useEffect, useRef, useState } from 'react'
import { Building2, Check, ChevronDown, X } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { useFiltroEntidad } from '../context/FiltroEntidadContext'
import { getEntidades } from '../api/crmApi'
import type { Entidad } from '../api/types'

/**
 * The entity filter of the header.
 *
 * It is for the SUPER ADMINISTRATOR only: the other roles already see
 * the companies of their own portfolio, and a filter that does not
 * change anything is noise.
 */
export function FiltroEntidadWidget() {
  const { role } = useAuth()
  const { entidadId, entidadNombre, setEntidad, limpiar } = useFiltroEntidad()

  const [abierto, setAbierto] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [seleccionada, setSeleccionada] = useState<Entidad | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  const esSuperAdmin = role?.slug === 'super_admin'

  const { data: entidades, isFetching } = useQuery({
    queryKey: ['filtro-entidades', busqueda],
    queryFn: () => getEntidades({ search: busqueda || undefined, per_page: 12 }),
    enabled: abierto && esSuperAdmin,
  })

  // The name of the entity that was remembered: the list only knows the
  // ones that match the search, so the one that was chosen is asked for
  // by its id.
  useEffect(() => {
    if (!abierto || !entidadId || seleccionada?.id === entidadId) {
      return
    }

    let vigente = true

    getEntidades({ search: '', per_page: 1 }).then(() => undefined).catch(() => undefined)

    void (async () => {
      const { getEntidad } = await import('../api/crmApi')
      const respuesta = await getEntidad(entidadId)

      if (vigente && respuesta?.data) {
        setSeleccionada(respuesta.data)
      }
    })()

    return () => {
      vigente = false
    }
  }, [abierto, entidadId, seleccionada])

  useEffect(() => {
    function clickFuera(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setAbierto(false)
      }
    }

    if (abierto) {
      document.addEventListener('mousedown', clickFuera)
    }

    return () => document.removeEventListener('mousedown', clickFuera)
  }, [abierto])

  if (!esSuperAdmin) {
    return null
  }

  const lista = entidades?.data?.data ?? []

  function elegir(entidad: Entidad) {
    setEntidad(entidad.id, entidad.nombre)
    setSeleccionada(entidad)
    setAbierto(false)
    setBusqueda('')
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setAbierto(!abierto)}
        className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm transition-colors ${
          entidadId
            ? 'bg-teal-900/50 border-teal-700 text-teal-200'
            : 'bg-slate-800 border-slate-600 text-slate-400 hover:text-teal-400'
        }`}
        title="Limitar todo el CRM a una empresa"
      >
        <Building2 size={16} />
        <span className="hidden lg:inline max-w-[9rem] truncate">
          {entidadId ? entidadNombre ?? `#${entidadId}` : 'Todas las entidades'}
        </span>
        <ChevronDown size={14} />
      </button>

      {abierto && (
        <div className="absolute right-0 mt-2 w-80 bg-slate-800 border border-slate-600 rounded-xl shadow-xl overflow-hidden z-50">
          <div className="p-2 border-b border-slate-700">
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar entidad..."
              autoFocus
              className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-slate-200 placeholder-slate-500 focus:outline-none focus:border-teal-500 text-sm"
            />
          </div>

          <div className="max-h-72 overflow-y-auto">
            {lista.map((entidad) => (
              <button
                key={entidad.id}
                onClick={() => elegir(entidad)}
                className="w-full text-left px-3 py-2 text-sm text-slate-200 hover:bg-slate-700 flex items-center gap-2"
              >
                <span className="flex-1 truncate">{entidad.nombre}</span>
                {entidadId === entidad.id && <Check size={14} className="text-teal-400" />}
              </button>
            ))}

            {!isFetching && lista.length === 0 && (
              <p className="px-3 py-4 text-sm text-slate-500 text-center">Sin resultados</p>
            )}
          </div>

          {entidadId && (
            <div className="p-2 border-t border-slate-700">
              <button
                onClick={() => {
                  limpiar()
                  setSeleccionada(null)
                  setAbierto(false)
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 rounded-lg"
              >
                <X size={14} />
                Ver todas las entidades
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
