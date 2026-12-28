export interface OportunidadPorEstado {
  estado: string
  total: number
}

export interface Actividad {
  id: number
  tipo: 'llamada' | 'email' | 'reunion' | 'nota'
  notas: string | null
  fecha: string
  hora: string | null
  oportunidad_codigo: string | null
  autor: string | null
}

export interface ProspectosData {
  nuevos_leads_mes: number
  tasa_conversion: number
  entidades_por_mes: Record<string, number>
  entidades_convertidas_mes: Record<string, number>
  oportunidades_por_mes: Record<string, number>
  oportunidades_monto_por_mes: Record<string, number>
  ventas_monto_por_mes: Record<string, number>
  oportunidades_por_estado: OportunidadPorEstado[]
}

export interface FunnelItem {
  estado: string
  total: number
  monto: number
}

export interface VentasData {
  ventas_nuevas_mes: number
  ventas_por_mes: Record<string, number>
  ltv: number
  funnel: FunnelItem[]
}

export interface ChartData {
  meses: string[]
  // new keys
  prospectos: number[]
  montos: number[]
  // legacy aliases (same data, backward compat)
  entidades_convertidas?: number[]
  ventas?: number[]
}

export interface ComercialVenta {
  id: number
  nombre: string
  oportunidades_count: number
  total_ventas: number
}

export interface DashboardData {
  prospectos: ProspectosData
  ventas: VentasData
  chart: ChartData
  comerciales_ventas: ComercialVenta[]
  actividades_recientes: Actividad[]
  /** The filter is on and the company has nothing recorded: the zeros are real. */
  _sin_actividad?: boolean
}

export interface LoginResponse {
  success: boolean
  data?: {
    token: string
    usuario: {
      id: number
      nombre: string
      email: string
      rol_id: number
    }
  }
  message?: string
  error?: string
}

export interface ApiResponse<T> {
  success: boolean
  data?: T
  message?: string
  error?: string
}

/**
 * The paginated envelope of the API.
 *
 * The RBAC middleware answers a GET it does not allow with an EMPTY PAGE
 * (200, not 403), so an endpoint can answer with a plain array when the
 * user has the permission and with this envelope when it does not.
 */
export interface Paginated<T> {
  data: T[]
  total: number
  current_page: number
  last_page: number
}

// ── Entity types ──────────────────────────────────

export interface Entidad {
  id: number
  nombre: string
  identificacion: string
  tipo_persona: 'Natural' | 'Juridica'
  tipo_id?: string
  estado: 'Activo' | 'Inactivo' | 'Prospecto' | 'Cliente' | 'Propia'
  email?: string
  telefono?: string
  cantidad_empleados?: number
  dominio?: string
  nombre_comercial?: string
  direccion?: string
  ciudad_cod?: string
  linea_negocio?: string
  rut?: string
  logo?: string
  created_at: string
  contactos_count?: number
  oportunidades_count?: number
  comercial_asignado?: string
  ciudad_nombre?: string

  // ── Enriquecimiento (datos públicos de la empresa) ────────────────────
  // Resueltos por el backend contra el registro nacional (Confecámaras)
  // y la tabla del Decreto 768/2022. Vienen en el listado y en el detalle.
  /** NIT del registro nacional */
  nit?: string
  /** Actividad económica principal (CIIU de 4 dígitos) */
  ciiu_codigo?: string
  /** Todas las actividades registradas (hasta 4), la principal primero */
  ciiu_codigos?: string[]
  /** Clase de riesgo ARL (1 = mínimo … 5 = máximo) */
  clase_riesgo_ul_num?: number
  /** La clase en romano ("I" … "V") */
  clase_riesgo_ul_desc?: string
  /** Primario / Secundario / Terciario (sale del CIIU principal) */
  sector_economico?: string
  /** Cámara de comercio donde está registrada */
  camara_comercio?: string
  /** Matrícula mercantil */
  matricula?: string
  /** La sigla con la que opera */
  sigla?: string
  /** Forma jurídica */
  tipo_sociedad?: string
  /** Forma jurídica en palabras */
  organizacion_juridica?: string
  /** Origen del dato: rues | socrata | manual */
  fuente_enriquecimiento?: string
  /** ISO 8601 */
  enriquecido_at?: string
  /** Estado del pipeline de enriquecimiento */
  enrichment_status?: EnrichmentStatus
  /**
   * El estado de la empresa en el registro nacional: ACTIVA, CANCELADA,
   * "MATRICULA NUEVA, CONSTITUCION POR TRASLADO"... Una empresa que no
   * está activa se enriquece igual: el CRM necesita saber que está
   * desaparecida para darla de baja en vez de seguir perdiendo esfuerzo.
   */
  estado_registro?: string

