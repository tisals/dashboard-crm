import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useInfiniteQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import {
  Building2,
  Plus,
  Search,
  Mail,
  Phone,
  Pencil,
  ChevronDown,
  Trash2,
  MapPin,
  MessageSquare,
  UserPlus,
  Sparkles,
  GitMerge,
  EyeOff,
  Undo2,
  Copy,
  Hash,
} from 'lucide-react';
import {
  getEntidades,
  getContactos,
  getSeguimientos,
  getOportunidades,
  deleteContacto,
  deleteEntidad,
  getEntidadUsuarios,
  enriquecerEntidad,
  enriquecerVarias,
  updateEntidad,
  ignorarDuplicado,
} from '../api/crmApi';
import { useAuth } from '../context/AuthContext';
import { ContactCard } from '../components/ContactCard';
import { ContactoFormModal } from '../components/ContactoFormModal';
import { EntidadFormModal } from '../components/EntidadFormModal';
import { CommonCard } from '../components/CommonCard';
import { SeguimientoModal } from '../components/SeguimientoModal';
import { SlidePanel } from '../components/SlidePanel';
import { ReasignarOportunidadModal } from '../components/ReasignarOportunidadModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { EnriquecimientoPanel, estaActiva, riesgoVariant } from '../components/EnriquecimientoPanel';
import { HomonimiaModal } from '../components/HomonimiaModal';
import { UnificarEntidadesModal } from '../components/UnificarEntidadesModal';
import { showToast } from '../components/Toast';
import type { Contacto, Entidad, EntidadCreate, EntidadDuplicada, Oportunidad, Usuario } from '../api/types';

const PER_PAGE = 50;

// Una lista estable: el modal de unificar la usa como dependencia y
// una lista nueva en cada render lo volveria a abrir.
const SIN_DUPLICADAS: EntidadDuplicada[] = [];

