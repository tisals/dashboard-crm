import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Search, KeyRound, Phone, Mail, CalendarDays } from 'lucide-react'
import {
  getUsuarios,
  createUsuario,
  updateUsuario,
  deleteUsuario,
  getRoles,
  getEntidades,
  getUsuarioEntidades,
  getUserIdentity,
  getApps,
} from '../api/crmApi'
import type { Usuario, UsuarioCreate, Entidad } from '../api/types'
import { SlidePanel } from '../components/SlidePanel'
import { CommonCard } from '../components/CommonCard'
import { ConfirmModal } from '../components/ConfirmModal'
import { showToast } from '../components/Toast'
import { useAuth } from '../context/AuthContext'
import { useDebouncedValue } from '../hooks/useDebouncedValue'

export function UsuariosPage() {
  const navigate = useNavigate()
  const { hasPermission } = useAuth()
  const canManagePermisos = hasPermission('settings-usuarios-permisos', 'read')
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  // The people grouped by where their access comes from: the TEAM (the
  // staff) and the CLIENTS of a brand.
  const [categoria, setCategoria] = useState<'' | 'staff' | 'cliente'>('')
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<Usuario | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Usuario | null>(null)

  const { data: usuariosRes, isLoading } = useQuery({
    queryKey: ['usuarios', search, categoria],
    queryFn: () => getUsuarios({ search: search || undefined, categoria: categoria || undefined }),
  })

  const { data: rolesRes } = useQuery({
    queryKey: ['roles'],
    queryFn: () => getRoles(),
  })

  const usuarios = usuariosRes?.data?.data ?? []
  const roles = rolesRes?.data?.data ?? []

  // The links of the user: the form sends the entities it wants WITH the
  // user and the backend links them in the same act. It used to be a
  // second round trip per entity, which could fail half way and left the
  // user created without its entities.
  const createMutation = useMutation({
    mutationFn: createUsuario,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] })
      if (res.data?.id) {
        queryClient.invalidateQueries({ queryKey: ['usuario-entidades', res.data.id] })
      }
      setShowModal(false)
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Error al crear usuario'
      showToast(msg, 'error')
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<UsuarioCreate> }) =>
      updateUsuario(id, payload),
    onSuccess: (_res, variables) => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] })
      queryClient.invalidateQueries({ queryKey: ['usuario-entidades', variables.id] })
      setShowModal(false)
      setEditing(null)
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Error al actualizar usuario'
      showToast(msg, 'error')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteUsuario,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] })
      showToast('Usuario eliminado', 'success')
      setPendingDelete(null)
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Error al eliminar usuario'
      showToast(msg, 'error')
    },
  })

  function handleEdit(u: Usuario) {
    setEditing(u)
    setShowModal(true)
  }

  function handleDelete(u: Usuario) {
    setPendingDelete(u)
  }

  function handleClose() {
    setShowModal(false)
    setEditing(null)
  }

  return (
    <div className="flex gap-0">
      <div className="flex-1 min-w-0 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-50">Usuarios</h1>
          <p className="text-slate-400">Gestión de usuarios del sistema</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl transition-colors"
        >
          <Plus size={18} />
          Nuevo Usuario
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          placeholder="Buscar usuarios…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
      </div>

      {/* The people grouped by where their access comes from */}
      <div className="flex gap-2">
        {[
          { valor: '', etiqueta: 'Todos' },
          { valor: 'staff', etiqueta: 'Equipo' },
          { valor: 'cliente', etiqueta: 'Clientes' },
        ].map((pestana) => (
          <button
            key={pestana.valor || 'todos'}
            onClick={() => setCategoria(pestana.valor as '' | 'staff' | 'cliente')}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              categoria === pestana.valor
                ? 'bg-teal-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
            }`}
          >
            {pestana.etiqueta}
          </button>
        ))}
      </div>

      {/* Users Grid */}
      <div>
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-slate-800 rounded-xl border border-slate-700 p-4 animate-pulse h-32" />
            ))}
          </div>
        ) : usuarios.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No hay usuarios registrados.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {usuarios.map((u: Usuario) => (
              <CommonCard
                key={u.id}
                title={u.nombre}
                lines={[
                  { icon: <Phone size={12} />, text: u.telefono || 'Sin teléfono' },
                  { icon: <Mail size={12} />, text: u.email },
                  {
                    icon: <CalendarDays size={12} />,
                    text: u.created_at ? `Desde: ${new Date(u.created_at).toLocaleDateString()}` : '—',
                  },
                ]}
                tags={[
                  {
                    // Where the person's access comes from: the team
                    // (staff) or the clients of a brand.
                    label: u.rol?.categoria === 'cliente' ? 'Cliente' : 'Equipo',
                    variant: u.rol?.categoria === 'cliente' ? ('amber' as const) : ('teal' as const),
                  },
                  {
                    label: u.estado,
                    variant: u.estado === 'Activo' ? ('emerald' as const) : ('slate' as const),
                  },
                ]}
                menuItems={[
                  ...(canManagePermisos
                    ? [
                        {
                          icon: <KeyRound size={14} />,
                          label: 'Ver permisos',
                          onClick: () => navigate(`/settings/usuarios/${u.id}/permisos`),
                        },
                      ]
                    : []),
                  {
                    icon: <Pencil size={14} />,
                    label: 'Editar',
                    onClick: () => handleEdit(u),
                  },
                  {
                    icon: <Trash2 size={14} />,
                    label: 'Eliminar',
                    onClick: () => handleDelete(u),
                    danger: true,
                  },
                ]}
              />
            ))}
          </div>
        )}
      </div>

      </div>

      {showModal && (
        <UsuarioFormModal
          usuario={editing}
          roles={roles}
          onClose={handleClose}
          onSubmit={(payload) => {
            if (editing) {
              updateMutation.mutate({ id: editing.id, payload })
            } else {
              createMutation.mutate(payload as UsuarioCreate)
            }
          }}
          isMutating={createMutation.isPending || updateMutation.isPending}
        />
      )}

      <ConfirmModal
        open={!!pendingDelete}
        variant="danger"
        title="Eliminar usuario"
        message={
          pendingDelete ? (
            <>
              ¿Eliminar a <strong className="text-slate-100">{pendingDelete.nombre}</strong>?
              <br />
              <span className="text-slate-400 text-xs">
                Esta acción no se puede deshacer. Se perderán también sus permisos scopados.
              </span>
            </>
          ) : null
        }
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        loading={deleteMutation.isPending}
        onConfirm={() => pendingDelete && deleteMutation.mutate(pendingDelete.id)}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  )
}

// ── Modal Form ─────────────────────────────────────

function UsuarioFormModal({
  usuario,
  roles,
  onClose,
  onSubmit,
  isMutating,
}: {
  usuario: Usuario | null
  roles: { id: number; nombre: string; alcance_app?: string | null; categoria?: 'staff' | 'cliente'; es_bloqueo?: boolean }[]
  onClose: () => void
  onSubmit: (payload: Partial<UsuarioCreate>) => void
  isMutating: boolean
}) {
  const [nombre, setNombre] = useState(usuario?.nombre ?? '')
  const [email, setEmail] = useState(usuario?.email ?? '')
  // El telefono con el que la persona puede entrar (ademas del correo).
  const [telefono, setTelefono] = useState(usuario?.telefono ?? '')
  const [password, setPassword] = useState('')
  const [rolId, setRolId] = useState(usuario?.rol_id ?? roles[0]?.id ?? 1)
  const [estado, setEstado] = useState(usuario?.estado ?? 'Activo')
  // "Sin acceso" no es un tipo de usuario: solo significa algo POR APP
  // (quitarle una app a alguien que la heredaria). En el rol global no
  // tiene sentido, asi que no se ofrece.
  const rolesGlobales = roles.filter((r) => !r.es_bloqueo)
  // The role that manages an APP (the psychologist leader of the BRP
  // assistance): its scope is the whole client list of that app, so the
  // entities assigned do NOT define what it reaches.
  const esRolDeApp = Boolean(roles.find(r => r.id === rolId)?.alcance_app)
  // A CLIENT only reaches the apps of its entity: the CRM refuses to
  // give it the role of an app its entity does not have.
  const esRolDeCliente = roles.find(r => r.id === rolId)?.categoria === 'cliente'
  // The entities the user is assigned to. The link is what gives it the
  // apps of its brand (Vesta, for the BRP assistance).
  const [entidadIds, setEntidadIds] = useState<number[]>([])
  // The entities picked in THIS form. The search clears itself when you
  // pick one, so without keeping it the chip disappears and the pick
  // looks like it did nothing.
  const [elegidas, setElegidas] = useState<Entidad[]>([])
  const [entidadSearch, setEntidadSearch] = useState('')
  // The role the user holds IN each app (the N:M). A user has ONE global
  // role and, in each app he reaches, the role he holds there: the
  // commercial who administers Vesta is a Comercial here and the
  // administrator of that app.
  const [rolesPorApp, setRolesPorApp] = useState<Record<number, number | null>>({})

  const { data: actualesData } = useQuery({
    queryKey: ['usuario-entidades', usuario?.id],
    queryFn: () => getUsuarioEntidades(usuario!.id),
    enabled: !!usuario?.id,
  })

  // The search of the entity is debounced: one request per word typed,
  // not one per key stroke.
  const entidadSearchDebounced = useDebouncedValue(entidadSearch, 300)

  const { data: busquedaData, isFetching: buscandoEntidad } = useQuery({
    // The key carries the PARAMS: with the same key and a different
    // query, React Query keeps the old answer and the search looks
    // frozen (that is what it did when the scope changed).
    queryKey: ['entidades', 'usuario-form', { search: entidadSearchDebounced, para_usuarios: true }],
    // `para_usuarios`: el buscador de la ficha es una busqueda de
    // ADMINISTRACION (encontrar la empresa para vincularla a la cuenta),
    // no la lista de trabajo del comercial: la empresa del cliente no
    // esta en la cartera de quien lo administra.
    queryFn: () => getEntidades({ search: entidadSearchDebounced || undefined, per_page: 8, para_usuarios: true }),
    enabled: entidadSearchDebounced.trim().length >= 2,
  })

  // The apps of the catalog and the role the user holds in each one.
  const { data: appsRes } = useQuery({
    queryKey: ['apps', 'usuario-form'],
    queryFn: () => getApps({ activo: true, per_page: 100 }),
  })

  const { data: identidadRes } = useQuery({
    queryKey: ['usuarios', usuario?.id, 'identity'],
    queryFn: () => getUserIdentity(usuario!.id),
    enabled: !!usuario?.id,
  })

  const actuales = (actualesData?.data ?? []) as Entidad[]
  const busqueda = (busquedaData?.data?.data ?? []) as Entidad[]
  const apps = appsRes?.data?.data ?? []

  useEffect(() => {
    if (actuales.length === 0) return
    // The entities already assigned MERGE with the ones picked now: a
    // refetch of the list must not throw away what the user just chose.
    setEntidadIds(prev => {
      const ids = new Set(actuales.map(e => e.id))
      prev.forEach(id => ids.add(id))
      return [...ids]
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actualesData])

  // The role he holds in each app. The bundle of the user carries it
  // (`apps[].rol_id` is the role he holds THERE, not the global one).
  const appsDelUsuario = identidadRes?.apps ?? []

  useEffect(() => {
    if (appsDelUsuario.length === 0) return
    const mapa: Record<number, number | null> = {}
    for (const a of appsDelUsuario) {
      mapa[a.id] = a.rol_id ?? null
    }
    setRolesPorApp(mapa)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identidadRes])

  const seleccionadas = useMemo(() => {
    const porId = new Map<number, Entidad>()
    // `elegidas` va en la mezcla: la busqueda se limpia al elegir y sin
    // ellas la etiqueta desapareceria (y pareceria que no se eligio nada).
    for (const e of [...actuales, ...elegidas, ...busqueda]) porId.set(e.id, e)
    return entidadIds.map(id => porId.get(id)).filter(Boolean) as Entidad[]
  }, [entidadIds, actuales, elegidas, busqueda])

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!nombre.trim() || !email.trim() || (!usuario && !password.trim())) return

    const payload: Partial<UsuarioCreate> = {
      nombre: nombre.trim(),
      email: email.trim(),
      // El telefono: vacio lo borra (asi se puede quitar).
      telefono: telefono.trim(),
      rol_id: rolId,
      estado,
      entidad_ids: entidadIds,
      // The role he holds in each app: the backend links them in the same
      // act (the N:M between users and apps).
      roles_por_app: Object.entries(rolesPorApp).map(([appId, r]) => ({
        app_id: Number(appId),
        rol_id: r ?? null,
      })),
    }
    if (!usuario) {
      ;(payload as UsuarioCreate).password = password
    } else if (password.trim()) {
      payload.password = password
    }
    onSubmit(payload)
  }

  return (
    <SlidePanel open onClose={onClose} title={usuario ? 'Editar Usuario' : 'Nuevo Usuario'} mode="split">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm text-slate-400 mb-1">Nombre</label>
          <input
            type="text"
            value={nombre}
            onChange={e => setNombre(e.target.value)}
            required
            className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div>
          <label className="block text-sm text-slate-400 mb-1">Email</label>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div>
          <label className="block text-sm text-slate-400 mb-1">
            Teléfono (con este también puede entrar)
          </label>
          <input
            type="tel"
            value={telefono}
            onChange={e => setTelefono(e.target.value)}
            placeholder="313 494 1237"
            className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Un móvil colombiano: 10 dígitos, con o sin el +57. Es el otro modo de entrar.
          </p>
        </div>

        <div>
          <label className="block text-sm text-slate-400 mb-1">
            {usuario ? 'Contraseña (dejar vacío para no cambiar)' : 'Contraseña'}
          </label>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required={!usuario}
            className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div>
          <label className="block text-sm text-slate-400 mb-1">Rol</label>
          <select
            value={rolId}
            onChange={e => setRolId(Number(e.target.value))}
            className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            {rolesGlobales.map(r => (
              <option key={r.id} value={r.id}>{r.nombre}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm text-slate-400 mb-1">Estado</label>
          <select
            value={estado}
            onChange={e => setEstado(e.target.value)}
            className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            <option value="Activo">Activo</option>
            <option value="Inactivo">Inactivo</option>
          </select>
        </div>

        <div>
          <label className="block text-sm text-slate-400 mb-1">
            Entidades asignadas
            <span className="ml-2 text-xs text-slate-500">
              {esRolDeApp
                ? '(el alcance de este rol lo da la app: ve todos sus clientes)'
                : '(con la entidad llega a las apps de su marca)'}
            </span>
          </label>

          {seleccionadas.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2">
              {seleccionadas.map(e => (
                <span
                  key={e.id}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-teal-700/30 border border-teal-700 text-xs text-teal-200"
                >
                  {e.nombre}
                  <button
                    type="button"
                    onClick={() => {
                      setElegidas(prev => prev.filter(x => x.id !== e.id))
                      setEntidadIds(prev => prev.filter(id => id !== e.id))
                    }}
                    className="text-teal-300 hover:text-red-400 transition-colors"
                    title="Quitar"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          {esRolDeApp && (
            <p className="mb-2 text-xs text-amber-300/80 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
              Este rol alcanza todos los clientes de su app. Asignarle entidades es opcional: solo
              lo necesita si debe entrar a la app como usuario de una empresa concreta.
            </p>
          )}

          <input
            type="text"
            value={entidadSearch}
            onChange={e => setEntidadSearch(e.target.value)}
            placeholder="Buscar entidad por nombre o NIT…"
            className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />

          {busqueda.length > 0 && (
            <div className="mt-1 max-h-40 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900">
              {busqueda.map(e => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => {
                    setElegidas(prev => (prev.some(x => x.id === e.id) ? prev : [...prev, e]))
                    setEntidadIds(prev => (prev.includes(e.id) ? prev : [...prev, e.id]))
                    setEntidadSearch('')
                  }}
                  className="block w-full text-left px-3 py-2 text-sm text-slate-200 hover:bg-slate-800"
                >
                  {e.nombre}
                  <span className="ml-2 text-xs text-slate-500">{e.identificacion || e.dominio || ''}</span>
                </button>
              ))}
            </div>
          )}

          {/* Without this the search was SILENT: no results, no loading,
              nothing. The screen looked broken instead of empty. */}
          {entidadSearch.trim().length >= 2 && busqueda.length === 0 && (
            <p className="mt-1 px-3 py-2 text-xs text-slate-500">
              {buscandoEntidad
                ? 'Buscando…'
                : `Sin resultados para «${entidadSearch.trim()}».`}
            </p>
          )}
        </div>

        {/* The role in each app (the N:M). A user has ONE global role and
            a role in each app he reaches: the commercial who administers
            Vesta is a Comercial here and the administrator of that app. */}
        <div>
          <label className="block text-sm text-slate-400 mb-1">
            Rol por app
            <span className="ml-2 text-xs text-slate-500">
              (sin rol propio en una app, usa el global)
            </span>
          </label>

          {esRolDeCliente && (
            <p className="mb-2 text-[11px] text-amber-300/70">
              Este usuario es Cliente: solo puede tener el rol de las apps de su entidad. El CRM
              rechaza las demás.
            </p>
          )}

          {apps.length === 0 ? (
            <p className="text-xs text-slate-500">No hay apps activas.</p>
          ) : (
            <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 divide-y divide-slate-700/60">
              {apps.map((a) => {
                const actual = rolesPorApp[a.id] ?? null
                const esAdminDeLaApp = roles.find((r) => r.id === actual)?.alcance_app != null
                const esBloqueo = roles.find((r) => r.id === actual)?.es_bloqueo === true

                return (
                  <div key={a.id} className="flex items-center gap-3 px-3 py-2">
                    <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-700/50 text-slate-300">
                      {a.slug}
                    </span>
                    <span className="text-xs text-slate-400 truncate flex-1">{a.nombre}</span>
                    <select
                      value={actual ?? ''}
                      onChange={(e) =>
                        setRolesPorApp((prev) => ({
                          ...prev,
                          [a.id]: e.target.value === '' ? null : Number(e.target.value),
                        }))
                      }
                      className={`px-2 py-1 rounded-lg text-xs font-medium border transition-colors ${
                        esBloqueo
                          ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                          : esAdminDeLaApp
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                            : actual
                              ? 'bg-teal-500/10 text-teal-300 border-teal-500/30'
                              : 'bg-slate-800 text-slate-400 border-slate-600'
                      }`}
                    >
                      <option value="">Sin rol (usa el global)</option>
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-xl transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isMutating}
            className="flex-1 px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl transition-colors disabled:opacity-50"
          >
            {isMutating ? 'Guardando…' : usuario ? 'Actualizar' : 'Crear'}
          </button>
        </div>
      </form>
    </SlidePanel>
  )
}