  /**
   * Las OTRAS fichas que comparten el NIT del registro con esta (el par
   * de duplicadas). Solo viene en el listado con el filtro de duplicadas:
   * sin esto, la pantalla no puede ofrecer la unificación (no sabría
   * cuál es la gemela).
   */
  duplicados?: EntidadDuplicada[]
}

/**
 * The other half of a duplicate pair: another entity with the same
 * registry NIT.
 */
export interface EntidadDuplicada {
  id: number
  nombre: string
  identificacion: string
  estado: string
  tipo_persona: 'Natural' | 'Juridica'
  enrichment_status?: EnrichmentStatus
  /** Cuando un humano ya revisó el par y dijo que no son la misma. */
  nit_verificado_at?: string | null
  ciiu_codigo?: string | null
  clase_riesgo_ul_desc?: string | null
  matricula?: string | null
  camara_comercio?: string | null
  dominio?: string | null
  red_social_url?: string | null
  cantidad_empleados?: number | null
  contactos_count?: number
  oportunidades_count?: number
}

/**
 * The enrichment lifecycle.
 *
 *   pending         → todavía no se ha enriquecido
 *   enriched        → enriquecimiento persistido
 *   needs_selection → hay candidatos esperando que el usuario elija
 *   failed          → el registro no la tiene (o el MCP falló)
 *   skipped         → el filtro de Habeas Data la excluyó
 */
export type EnrichmentStatus = 'pending' | 'enriched' | 'needs_selection' | 'failed' | 'skipped'

/**
 * A candidate company from the national registry.
 *
 * The same shape comes from the pending homonymy and from the manual
 * search, so the user resolves both the same way: pick the legal name.
 */
export interface CandidatoEnriquecimiento {
  razon_social: string
  nit: string
  camara_comercio?: string
  ciudad?: string
  fuente_origen?: string
}

export type OportunidadEstado = 'Borrador' | 'Enviada' | 'Aceptada' | 'Rechazada' | 'Ganada' | 'Perdida'

export interface Oportunidad {
  id: number
  codigo: string
  entidad_id: number
  contacto_id?: number
  fecha: string
  fuente_canal?: string
  estado: OportunidadEstado
  pipeline_id?: number
  pipeline_etapa_id?: number
  observaciones?: string
  aclaraciones?: string
  validez_oferta?: number
  tiempo_entrega?: string
  forma_pago?: string
  garantia?: string
  created_at: string
  updated_at?: string
  entidad_nombre?: string
  entidad_identificacion?: string
  valor?: number
  parent_id?: number | null
  version?: number
  is_latest?: boolean
  detalles?: Array<{
    id: number
    producto_id: number
    concepto?: string
    cantidad: number
    vr_unitario: number
    iva: number
    vr_total: number
    producto?: { id: number; nombre: string; referencia?: string }
  }>
}

export interface EntidadCreate {
  nombre: string
  identificacion?: string
  tipo_persona: 'Natural' | 'Juridica'
  tipo_id?: string
  estado?: 'Activo' | 'Inactivo' | 'Prospecto' | 'Propia'
  nombre_comercial?: string
  dominio?: string
  email?: string
  telefono?: string
  cantidad_empleados?: number
  ciudad_cod?: string
  direccion?: string
  linea_negocio?: string
  rut?: string
  logo?: string
  /** The enrichment annex: whoever can administer the enrichment can correct it. */
  clase_riesgo_ul_num?: number
  clase_riesgo_ul_desc?: string
  ciiu_codigo?: string
  sector_economico?: string
  camara_comercio?: string
  matricula?: string
  estado_registro?: string
}

export interface OportunidadCreate {
  entidad_id: number
  contacto_id?: number
  fecha?: string
  fuente_canal?: string
  estado?: OportunidadEstado
  observaciones?: string
}

