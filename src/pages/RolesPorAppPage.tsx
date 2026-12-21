import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Shield, Users, X, ChevronDown, Ban } from 'lucide-react'
import { getApps, getAppRoles, getRoles, assignUserAppRol, removeUserAppRol } from '../api/crmApi'
import { showToast } from '../components/Toast'
import type { AppCatalog } from '../api/types'

/**
 * The administration of the roles BY APP.
 *
 * A user has ONE global role in the CRM (Comercial, Cliente, ...) and, in
 * each app he reaches, the role he holds THERE: Patricia Moreno is a
 * Comercial in the CRM and the administrator of Vesta, and that is what
 * this screen says.
 *
 * The relation is N:M between users and apps: the same user can be a
 * Comercial in Mercury and the administrator of Vesta.
 *
 * The app declares which of the roles of the house are ITS administrators
 * (the backend answers `administradores`); those are marked, so it is
 * clear what "admin de esta app" means here.
 */
export default function RolesPorAppPage() {
  const queryClient = useQueryClient()
  const [appId, setAppId] = useState<number | null>(null)
  const [busqueda, setBusqueda] = useState('')

  const { data: appsRes } = useQuery({
    queryKey: ['apps', 'roles-por-app'],
    queryFn: () => getApps({ activo: true, per_page: 100 }),
  })

  // The catalog of the roles of the house: the same for every row.
  const { data: catalogoRes } = useQuery({
    queryKey: ['roles'],
    queryFn: () => getRoles({ per_page: 100 }),
  })

  const roles = catalogoRes?.data?.data ?? []
  const apps: AppCatalog[] = appsRes?.data?.data ?? []

  const { data: appRolesRes, isLoading } = useQuery({
    queryKey: ['apps', appId, 'roles'],
    queryFn: () => getAppRoles(appId!),
    enabled: appId !== null,
  })

  const asignarMut = useMutation({
    mutationFn: ({ usuarioId, rolId }: { usuarioId: number; rolId: number }) =>
      assignUserAppRol(usuarioId, appId!, rolId),
    onSuccess: () => {
      showToast('Rol asignado en la app', 'success')
      queryClient.invalidateQueries({ queryKey: ['apps', appId, 'roles'] })
    },
    onError: (err: unknown) => {
      showToast(err instanceof Error ? err.message : 'Error al asignar el rol', 'error')
    },
  })

  const quitarMut = useMutation({
    mutationFn: ({ usuarioId }: { usuarioId: number }) => removeUserAppRol(usuarioId, appId!),
    onSuccess: () => {
      showToast('Rol quitado (vuelve al global)', 'success')
      queryClient.invalidateQueries({ queryKey: ['apps', appId, 'roles'] })
    },
    onError: (err: unknown) => {
      showToast(err instanceof Error ? err.message : 'Error al quitar el rol', 'error')
    },
  })

  const app = apps.find((a) => a.id === appId)
  const administradores: string[] = appRolesRes?.administradores ?? []

  const usuarios = useMemo(() => {
    const lista = appRolesRes?.usuarios ?? []
    const q = busqueda.trim().toLowerCase()
    if (!q) return lista
    return lista.filter(
      (u) =>
        u.nombre.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
    )
  }, [appRolesRes, busqueda])

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-50">Roles por app</h1>
        <p className="text-slate-400 mt-0.5">
          El rol que cada persona tiene <span className="text-slate-300">dentro</span> de cada app.
          En el CRM todos tienen un rol global; acá se dice quién administra cada app.
        </p>
      </div>

      {/* Apps */}
      <div className="border-b border-slate-700 overflow-x-auto">
        <nav className="flex gap-1 -mb-px" aria-label="Apps">
          {apps.map((a) => {
            const isActive = a.id === appId
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => setAppId(a.id)}
                className={`group inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  isActive
                    ? 'border-teal-500 text-teal-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-600'
                }`}
              >
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-700/50">
                  {a.slug}
                </span>
                <span>{a.nombre}</span>
              </button>
            )
          })}
        </nav>
      </div>

      {appId === null ? (
        <div className="bg-slate-800 rounded-2xl border border-slate-700 p-12 text-center">
          <p className="text-slate-400 text-sm">Elegí una app para ver quién la administra.</p>
        </div>
      ) : isLoading ? (
        <div className="bg-slate-800 rounded-2xl border border-slate-700 p-6 animate-pulse space-y-3">
          <div className="h-5 w-48 bg-slate-700 rounded" />
          <div className="h-24 bg-slate-700 rounded-lg" />
        </div>
      ) : (
        <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-700 flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[200px]">
              <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                <Users size={15} className="text-teal-400" />
                Quién llega a {app?.nombre}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {usuarios.length} persona{usuarios.length === 1 ? '' : 's'} · administradores de esta
                app: {administradores.length ? administradores.join(', ') : 'ninguno'}
              </p>
            </div>
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar persona…"
              className="flex-1 min-w-[180px] max-w-xs px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-teal-500"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-700">
                  <th className="px-5 py-2.5 font-medium">Persona</th>
                  <th className="px-5 py-2.5 font-medium">Rol en el CRM</th>
                  <th className="px-5 py-2.5 font-medium">Rol en {app?.slug}</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u) => (
                  <tr key={u.usuario_id} className="border-b border-slate-700/60 last:border-0">
                    <td className="px-5 py-3">
                      <div className="text-slate-200 font-medium">{u.nombre}</div>
                      <div className="text-xs text-slate-500">{u.email}</div>
                    </td>
                    <td className="px-5 py-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-700/60 text-slate-300 border border-slate-600">
                        {u.rol_global.nombre}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <RolEnAppSelect
                          actual={u.rol_en_la_app}
                          global={u.rol_global.nombre}
                          esAdmin={u.es_admin_de_la_app}
                          esBloqueo={u.es_bloqueo}
                          roles={roles}
                          disabled={asignarMut.isPending || quitarMut.isPending}
                          onChange={(rolId) =>
                            rolId === null
                              ? quitarMut.mutate({ usuarioId: u.usuario_id })
                              : asignarMut.mutate({ usuarioId: u.usuario_id, rolId })
                          }
                        />
                        {u.rol_en_la_app && (
                          <button
                            type="button"
                            title="Quitar el rol de esta app (vuelve al global)"
                            onClick={() => quitarMut.mutate({ usuarioId: u.usuario_id })}
                            className="text-slate-500 hover:text-red-400 transition-colors"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {usuarios.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-5 py-10 text-center text-slate-500 text-sm">
                      Nadie llega a esta app todavía.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * The selector of the role the user holds in the app.
 *
 * It shows the roles of the house, marking the ones that are the
 * administrators of THIS app (the backend says which ones).
 */
function RolEnAppSelect({
  actual,
  global,
  esAdmin,
  esBloqueo,
  roles,
  disabled,
  onChange,
}: {
  actual: { id: number; nombre: string } | null
  global: string
  esAdmin: boolean
  esBloqueo: boolean
  roles: { id: number; nombre: string }[]
  disabled: boolean
  onChange: (rolId: number | null) => void
}) {
  return (
    <div className="relative inline-flex items-center">
      <select
        value={actual?.id ?? ''}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
        className={`appearance-none pr-8 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
          esBloqueo
            ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
            : esAdmin
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
              : actual
                ? 'bg-teal-500/10 text-teal-300 border-teal-500/30'
                : 'bg-slate-800 text-slate-400 border-slate-600'
        } disabled:opacity-50`}
      >
        <option value="">Sin rol (usa {global})</option>
        {roles.map((r) => (
          <option key={r.id} value={r.id}>
            {r.nombre}
          </option>
        ))}
      </select>
      <ChevronDown size={13} className="absolute right-2 pointer-events-none text-slate-400" />
      {esBloqueo ? (
        <span title="No tiene acceso a esta app" className="ml-2 text-rose-400">
          <Ban size={13} />
        </span>
      ) : esAdmin ? (
        <span title="Es administrador de esta app" className="ml-2 text-emerald-400">
          <Shield size={13} />
        </span>
      ) : null}
    </div>
  )
}
