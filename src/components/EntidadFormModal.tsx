import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
  createEntidad,
  updateEntidad,
  getCiudades,
  getCiudad,
  getUsuarios,
  getEntidadUsuarios,
  assignEntidadUsuario,
  removeEntidadUsuario,
  getMaestros,
  enriquecerEntidad,
} from '../api/crmApi'
import type { Entidad, EntidadCreate, Ciudad, Usuario, Maestro } from '../api/types'
import { SlidePanel } from './SlidePanel'
import { Search } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { showToast } from './Toast'

interface EntidadFormModalProps {
  entidad?: Entidad
  onSuccess: () => void
  onClose: () => void
  mode?: 'overlay' | 'split'
}

type FormState = {
  tipo_persona: string
  tipo_id: string
  identificacion: string
  nombre: string
  nombre_comercial: string
  direccion: string
  ciudad_cod: string
  dominio: string
  linea_negocio: string
  email: string
  telefono: string
  cantidad_empleados: string
  rut: string
  logo: string
  estado: string
  /** IDs de los comerciales asignados a esta entidad (PK compuesta en entidad_usuario). */
  usuario_ids: number[]
  /** ID seleccionado en el dropdown para agregar (transitorio, no persistido). */
  nuevo_comercial_id: string
  /** La clase de riesgo (lo que el registro no publica de todos). */
  clase_riesgo_ul_num: string
  clase_riesgo_ul_desc: string
}

type FormErrors = Partial<Record<keyof FormState | '_global' | '_assignment', string>>