// ── Ciudad ──────────────────────────────────────

export interface Ciudad {
  cod_municipio: string
  nombre: string
  departamento?: string
}

// ── Maestro ─────────────────────────────────────

export interface Maestro {
  id: number
  nombre: string
  campo: string
  habilitado: string
  created_at: string
  updated_at: string
}

// ── Contacto ─────────────────────────────────────

export interface Etiqueta {
  id: number
  nombre: string
  estado?: string | null
}

/**
 * The labels of a contact: the word that answered the campaign (Captar,
 * Contestar, Seguimiento o Presupuestos), placed by hand.
 */
export interface Contacto {
  id: number
  entidad_id: number | null
  nombres: string
  apellidos: string
  area?: string | null
  cargo?: string | null
  tel_contacto?: string | null
  movil?: string | null
  email_contacto?: string | null
  email_secundario?: string | null
  rol?: string | null
  etapa?: string | null
  estado: string
  created_at: string
  entidad_nombre?: string
  etiquetas?: Etiqueta[]
}

export interface ContactoCreate {
  entidad_id?: number | null
  nombres: string
  apellidos: string
  area?: string | null
  cargo?: string | null
  tel_contacto?: string | null
  movil?: string | null
  email_contacto?: string | null
  email_secundario?: string | null
  rol?: string | null
  etapa?: string | null
}

export interface Persona {
  id: number
  identificacion_tipo?: string | null
  identificacion_numero?: string | null
  nombres: string
  apellidos?: string | null
  email_principal?: string | null
  telefono_principal?: string | null
  direccion?: string | null
  ciudad?: string | null
  pais?: string | null
  nombre_completo?: string
  created_at?: string
  updated_at?: string
}

export interface PersonaCreate {
  identificacion_tipo?: string | null
  identificacion_numero?: string | null
  nombres: string
  apellidos?: string | null
  email_principal?: string | null
  telefono_principal?: string | null
  direccion?: string | null
  ciudad?: string | null
  pais?: string | null
}

export interface AppCatalog {
  id: number
  slug: string
  nombre: string
  tipo: 'internal' | 'external' | 'customer'
  auth_type: 'sanctum' | 'api_key'
  activo: boolean
  descripcion?: string | null
  created_at?: string
  updated_at?: string
}

export interface AppCatalogCreate {
  slug: string
  nombre: string
  tipo: 'internal' | 'external' | 'customer'
  auth_type: 'sanctum' | 'api_key'
  activo?: boolean
  descripcion?: string | null
}

export interface AppAsignada {
  pivot_id: number
  id: number
  slug: string
  nombre: string
  tipo: string
  auth_type: string
  activo: boolean
  fecha_contrato?: string | null
  fecha_vencimiento?: string | null
  estado: 'Activo' | 'Suspendido' | 'Cancelado' | 'Trial'
  notas?: string | null
}

export interface EntidadConApp {
  pivot_id: number
  id: number
  nombre: string
  identificacion?: string
  entidad_estado?: string
  dominio?: string
  fecha_contrato?: string | null
  fecha_vencimiento?: string | null
  assignment_estado: 'Activo' | 'Suspendido' | 'Cancelado' | 'Trial'
  notas?: string | null
}

// ── Me / My Apps (transitively derived from entidad_usuario + app_entidad) ──

export interface MyApp {
  id: number
  slug: string
  nombre: string
  tipo: 'internal' | 'external' | 'customer'
  auth_type: 'sanctum' | 'api_key'
  activo: boolean
  entidades_count: number
}

export interface MyAppPermission {
  entidad_id: number
  entidad_nombre: string
  identificacion?: string
  estado: 'Activo' | 'Suspendido' | 'Cancelado' | 'Trial'
  fecha_contrato?: string | null
  fecha_vencimiento?: string | null
  notas?: string | null
}

export interface MyAppDetail {
  app: {
    id: number
    slug: string
    nombre: string
    tipo: string
    auth_type: string
  }
  permisos: MyAppPermission[]
  total_entidades: number
}

// ── Seguimiento ──────────────────────────────────

export type SeguimientoTipo = 'Llamada' | 'Correo' | 'Reunion' | 'Nota' | 'Otro'
export type SeguimientoEstado = 'Pendiente' | 'Completado' | 'Cancelado'

