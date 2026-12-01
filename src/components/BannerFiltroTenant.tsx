import { Layers, X } from 'lucide-react'
import { useFiltroTenant } from '../context/FiltroTenantContext'

/**
 * The banner of the TENANT filter.
 *
 * Without it, a screen that shows three rows instead of three thousand
 * looks like a screen with no data. The administrator has to know that
 * the filter of the header is what is limiting what he sees, and how to
 * get out of it.
 */
export function BannerFiltroTenant() {
  const { tenantId, tenantNombre, limpiar } = useFiltroTenant()

  if (!tenantId) {
    return null
  }

  return (
    <div className="flex items-center gap-3 px-4 py-2 bg-teal-900/40 border-b border-teal-800/60 text-sm text-teal-100">
      <Layers size={16} className="shrink-0 text-teal-300" />
      <span>
        Estás viendo solo <strong className="font-semibold">{tenantNombre ?? `la marca #${tenantId}`}</strong>.
      </span>
      <button
        onClick={limpiar}
        className="ml-auto flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-800/60 hover:bg-teal-700 text-teal-100 text-xs"
      >
        <X size={13} />
        Ver todas las marcas
      </button>
    </div>
  )
}
