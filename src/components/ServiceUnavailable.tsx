import { AlertTriangle, RefreshCw } from 'lucide-react'

interface ServiceUnavailableProps {
  /** Called when the user clicks "Reintentar". Typically `useBackendHealth().refresh`. */
  onRetry: () => void
}

/**
 * Full-viewport overlay shown when the Mercury health probe reports 'down'.
 * The parent page is responsible for deciding when to render this — on 'unauth'
 * the existing mercuryApi 401 interceptor handles the redirect.
 */
export function ServiceUnavailable({ onRetry }: ServiceUnavailableProps) {
  return (
    <div
      role="alertdialog"
      aria-labelledby="service-unavailable-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm"
    >
      <div className="max-w-md w-full mx-4 p-8 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl text-center">
        <div className="flex justify-center mb-4">
          <div className="p-3 rounded-full bg-red-500/10 border border-red-500/30">
            <AlertTriangle className="text-red-400" size={32} />
          </div>
        </div>
        <h2
          id="service-unavailable-title"
          className="text-xl font-semibold text-slate-100 mb-2"
        >
          Sistema fuera de servicio
        </h2>
        <p className="text-sm text-slate-400 mb-6">
          No pudimos conectar con el servidor. Intenta de nuevo en unos segundos.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-500 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <RefreshCw size={16} />
          Reintentar
        </button>
      </div>
    </div>
  )
}