export interface Seguimiento {
  id: number
  oportunidad_id?: number
  contacto_id?: number
  entidad_id?: number
  tipo: SeguimientoTipo
  fecha: string
  hora?: string
  fecha_fin?: string
  notas?: string
  autor_id?: number
  estado: SeguimientoEstado
  created_at: string
  oportunidad_codigo?: string
  contacto_nombre?: string
  entidad_nombre?: string
  autor_nombre?: string
}

// ── Detalle Oportunidad (líneas de cotización) ──

export interface DetalleOportunidadBackend {
  id: number
  oportunidad_id: number
  producto_id: number
  concepto?: string
  descripcion?: string
  medida: string
  cantidad: number
  vr_unitario: number
  iva: number
  vr_total: number
  created_at: string
}

export interface DetalleOportunidadCreate {
  producto_id: number
  concepto?: string
  descripcion?: string
  medida?: string
  cantidad: number
  vr_unitario: number
  iva?: number
}

// ── Send Quote ─────────────────────────────────────

export interface EnviarCotizacionRequest {
  mensaje?: string
  contacto_id?: number
}

// ── Usuario ────────────────────────────────────────

export interface Usuario {
  id: number
  nombre: string
  email: string
  /** The phone the person can log in with (besides the email). */
  telefono?: string | null
  rol_id: number
  estado: string
  created_at: string
  rol_nombre?: string
  /**
   * The role: its name and the category ('staff' | 'cliente'). The
   * category says WHERE the person's access comes from: from the user
   * (staff) or from its tenant (a client of a brand).
   */
  rol?: {
    id: number
    nombre: string
    categoria?: 'staff' | 'cliente'
    es_bloqueo?: boolean
    alcance_app?: string | null
  }
}

export interface UsuarioCreate {
  nombre: string
  email: string
  /** The phone the person can log in with (besides the email). */
  telefono?: string
  password?: string
  rol_id: number
  estado?: string
  /** The entities the user is assigned to (the link that gives it the apps of its brand). */
  entidad_ids?: number[]
  /**
   * The role the user holds IN each app (the N:M between users and apps).
   * A `rol_id` of null means "no role of his own there": he falls back
   * to the global role.
   */
  roles_por_app?: { app_id: number; rol_id: number | null }[]
}

// ── Producto ──────────────────────────────────────

export interface Producto {
  id: number
  nombre: string
  precio?: number
  iva?: number
  medida?: string
  estado: string
  linea_negocio?: string
  descripcion?: string
  referencia?: string
  vr_unitario?: number
}

export interface ProductoCreate {
  nombre: string
  linea_negocio?: string
  iva?: number
  estado?: string
  medida?: string
  descripcion?: string
  referencia?: string
  vr_unitario?: number
}

// ── Marca (Propia) ─────────────────────────────────

export interface MarcaCreate {
  nombre: string
  nombre_comercial?: string
  identificacion?: string
  dominio?: string
  email?: string
  telefono?: string
  tipo_identificacion?: string
  digito_verificacion?: string
  direccion?: string
  ciudad?: string
  departamento?: string
  pais?: string
  logo_url?: string
}

// ── Seguridad Dashboard ────────────────────────────

export interface SeguridadKPI {
  total_usuarios: number
  usuarios_activos: number
  total_productos: number
  total_marcas: number
}

export interface RolDistribucion {
  rol: string
  total: number
}

export interface ActividadSeguridad {
  id: number
  tipo: string
  descripcion: string
  fecha: string
  hora: string | null
  usuario: string
}

export interface SeguridadDashboardData {
  kpi: SeguridadKPI
  distribucion_roles: RolDistribucion[]
  actividad_reciente: ActividadSeguridad[]
}

// ── Maestro Create ─────────────────────────────────

export interface MaestroCreate {
  nombre: string
  campo: string
  habilitado: string
}

// ── Ciudad Create ──────────────────────────────────

export interface CiudadCreate {
  cod_municipio: string
  nombre: string
  departamento: string
}

// Payload for contacto/{id}/acciones
export interface ContactoAccionPayload {
  tipo: SeguimientoTipo
  notas: string
  oportunidad_id?: number
  entidad_id?: number
  fecha?: string       // fecha del próximo seguimiento (opcional)
  hora?: string        // hora del próximo seguimiento (opcional)
}