export function DirectorioPage() {
  /* ----------   STATE   ---------- */
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [estadoFilter, setEstadoFilter] = useState('Prospecto,Cliente');
  const [enrichmentFilter, setEnrichmentFilter] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState('desc');
  const [selectedEntityId, setSelectedEntityId] = useState<number | null>(null);
  const [showEntidadForm, setShowEntidadForm] = useState(false);
  const [showEditEntidad, setShowEditEntidad] = useState(false);
  const [editEntidad, setEditEntidad] = useState<Entidad | null>(null);
  const [showContactoForm, setShowContactoForm] = useState(false);
  const [editContacto, setEditContacto] = useState<Contacto | null>(null);
  const [seguimientoEntidad, setSeguimientoEntidad] = useState<Entidad | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [oppToReasign, setOppToReasign] = useState<Oportunidad | null>(null);
  const [contactToDelete, setContactToDelete] = useState<Contacto | null>(null);
  const [deletingContact, setDeletingContact] = useState(false);
  const [entityToDelete, setEntityToDelete] = useState<Entidad | null>(null);
  const [homonimiaEntidad, setHomonimiaEntidad] = useState<Entidad | null>(null);
  const [unificarEntidad, setUnificarEntidad] = useState<Entidad | null>(null);
  const [reenriquecerMasivo, setReenriquecerMasivo] = useState(false);
  const [darDeBajaEntidad, setDarDeBajaEntidad] = useState<Entidad | null>(null);
  const queryClient = useQueryClient();

  /* ----------   AUTH   ---------- */
  const { user } = useAuth();
  const isAdmin = user?.rol_slug === 'admin' || user?.rol_slug === 'super_admin';

  /* ----------   MUTATIONS   ---------- */
  const deleteEntidadMut = useMutation({
    mutationFn: deleteEntidad,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['entidades'] });
      setSelectedEntityId(null);
      setDetailOpen(false);
    },
  });

  const enriquecerMut = useMutation({
    mutationFn: enriquecerEntidad,
    onSuccess: () => {
      showToast('Enriquecimiento encolado', 'success');
      queryClient.invalidateQueries({ queryKey: ['entidades'] });
    },
    onError: (err: unknown) => {
      showToast(err instanceof Error ? err.message : 'No se pudo encolar', 'error');
    },
  });

  const reenriquecerMasivoMut = useMutation({
    mutationFn: () => enriquecerVarias({ estado: 'failed' }),
    onSuccess: (response) => {
      const encolados = response.data?.encolados ?? 0;
      showToast(`${encolados} entidades reencoladas`, 'success');
      setReenriquecerMasivo(false);
      queryClient.invalidateQueries({ queryKey: ['entidades'] });
    },
    onError: (err: unknown) => {
      showToast(err instanceof Error ? err.message : 'No se pudo encolar', 'error');
    },
  });

  // El par de duplicadas que NO son la misma empresa: un humano lo
  // reviso y lo dio por bueno. El par sale del filtro de duplicadas
  // (y vuelve, si el dueño se arrepiente).
  const ignorarDuplicadoMut = useMutation({
    mutationFn: (params: { nit: string; revisar: boolean }) =>
      ignorarDuplicado(params.nit, params.revisar),
    onSuccess: (_data, params) => {
      showToast(
        params.revisar
          ? 'El par de fichas quedó marcado como revisado'
          : 'El par de fichas volvió a la lista de duplicadas',
        'success',
      );
      queryClient.invalidateQueries({ queryKey: ['entidades'] });
    },
    onError: (err: unknown) => {
      showToast(err instanceof Error ? err.message : 'No se pudo marcar', 'error');
    },
  });

  // The company is not active in the registry: it is deactivated in the
  // CRM so nobody keeps working on it.
  const darDeBajaMut = useMutation({
    mutationFn: (entidad: Entidad) =>
      updateEntidad(entidad.id, { estado: 'Inactivo' } as Partial<EntidadCreate>),
    onSuccess: () => {
      showToast('Empresa dada de baja', 'success');
      setDarDeBajaEntidad(null);
      queryClient.invalidateQueries({ queryKey: ['entidades'] });
    },
    onError: (err: unknown) => {
      showToast(err instanceof Error ? err.message : 'No se pudo dar de baja', 'error');
    },
  });

  async function handleConfirmDeleteContact() {
    if (!contactToDelete) return;
    setDeletingContact(true);
    try {
      await deleteContacto(contactToDelete.id);
      queryClient.invalidateQueries({ queryKey: ['contactos'], exact: false });
      queryClient.invalidateQueries({ queryKey: ['entidades'] });
      queryClient.invalidateQueries({ queryKey: ['seguimientos'] });
      showToast(`Contacto ${contactToDelete.nombres} ${contactToDelete.apellidos} eliminado`, 'success');
      setContactToDelete(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al eliminar contacto';
      showToast(msg, 'error');
    } finally {
      setDeletingContact(false);
    }
  }

  const {
    data: entidadesPages,
    isLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useInfiniteQuery({
    queryKey: ['entidades', search, estadoFilter, enrichmentFilter, sortBy, sortOrder],
    queryFn: async ({ pageParam = 1 }) => {
      return await getEntidades({
        search: search || undefined,
        estado: estadoFilter || undefined,
        // 'mismo_nit' no es un estado de enriquecimiento: son las fichas
        // que comparten el NIT con otra (las duplicadas por el registro).
        enrichment_status:
          enrichmentFilter && !enrichmentFilter.startsWith('mismo_nit')
            ? enrichmentFilter
            : undefined,
        mismo_nit: enrichmentFilter.startsWith('mismo_nit') ? true : undefined,
        // Las duplicadas que un humano ya reviso (dijo que no son la misma).
        verificadas: enrichmentFilter === 'mismo_nit_verificadas' ? true : undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
        per_page: PER_PAGE,
        page: pageParam,
      });
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      const total = lastPage.data?.total ?? 0;
      const loaded = allPages.length * PER_PAGE;
      return loaded < total ? allPages.length + 1 : undefined;
    },
  });
    const entidades: Entidad[] =
    entidadesPages?.pages.flatMap((p) => p.data?.data ?? []) ?? [];
  const totalEntidades = entidadesPages?.pages[0]?.data?.total ?? 0;

  // En la vista de duplicadas, el par es UNA ficha: las dos del mismo
  // NIT se muestran juntas (la que quedo primero trae a la gemela).
  const esVistaDuplicadas = enrichmentFilter.startsWith('mismo_nit');
  const esVistaVerificadas = enrichmentFilter === 'mismo_nit_verificadas';
  const entidadesVisibles: Entidad[] = esVistaDuplicadas
    ? entidades.filter((entidad, indice, lista) => {
        const clave = entidad.nit ?? `id-${entidad.id}`;
        return lista.findIndex((e) => (e.nit ?? `id-${e.id}`) === clave) === indice;
      })
    : entidades;
  /* ----------   HELPERS   ---------- */
  const selectedEntity = entidades.find(
    (e) => Number(e.id) === (selectedEntityId ?? NaN)
  );

  function handleView(entity: Entidad) {
    setSelectedEntityId(Number(entity.id));
    setDetailOpen(true);
  }

  function handleDeleteEntidad(entity: Entidad) {
    setEntityToDelete(entity);
  }

  function handleConfirmDeleteEntidad() {
    if (!entityToDelete) return;
    deleteEntidadMut.mutate(entityToDelete.id, {
      onSuccess: () => {
        showToast(`Entidad ${entityToDelete.nombre} eliminada`, 'success');
        setEntityToDelete(null);
      },
      onError: (err) => {
        const msg = err instanceof Error ? err.message : 'Error al eliminar entidad';
        showToast(msg, 'error');
      },
    });
  }

  /* ----------   EFFECTS   ---------- */
  useEffect(() => {
    const urlSearch = searchParams.get('search');
    if (urlSearch) setSearch(urlSearch);
  }, [searchParams]);

  /* ----------   QUERIES   ---------- */

  
  const { data: contactosData } = useQuery({
    queryKey: ['contactos', 'byEntidad', selectedEntityId],
    queryFn: () => getContactos({ entidad_id: selectedEntityId!, per_page: 50 }),
    enabled: !!selectedEntityId,
  });

  const { data: seguimientosData } = useQuery({
    queryKey: ['seguimientos', 'byEntidad', selectedEntityId],
    queryFn: () => getSeguimientos({ entidad_id: selectedEntityId!, per_page: 5 }),
    enabled: !!selectedEntityId,
  });

  const contactos = contactosData?.data?.data ?? [];
  const seguimientos = seguimientosData?.data?.data ?? [];

  const { data: oportunidadesData } = useQuery({
    queryKey: ['oportunidades', 'byEntidad', selectedEntityId],
    queryFn: () => getOportunidades({ entidad_id: selectedEntityId!, per_page: 10 }),
    enabled: !!selectedEntityId,
  });

  const oportunidades = oportunidadesData?.data?.data ?? [];

  const { data: entidadUsuariosData } = useQuery({
    queryKey: ['entidad-usuarios', selectedEntityId],
    queryFn: () => getEntidadUsuarios(selectedEntityId!),
    enabled: !!selectedEntityId,
  });
  const entidadUsuarios: Usuario[] = (entidadUsuariosData as any)?.data ?? [];
  const comercialesAsignados = entidadUsuarios;

  /* ----------   UI   ---------- */
  return (
    <div className="flex gap-0">
      {/* MAIN LIST */}
      <div className="flex-1 min-w-0">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-50">Directorio</h1>
            <p className="text-slate-400">Empresas y organizaciones</p>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <button
                onClick={() => setReenriquecerMasivo(true)}
                className="flex items-center gap-2 px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-100 font-medium rounded-xl transition-colors"
                title="Volver a buscar en el registro las entidades que no están en él"
              >
                <Sparkles size={18} />
                Reenriquecer las no encontradas
              </button>
            )}
            <button
              onClick={() => setShowEntidadForm(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-teal-600 hover:bg-teal-500 text-white font-medium rounded-xl transition-colors"
            >
              <Plus size={18} />
              Nueva Entidad
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar entidades por nombre o identificación..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none focus:border-teal-500"
            />
          </div>
          <select
            value={estadoFilter}
            onChange={(e) => setEstadoFilter(e.target.value)}
            className="px-4 py-2.5 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500"
          >
            <option value="Prospecto,Cliente">Prospectos y Clientes</option>
            <option value="Prospecto">Solo Prospectos</option>
            <option value="Cliente">Solo Clientes</option>
            <option value="Propia">Propia</option>
            <option value="Inactivo">Inactivos</option>
            <option value="">Todos</option>
          </select>
          <select
            value={enrichmentFilter}
            onChange={(e) => setEnrichmentFilter(e.target.value)}
            className="px-4 py-2.5 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500"
          >
            <option value="">Enriquecimiento: todas</option>
            <option value="enriched">Enriquecidas</option>
            <option value="needs_selection">Con homonimia (eligen la razón social)</option>
            <option value="failed">No encontradas en el registro</option>
            <option value="pending">Sin enriquecer</option>
            {/* Las duplicadas: dos fichas con el mismo NIT. La unificacion
                las resuelve (gana la que tiene la forma juridica). */}
            <option value="mismo_nit">Con el mismo NIT (duplicadas)</option>
            <option value="mismo_nit_verificadas">Duplicadas ya revisadas</option>
          </select>
          <select
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [b, o] = e.target.value.split(':');
              setSortBy(b);
              setSortOrder(o);
            }}
            className="px-4 py-2.5 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500"
          >
            <option value="created_at:desc">Más recientes</option>
            <option value="created_at:asc">Más antiguos</option>
            <option value="updated_at:desc">Última actualización</option>
            <option value="updated_at:asc">Primera actualización</option>
            <option value="nombre:asc">A - Z</option>
            <option value="nombre:desc">Z - A</option>
          </select>
        </div>

        {esVistaDuplicadas && (
          <div className="mt-6 rounded-xl border border-amber-800/60 bg-amber-900/20 p-4">
            <p className="text-sm text-amber-200">
              {esVistaVerificadas ? (
                <>
                  Estos pares ya fueron revisados: alguien dijo que no son la misma empresa.
                  Con <span className="font-medium">Volver a las duplicadas</span> el par
                  regresa a la lista, por si la decisión se arrepiente.
                </>
              ) : (
                <>
                  Estas fichas comparten el NIT del registro: es la misma empresa en dos fichas.
                  Con <span className="font-medium">Unificar</span> queda una sola, y se queda con
                  los contactos, las oportunidades y la información del registro que le falte.
                  Con <span className="font-medium">No son la misma empresa</span> el par queda
                  revisado y sale de esta lista.
                </>
              )}
            </p>
          </div>
        )}

        {/* Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
          {isLoading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-slate-800 p-4 rounded-xl border border-slate-700 animate-pulse">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-700" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-slate-700 rounded w-3/4" />
                    <div className="h-3 bg-slate-700 rounded w-1/2" />
                  </div>
                </div>
              </div>
            ))
          ) : entidadesVisibles.length === 0 ? (
            <div className="col-span-full text-center py-12">
              <Building2 className="mx-auto text-slate-600 mb-3" size={48} />
              <p className="text-slate-400">
                {esVistaDuplicadas
                  ? 'No hay fichas con el mismo NIT del registro'
                  : 'No se encontraron entidades'}
              </p>
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="mt-2 text-teal-400 hover:text-teal-300 text-sm"
                >
                  Limpiar búsqueda
                </button>
              )}
            </div>
          ) : (
            entidadesVisibles.map((entity) => (
              <CommonCard
                key={entity.id}
                onClick={() => handleView(entity)}
                title={entity.nombre}
                subtitle={entity.identificacion}
                lines={[
                  ...(esVistaDuplicadas && entity.nit
                    ? [{ icon: <Hash size={12} />, text: `NIT del registro: ${entity.nit}` }]
                    : []),
                  ...((entity.duplicados?.length ?? 0) > 0
                    ? [
                        {
                          icon: <Copy size={12} />,
                          text: `Otra ficha con el mismo NIT: ${entity.duplicados![0].nombre}`,
                        },
                      ]
                    : []),
                  ...(entity.ciudad_nombre
                    ? [{ icon: <MapPin size={12} />, text: entity.ciudad_nombre }]
                    : []),
                  ...(entity.direccion
                    ? [{ icon: <MapPin size={12} />, text: entity.direccion }]
                    : []),
                ]}
                tags={[
                  {
                    label: entity.estado,
                    variant:
                      entity.estado === 'Activo' || entity.estado === 'Propia'
                        ? 'emerald'
                        : entity.estado === 'Prospecto'
                        ? 'blue'
                        : 'slate',
                  },
                  { label: entity.tipo_persona, variant: 'slate' },
                  ...(entity.enrichment_status === 'needs_selection'
                    ? [{ label: 'Homonimia', variant: 'amber' as const }]
                    : []),
                  ...(entity.enrichment_status === 'failed'
                    ? [{ label: 'No está en el registro', variant: 'red' as const }]
                    : []),
                  ...(!estaActiva(entity)
                    ? [{ label: entity.estado_registro ?? 'No activa', variant: 'red' as const }]
                    : []),
                  ...(entity.clase_riesgo_ul_desc
                    ? [
                        {
                          label: `Riesgo ${entity.clase_riesgo_ul_desc}`,
                          variant: riesgoVariant(entity.clase_riesgo_ul_num),
                        },
                      ]
                    : []),
                  ...(entity.oportunidades_count != null
                    ? [{ label: `${entity.oportunidades_count} Ops`, variant: 'amber' as const }]
                    : []),
                  ...(entity.contactos_count != null
                    ? [{ label: `${entity.contactos_count} Contactos`, variant: 'purple' as const }]
                    : []),
                  ...((entity.duplicados?.length ?? 0) > 0
                    ? [{ label: 'NIT repetido', variant: 'amber' as const }]
                    : []),
                ]}
                menuItems={[
                  {
                    icon: <MessageSquare size={14} />,
                    label: 'Seguimiento',
                    onClick: () => setSeguimientoEntidad(entity),
                  },
                  ...(isAdmin && (entity.duplicados?.length ?? 0) > 0
                    ? [
                        ...(esVistaVerificadas
                          ? []
                          : [
                              {
                                icon: <GitMerge size={14} />,
                                label: 'Unificar con la otra ficha',
                                onClick: () => setUnificarEntidad(entity),
                              },
                              {
                                icon: <EyeOff size={14} />,
                                label: 'No son la misma empresa',
                                onClick: () => {
                                  if (entity.nit)
                                    ignorarDuplicadoMut.mutate({ nit: entity.nit, revisar: true });
                                },
                              },
                            ]),
                        // La decision se puede deshacer: el par vuelve a
                        // la lista de duplicadas.
                        ...(esVistaVerificadas
                          ? [
                              {
                                icon: <Undo2 size={14} />,
                                label: 'Volver a las duplicadas',
                                onClick: () => {
                                  if (entity.nit)
                                    ignorarDuplicadoMut.mutate({ nit: entity.nit, revisar: false });
                                },
                              },
                            ]
                          : []),
                      ]
                    : []),
                  {
                    icon: <Pencil size={14} />,
                    label: 'Editar',
                    onClick: () => {
                      setEditEntidad(entity);
                      setShowEditEntidad(true);
                      setSelectedEntityId(null);
                      setDetailOpen(false);
                    },
                  },
                  {
                    icon: <UserPlus size={14} />,
                    label: 'Asignar contacto',
                    onClick: () => {
                      setSelectedEntityId(entity.id);
                      setShowContactoForm(true);
                    },
                  },
                  ...(isAdmin
                    ? [
                        {
                          icon: <Trash2 size={14} />,
                          label: 'Eliminar',
                          onClick: () => handleDeleteEntidad(entity),
                          danger: true,
                        },
                      ]
                    : []),
                ]}
              />
            ))
          )}
        </div>

        {/* Load more */}
        {!isLoading && entidadesVisibles.length > 0 && hasNextPage && (
          <div className="flex justify-center mt-6">
            <button
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              className="flex items-center gap-2 px-6 py-3 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-300 rounded-xl border border-slate-600 text-sm font-medium transition-colors"
            >
              {isFetchingNextPage ? 'Cargando...' : (
                <>
                  Cargar más
                  <ChevronDown size={16} />
                </>
              )}
            </button>
          </div>
        )}

        {!isLoading && (
          <p className="text-xs text-slate-500 text-center mt-4">
            {esVistaDuplicadas
              ? `${entidadesVisibles.length} par${entidadesVisibles.length !== 1 ? 'es' : ''} con el mismo NIT del registro`
              : `${entidades.length} de ${totalEntidades} entidad${totalEntidades !== 1 ? 'es' : ''}`}
          </p>
        )}
      </div>

      {/* PANEL */}
      {detailOpen && (
        <SlidePanel
          open={detailOpen}
          title={selectedEntity?.nombre ?? 'Detalle'}

          width="w-full md:w-[30%]"
          onClose={() => {
            setDetailOpen(false);
            setSelectedEntityId(null);
          }}
        >

          {/* Entity Info */}
          {selectedEntity && (
            <div className="bg-slate-800 rounded-xl border border-slate-700 p-4 mb-6">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 rounded-xl bg-teal-800 flex items-center justify-center text-teal-400 shrink-0">
                  <Building2 size={24} />
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="text-lg font-bold text-slate-200 truncate">
                    {selectedEntity.nombre}
                  </h2>
                  <p className="text-sm text-slate-400">
                    {selectedEntity.identificacion}
                  </p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button
                    onClick={() => {
                      setEditEntidad(selectedEntity!);
                      setShowEditEntidad(true);
                      setDetailOpen(false);
                    }}
                    className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition-colors"
                    title="Editar"
                  >
                    <Pencil size={15} />
                  </button>
                  {isAdmin && (
                    <button
                      onClick={() => handleDeleteEntidad(selectedEntity!)}
                      disabled={deleteEntidadMut.isPending}
                      className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-400 hover:text-red-400 transition-colors"
                      title="Eliminar"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex gap-2">
                <span className={`px-2 py-1 rounded-lg text-xs font-medium ${
                  selectedEntity.estado === 'Activo'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : selectedEntity.estado === 'Prospecto'
                    ? 'bg-blue-500/20 text-blue-400'
                    : 'bg-slate-600 text-slate-400'
                }`}>
                  {selectedEntity.estado}
                </span>
                <span className="px-2 py-1 rounded-lg text-xs font-medium bg-slate-700 text-slate-300">
                  {selectedEntity.tipo_persona}
                </span>
              </div>
              {selectedEntity.email && (
                <div className="mt-3 flex items-center gap-2 text-slate-400 text-sm">
                  <Mail size={14} />
                  <span>{selectedEntity.email}</span>
                </div>
              )}
              {selectedEntity.telefono && (
                <div className="mt-1 flex items-center gap-2 text-slate-400 text-sm">
                  <Phone size={14} />
                  <span>{selectedEntity.telefono}</span>
                </div>
              )}
              {comercialesAsignados.length > 0 ? (
                <div className="mt-1 flex items-center gap-2 text-slate-400 text-sm flex-wrap">
                  <Building2 size={14} />
                  <span className="text-slate-600 text-xs">Comercial{comercialesAsignados.length > 1 ? 'es' : ''}:</span>
                  {comercialesAsignados.map((u, i) => (
                    <span key={u.id} className="text-slate-300">
                      {u.nombre}{i < comercialesAsignados.length - 1 ? ',' : ''}
                    </span>
                  ))}
                </div>
              ) : selectedEntity.nombre_comercial ? (
                <div className="mt-1 flex items-center gap-2 text-slate-400 text-sm">
                  <Building2 size={14} />
                  <span className="text-slate-300">{selectedEntity.nombre_comercial}</span>
                </div>
              ) : null}
              {selectedEntity.direccion && (
                <div className="mt-1 flex items-center gap-2 text-slate-400 text-sm">
                  <span className="w-1 h-1 rounded-full bg-slate-500" />
                  <span>{selectedEntity.direccion}</span>
                </div>
              )}
            </div>
          )}

          {/* Datos públicos (NIT, CIIU, clase de riesgo, sector) */}
          {selectedEntity && (
            <EnriquecimientoPanel
              entidad={selectedEntity}
              canResolve={isAdmin}
              busy={enriquecerMut.isPending || darDeBajaMut.isPending}
              onEnriquecer={() => enriquecerMut.mutate(selectedEntity.id)}
              onResolverHomonimia={() => setHomonimiaEntidad(selectedEntity)}
              onBuscarEnRegistro={() => setHomonimiaEntidad(selectedEntity)}
              onDarDeBaja={() => setDarDeBajaEntidad(selectedEntity)}
            />
          )}

          {/* Contacts */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-teal-500" />
                Contactos ({contactos.length})
              </h3>
              <button
                onClick={() => {
                  // Si cualquier modal de entidad está abierto, cerrarlo primero
                  // (tanto el de crear como el de editar) para que el modal de
                  // contactos quede visible encima.
                  if (showEditEntidad) {
                    setShowEditEntidad(false)
                    setEditEntidad(null)
                  }
                  if (showEntidadForm) {
                    setShowEntidadForm(false)
                  }
                  setShowContactoForm(true)
                }}
                className="p-1 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-teal-400"
                title="Agregar contacto"
              >
                <Plus size={16} />
              </button>
            </div>
            <div className="space-y-3">
              {contactos.length === 0 ? (
                <p className="text-slate-500 text-sm text-center py-4">
                  No hay contactos registrados
                </p>
              ) : (
                contactos.map((contacto) => (
                  <ContactCard
                    key={contacto.id}
                    contacto={contacto}
                    entidadId={selectedEntityId ?? undefined}
                    entidadNombre={selectedEntity?.nombre}
                    onLogged={() => {
                      queryClient.invalidateQueries({ queryKey: ['contactos'] });
                      queryClient.invalidateQueries({ queryKey: ['seguimientos'] });
                    }}
                    onEdit={(c) => {
                      setEditContacto(c);
                      setShowContactoForm(true);
                    }}
                    onDelete={
                      isAdmin
                        ? (c) => {
                            setContactToDelete(c);
                          }
                        : undefined
                    }
                  />
                ))
              )}
            </div>
          </div>

          {/* Opportunities */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-3 gap-2">
              <h3 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                Oportunidades ({oportunidades.length})
              </h3>
            </div>
            <div className="space-y-2">
              {oportunidades.length === 0 ? (
                <p className="text-slate-500 text-sm text-center py-4">
                  No hay oportunidades registradas
                </p>
              ) : (
                oportunidades.map((op) => (
                  <div
                    key={op.id}
                    className="bg-slate-800 rounded-lg border border-slate-700 p-3 hover:border-teal-500/50 transition-colors"
                  >
                    <div
                      onClick={() => navigate(`/crm?entidad_id=${op.entidad_id}`)}
                      className="cursor-pointer"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-slate-200">
                          {op.codigo}
                        </span>
                        <span className={`text-xs font-medium px-2 py-0.5 rounded ${
                          op.estado === 'Ganada'
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : op.estado === 'Aceptada'
                            ? 'bg-purple-500/20 text-purple-400'
                            : op.estado === 'Enviada'
                            ? 'bg-blue-500/20 text-blue-400'
                            : op.estado === 'Borrador'
                            ? 'bg-slate-600 text-slate-300'
                            : op.estado === 'Perdida' || op.estado === 'Rechazada'
                            ? 'bg-red-500/20 text-red-400'
                            : 'bg-slate-600 text-slate-300'
                        }`}>
                          {op.estado}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-500">
                          {new Date(op.fecha).toLocaleDateString('es-ES')}
                        </span>
                        {op.valor != null && (
                          <span className="text-xs font-medium text-slate-300">
                            ${op.valor.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="mt-2 pt-2 border-t border-slate-700 flex justify-end">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setOppToReasign(op)
                        }}
                        className="text-xs px-2.5 py-1 rounded-md bg-slate-700 hover:bg-slate-600 text-slate-200 hover:text-teal-400 transition-colors flex items-center gap-1"
                        title="Modificar oportunidad (reasignar o reemplazar)"
                      >
                        <Pencil size={12} />
                        Modificar
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Follow‑ups */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-purple-500" />
              Seguimientos recientes
            </h3>
            <div className="space-y-2">
              {seguimientos.length === 0 ? (
                <p className="text-slate-500 text-sm text-center py-4">
                  No hay seguimientos registrados
                </p>
              ) : (
                seguimientos.map((seguimiento) => (
                  <div
                    key={seguimiento.id}
                    className="bg-slate-800 rounded-lg border border-slate-700 p-3"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded ${
                        seguimiento.tipo === 'Llamada'
                          ? 'bg-green-500/20 text-green-400'
                          : seguimiento.tipo === 'Correo'
                          ? 'bg-blue-500/20 text-blue-400'
                          : seguimiento.tipo === 'Reunion'
                          ? 'bg-purple-500/20 text-purple-400'
                          : 'bg-slate-600 text-slate-300'
                      }`}>
                        {seguimiento.tipo}
                      </span>
                      <span className="text-xs text-slate-500">
                        {new Date(seguimiento.fecha).toLocaleDateString('es-ES')}
                      </span>
                    </div>
                    {seguimiento.notas && (
                      <p className="text-xs text-slate-400 line-clamp-2">{seguimiento.notas}</p>
                    )}
                    {seguimiento.autor_nombre && (
                      <p className="text-xs text-slate-500 mt-1">Por {seguimiento.autor_nombre}</p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </SlidePanel>
      )}


      {/* Modals */}
      {showEntidadForm && (
        <EntidadFormModal
          mode="split"
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['entidades'] });
            queryClient.invalidateQueries({ queryKey: ['entidad-usuarios'] });
            setShowEntidadForm(false);
          }}
          onClose={() => setShowEntidadForm(false)}
        />
      )}
      {showEditEntidad && editEntidad && (
        <EntidadFormModal
          mode="split"
          entidad={editEntidad}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['entidades'] });
            queryClient.invalidateQueries({ queryKey: ['entidad-usuarios'] });
            setShowEditEntidad(false);
            setEditEntidad(null);
          }}
          onClose={() => {
            setShowEditEntidad(false);
            setEditEntidad(null);
          }}
        />
      )}
      {showContactoForm && (
        <ContactoFormModal
          mode="overlay"
          entidadId={selectedEntityId!}
          contacto={editContacto ?? undefined}
          entidades={entidades}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['contactos'] });
            setShowContactoForm(false);
            setEditContacto(null);
          }}
          onClose={() => {
            setShowContactoForm(false);
            setEditContacto(null);
          }}
        />
      )}
      {seguimientoEntidad && (
        <SeguimientoModal
          contactoId={seguimientoEntidad.id}
          contactoNombre={seguimientoEntidad.nombre}
          entidadId={seguimientoEntidad.id}
          onClose={() => setSeguimientoEntidad(null)}
          onLogged={() => {
            queryClient.invalidateQueries({ queryKey: ['seguimientos'] });
            queryClient.invalidateQueries({ queryKey: ['contactos'] });
          }}
        />
      )}
      {oppToReasign && (
        <ReasignarOportunidadModal
          oportunidadActual={oppToReasign}
          entidadActualNombre={selectedEntity?.nombre ?? `#${oppToReasign.entidad_id}`}
          onClose={() => setOppToReasign(null)}
          onSuccess={() => setOppToReasign(null)}
        />
      )}
      <HomonimiaModal
        open={!!homonimiaEntidad}
        entidad={homonimiaEntidad}
        onClose={() => setHomonimiaEntidad(null)}
        onResolved={() => {
          queryClient.invalidateQueries({ queryKey: ['entidades'] });
          queryClient.invalidateQueries({ queryKey: ['entidad-candidatos'] });
        }}
      />
      <UnificarEntidadesModal
        open={!!unificarEntidad}
        entidad={unificarEntidad}
        duplicadas={unificarEntidad?.duplicados ?? SIN_DUPLICADAS}
        onClose={() => setUnificarEntidad(null)}
        onResolved={() => {
          queryClient.invalidateQueries({ queryKey: ['entidades'] });
        }}
      />
      <ConfirmModal
        open={reenriquecerMasivo}
        variant="info"
        title="Reenriquecer las que no están en el registro"
        message="Se encolan todas las entidades con estado «failed» para volver a buscarlas en el registro nacional. Puede tardar: son cientos de consultas."
        confirmLabel="Encolar"
        loading={reenriquecerMasivoMut.isPending}
        onConfirm={() => reenriquecerMasivoMut.mutate()}
        onCancel={() => setReenriquecerMasivo(false)}
      />
      <ConfirmModal
        open={!!darDeBajaEntidad}
        variant="danger"
        title="Dar de baja la empresa"
        message={
          darDeBajaEntidad ? (
            <>
              ¿Marcar <strong className="text-slate-100">{darDeBajaEntidad.nombre}</strong> como
              inactiva?
              <br />
              <span className="text-slate-400 text-xs">
                El registro nacional dice que la empresa no está activa
                {darDeBajaEntidad.estado_registro
                  ? ` (${darDeBajaEntidad.estado_registro})`
                  : ''}
                . Deja de salir en los listados de prospectos y clientes.
              </span>
            </>
          ) : null
        }
        confirmLabel="Dar de baja"
        loading={darDeBajaMut.isPending}
        onConfirm={() => darDeBajaEntidad && darDeBajaMut.mutate(darDeBajaEntidad)}
        onCancel={() => setDarDeBajaEntidad(null)}
      />
      <ConfirmModal
        open={!!contactToDelete}
        variant="danger"
        title="Eliminar contacto"
        message={
          contactToDelete ? (
            <>
              ¿Eliminar a <strong className="text-slate-100">{contactToDelete.nombres} {contactToDelete.apellidos}</strong>?
              <br />
              <span className="text-slate-400 text-xs">
                Esta acción mueve el contacto a la papelera. No se borrará permanentemente.
              </span>
            </>
          ) : null
        }
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        loading={deletingContact}
        onConfirm={handleConfirmDeleteContact}
        onCancel={() => setContactToDelete(null)}
      />
      <ConfirmModal
        open={!!entityToDelete}
        variant="danger"
        title="Eliminar entidad"
        message={
          entityToDelete ? (
            <>
              ¿Eliminar la entidad <strong className="text-slate-100">{entityToDelete.nombre}</strong>?
              <br />
              <span className="text-slate-400 text-xs">
                Esta acción no se puede deshacer.
              </span>
            </>
          ) : null
        }
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        loading={deleteEntidadMut.isPending}
        onConfirm={handleConfirmDeleteEntidad}
        onCancel={() => setEntityToDelete(null)}
      />
    </div>
  );
}