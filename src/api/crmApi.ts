import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import type {
  ApiResponse,
  DashboardData,
  LoginResponse,
  Entidad,
  EntidadCreate,
  CandidatoEnriquecimiento,
  Oportunidad,
  OportunidadCreate,
  Contacto,
  ContactoCreate,
  Persona,
  PersonaCreate,
  AppCatalog,
  AppCatalogCreate,
  AppAsignada,
  EntidadConApp,
  MyApp,
  MyAppDetail,
  Seguimiento,
  ContactoAccionPayload,
  CotizacionData,
  DetalleOportunidadBackend,
  DetalleOportunidadCreate,
  Producto,
  ProductoCreate,
  Ciudad,
  CiudadCreate,
  Maestro,
  MaestroCreate,
  Usuario,
  UsuarioCreate,
  SeguridadDashboardData,
  MarcaCreate,
  Pipeline,
  PipelineEtapa,
  UserAppPermisos,
  FrioCampania,
  FrioCampaniaDetalle,
  FrioPaso,
  FrioPasoPreview,
  FrioCuentaCorreo,
  FrioCuentaCorreoCreate,
  Paginated,
} from './types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8001/api/v1'

const crmApi = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
})

// Request interceptor: inject Bearer token from localStorage
crmApi.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem('auth_token')
  if (token && config.headers) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }
  return config
})

// Response interceptor: handle 401 Ã¢â€ â€™ clear + redirect
crmApi.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiResponse<unknown>>) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('auth_token')
      localStorage.removeItem('auth_user')
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  },
)

// Ã¢â€â‚¬Ã¢â€â‚¬ Auth Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function logout() {
  await crmApi.post('/auth/logout')
}