// ── Cotización types ─────────────────────────────

export interface CotizacionData {
  cotizacion_no: string
  opportunity: {
    id: string
    version: string
    sent_at: string
    due_date: number
    observations: string
    aclarations: string
    payment_conditions: string
    guarantees: string
    delivery_time: string
  }
  brand: {
    logo: string
    slogan: string
    name: string
    business_sign: string
  }
  entity: { name: string; city: string }
  contact: { user: { name: string; email: string } }
  detalle_oportunidad: DetalleLinea[]
  subtotal: string
  iva: string
  total_general: string
}

export interface DetalleLinea {
  id?: number
  producto_id?: number | null
  name: string
  unidad: string
  qty: string
  unit_value: string
  total: string
  iva: number
}

// ── User × App Scoped Permissions (admin granular) ──

/**
 * Response for GET /usuarios/{userId}/apps/{appId}/permisos
 * Note: returns ONLY scoped overrides for the (user, app), NOT the rol defaults.
 * The matrix UI shows scoped as editable; rol defaults are derived separately
 * (the dashboard currently has no endpoint for cross-user rol defaults, so the
 * parent passes `rolDefaultVistas=[]` and shows a "use Reset" hint).
 */
export interface UserAppPermisos {
  usuario_id: number
  app_id: number
  permisos: string[]
  total: number
}

// ── Pipeline ───────────────────────────────────────

export interface PipelineEtapa {
  id: number
  pipeline_id: number
  nombre: string
  orden: number
  habilitado: boolean
  created_at: string
  updated_at: string
}

export interface Pipeline {
  id: number
  nombre: string
  codigo: string
  habilitado: boolean
  etapas?: PipelineEtapa[]
  created_at: string
  updated_at: string
}

// ── Mercury iter 4 — Bot Sessions (read-side snapshot via crm-laravel) ──
//
// CQRS pivot 2026-09-01: the read-side paths are proxied through crm-laravel
// (Minerva) which owns the snapshot table `mercurio_personas_snapshot` that
// Mercurio syncs via webhook/poll. The dashboard never talks to Mercurio
// directly for reads — only crm-laravel.
//
// Contract source: Mercurio `routers/agents_sessions.py` + the crm-laravel
// proxy that wraps the snapshot read endpoint. Path prefix is fixed at
// `/api/v1/agents/*`; never `/bot-sessions/*`. Auth is mandatory via
// `Authorization: Bearer <JWT>` (Sanctum) OR `X-API-Key: <key>` — server
// rejects all requests without a token containing `tenant_id` (H-7).

export type BotSessionSource = 'bot' | 'human'

/** Server-side status enum (new richer version 2026-09-01). */
export type BotSessionStatus =
  | 'running'
  | 'qualified'
  | 'offer_sent'
  | 'offer_accepted'
  | 'handoff'
  | 'escalated'
  | 'abandoned'

/** Fully populated session shape (GET /sessions/{key} `data` field). */
export interface BotSession {
  id: number
  session_key: string
  channel?: string
  brand?: string
  project?: string
  status: BotSessionStatus
  model?: string
  persona?: string
  messages: unknown[]
  tool_calls: unknown[]
  decisions: unknown[]
  generated_assets: unknown[]
  prompt_tokens?: number
  completion_tokens?: number
  total_tokens?: number
  cost_usd?: number
  started_at?: string
  last_activity_at?: string
  ended_at?: string | null
  duration_seconds?: number
  /** Always present in every payload; per-tenant isolation. */
  tenant_id: string
  profile?: string
  persona_id?: number
  oportunidad_id?: number | null
  source: BotSessionSource
  first_message_at?: string
  last_message_at?: string
  bot_source_profile?: string
  /**
   * Populated ONLY when the messages were purged by the 60-day cleanup cron
   * (Mercury §13 batch E). Treat `null` and the absence of a session as
   * distinct states; the detail UI must show a "PII purged" badge when this
   * is non-null.
   */
  purged_at: string | null
}

