import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Layers, X } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { useFiltroTenant } from '../context/FiltroTenantContext'
import { getTenants } from '../api/crmApi'

/**
 * The tenant filter of the header.
 *
 * A TENANT is a brand: the entity that has the apps marked. It is NOT
 * the directory of companies, and the difference is the whole point of
 * this widget — offering eight thousand companies here would be
 * offering a filter by client, which is what each screen already has.
 *
 * It is for the SUPER ADMINISTRATOR only: the other roles already see
 * the companies of their own portfolio, and a filter that does not
 * change anything is noise.
 */
export function FiltroTenantWidget() {
  const { role } = useAuth()
  const { tenantId, tenantNombre, setTenant, limpiar } = useFiltroTenant()

  const [abierto, setAbierto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const esSuperAdmin = role?.slug === 'super_admin'

  const { data: tenants, isFetching } = useQuery({
    queryKey: ['filtro-tenants'],
    queryFn: getTenants,
    enabled: abierto && esSuperAdmin,
    // Two brands do not change every minute.
    staleTime: 5 * 60 * 1000,
  })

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

  const lista = tenants?.tenants ?? []

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setAbierto(!abierto)}
        className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm transition-colors ${
          tenantId
            ? 'bg-teal-900/50 border-teal-700 text-teal-200'
            : 'bg-slate-800 border-slate-600 text-slate-400 hover:text-teal-400'
        }`}
        title="Limitar todo el CRM a una marca"
      >
        <Layers size={16} />
        <span className="hidden lg:inline max-w-[9rem] truncate">
          {tenantId ? tenantNombre ?? `Marca #${tenantId}` : 'Todas las marcas'}
        </span>
        <ChevronDown size={14} />
      </button>

      {abierto && (
        <div className="absolute right-0 mt-2 w-80 bg-slate-800 border border-slate-600 rounded-xl shadow-xl overflow-hidden z-50">
          <div className="px-3 py-2 border-b border-slate-700">
            <p className="text-[11px] uppercase tracking-wide text-slate-500">Marcas con apps</p>
          </div>

          <div className="max-h-72 overflow-y-auto">
            {lista.map((tenant) => (
              <button
                key={tenant.id}
                onClick={() => {
                  setTenant(tenant.id, tenant.nombre)
                  setAbierto(false)
                }}
                className="w-full text-left px-3 py-2 text-sm text-slate-200 hover:bg-slate-700 flex items-center gap-2"
              >
                <span className="flex-1 min-w-0">
                  <span className="block truncate">{tenant.nombre}</span>
                  <span className="block text-[11px] text-slate-500">
                    {tenant.clientes.toLocaleString('es-CO')} empresas
                  </span>
                </span>
                <span
                  className="text-[10px] uppercase tracking-wide text-slate-500 border border-slate-600 rounded px-1 py-0.5"
                  title="Línea de negocio de la marca"
                >
                  {tenant.linea ?? 'sin línea'}
                </span>
                {tenantId === tenant.id && <Check size={14} className="text-teal-400" />}
              </button>
            ))}

            {!isFetching && lista.length === 0 && (
              <p className="px-3 py-4 text-sm text-slate-500 text-center">Sin marcas</p>
            )}
          </div>

          {tenantId && (
            <div className="p-2 border-t border-slate-700">
              <button
                onClick={() => {
                  limpiar()
                  setAbierto(false)
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 rounded-lg"
              >
                <X size={14} />
                Ver todas las marcas
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