export async function login(payload: { email: string; password: string }) {
  const { data } = await crmApi.post<LoginResponse>('/auth/login', payload)
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Dashboard Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function getDashboard(params?: {
  comercial_id?: number
  fecha_inicio?: string
  fecha_fin?: string
  /** The entity chosen in the header: every number becomes that company's. */
  entidad_id?: number
  /** The TENANT chosen in the header: every number becomes that brand's. */
  tenant_id?: number
}): Promise<DashboardData> {
  const { data } = await crmApi.get<ApiResponse<DashboardData>>('/dashboard', { params })
  if (!data.success || !data.data) {
    throw new Error(data.error ?? 'Error al obtener dashboard')
  }
  return data.data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Entidades Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function getEntidades(params?: { search?: string; per_page?: number; estado?: string; enrichment_status?: string; sort_by?: string; sort_order?: string; page?: number }) {
  const { data } = await crmApi.get<ApiResponse<{ data: Entidad[]; total: number }>>('/entidad', { params })
  return data
}

export async function getEntidad(id: number) {
  const { data } = await crmApi.get<ApiResponse<Entidad>>(`/entidad/${id}`)
  return data
}

export async function createEntidad(payload: EntidadCreate) {
  const { data } = await crmApi.post<ApiResponse<Entidad>>('/entidad', payload)
  return data
}

export async function updateEntidad(id: number, payload: Partial<EntidadCreate>) {
  const { data } = await crmApi.put<ApiResponse<Entidad>>(`/entidad/${id}`, payload)
  return data
}

export async function deleteEntidad(id: number) {
  const { data } = await crmApi.delete<ApiResponse<null>>(`/entidad/${id}`)
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Enriquecimiento Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
//
// The company's public data (NIT, CIIU, risk class, sector) comes from
// the national registry. Three states need a human:
//
//   needs_selection Ã¢â€ â€™ the registry has more than one company with that
//                     name: the candidates are already stored, the user
//                     picks the legal name.
//   failed          Ã¢â€ â€™ the registry does not have the company's legal
//                     name: the user searches for it by hand.
//   pending        Ã¢â€ â€™ nobody has enriched it yet.

/** The candidates of a pending homonymy. */
export async function getCandidatosEnriquecimiento(entidadId: number) {
  const { data } = await crmApi.get<ApiResponse<CandidatoEnriquecimiento[]>>(
    `/entidad/${entidadId}/enriquecimiento/candidatos`,
  )
  return data
}

/**
 * Search the national registry by legal name.
 *
 * The registry is 9.4 million rows: this takes up to 25 s when the
 * company is NOT there (it has to exhaust its lookups), and a couple of
 * seconds when it is.
 */
export async function buscarEmpresaEnRegistro(razonSocial: string) {
  const { data } = await crmApi.get<ApiResponse<CandidatoEnriquecimiento[]>>(
    '/entidad/enriquecimiento/buscar',
    { params: { razon_social: razonSocial } },
  )
  return data
}

/** Resolve a homonymy: the user picked the legal name (by NIT). */
export async function seleccionarCandidatoEnriquecimiento(
  entidadId: number,
  candidato: { razon_social: string; nit: string },
) {
  const { data } = await crmApi.post<ApiResponse<Entidad>>(
    `/entidad/${entidadId}/enriquecer/seleccionar`,
    { candidato },
  )
  return data
}

/** Fire the enrichment of one entity (queued: the API answers 202). */
export async function enriquecerEntidad(entidadId: number) {
  const { data } = await crmApi.post<ApiResponse<{ queued: boolean }>>(`/entidad/${entidadId}/enriquecer`)
  return data
}

/**
 * Fire the enrichment of many entities at once Ã¢â‚¬â€ the directory's
 * "re-enrich the failed ones" action.
 */
export async function enriquecerVarias(payload: {
  entidad_ids?: number[]
  estado?: string
  forzar?: boolean
  limite?: number
}) {
  const { data } = await crmApi.post<ApiResponse<{ encolados: number; omitidos: number }>>(
    '/entidad/enriquecer',
    payload,
  )
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Oportunidades Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export interface PaginationInfo {
  total: number
  current_page: number
  last_page: number
  per_page: number
}

export async function getOportunidades(params?: {
  search?: string
  estado?: string
  entidad_id?: number
  producto_id?: number
  fecha_desde?: string
  fecha_hasta?: string
  codigo?: string
  pipeline_id?: number
  /** The TENANT chosen in the header: limits the list to that brand. */
  tenant_id?: number
  page?: number
  per_page?: number
  sort_by?: string
  sort_order?: 'asc' | 'desc'
  is_latest?: boolean
}) {
  const { data } = await crmApi.get<ApiResponse<{ data: Oportunidad[] } & PaginationInfo>>('/oportunidades', { params })
  return data
}

export async function getOportunidad(id: number) {
  const { data } = await crmApi.get<ApiResponse<Oportunidad>>(`/oportunidades/${id}`)
  return data
}

export async function createOportunidad(payload: OportunidadCreate) {
  const { data } = await crmApi.post<ApiResponse<Oportunidad>>('/oportunidades', payload)
  return data
}

export async function updateOportunidad(id: number, payload: Partial<OportunidadCreate>) {
  const { data } = await crmApi.put<ApiResponse<Oportunidad>>(`/oportunidades/${id}`, payload)
  return data
}

export async function deleteOportunidad(id: number) {
  const { data } = await crmApi.delete<ApiResponse<null>>(`/oportunidades/${id}`)
  return data
}

export async function clonarOportunidad(id: number) {
  const { data } = await crmApi.post<ApiResponse<Oportunidad>>(`/oportunidades/${id}/clonar`)
  return data
}

export async function ganarOportunidad(id: number) {
  const { data } = await crmApi.post<ApiResponse<Oportunidad>>(`/oportunidades/${id}/ganar`)
  return data
}

export async function versionarOportunidad(id: number) {
  const { data } = await crmApi.post<ApiResponse<Oportunidad>>(`/oportunidades/${id}/version`)
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Pipelines Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function getPipelines() {
  const { data } = await crmApi.get<ApiResponse<Pipeline[]>>('/pipelines')
  return data
}

export async function getPipeline(id: number) {
  const { data } = await crmApi.get<ApiResponse<Pipeline>>(`/pipelines/${id}`)
  return data
}

export async function createPipeline(payload: Partial<Pipeline>) {
  const { data } = await crmApi.post<ApiResponse<Pipeline>>('/pipelines', payload)
  return data
}

export async function updatePipeline(id: number, payload: Partial<Pipeline>) {
  const { data } = await crmApi.put<ApiResponse<Pipeline>>(`/pipelines/${id}`, payload)
  return data
}

export async function deletePipeline(id: number) {
  const { data } = await crmApi.delete<ApiResponse<null>>(`/pipelines/${id}`)
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Pipeline Etapas Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function createEtapa(pipelineId: number, payload: Partial<PipelineEtapa>) {
  const { data } = await crmApi.post<ApiResponse<PipelineEtapa>>(`/pipelines/${pipelineId}/etapas`, payload)
  return data
}

export async function updateEtapa(id: number, payload: Partial<PipelineEtapa>) {
  const { data } = await crmApi.put<ApiResponse<PipelineEtapa>>(`/pipelines/etapas/${id}`, payload)
  return data
}

export async function deleteEtapa(id: number) {
  const { data } = await crmApi.delete<ApiResponse<null>>(`/pipelines/etapas/${id}`)
  return data
}

export async function reorderEtapas(pipelineId: number, ordered_ids: number[]) {
  const { data } = await crmApi.put<ApiResponse<null>>(`/pipelines/${pipelineId}/etapas/reorder`, { ordered_ids })
  return data
}

// Update only pipeline_etapa_id (Kanban drag)
export async function updateOportunidadPipelineEtapa(id: number, pipeline_etapa_id: number) {
  const { data } = await crmApi.put<ApiResponse<Oportunidad>>(`/oportunidades/${id}`, { pipeline_etapa_id })
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Bulk Move Oportunidades Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function bulkMoveOportunidades(payload: { oportunidad_ids: number[]; target_pipeline_etapa_id: number }) {
  const { data } = await crmApi.post<ApiResponse<any>>('/oportunidades/bulk-move-pipeline', payload)
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Contactos Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function getContactos(params?: { entidad_id?: number; tenant_id?: number; search?: string; per_page?: number; page?: number }) {
  const { data } = await crmApi.get<ApiResponse<{ data: Contacto[]; total: number }>>('/contacto', { params })
  return data
}

/**
 * The tenants: the entities that have the apps marked (the brands of the
 * house). This is what the filter of the header offers, NOT the eight
 * thousand companies of the directory.
 */
export interface Tenant {
  id: number
  nombre: string
  dominio: string | null
  estado: string
  linea: 'Tecnoinnsoft' | 'Deseguridad' | null
  // Companies that belong to the brand: it is what the filter reaches, and
  // the number that makes the selector meaningful instead of two names.
  clientes: number
}

export async function getTenants() {
  const { data } = await crmApi.get<ApiResponse<{ tenants: Tenant[]; total: number }>>('/tenants')
  return data.data ?? { tenants: [], total: 0 }
}

export async function getContacto(id: number) {
  const { data } = await crmApi.get<ApiResponse<Contacto>>(`/contacto/${id}`)
  return data
}

export async function createContacto(payload: ContactoCreate) {
  const { data } = await crmApi.post<ApiResponse<Contacto>>('/contacto', payload)
  return data
}

export async function updateContacto(id: number, payload: Partial<ContactoCreate>) {
  const { data } = await crmApi.put<ApiResponse<Contacto>>(`/contacto/${id}`, payload)
  return data
}

export async function deleteContacto(id: number) {
  const { data } = await crmApi.delete<ApiResponse<null>>(`/contacto/${id}`)
  return data
}

export async function reasignarContacto(contactoId: number, payload: { entidad_id: number; merge?: boolean }) {
  const { data } = await crmApi.post<ApiResponse<Contacto>>(`/contacto/${contactoId}/reasignar`, payload)
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Personas (Party Model) Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function getPersonas(params?: { search?: string; ciudad?: string; pais?: string; per_page?: number; page?: number }) {
  const { data } = await crmApi.get<ApiResponse<{ data: Persona[]; total: number; current_page: number; last_page: number }>>('/personas', { params })
  return data
}

export async function getPersona(id: number) {
  const { data } = await crmApi.get<ApiResponse<Persona>>(`/personas/${id}`)
  return data
}

export async function createPersona(payload: PersonaCreate) {
  const { data } = await crmApi.post<ApiResponse<Persona>>('/personas', payload)
  return data
}

export async function updatePersona(id: number, payload: Partial<PersonaCreate>) {
  const { data } = await crmApi.put<ApiResponse<Persona>>(`/personas/${id}`, payload)
  return data
}

export async function deletePersona(id: number) {
  const { data } = await crmApi.delete<ApiResponse<null>>(`/personas/${id}`)
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Apps (catalog + assignments) Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function getApps(params?: { search?: string; tipo?: string; activo?: boolean; per_page?: number; page?: number }) {
  const { data } = await crmApi.get<ApiResponse<{ data: AppCatalog[]; total: number; current_page: number; last_page: number }>>('/apps', { params })
  return data
}

export async function getApp(id: number) {
  const { data } = await crmApi.get<ApiResponse<AppCatalog>>(`/apps/${id}`)
  return data
}

export async function createApp(payload: AppCatalogCreate) {
  const { data } = await crmApi.post<ApiResponse<AppCatalog>>('/apps', payload)
  return data
}

export async function updateApp(id: number, payload: Partial<AppCatalogCreate>) {
  const { data } = await crmApi.put<ApiResponse<AppCatalog>>(`/apps/${id}`, payload)
  return data
}

export async function deleteApp(id: number) {
  const { data } = await crmApi.delete<ApiResponse<null>>(`/apps/${id}`)
  return data
}

export async function getEntidadesByApp(appId: number) {
  const { data } = await crmApi.get<ApiResponse<EntidadConApp[]>>(`/apps/${appId}/entidades`)
  return data
}

export async function getAppsByEntidad(entidadId: number) {
  const { data } = await crmApi.get<ApiResponse<AppAsignada[]>>(`/entidad/${entidadId}/apps`)
  return data
}

export async function assignAppToEntidad(entidadId: number, appId: number, payload?: { fecha_contrato?: string; fecha_vencimiento?: string; estado?: 'Activo' | 'Suspendido' | 'Cancelado' | 'Trial'; notas?: string }) {
  const { data } = await crmApi.post<ApiResponse<{ pivot_id: number }>>(`/entidad/${entidadId}/apps/${appId}`, payload ?? {})
  return data
}

export async function removeAppFromEntidad(entidadId: number, appId: number) {
  const { data } = await crmApi.delete<ApiResponse<{ removed: boolean }>>(`/entidad/${entidadId}/apps/${appId}`)
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Me / My apps (apps the auth user has access to) Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function getMyApps() {
  const { data } = await crmApi.get<ApiResponse<{ apps: MyApp[]; total: number }>>('/me/apps')
  return data
}

export async function getMyAppPermissions(slug: string) {
  const { data } = await crmApi.get<ApiResponse<MyAppDetail>>(`/me/apps/${slug}/permisos`)
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Seguimientos Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function getSeguimientos(params?: {
  oportunidad_id?: number
  contacto_id?: number
  entidad_id?: number
  /** The TENANT chosen in the header: limits the list to that brand. */
  tenant_id?: number
  tipo?: string
  estado?: string
  fecha_desde?: string
  fecha_hasta?: string
  per_page?: number
}) {
  const { data } = await crmApi.get<ApiResponse<{ data: Seguimiento[]; total: number }>>('/seguimientos', { params })
  return data
}

// T-FE-02: shortcut for the current user's seguimientos, scoped by rol
export async function getMisSeguimientos(params?: {
  search?: string
  estado?: string
  fecha_desde?: string
  fecha_hasta?: string
  tipo?: string
  page?: number
  per_page?: number
}) {
  const { data } = await crmApi.get<ApiResponse<{ data: Seguimiento[]; total: number }>>(
    '/seguimientos/mios',
    { params },
  )
  return data
}

// T-FE-03: calendar payload for a user in a given month
export async function getCalendarioUsuario(usuarioId: number, mes: string): Promise<{
  mes: string
  dias: Record<string, Seguimiento[]>
}> {
  const { data } = await crmApi.get<ApiResponse<{ mes: string; dias: Record<string, Seguimiento[]> } | undefined>>(
    `/usuarios/${usuarioId}/calendario`,
    { params: { mes } },
  )

  // The envelope can arrive without the body (the user has no calendar
  // for that month): the screen shows an empty calendar, not a crash.
  if (!data.data) {
    return { mes, dias: {} }
  }

  return data.data
}

// Registrar acciÃƒÂ³n (llamada/correo/reuniÃƒÂ³n) + programar prÃƒÂ³ximo seguimiento
// POST /contacto/{id}/acciones
export async function contactoAcciones(contactoId: number, payload: ContactoAccionPayload) {
  const { data } = await crmApi.post<ApiResponse<{ seguimientos: Seguimiento[] }>>(
    `/contacto/${contactoId}/acciones`,
    payload,
  )
  return data
}

export async function createSeguimiento(payload: {
  tipo: string
  notas?: string
  fecha?: string
  hora?: string
  estado?: string
  oportunidad_id?: number
  contacto_id?: number
  entidad_id?: number
}) {
  const { data } = await crmApi.post<ApiResponse<Seguimiento>>('/seguimientos', payload)
  return data
}

export async function updateSeguimiento(id: number, payload: Partial<{
  tipo: string
  notas: string
  fecha: string
  hora: string
  estado: string
}>) {
  const { data } = await crmApi.put<ApiResponse<Seguimiento>>(`/seguimientos/${id}`, payload)
  return data
}

export async function deleteSeguimiento(id: number) {
  const { data } = await crmApi.delete<ApiResponse<null>>(`/seguimientos/${id}`)
  return data
}

// ICS export helpers (downloads raw .ics file)
export function downloadIcsUrl(seguimientoId: number) {
  const base = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8001/api/v1'
  // Include token as query param since browser <a> links can't set headers
  const token = localStorage.getItem('auth_token')
  const sep = base.includes('?') ? '&' : '?'
  return `${base}/seguimientos/${seguimientoId}/ics${sep}token=${token}`
}

export function downloadMonthlyCalendarIcsUrl(mes: string, params?: {
  contacto_id?: number
  entidad_id?: number
}) {
  const base = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8001/api/v1'
  const token = localStorage.getItem('auth_token')
  let url = `${base}/seguimientos/calendar.ics?mes=${mes}&token=${token}`
  if (params?.contacto_id) url += `&contacto_id=${params.contacto_id}`
  if (params?.entidad_id) url += `&entidad_id=${params.entidad_id}`
  return url
}

// Ã¢â€â‚¬Ã¢â€â‚¬ CotizaciÃƒÂ³n Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function getCotizacionData(id: number) {
  const { data } = await crmApi.get<ApiResponse<CotizacionData>>(`/oportunidades/${id}/cotizacion-data`)
  return data
}

export async function enviarCotizacion(id: number, body?: { mensaje?: string; contacto_id?: number }) {
  const { data } = await crmApi.post<ApiResponse<CotizacionData>>(`/oportunidades/${id}/enviar`, body ?? {})
  return data
}

export async function aprobarCotizacion(id: number) {
  const { data } = await crmApi.post<ApiResponse<CotizacionData>>(`/oportunidades/${id}/aprobar`)
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Seguridad Dashboard Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function getSecurityDashboard() {
  const { data } = await crmApi.get<ApiResponse<SeguridadDashboardData>>('/seguridad/dashboard')
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Productos Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function getProductos(params?: { search?: string; per_page?: number; page?: number }) {
  const { data } = await crmApi.get<ApiResponse<{ data: Producto[]; total: number }>>('/productos', { params })
  return data
}

export async function createProducto(payload: ProductoCreate) {
  const { data } = await crmApi.post<ApiResponse<Producto>>('/productos', payload)
  return data
}

export async function updateProducto(id: number, payload: Partial<ProductoCreate>) {
  const { data } = await crmApi.put<ApiResponse<Producto>>(`/productos/${id}`, payload)
  return data
}

export async function deleteProducto(id: number) {
  const { data } = await crmApi.delete<ApiResponse<null>>(`/productos/${id}`)
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Marcas (Propia) Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function getMarcas(params?: { search?: string; per_page?: number; page?: number }) {
  const { data } = await crmApi.get<ApiResponse<{ data: Entidad[]; total: number }>>('/entidad', {
    params: { ...params, estado: 'Propia' },
  })
  return data
}

export async function createMarca(payload: MarcaCreate) {
  const { data } = await crmApi.post<ApiResponse<Entidad>>('/entidad', { ...payload, estado: 'Propia' })
  return data
}

// getMarcas reuses updateEntidad and deleteEntidad from Entidad CRUD above

// Ã¢â€â‚¬Ã¢â€â‚¬ Ciudades Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function getCiudades(params?: { search?: string; per_page?: number; page?: number; departamento?: string }) {
  const { data } = await crmApi.get<ApiResponse<{ data: Ciudad[]; total: number }>>('/ciudades', { params })
  return data
}

export async function getCiudad(codMunicipio: string) {
  const { data } = await crmApi.get<ApiResponse<Ciudad>>(`/ciudades/${codMunicipio}`)
  return data
}

export async function createCiudad(payload: CiudadCreate) {
  const { data } = await crmApi.post<ApiResponse<Ciudad>>('/ciudades', payload)
  return data
}

export async function updateCiudad(codMunicipio: string, payload: Partial<CiudadCreate>) {
  const { data } = await crmApi.put<ApiResponse<Ciudad>>(`/ciudades/${codMunicipio}`, payload)
  return data
}

export async function deleteCiudad(codMunicipio: string) {
  const { data } = await crmApi.delete<ApiResponse<null>>(`/ciudades/${codMunicipio}`)
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Maestros Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function getMaestros(params?: { search?: string; per_page?: number; page?: number; campo?: string }) {
  const { data } = await crmApi.get<ApiResponse<{ data: Maestro[]; total: number }>>('/maestros', { params })
  return data
}

export async function getMaestro(id: number) {
  const { data } = await crmApi.get<ApiResponse<Maestro>>(`/maestros/${id}`)
  return data
}

export async function createMaestro(payload: MaestroCreate) {
  const { data } = await crmApi.post<ApiResponse<Maestro>>('/maestros', payload)
  return data
}

export async function updateMaestro(id: number, payload: Partial<MaestroCreate>) {
  const { data } = await crmApi.put<ApiResponse<Maestro>>(`/maestros/${id}`, payload)
  return data
}

export async function deleteMaestro(id: number) {
  const { data } = await crmApi.delete<ApiResponse<null>>(`/maestros/${id}`)
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Detalle Oportunidad (lÃƒÂ­neas de cotizaciÃƒÂ³n) Ã¢â€â‚¬Ã¢â€â‚¬

export async function getDetallesOportunidad(oportunidadId: number) {
  const { data } = await crmApi.get<ApiResponse<DetalleOportunidadBackend[]>>(
    `/oportunidades/${oportunidadId}/detalles`,
  )
  return data
}

export async function createDetalleOportunidad(oportunidadId: number, payload: DetalleOportunidadCreate) {
  const { data } = await crmApi.post<ApiResponse<DetalleOportunidadBackend>>(
    `/oportunidades/${oportunidadId}/detalles`,
    payload,
  )
  return data
}

export async function updateDetalleOportunidad(id: number, payload: Partial<DetalleOportunidadCreate>) {
  const { data } = await crmApi.put<ApiResponse<DetalleOportunidadBackend>>(
    `/detalles-oportunidad/${id}`,
    payload,
  )
  return data
}

export async function deleteDetalleOportunidad(id: number) {
  const { data } = await crmApi.delete<ApiResponse<null>>(`/detalles-oportunidad/${id}`)
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Usuarios Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function getUsuarios(params?: { search?: string; per_page?: number }) {
  const { data } = await crmApi.get<ApiResponse<{ data: Usuario[]; total: number }>>('/usuarios', { params })
  return data
}

export async function getUsuario(id: number) {
  const { data } = await crmApi.get<ApiResponse<Usuario>>(`/usuarios/${id}`)
  return data
}

export async function createUsuario(payload: UsuarioCreate) {
  const { data } = await crmApi.post<ApiResponse<Usuario>>('/usuarios', payload)
  return data
}

export async function updateUsuario(id: number, payload: Partial<UsuarioCreate>) {
  const { data } = await crmApi.put<ApiResponse<Usuario>>(`/usuarios/${id}`, payload)
  return data
}

export async function deleteUsuario(id: number) {
  const { data } = await crmApi.delete<ApiResponse<null>>(`/usuarios/${id}`)
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Roles Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function getRoles(params?: { per_page?: number }) {
  const { data } = await crmApi.get<ApiResponse<{ data: { id: number; nombre: string }[]; total: number }>>('/roles', { params })
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Entidad Usuarios (comerciales asignados) Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export async function getEntidadUsuarios(entidadId: number) {
  const { data } = await crmApi.get<ApiResponse<Usuario[]>>(`/entidad/${entidadId}/usuarios`)
  return data
}

export async function assignEntidadUsuario(payload: { usuario_id: number; entidad_id: number }) {
  const { data } = await crmApi.post<ApiResponse<any>>('/entidad-usuario', payload)
  return data
}

export async function removeEntidadUsuario(payload: { usuario_id: number; entidad_id: number }) {
  // Use query params for DELETE (not all servers parse DELETE body)
  const params = new URLSearchParams({
    usuario_id: String(payload.usuario_id),
    entidad_id: String(payload.entidad_id),
  })
  const { data } = await crmApi.delete<ApiResponse<any>>(`/entidad-usuario?${params.toString()}`)
  return data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ User Ãƒâ€” App Scoped Permissions (admin granular) Ã¢â€â‚¬Ã¢â€â‚¬
// See `Docs/changes/multi-app-auth-identity/specs/admin-granular-permissions`.
// Backend responses are wrapped in the standard envelope (`success` + `data`).

export async function getUserAppPermisos(userId: number, appId: number): Promise<UserAppPermisos> {
  const { data } = await crmApi.get<ApiResponse<UserAppPermisos>>(
    `/usuarios/${userId}/apps/${appId}/permisos`,
  )
  if (!data.success || !data.data) {
    throw new Error(data.error ?? 'Error al obtener permisos del usuario')
  }
  return data.data
}

/** Replace-all. Backend body: `{ vistas: string[] }`. */
export async function syncUserAppPermisos(userId: number, appId: number, vistas: string[]): Promise<UserAppPermisos> {
  const { data } = await crmApi.post<ApiResponse<UserAppPermisos>>(
    `/usuarios/${userId}/apps/${appId}/permisos`,
    { vistas },
  )
  if (!data.success || !data.data) {
    throw new Error(data.error ?? 'Error al sincronizar permisos')
  }
  return data.data
}

/** Grant one vista (idempotent). */
export async function grantUserAppPermiso(userId: number, appId: number, vista: string): Promise<void> {
  const { data } = await crmApi.post<ApiResponse<unknown>>(
    `/usuarios/${userId}/apps/${appId}/permisos/grant`,
    { vista },
  )
  if (!data.success) {
    throw new Error(data.error ?? 'Error al otorgar permiso')
  }
}

/** Revoke one vista. Throws on 404 (not found). */
export async function revokeUserAppPermiso(userId: number, appId: number, vista: string): Promise<void> {
  const { data } = await crmApi.delete<ApiResponse<unknown>>(
    `/usuarios/${userId}/apps/${appId}/permisos/${encodeURIComponent(vista)}`,
  )
  if (!data.success) {
    throw new Error(data.error ?? 'Error al revocar permiso')
  }
}

/** Clear all scoped overrides; user's effective perms revert to rol defaults. */
export async function resetUserAppPermisosToRoleDefaults(userId: number, appId: number): Promise<{ removed_count: number }> {
  const { data } = await crmApi.post<ApiResponse<{ usuario_id: number; app_id: number; removed_count: number }>>(
    `/usuarios/${userId}/apps/${appId}/permisos/reset-to-role-defaults`,
  )
  if (!data.success || !data.data) {
    throw new Error(data.error ?? 'Error al resetear permisos')
  }
  return data.data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ Identity bundle (admin-only) Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

export interface UserIdentityApp {
  id: number
  slug: string
  nombre: string
  tipo: 'internal' | 'external' | 'customer'
  auth_type: 'sanctum' | 'api_key'
  activo: boolean
  entidades_count: number
  permisos_scoped: string[]
  permisos_efectivos: string[]
}

export interface UserIdentity {
  user: {
    id: number
    nombre: string
    email: string
    estado: string
    rol: { id: number; nombre: string; es_super_admin: boolean }
  }
  rol_defaults: string[]
  apps: UserIdentityApp[]
  scope_label: string
  computed_at: string
  cache_ttl_seconds: number
}

/**
 * Returns the full identity bundle for an arbitrary user (admin-only).
 * Used by the admin matrix UI to show rol defaults + scoped permisos.
 */
export async function getUserIdentity(userId: number): Promise<UserIdentity> {
  const { data } = await crmApi.get<ApiResponse<UserIdentity>>(
    `/usuarios/${userId}/identity`,
  )
  if (!data.success || !data.data) {
    throw new Error(data.error ?? 'Error al obtener identity del usuario')
  }
  return data.data
}

// Ã¢â€â‚¬Ã¢â€â‚¬ CampaÃƒÂ±as de contacto frÃƒÂ­o Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

/**
 * A list, no matter how the API wrapped it.
 *
 * A GET that the RBAC middleware does not allow answers with an EMPTY
 * PAGE instead of a 403 (a 200 with `{data: [], total: 0}`), and an
 * endpoint with permission answers with a plain array. Both are lists,
 * and treating the second one as the first is what broke this screen.
 */
function listaDe<T>(data: T[] | Paginated<T> | null | undefined): T[] {
  if (Array.isArray(data)) {
    return data
  }
  if (data && Array.isArray(data.data)) {
    return data.data
  }
  return []
}

/** The campaigns of the cold contact. */
export async function getFrioCampanias(): Promise<FrioCampania[]> {
  const { data } = await crmApi.get<ApiResponse<FrioCampania[] | Paginated<FrioCampania>>>('/frio/campanias')
  if (!data.success) {
    throw new Error(data.error ?? 'Error al obtener las campaÃƒÂ±as')
  }
  return listaDe(data.data)
}

/** One campaign with its steps, its subscribers and its metrics. */
export async function getFrioCampania(id: number): Promise<FrioCampaniaDetalle> {
  const { data } = await crmApi.get<ApiResponse<FrioCampaniaDetalle>>(`/frio/campanias/${id}`)
  if (!data.success || !data.data) {
    throw new Error(data.error ?? 'Error al obtener la campaÃƒÂ±a')
  }
  return data.data
}

/** Edits a campaign (the goal, the links, the daily cap, the criteria). */
export async function updateFrioCampania(
  id: number,
  payload: Partial<FrioCampania>,
): Promise<FrioCampania> {
  const { data } = await crmApi.put<ApiResponse<FrioCampania>>(`/frio/campanias/${id}`, payload)
  if (!data.success || !data.data) {
    throw new Error(data.error ?? 'Error al actualizar la campaÃƒÂ±a')
  }
  return data.data
}

/** Activates the campaign (every step approved + the account configured). */
export async function activarFrioCampania(id: number): Promise<FrioCampania> {
  const { data } = await crmApi.post<ApiResponse<FrioCampania>>(`/frio/campanias/${id}/activar`)
  if (!data.success || !data.data) {
    throw new Error(data.error ?? 'No se pudo activar la campaÃƒÂ±a')
  }
  return data.data
}

/** Stops the campaign (no more emails go out). */
export async function desactivarFrioCampania(id: number): Promise<FrioCampania> {
  const { data } = await crmApi.post<ApiResponse<FrioCampania>>(`/frio/campanias/${id}/desactivar`)
  if (!data.success || !data.data) {
    throw new Error(data.error ?? 'No se pudo desactivar la campaÃƒÂ±a')
  }
  return data.data
}

/** Edits the copy of a step. */
export async function updateFrioPaso(id: number, payload: Partial<FrioPaso>): Promise<FrioPaso> {
  const { data } = await crmApi.put<ApiResponse<FrioPaso>>(`/frio/pasos/${id}`, payload)
  if (!data.success || !data.data) {
    throw new Error(data.error ?? 'Error al actualizar el paso')
  }
  return data.data
}

/** Approves the copy of a step: this is what the review screen is for. */
export async function aprobarFrioPaso(id: number): Promise<FrioPaso> {
  const { data } = await crmApi.post<ApiResponse<FrioPaso>>(`/frio/pasos/${id}/aprobar`)
  if (!data.success || !data.data) {
    throw new Error(data.error ?? 'No se pudo aprobar el paso')
  }
  return data.data
}

/** Sends a step back to draft. */
export async function rechazarFrioPaso(id: number): Promise<FrioPaso> {
  const { data } = await crmApi.post<ApiResponse<FrioPaso>>(`/frio/pasos/${id}/rechazar`)
  if (!data.success || !data.data) {
    throw new Error(data.error ?? 'No se pudo rechazar el paso')
  }
  return data.data
}

/** The copy with the placeholders resolved (how the email will look). */
export async function previewFrioPaso(
  id: number,
  entidadId?: number,
): Promise<FrioPasoPreview> {
  const { data } = await crmApi.post<ApiResponse<FrioPasoPreview>>(`/frio/pasos/${id}/preview`, {
    entidad_id: entidadId ?? null,
  })
  if (!data.success || !data.data) {
    throw new Error(data.error ?? 'No se pudo generar la vista previa')
  }
  return data.data
}

/** The sending accounts (SMTP). */
export async function getFrioCuentas(): Promise<FrioCuentaCorreo[]> {
  const { data } = await crmApi.get<ApiResponse<FrioCuentaCorreo[]>>('/frio/cuentas-correo')
  if (!data.success) {
    throw new Error(data.error ?? 'Error al obtener las cuentas de correo')
  }
  return data.data ?? []
}

/** Creates a sending account. The password is encrypted on the server. */
export async function createFrioCuenta(payload: FrioCuentaCorreoCreate): Promise<FrioCuentaCorreo> {
  const { data } = await crmApi.post<ApiResponse<FrioCuentaCorreo>>('/frio/cuentas-correo', payload)
  if (!data.success || !data.data) {
    throw new Error(data.error ?? 'Error al crear la cuenta')
  }
  return data.data
}

/** Edits a sending account. The password is only written, never read. */
export async function updateFrioCuenta(
  id: number,
  payload: Partial<FrioCuentaCorreoCreate>,
): Promise<FrioCuentaCorreo> {
  const { data } = await crmApi.put<ApiResponse<FrioCuentaCorreo>>(`/frio/cuentas-correo/${id}`, payload)
  if (!data.success || !data.data) {
    throw new Error(data.error ?? 'Error al actualizar la cuenta')
  }
  return data.data
}

/** Checks that the account can authenticate. */
export async function probarFrioCuenta(id: number): Promise<{ mensaje: string }> {
  const { data } = await crmApi.post<ApiResponse<{ mensaje: string }>>(
    `/frio/cuentas-correo/${id}/probar`,
  )
  if (!data.success) {
    throw new Error(data.error ?? 'No se pudo probar la cuenta')
  }
  return data.data ?? { mensaje: 'ConexiÃƒÂ³n correcta' }
}

export default crmApi