/** Aggregate KPIs returned by GET /agents/kpis. */
export interface BotSessionKPIs {
  conversion_form_to_qualified_pct: number | null
  median_time_to_qualify_min: number | null
  offer_acceptance_pct: number | null
  escalation_rate_pct: number | null
  /** '7d' | '14d' | '30d' | '90d' — the window the server actually applied. */
  window_used?: '7d' | '14d' | '30d' | '90d'
  /** Tenant the response was scoped to. */
  tenant_id?: string
}

export interface BotFact {
  key: string
  label: string
  value: string
}

export interface BotSessionMessage {
  role: 'user' | 'assistant' | 'system' | string
  content: string
  created_at: string
}

/**
 * Response envelopes (the Mercurio/crm-laravel wrappers always return at
 * least `{ success: boolean }` at the top; the data payload is in `data`).
 */

export interface BotSessionDetailResponse {
  success: boolean
  data: BotSession
}

export interface BotSessionsPagination {
  total: number
  limit: number
  offset: number
}

export interface BotSessionsListResponse {
  success: boolean
  data: BotSession[]
  pagination: BotSessionsPagination
}

/**
 * GET /sessions/{key}/messages — flat shape (no envelope), so this is the
 * one place where we don't go through `{success, data}`.
 */
export interface BotSessionMessagesResponse {
  messages: BotSessionMessage[]
  purged: boolean
  purged_at?: string | null
}

/** List+detail filter interface — mirrors the crm-laravel proxy query params. */
export interface BotSessionsFilter {
  channel?: string
  idea_id?: number
  brand?: string
  /** Alias of `brand`. Either works; canonical is `brand`. */
  tenant?: string
  status?: BotSessionStatus
  source?: BotSessionSource
  from?: string // ISO8601
  to?: string // ISO8601
  /** 1-200, default 50. */
  limit?: number
  /** default 0. */
  offset?: number
}

export interface BotSessionUpsertResponse {
  success: boolean
  id: number
  session_key: string
  status: BotSessionStatus
  created_at: string
}

// ── Campañas de contacto frío ─────────────────────────────────────────────

/** A sending account (SMTP). The password is write-only: it is never read back. */
export interface FrioCuentaCorreo {
  id: number
  nombre: string
  host: string
  puerto: number
  usuario: string
  remitente_email: string
  remitente_nombre: string | null
  remitente_titulo: string | null
  /** Where the answer goes (the provider only sends as the mailbox itself). */
  reply_to?: string | null
  activa: boolean
  /** Whether a password is stored (it cannot be read). */
  clave_configurada: boolean
  campanias_count?: number
  /** The daily cap of the account. */
  tope_diario?: number
  /** The order of the account in the day (the rotation). */
  rotacion?: number
  /** The hour the sending window opens. */
  jornada_inicio?: number
  /** The minutes the sending window opens past the hour (0 = on the hour). */
  jornada_inicio_min?: number
  /** The hour the sending window closes. */
  jornada_fin?: number
  /** The minutes the sending window closes past the hour (0 = on the hour). */
  jornada_fin_min?: number
  /** The explicit rate (emails per hour); null means it is derived. */
  envios_por_hora?: number | null
}

export interface FrioCuentaCorreoCreate {
  nombre: string
  host: string
  puerto?: number
  usuario: string
  clave?: string
  remitente_email: string
  remitente_nombre?: string
  remitente_titulo?: string
  reply_to?: string
  activa?: boolean
}

/** A campaign: a brand, a sending account, a goal and its own pipeline. */
export interface FrioCampania {
  id: number
  nombre: string
  codigo: string
  marca: string | null
  dominio: string | null
  cuenta_correo_id: number | null
  pipeline_id: number | null
  objetivo: string | null
  tope_diario: number
  requiere_autorizacion: boolean
  criterios: Record<string, unknown> | null
  diagnostico_url: string | null
  agenda_url: string | null
  activa: boolean
  pasos_count?: number
  suscriptores_count?: number
  cuenta_correo?: FrioCuentaCorreo | null
  pipeline?: { id: number; nombre: string; codigo: string } | null
}

/** A step of the sequence: a wait, a condition, the copy and the CTA. */
export interface FrioPaso {
  id: number
  campania_id: number
  orden: number
  tipo: 'autorizacion' | 'comercial'
  espera_dias: number
  condicion: Record<string, unknown> | null
  asunto: string
  asunto_b: string | null
  asunto_c: string | null
  preheader: string | null
  cuerpo: string
  cta_etiqueta: string | null
  cta_url: string | null
  etapa_destino: string | null
  estado: 'borrador' | 'aprobado'
  activo: boolean
}