export function EntidadFormModal({ entidad, onSuccess, onClose, mode = 'overlay' }: EntidadFormModalProps) {
  const isEdit = !!entidad
  const { hasPermission } = useAuth()
  // The enrichment (the registry lookup) is an administration: whoever
  // administers the directory can ask for it and correct what it brought.
  const puedeEnriquecer = hasPermission('directorio', 'update')
  const [form, setForm] = useState<FormState>({
    tipo_persona: 'Natural',
    tipo_id: '',
    identificacion: '',
    nombre: '',
    nombre_comercial: '',
    direccion: '',
    ciudad_cod: '',
    dominio: '',
    linea_negocio: '',
    email: '',
    telefono: '',
    cantidad_empleados: '',
    rut: '',
    logo: '',
    estado: 'Prospecto',
    usuario_ids: [],
    nuevo_comercial_id: '',
    clase_riesgo_ul_num: '',
    clase_riesgo_ul_desc: '',
  })
  const [errors, setErrors] = useState<FormErrors>({})
  const [loading, setLoading] = useState(false)
  const [ciudadSearch, setCiudadSearch] = useState('')
  const [showCiudadDropdown, setShowCiudadDropdown] = useState(false)
  const [selectedCiudadNombre, setSelectedCiudadNombre] = useState('')
  const ciudadRef = useRef<HTMLDivElement>(null)

  // Fetch active users for assignment dropdown
  const { data: usuariosData } = useQuery({
    queryKey: ['usuarios', 'list'],
    queryFn: () => getUsuarios({ per_page: 100 }),
  })
  const usuarios: Usuario[] = (usuariosData?.data as any)?.data ?? usuariosData?.data ?? []
  const comerciales = usuarios.filter(u => u.estado === 'Activo')

  // Fetch entity stages from maestro table
  const { data: etapasData } = useQuery({
    queryKey: ['maestros', 'etapa_contacto'],
    queryFn: () => getMaestros({ campo: 'Etapa_contacto', per_page: 100 }),
  })
  const etapasContacto: Maestro[] = (etapasData as any)?.data?.data ?? []
  const estadoOptions = etapasContacto.filter(e => e.habilitado !== '0')

  // Get currently assigned user for this entity if editing
  const { data: assignedUsersRes, isFetched: assignedFetched } = useQuery({
    queryKey: ['entidad-usuarios', entidad?.id],
    queryFn: () => getEntidadUsuarios(entidad!.id),
    enabled: !!entidad?.id,
  })
  // Memoize para que la referencia no cambie en cada render (evita bucles de useEffect)
  const assignedUsers: any[] = useMemo(
    () => (Array.isArray(assignedUsersRes?.data) ? assignedUsersRes!.data : []),
    [assignedUsersRes]
  )
  // Snapshot inicial de IDs — se captura UNA sola vez por entidad, SOLO después de
  // que la query haya terminado. Antes, el `useEffect` corría antes de que la query
  // resolviera, dejaba `initialAssignedUserIds = []` y `form.usuario_ids = []`,
  // y al guardar se borraba todo (toRemove = oldIds).
  const [initialAssignedUserIds, setInitialAssignedUserIds] = useState<number[]>([])
  const [assignedLoadedFor, setAssignedLoadedFor] = useState<number | null>(null)

  useEffect(() => {
    // Solo popular si la query ya terminó Y es la primera vez para esta entidad.
    if (
      entidad?.id &&
      assignedFetched &&
      assignedLoadedFor !== entidad.id
    ) {
      const ids = assignedUsers.map((u: any) => u.id)
      console.log('[EntidadFormModal] Cargando comerciales iniciales para entidad', entidad.id, '→', ids)
      setInitialAssignedUserIds(ids)
      setForm(prev => ({ ...prev, usuario_ids: ids }))
      setAssignedLoadedFor(entidad.id)
    }
  }, [entidad?.id, assignedFetched, assignedLoadedFor, assignedUsers])

  // Buscar ciudades con el texto ingresado
  const { data: ciudadesData, isLoading: loadingCiudades } = useQuery({
    queryKey: ['ciudades', ciudadSearch],
    queryFn: () => getCiudades({ search: ciudadSearch || undefined, per_page: 50 }),
  })
  const ciudades: Ciudad[] = (ciudadesData?.data as any)?.data ?? []

  // Cerrar dropdown al hacer clic fuera
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ciudadRef.current && !ciudadRef.current.contains(e.target as Node)) {
        setShowCiudadDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Cargar nombre de ciudad cuando se edita una entidad con ciudad_cod
  useEffect(() => {
    if (entidad?.ciudad_cod) {
      getCiudad(entidad.ciudad_cod).then(res => {
        const c = (res.data as any)?.data ?? res.data
        if (c?.nombre) setSelectedCiudadNombre(c.nombre)
      }).catch(() => {})
    }
  }, [entidad?.ciudad_cod])

  const handleCiudadInputChange = useCallback((value: string) => {
    setCiudadSearch(value)
    setShowCiudadDropdown(true)
    if (!value.trim()) {
      setForm(prev => ({ ...prev, ciudad_cod: '' }))
    }
  }, [])

  // Solo resetear el form cuando cambia el ID de la entidad (no en cada render),
// porque `entidad` es un objeto que cambia de referencia en cada render del padre
// y pisaría `usuario_ids` después de que carguemos los comerciales asignados.
const lastEntidadIdRef = useRef<number | null>(null)
useEffect(() => {
  if (!entidad) return
  if (lastEntidadIdRef.current === entidad.id) return // mismo entity, no resetear
  lastEntidadIdRef.current = entidad.id

  setForm({
    tipo_persona: entidad.tipo_persona === 'Juridica' ? 'Juridica' : 'Natural',
    tipo_id: entidad.tipo_id ?? '',
    identificacion: entidad.identificacion ?? '',
    nombre: entidad.nombre ?? '',
    nombre_comercial: entidad.nombre_comercial ?? '',
    direccion: entidad.direccion ?? '',
    ciudad_cod: entidad.ciudad_cod ?? '',
    dominio: entidad.dominio ?? '',
    linea_negocio: entidad.linea_negocio ?? '',
    email: entidad.email ?? '',
    telefono: entidad.telefono ?? '',
    cantidad_empleados: entidad.cantidad_empleados?.toString() ?? '',
    rut: entidad.rut ?? '',
    logo: entidad.logo ?? '',
    estado: entidad.estado ?? 'Prospecto',
    usuario_ids: [], // se populará desde el useEffect de comerciales cuando cargue la query
    nuevo_comercial_id: '',
    clase_riesgo_ul_num: entidad.clase_riesgo_ul_num?.toString() ?? '',
    clase_riesgo_ul_desc: entidad.clase_riesgo_ul_desc ?? '',
  })
  // Resetear también el snapshot de comerciales para la nueva entidad
  setInitialAssignedUserIds([])
  setAssignedLoadedFor(null)
}, [entidad?.id])

  /**
   * Ask the registry for this company (on demand, not in a batch).
   */
  const enriquecerMut = useMutation({
    mutationFn: () => enriquecerEntidad(entidad!.id),
    onSuccess: () => {
      showToast('Enriquecimiento solicitado', 'success')
      onSuccess()
    },
    onError: (err: unknown) => {
      showToast(err instanceof Error ? err.message : 'No se pudo enriquecer', 'error')
    },
  })

  function validate(): boolean {    const errs: FormErrors = {}
    // NIT/identificación NO es obligatorio (es opcional para prospectos sin formalizar)
    if (!form.nombre?.trim()) errs.nombre = 'El nombre es obligatorio'
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      errs.email = 'Email inválido'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validate()) return
    setLoading(true)
    try {
      const payload: EntidadCreate = {
        nombre: form.nombre?.trim() ?? '',
        identificacion: form.identificacion?.trim() ?? '',
        tipo_persona: form.tipo_persona as 'Natural' | 'Juridica',
        tipo_id: form.tipo_id || undefined,
        nombre_comercial: form.nombre_comercial.trim() || undefined,
        estado: form.estado as any,
        email: form.email || undefined,
        telefono: form.telefono || undefined,
        cantidad_empleados: form.cantidad_empleados ? Number(form.cantidad_empleados) : undefined,
        ciudad_cod: form.ciudad_cod || undefined,
        direccion: form.direccion || undefined,
        dominio: form.dominio || undefined,
        linea_negocio: form.linea_negocio || undefined,
        rut: form.rut || undefined,
        logo: form.logo || undefined,
        // The enrichment annex (the CRM accepts it for whoever can
        // administer the enrichment).
        clase_riesgo_ul_num: form.clase_riesgo_ul_num
          ? Number(form.clase_riesgo_ul_num)
          : undefined,
        clase_riesgo_ul_desc: form.clase_riesgo_ul_desc || undefined,
      }
      let savedEntity: Entidad
      if (isEdit) {
        const res = await updateEntidad(entidad!.id, payload)
        savedEntity = res.data ?? entidad!
      } else {
        const res = await createEntidad(payload)
        savedEntity = res.data!
      }

      // Sync comerciales asignados (lista de IDs)
      const newIds = form.usuario_ids
      const oldIds = initialAssignedUserIds
      const toAdd = newIds.filter((id) => !oldIds.includes(id))
      const toRemove = oldIds.filter((id) => !newIds.includes(id))

      console.log('[EntidadFormModal] Sync comerciales:', {
        entidadId: savedEntity.id,
        oldIds,
        newIds,
        toAdd,
        toRemove,
      })

      const errors: string[] = []
      // Helper: ignora errores idempotentes (404=no existe, 409=ya existe)
      // porque después de un save previo, el estado puede ya estar como queremos
      const isIdempotentError = (e: any) => {
        const status = e?.response?.status
        return status === 404 || status === 409
      }
      const describeErr = (e: any, prefix: string) => {
        const status = e?.response?.status
        const msg = (e?.response?.data?.message ?? e?.response?.data?.error ?? e?.message ?? '').toString()
        return status ? `${prefix} (HTTP ${status}): ${msg}` : `${prefix}: ${msg}`
      }

      for (const uid of toRemove) {
        try {
          await removeEntidadUsuario({ usuario_id: uid, entidad_id: savedEntity.id })
        } catch (e: any) {
          if (isIdempotentError(e)) continue // ya estaba borrado, ok
          errors.push(describeErr(e, `Quitar usuario ${uid}`))
        }
      }
      for (const uid of toAdd) {
        try {
          await assignEntidadUsuario({ usuario_id: uid, entidad_id: savedEntity.id })
        } catch (e: any) {
          if (isIdempotentError(e)) continue // ya estaba asignado, ok
          errors.push(describeErr(e, `Asignar usuario ${uid}`))
        }
      }

      if (errors.length) {
        setErrors({ _assignment: errors.join(' | ') })
        setLoading(false)
        return
      }

      onSuccess()
      onClose()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { errors?: Record<string, string[]>; error?: string } } }
      const serverErrors = axiosErr?.response?.data?.errors
      if (serverErrors) {
        const mapped: FormErrors = {}
        for (const [key, msgs] of Object.entries(serverErrors)) {
          mapped[key as keyof FormErrors] = msgs[0]
        }
        setErrors(mapped)
      } else {
        setErrors({ nombre: axiosErr?.response?.data?.error ?? 'Error al guardar' })
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <SlidePanel open onClose={onClose} title={isEdit ? 'Editar Entidad' : 'Nueva Entidad'} mode={mode}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {errors._global && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-red-400 text-sm">
            {errors._global}
          </div>
        )}
        {errors._assignment && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3 text-amber-300 text-sm">
            {errors._assignment}
          </div>
        )}
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm text-slate-400 mb-1">Tipo de persona *</label>
            <select value={form.tipo_persona} onChange={(e) => setForm({...form, tipo_persona: e.target.value})}
              className="w-full px-3 py-2.5 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500">
              <option value="Natural">Natural</option>
              <option value="Juridica">Jurídica</option>
            </select>
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Tipo ID</label>
            <select value={form.tipo_id} onChange={(e) => setForm({...form, tipo_id: e.target.value})}
              className="w-full px-3 py-2.5 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500">
              <option value="">Seleccionar...</option>
              <option value="NIT">NIT</option>
              <option value="CC">Cédula de Ciudadanía</option>
              <option value="CE">Cédula de Extranjería</option>
              <option value="TI">Tarjeta de Identidad</option>
              <option value="RUT">RUT</option>
            </select>
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Identificación</label>
            <input type="text" value={form.identificacion} onChange={(e) => setForm({...form, identificacion: e.target.value})}
              className="w-full px-3 py-2.5 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500" />
            {errors.identificacion && <p className="text-red-400 text-xs mt-1">{errors.identificacion}</p>}
            {!form.identificacion && entidad?.nit && (
              <p className="text-slate-500 text-xs mt-1">
                NIT en el registro nacional: {entidad.nit}
              </p>
            )}
          </div>
        </div>

        {/* The public data of the registry (and the button to ask for it) */}
        {(entidad?.nit || entidad?.ciiu_codigo || entidad?.enrichment_status) && (
          <div className="rounded-xl border border-slate-700 bg-slate-800/40 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <label className="text-sm text-slate-300">Datos del registro público</label>
              {isEdit && puedeEnriquecer && (
                <button
                  onClick={() => enriquecerMut.mutate()}
                  disabled={enriquecerMut.isPending}
                  className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-slate-200 text-xs font-medium rounded-lg transition-colors"
                >
                  {enriquecerMut.isPending ? 'Buscando...' : 'Enriquecer'}
                </button>
              )}
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              <Dato valor={entidad?.nit} etiqueta="NIT" />
              <Dato valor={entidad?.ciiu_codigo} etiqueta="Actividad (CIIU)" />
              <Dato valor={entidad?.sector_economico} etiqueta="Sector" />
              <Dato valor={entidad?.camara_comercio} etiqueta="Cámara" />
              <Dato valor={entidad?.matricula} etiqueta="Matrícula" />
              <Dato valor={entidad?.estado_registro} etiqueta="Estado en el registro" />
              <Dato valor={entidad?.enrichment_status} etiqueta="Enriquecimiento" />
            </dl>

            {/* The risk class: the registry does not publish it for every
                company, and a human knows better. */}
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Clase de riesgo (ARL)
              </label>
              <div className="flex gap-2">
                <select
                  value={form.clase_riesgo_ul_num}
                  onChange={(e) => {
                    const numero = e.target.value
                    const romanos = ['', 'I', 'II', 'III', 'IV', 'V']
                    setForm({
                      ...form,
                      clase_riesgo_ul_num: numero,
                      clase_riesgo_ul_desc: numero ? romanos[Number(numero)] : '',
                    })
                  }}
                  disabled={!puedeEnriquecer}
                  className="flex-1 px-3 py-2 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500 disabled:opacity-60"
                >
                  <option value="">Sin definir</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {['I', 'II', 'III', 'IV', 'V'][n - 1]}
                    </option>
                  ))}
                </select>
                {form.clase_riesgo_ul_desc && (
                  <span className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-300 text-xs self-center">
                    {form.clase_riesgo_ul_desc}
                  </span>
                )}
              </div>
              {!puedeEnriquecer && (
                <p className="text-slate-500 text-xs mt-1">
                  Solo quien administra el directorio puede corregirlo.
                </p>
              )}
            </div>
          </div>
        )}
        <div>
          <label className="block text-sm text-slate-400 mb-1">Nombre *</label>
          <input type="text" value={form.nombre} onChange={(e) => setForm({...form, nombre: e.target.value})}
            className="w-full px-3 py-2.5 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500" />
          {errors.nombre && <p className="text-red-400 text-xs mt-1">{errors.nombre}</p>}
        </div>
        <div>
          <label className="block text-sm text-slate-400 mb-1">Nombre comercial</label>
          <input type="text" value={form.nombre_comercial} onChange={(e) => setForm({...form, nombre_comercial: e.target.value})}
            className="w-full px-3 py-2.5 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-slate-400 mb-1">Dominio</label>
            <input type="text" value={form.dominio} onChange={(e) => setForm({...form, dominio: e.target.value})}
              placeholder="ej: tecnoinnsoft.com"
              className="w-full px-3 py-2.5 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500" />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Línea de negocio</label>
            <input type="text" value={form.linea_negocio} onChange={(e) => setForm({...form, linea_negocio: e.target.value})}
              placeholder="ej: Seguridad y Salud en el Trabajo"
              className="w-full px-3 py-2.5 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div ref={ciudadRef} className="relative">
            <label className="block text-sm text-slate-400 mb-1">Ciudad</label>
            <div className="relative">
              <input
                type="text"
                value={selectedCiudadNombre || ciudadSearch}
                onChange={(e) => handleCiudadInputChange(e.target.value)}
                onFocus={() => setShowCiudadDropdown(true)}
                placeholder="Buscar ciudad..."
                className="w-full px-3 py-2.5 pl-9 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500"
              />
              <Search size={16} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            </div>
            {showCiudadDropdown && (
              <div className="absolute z-50 mt-1 w-full bg-slate-800 border border-slate-600 rounded-xl max-h-48 overflow-y-auto shadow-xl">
                {loadingCiudades ? (
                  <div className="p-3 text-sm text-slate-500 text-center">Buscando...</div>
                ) : ciudades.length === 0 ? (
                  <div className="p-3 text-sm text-slate-500 text-center">Sin resultados</div>
                ) : (
                  ciudades.map((c) => (
                    <button
                      key={c.cod_municipio}
                      type="button"
                      onClick={() => {
                        setForm(prev => ({ ...prev, ciudad_cod: c.cod_municipio }))
                        setSelectedCiudadNombre(c.nombre)
                        setCiudadSearch('')
                        setShowCiudadDropdown(false)
                      }}
                      className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-700 transition-colors ${
                        form.ciudad_cod === c.cod_municipio ? 'bg-slate-700 text-teal-400' : 'text-slate-300'
                      }`}
                    >
                      {c.nombre}{c.departamento ? `, ${c.departamento}` : ''}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Estado</label>
            <select value={form.estado} onChange={(e) => setForm({...form, estado: e.target.value})}
              className="w-full px-3 py-2.5 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500">
              <option value="">Seleccionar...</option>
              {estadoOptions.map(e => (
                <option key={e.id} value={e.nombre}>{e.nombre}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-sm text-slate-400 mb-1">Dirección</label>
          <input type="text" value={form.direccion} onChange={(e) => setForm({...form, direccion: e.target.value})}
            className="w-full px-3 py-2.5 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-slate-400 mb-1">Email</label>
            <input type="email" value={form.email} onChange={(e) => setForm({...form, email: e.target.value})}
              className="w-full px-3 py-2.5 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500" />
            {errors.email && <p className="text-red-400 text-xs mt-1">{errors.email}</p>}
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Teléfono</label>
            <input type="text" value={form.telefono} onChange={(e) => setForm({...form, telefono: e.target.value})}
              className="w-full px-3 py-2.5 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500" />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Cantidad de empleados</label>
            <input type="number" min="0" value={form.cantidad_empleados} onChange={(e) => setForm({...form, cantidad_empleados: e.target.value})}
              className="w-full px-3 py-2.5 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-slate-400 mb-1">RUT</label>
            <input type="text" value={form.rut} onChange={(e) => setForm({...form, rut: e.target.value})}
              className="w-full px-3 py-2.5 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500" />
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Logo URL</label>
            <input type="text" value={form.logo} onChange={(e) => setForm({...form, logo: e.target.value})}
              placeholder="https://..."
              className="w-full px-3 py-2.5 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500" />
          </div>
        </div>

        {/* Usuarios Asignados (múltiples via entidad_usuario) */}
        <div>
          <label className="block text-sm text-slate-400 mb-1">
            Usuarios Asignados
            <span className="ml-2 text-xs text-slate-500">(puedes asignar varios)</span>
          </label>

          {/* Chips de comerciales ya asignados */}
          <div className="flex flex-wrap gap-2 mb-2 min-h-[2rem] p-2 bg-slate-900 border border-slate-700 rounded-xl">
            {form.usuario_ids.length === 0 && (
              <span className="text-xs text-slate-500 italic">Sin usuarios asignados</span>
            )}
            {form.usuario_ids.map(uid => {
              const u = comerciales.find(c => c.id === uid)
              if (!u) {
                return (
                  <span key={uid} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-700 text-xs text-slate-300">
                    #{uid}
                    <button type="button" onClick={() => setForm({ ...form, usuario_ids: form.usuario_ids.filter(x => x !== uid) })}
                      className="ml-1 text-slate-400 hover:text-red-400">×</button>
                  </span>
                )
              }
              return (
                <span key={uid} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-teal-700/30 border border-teal-700 text-xs text-teal-200">
                  {u.nombre}
                  <button type="button" onClick={() => setForm({ ...form, usuario_ids: form.usuario_ids.filter(x => x !== uid) })}
                    className="ml-1 text-teal-300 hover:text-red-400 transition-colors" title="Quitar">×</button>
                </span>
              )
            })}
          </div>

          {/* Dropdown para agregar */}
          <div className="flex gap-2">
            <select
              value={form.nuevo_comercial_id}
              onChange={(e) => setForm({ ...form, nuevo_comercial_id: e.target.value })}
              className="flex-1 px-3 py-2 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500"
              disabled={comerciales.length === 0}
            >
              <option value="">
                {comerciales.length === 0 ? 'No hay usuarios disponibles' : 'Seleccionar usuario...'}
              </option>
              {comerciales
                .filter(u => !form.usuario_ids.includes(u.id))
                .map(u => (
                  <option key={u.id} value={u.id}>{u.nombre} ({u.rol_nombre ?? 'Sin rol'})</option>
                ))
              }
            </select>
            <button
              type="button"
              disabled={!form.nuevo_comercial_id}
              onClick={() => {
                const id = Number(form.nuevo_comercial_id)
                if (!id || form.usuario_ids.includes(id)) return
                setForm({ ...form, usuario_ids: [...form.usuario_ids, id], nuevo_comercial_id: '' })
              }}
              className="px-4 py-2 bg-teal-600 hover:bg-teal-500 disabled:bg-slate-700 disabled:text-slate-500 text-white rounded-xl transition-colors"
            >
              Agregar
            </button>
          </div>

          {errors._assignment && (
            <p className="text-red-400 text-xs mt-1">{errors._assignment}</p>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2.5 text-slate-400 hover:text-slate-200 rounded-xl transition-colors">Cancelar</button>
          <button type="submit" disabled={loading} className="px-4 py-2.5 bg-teal-600 hover:bg-teal-500 disabled:bg-teal-800 disabled:text-slate-500 text-white font-medium rounded-xl transition-colors">
            {loading ? 'Guardando...' : (isEdit ? 'Guardar cambios' : 'Crear entidad')}
          </button>
        </div>
      </form>
    </SlidePanel>
  )
}

/**
 * One datum of the registry: its label and its value.
 */
function Dato({ valor, etiqueta }: { valor?: string | number | null; etiqueta: string }) {
  return (
    <div>
      <dt className="text-slate-500">{etiqueta}</dt>
      <dd className="text-slate-200 truncate">
        {valor === null || valor === undefined || valor === '' ? '—' : valor}
      </dd>
    </div>
  )
}