/** The funnel of ONE step: what went out, what was opened, what left. */
export interface FrioMetricasPaso {
  paso_id: number
  orden: number
  asunto: string
  estado: string
  enviados: number
  aperturas: number
  clics: number
  respuestas: number
  bajas: number
  rebotes: number
  /** The sends that did not go out because the copy had a hole. */
  contenido_incompleto: number
  /** The subscribers that are waiting for this step. */
  pendientes: number
  /** How many of them could already go out (the others have a date). */
  listos: number
  /** When the ones that are not ready go out (the earliest date). */
  proximo: string | null
}

/** Who is behind a number of the funnel. */
export interface FrioDetalleItem {
  evento_id: number
  suscriptor_id: number | null
  email: string | null
  empresa: string | null
  paso_id: number | null
  paso: number | null
  asunto: string | null
  ts: string
  /** Why it left (the SMTP answer of a bounce, for example). */
  motivo: string | null
  codigo: string | null
  meta: Record<string, unknown>
}

export interface FrioDetalleRespuesta {
  tipo: string
  total: number
  items: FrioDetalleItem[]
}

/** One step of the ladder of a campaign. */
export interface FrioPasoPlan {
  paso_id: number
  orden: number
  asunto: string
  /** The date it goes out (null when the campaign has no plan). */
  fecha: string | null
}

/** The volume of one day of the plan. */
export interface FrioDiaPlan {
  fecha: string
  personas: number
  /** How many of them, by step. */
  pasos: Record<string, number>
}

/** The rhythm of a campaign: how fast its steps go out. */
export interface FrioPlan {
  activo: boolean
  /** Working days between the steps of this campaign. */
  intervalo_dias: number | null
  /** The date of the anchor step. */
  fecha_inicio: string | null
  /** The order of the anchor step inside the sequence. */
  orden_inicio: number | null
  escalera: FrioPasoPlan[]
  /** What goes out each day, if nobody answers. */
  proyeccion: FrioDiaPlan[]
}

export interface FrioCampaniaDetalle {
  campania: FrioCampania
  pasos: FrioPaso[]
  suscriptores: {
    total: number
    institucionales: number
    personas_naturales: number
    requieren_autorizacion: number
    /** Companies that really are clients (a real prior relationship). */
    con_relacion_previa: number
    autorizados: number
    suprimidos: number
    /** The ones the copy cannot be written for (no autoevaluation). */
    sin_autoevaluacion: number
  }
  eventos: {
    correo_enviado: number
    apertura: number
    clic: number
    respuesta: number
    baja: number
  }
  /** The funnel of each step: the totals do not say which step they are. */
  metricas_paso?: FrioMetricasPaso[]
  /** The rhythm of the campaign: how fast its steps go out. */
  plan?: FrioPlan
}

/** The copy with the placeholders already resolved. */
export interface FrioPasoPreview {
  asunto: string
  /** The subject of variant A, resolved. */
  asunto_a: string
  /** The subject of variant B, resolved (the one a part of the audience gets). */
  asunto_b: string
  /** Which variant this subscriber gets. */
  variante: string
  preheader: string
  cuerpo: string
  /**
   * The placeholders the copy needs and the subscriber does NOT have. A
   * message with a hole in it does not go out, so the reviewer has to see
   * them before approving.
   */
  placeholders_vacios: string[]
  /** Whose message it is (a real subscriber, or a sample). */
  muestra: {
    real: boolean
    suscriptor_id: number | null
    nombre: string
    email: string
    persona?: string
    calificacion?: number | null
    semaforo?: string | null
    tipo_destinatario?: string
  }
}

export interface FrioSuscriptor {
  id: number
  entidad_id: number
  contacto_id: number
  tipo_destinatario: 'institucional' | 'persona_natural'
  base_legal: string
  autorizacion_estado: string
  motivo_clasificacion: string | null
  banda: string | null
  envios_total: number
  estado: string
  entidad?: { id: number; nombre: string; identificacion: string } | null
  contacto?: { id: number; nombres: string; apellidos: string; email_contacto: string } | null
}


