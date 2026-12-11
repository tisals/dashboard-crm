import { useEffect, useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getFrioCampanias,
  getFrioCampania,
  getFrioCampaniaDetalle,
  setFrioCampaniaPlan,
  updateFrioPaso,
  aprobarFrioPaso,
  rechazarFrioPaso,
  previewFrioPaso,
  activarFrioCampania,
  desactivarFrioCampania,
} from '../api/crmApi'
import { showToast } from '../components/Toast'
import {
  Check,
  Eye,
  Mail,
  Save,
  Send,
  Target,
  Users,
  X,
  CircleDot,
  AlertTriangle,
} from 'lucide-react'
import type { FrioMetricasPaso, FrioPaso, FrioPasoPreview, FrioPlan } from '../api/types'

/**
 * The review screen of the cold campaigns.
 *
 * Nothing goes out until the copy of every step is READ and APPROVED
 * here: that is the whole point of this screen. The steps are the sequence
 * (the wait of each one, the condition and the template); the campaign can
 * only be activated when every step is approved and the sending account is
 * configured.
 */
export function FrioCampanasPage() {
  const queryClient = useQueryClient()
  const [campaniaId, setCampaniaId] = useState<number | null>(null)
  const [pasoId, setPasoId] = useState<number | null>(null)

  const { data: campanias, isLoading } = useQuery({
    queryKey: ['frio', 'campanias'],
    queryFn: getFrioCampanias,
  })

  useEffect(() => {
    if (campaniaId !== null || !campanias || campanias.length === 0) {
      return
    }
    // The campaign that is RUNNING is the one the reviewer came to see:
    // opening the screen on a sleeping campaign with eight thousand
    // subscribers shows zeros where the work is.
    const activa = campanias.find((c) => c.activa)
    setCampaniaId((activa ?? campanias[0]).id)
  }, [campanias, campaniaId])

  const { data: detalle, isLoading: loadingDetalle } = useQuery({
    queryKey: ['frio', 'campania', campaniaId],
    queryFn: () => getFrioCampania(campaniaId as number),
    enabled: campaniaId !== null,
  })

  const pasos = detalle?.pasos ?? []
  const paso = useMemo(() => pasos.find((p) => p.id === pasoId) ?? pasos[0] ?? null, [pasos, pasoId])

  // The drill-down of a number: WHO are those. The totals of the campaign
  // do not say which step they belong to, and a number without a name
  // behind it does not say what to do.
  const [detalleEmbudo, setDetalleEmbudo] = useState<{
    tipo: string
    paso_id: number
    titulo: string
  } | null>(null)

  const { data: detalleDatos, isLoading: loadingDetalleEmbudo } = useQuery({
    queryKey: ['frio', 'campania', campaniaId, 'detalle', detalleEmbudo?.tipo, detalleEmbudo?.paso_id],
    queryFn: () =>
      getFrioCampaniaDetalle(campaniaId as number, {
        tipo: detalleEmbudo!.tipo,
        paso_id: detalleEmbudo!.paso_id,
      }),
    enabled: campaniaId !== null && detalleEmbudo !== null,
  })

  useEffect(() => {
    if (paso && paso.id !== pasoId) {
      setPasoId(paso.id)
    }
  }, [paso, pasoId])

  const invalidar = () => {
    queryClient.invalidateQueries({ queryKey: ['frio'] })
  }

  // The rhythm of the campaign: how fast its steps go out. The inputs are
  // filled with the plan of the campaign, and they only change when the
  // plan of the server changes (not while the person is writing).
  const [cada, setCada] = useState(1)
  const [inicio, setInicio] = useState('')

  useEffect(() => {
    const planActual = detalle?.plan
    if (!planActual) return
    setCada(planActual.intervalo_dias ?? 1)
    setInicio(planActual.fecha_inicio ?? hoy())
  }, [detalle?.plan?.intervalo_dias, detalle?.plan?.fecha_inicio])

  const guardarPlan = useMutation({
    mutationFn: (payload: { cada: number | null; inicio?: string | null }) =>
      setFrioCampaniaPlan(campaniaId as number, payload),
    onSuccess: () => {
      showToast('Ritmo de la campaña actualizado', 'success')
      invalidar()
    },
    onError: (e: Error) => showToast(e.message, 'error'),
  })

  const activar = useMutation({
    mutationFn: () => activarFrioCampania(campaniaId as number),
    onSuccess: () => {
      showToast('Campaña activada', 'success')
      invalidar()
    },
    onError: (e: Error) => showToast(e.message, 'error'),
  })

  const desactivar = useMutation({
    mutationFn: () => desactivarFrioCampania(campaniaId as number),
    onSuccess: () => {
      showToast('Campaña desactivada', 'info')
      invalidar()
    },
    onError: (e: Error) => showToast(e.message, 'error'),
  })

  const aprobar = useMutation({
    mutationFn: (id: number) => aprobarFrioPaso(id),
    onSuccess: () => {
      showToast('Paso aprobado', 'success')
      invalidar()
    },
    onError: (e: Error) => showToast(e.message, 'error'),
  })

  const rechazar = useMutation({
    mutationFn: (id: number) => rechazarFrioPaso(id),
    onSuccess: () => {
      showToast('Paso devuelto a borrador', 'info')
      invalidar()
    },
    onError: (e: Error) => showToast(e.message, 'error'),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-50">Campañas en frío</h1>
          <p className="text-slate-400">
            Revisión de la copia antes de que salga un solo correo
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Las campañas */}
        <div className="space-y-3">
          {isLoading && <p className="text-slate-400">Cargando campañas…</p>}
          {!isLoading && (campanias ?? []).length === 0 && (
            <div className="p-4 rounded-xl border border-slate-700 bg-slate-900/50 text-sm text-slate-400">
              <p className="text-slate-200 font-medium">No hay campañas que ver.</p>
              <p className="mt-1">
                Si la campaña existe pero no aparece, tu usuario no tiene el permiso
                <code className="mx-1 text-slate-300">frio.campanias.index</code>
                : el servidor responde con una lista vacía en lugar de un error.
              </p>
            </div>
          )}
          {(campanias ?? []).map((c) => (
            <button
              key={c.id}
              onClick={() => setCampaniaId(c.id)}
              className={`w-full text-left p-4 rounded-xl border transition-colors ${
                campaniaId === c.id
                  ? 'bg-slate-800 border-teal-600'
                  : 'bg-slate-900/50 border-slate-700 hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-100">{c.nombre}</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full ${
                    c.activa
                      ? 'bg-teal-900/60 text-teal-300 border border-teal-700'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {c.activa ? 'Activa' : 'Inactiva'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {c.codigo} · {c.marca ?? '—'} · tope {c.tope_diario}/día
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {c.pasos_count ?? 0} pasos · {c.suscriptores_count ?? 0} suscriptores
              </p>
            </button>
          ))}
          {!isLoading && (campanias ?? []).length === 0 && (
            <p className="text-slate-500 text-sm">
              Todavía no hay campañas. Creá una con <code>crm:frio-seed-tis</code>.
            </p>
          )}
        </div>

        {/* El detalle */}
        <div className="lg:col-span-2 space-y-6">
          {loadingDetalle && <p className="text-slate-400">Cargando…</p>}

          {detalle && (
            <>
              {/* La campaña */}
              <div className="bg-slate-800 rounded-xl border border-slate-700 p-4 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-100">
                      {detalle.campania.nombre}
                    </h2>
                    <p className="text-sm text-slate-400 mt-1">{detalle.campania.objetivo}</p>
                  </div>
                  {detalle.campania.activa ? (
                    <button
                      onClick={() => desactivar.mutate()}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 text-sm rounded-lg"
                    >
                      <X size={14} /> Desactivar
                    </button>
                  ) : (
                    <button
                      onClick={() => activar.mutate()}
                      disabled={activar.isPending}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-500 text-white text-sm rounded-lg disabled:opacity-50"
                    >
                      <Send size={14} /> Activar
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                  <Metrica
                    icon={<Users size={14} />}
                    label="Suscriptores"
                    valor={detalle.suscriptores.total}
                    pie={`${n(detalle.suscriptores.institucionales)} B2B${
                      detalle.suscriptores.con_relacion_previa > 0
                        ? ` (${n(detalle.suscriptores.con_relacion_previa)} con relación previa)`
                        : ''
                    } · ${n(detalle.suscriptores.requieren_autorizacion)} piden autorización`}
                  />
                  {detalle.suscriptores.sin_autoevaluacion > 0 && (
                    <Metrica
                      icon={<AlertTriangle size={14} />}
                      label="Sin autoevaluación"
                      valor={detalle.suscriptores.sin_autoevaluacion}
                      pie="No pueden recibir esta copia: no están en el registro SG-SST"
                    />
                  )}
                  <Metrica
                    icon={<Mail size={14} />}
                    label="Enviados"
                    valor={detalle.eventos.correo_enviado}
                  />
                  <Metrica
                    icon={<Target size={14} />}
                    label="Clics"
                    valor={detalle.eventos.clic}
                    pie={`${n(detalle.eventos.apertura)} aperturas`}
                  />
                  <Metrica
                    icon={<CircleDot size={14} />}
                    label="Bajas"
                    valor={detalle.eventos.baja}
                    pie={`${n(detalle.eventos.respuesta)} respuestas`}
                  />
                </div>

                {detalle?.metricas_paso && detalle.metricas_paso.length > 0 && (
                  <EmbudoPorPaso
                    metricas={detalle.metricas_paso}
                    onAbrir={(tipo, pasoId, titulo) =>
                      setDetalleEmbudo({ tipo, paso_id: pasoId, titulo })
                    }
                  />
                )}

                {detalleEmbudo && (
                  <DetalleEmbudo
                    titulo={detalleEmbudo.titulo}
                    loading={loadingDetalleEmbudo}
                    total={detalleDatos?.total ?? 0}
                    items={detalleDatos?.items ?? []}
                    onCerrar={() => setDetalleEmbudo(null)}
                  />
                )}

                {detalle.plan && (
                  <PlanEnvio
                    plan={detalle.plan}
                    cada={cada}
                    setCada={setCada}
                    inicio={inicio}
                    setInicio={setInicio}
                    onAplicar={(payload) => guardarPlan.mutate(payload)}
                    pendiente={guardarPlan.isPending}
                  />
                )}

                {detalle.campania.diagnostico_url && (
                  <p className="text-xs text-slate-400">
                    Enlace del diagnóstico:{' '}
                    <a
                      href={detalle.campania.diagnostico_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-teal-400 hover:underline"
                    >
                      {detalle.campania.diagnostico_url}
                    </a>
                  </p>
                )}
              </div>

              {/* Los pasos */}
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wide">
                  Secuencia ({pasos.length} pasos)
                </h3>

                {pasos.map((p, i) => (
                  <div
                    key={p.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      paso?.id === p.id
                        ? 'bg-slate-800 border-teal-600'
                        : 'bg-slate-900/50 border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        onClick={() => setPasoId(p.id)}
                        className="text-left flex-1 min-w-0"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-mono text-slate-500">
                            Paso {i + 1}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-300">
                            día {p.espera_dias}
                          </span>
                          {p.tipo === 'autorizacion' && (
                            <span
                              className="text-xs px-2 py-0.5 rounded-full bg-amber-900/60 text-amber-300 border border-amber-800"
                              title="Este paso solo lo reciben las personas naturales: las empresas no necesitan permiso."
                            >
                              solo personas naturales
                            </span>
                          )}
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full border ${
                              p.estado === 'aprobado'
                                ? 'bg-teal-900/60 text-teal-300 border-teal-700'
                                : 'bg-slate-800 text-slate-400 border-slate-700'
                            }`}
                          >
                            {p.estado}
                          </span>
                        </div>
                        <p className="text-sm text-slate-200 mt-2 font-medium">
                          {p.asunto}
                        </p>
                      </button>
                    </div>

                    {paso?.id === p.id && (
                      <EditorPaso
                        paso={p}
                        onAprobar={() => aprobar.mutate(p.id)}
                        onRechazar={() => rechazar.mutate(p.id)}
                        onGuardado={() => invalidar()}
                      />
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/** One metric of the campaign. */
function Metrica({
  icon,
  label,
  valor,
  pie,
}: {
  icon: React.ReactNode
  label: string
  valor: number
  pie?: string
}) {
  return (
    <div className="bg-slate-900/60 border border-slate-700 rounded-lg p-3">
      <div className="flex items-center gap-1.5 text-slate-400 text-xs">
        {icon}
        {label}
      </div>
      <p className="text-xl font-semibold text-slate-100 mt-1">{n(valor)}</p>
      {pie && <p className="text-[11px] text-slate-500 mt-0.5">{pie}</p>}
    </div>
  )
}

/** A count with the thousands separator of the country. */
function n(valor: number): string {
  return valor.toLocaleString('es-CO')
}

/**
 * Today, as the input of a date wants it.
 *
 * It reads the LOCAL day: `toISOString` would give the day of the other
 * side of the planet when the evening falls.
 */
function hoy(): string {
  const ahora = new Date()
  const mes = String(ahora.getMonth() + 1).padStart(2, '0')
  const dia = String(ahora.getDate()).padStart(2, '0')
  return `${ahora.getFullYear()}-${mes}-${dia}`
}

/**
 * A date as "17 dic".
 *
 * It reads the string the API sends ("2026-12-17 00:00:00") without
 * building a Date: the browser would shift it to its own zone and a step
 * scheduled for the 17th could show as the 16th.
 */
function diaCorto(fecha: string): string {
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
  const dia = Number(fecha.slice(8, 10))
  const mes = Number(fecha.slice(5, 7))
  if (!dia || !mes) return ''
  return `${dia} ${meses[mes - 1]}`
}

/**
 * The funnel of each step.
 *
 * The campaign totals ("192 enviados") do not say which step they belong
 * to, and that is the question the screen is asked: a step that fails
 * (a copy with a hole, a rejected mailbox) looks exactly like a step that
 * works. Every number here is a door: click it and the screen says WHO.
 */
function EmbudoPorPaso({
  metricas,
  onAbrir,
}: {
  metricas: FrioMetricasPaso[]
  onAbrir: (tipo: string, pasoId: number, titulo: string) => void
}) {
  const columnas: Array<{
    clave: keyof FrioMetricasPaso
    titulo: string
    tipo: string
    color: string
  }> = [
    { clave: 'enviados', titulo: 'Enviados', tipo: 'correo_enviado', color: 'text-slate-100' },
    { clave: 'aperturas', titulo: 'Aperturas', tipo: 'apertura', color: 'text-teal-300' },
    { clave: 'clics', titulo: 'Clics', tipo: 'clic', color: 'text-teal-300' },
    { clave: 'respuestas', titulo: 'Respuestas', tipo: 'respuesta', color: 'text-teal-300' },
    { clave: 'bajas', titulo: 'Bajas', tipo: 'baja', color: 'text-rose-300' },
    { clave: 'rebotes', titulo: 'Rebotes', tipo: 'rebote', color: 'text-rose-300' },
    { clave: 'contenido_incompleto', titulo: 'Copias rotas', tipo: 'contenido_incompleto', color: 'text-amber-300' },
  ]

  return (
    <div className="mt-4 rounded-xl border border-slate-700 bg-slate-900/40 overflow-hidden">
      <div className="px-4 py-2 border-b border-slate-800 flex items-center justify-between">
        <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wide">
          Embudo por paso
        </h4>
        <span className="text-[11px] text-slate-500">
          Toca un número para ver quién está detrás
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[11px] uppercase text-slate-500 border-b border-slate-800">
              <th className="text-left font-medium px-4 py-2">Paso</th>
              {columnas.map((c) => (
                <th key={c.titulo} className="text-right font-medium px-3 py-2 whitespace-nowrap">
                  {c.titulo}
                </th>
              ))}
              <th className="text-right font-medium px-3 py-2 whitespace-nowrap">Pendientes</th>
            </tr>
          </thead>
          <tbody>
            {metricas.map((m, i) => (
              <tr key={m.paso_id} className="border-b border-slate-800/60 last:border-0">
                <td className="px-4 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {/*
                      The sequence is numbered 1..N, NOT by the stored
                      `orden`: that one starts at 2 because the first slot
                      was the authorization step, and reading "#3" for the
                      SECOND email made the owner think a step was skipped.
                    */}
                    <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
                      Paso {i + 1}
                    </span>
                    <span className="text-slate-300 truncate max-w-[22rem]" title={m.asunto}>
                      {m.asunto}
                    </span>
                  </div>
                </td>
                {columnas.map((c) => {
                  const valor = Number(m[c.clave] ?? 0)
                  return (
                    <td key={c.titulo} className="px-3 py-2 text-right">
                      {valor > 0 ? (
                        <button
                          onClick={() => onAbrir(c.tipo, m.paso_id, `${c.titulo} · paso ${i + 1}`)}
                          className={`${c.color} hover:underline underline-offset-2 font-medium tabular-nums`}
                          title={`Ver los ${valor} de ${c.titulo.toLowerCase()} del paso ${i + 1}`}
                        >
                          {n(valor)}
                        </button>
                      ) : (
                        <span className="text-slate-600 tabular-nums">0</span>
                      )}
                    </td>
                  )
                })}
                <td className="px-3 py-2 text-right text-slate-400 tabular-nums whitespace-nowrap">
                  {n(m.pendientes)}
                  {m.listos > 0 && (
                    <span className="ml-1 text-[11px] text-teal-400" title="Listos para salir ahora">
                      ({n(m.listos)} listos)
                    </span>
                  )}
                  {/*
                    A step with 0 sent is not a failure: it is a date. The
                    screen says when its people go out.
                  */}
                  {m.pendientes > m.listos && m.proximo && (
                    <span className="ml-1 text-[11px] text-slate-500" title={`Salen el ${m.proximo}`}>
                      · {diaCorto(m.proximo)}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/**
 * The rhythm of the campaign: how fast its steps go out.
 *
 * The wait between steps lived in each step, so a pilot that had to close
 * in days instead of weeks needed its sequence rewritten by hand. Here the
 * CAMPAIGN carries the rhythm: how many working days between its steps and
 * in which date the first step that still has people waiting goes out.
 *
 * The screen also says what each day will carry: the ones that receive the
 * second email today are waiting for the third one tomorrow, and that
 * volume is the one that has to fit in the daily budget of the mailboxes.
 */
function PlanEnvio({
  plan,
  cada,
  setCada,
  inicio,
  setInicio,
  onAplicar,
  pendiente,
}: {
  plan: FrioPlan
  cada: number
  setCada: (v: number) => void
  inicio: string
  setInicio: (v: string) => void
  onAplicar: (payload: { cada: number | null; inicio?: string | null }) => void
  pendiente: boolean
}) {
  return (
    <div className="mt-4 rounded-xl border border-slate-700 bg-slate-900/40 p-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wide">
          Ritmo de envío
        </h4>
        <span className="text-[11px] text-slate-500">
          {plan.activo
            ? `cada ${plan.intervalo_dias} día(s) hábil(es) desde ${plan.fecha_inicio}`
            : 'manda la espera de cada paso'}
        </span>
      </div>

      {/* The ladder: the step and the date it goes out */}
      {plan.activo && plan.escalera.some((p) => p.fecha) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {plan.escalera
            .filter((p) => p.fecha)
            .map((p) => (
              <span
                key={p.paso_id}
                className="text-[11px] px-2 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300"
                title={p.asunto}
              >
                paso {p.orden} · {diaCorto(p.fecha as string)}
              </span>
            ))}
        </div>
      )}

      {/* What each day carries */}
      {plan.activo && plan.proyeccion.length > 0 && (
        <div className="mt-3">
          <p className="text-[11px] uppercase text-slate-500 mb-1">Qué sale cada día</p>
          <ul className="flex flex-wrap gap-2">
            {plan.proyeccion.map((dia) => (
              <li
                key={dia.fecha}
                className="text-[11px] px-2 py-1 rounded-full bg-teal-900/40 border border-teal-800 text-teal-200"
              >
                {diaCorto(dia.fecha)} · {n(dia.personas)}
                {Object.keys(dia.pasos).length > 0 && (
                  <span className="text-slate-400">
                    {' '}
                    (
                    {Object.entries(dia.pasos)
                      .map(([orden, n]) => `#${orden} (${n})`)
                      .join(', ')}
                    )
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* The knob */}
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="text-xs text-slate-400">
          <span className="block mb-1">Cada cuántos días hábiles</span>
          <input
            type="number"
            min={1}
            max={30}
            value={cada}
            onChange={(e) => setCada(Number(e.target.value))}
            className="w-24 bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-sm text-slate-100"
          />
        </label>

        <label className="text-xs text-slate-400">
          <span className="block mb-1">El primer paso que tiene gente, sale el</span>
          <input
            type="date"
            value={inicio}
            onChange={(e) => setInicio(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-sm text-slate-100"
          />
        </label>

        <button
          onClick={() => onAplicar({ cada, inicio })}
          disabled={pendiente}
          className="px-3 py-1.5 bg-teal-600 hover:bg-teal-500 text-white text-sm rounded-lg disabled:opacity-50"
        >
          {pendiente ? 'Aplicando…' : 'Aplicar'}
        </button>

        {plan.activo && (
          <button
            onClick={() => onAplicar({ cada: null })}
            disabled={pendiente}
            className="px-3 py-1.5 border border-slate-700 text-slate-300 text-sm rounded-lg hover:bg-slate-800 disabled:opacity-50"
          >
            Quitar el plan
          </button>
        )}
      </div>

      <p className="text-[11px] text-slate-500 mt-2">
        Al aplicar, los que están esperando salen reprogramados con estas fechas. Los fines de
        semana no cuentan: el lunes siguiente es el día hábil siguiente.
      </p>
    </div>
  )
}

/** WHO is behind a number: the drill-down. */function DetalleEmbudo({
  titulo,
  loading,
  total,
  items,
  onCerrar,
}: {
  titulo: string
  loading: boolean
  total: number
  items: Array<{
    evento_id: number
    email: string | null
    empresa: string | null
    paso: number | null
    ts: string
    motivo: string | null
    codigo: string | null
  }>
  onCerrar: () => void
}) {
  return (
    <div className="mt-3 rounded-xl border border-slate-700 bg-slate-900/60 p-4">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-semibold text-slate-200">
          {titulo}
          <span className="ml-2 text-xs font-normal text-slate-500">
            {loading ? 'cargando…' : `${n(total)} en total`}
          </span>
        </h4>
        <button onClick={onCerrar} className="text-slate-500 hover:text-slate-300" title="Cerrar">
          <X size={16} />
        </button>
      </div>

      {!loading && items.length === 0 && (
        <p className="text-xs text-slate-500">No hay registros de este tipo en este paso.</p>
      )}

      <ul className="divide-y divide-slate-800 max-h-80 overflow-y-auto">
        {items.map((item) => (
          <li key={item.evento_id} className="py-2 text-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-slate-200 truncate">
                  {item.email ?? '—'}
                  {item.empresa && <span className="text-slate-500"> · {item.empresa}</span>}
                </p>
                {(item.motivo || item.codigo) && (
                  <p className="text-slate-500 mt-0.5">
                    {item.codigo && <span className="text-rose-400 mr-1">{item.codigo}</span>}
                    {item.motivo}
                  </p>
                )}
              </div>
              <div className="text-right text-slate-600 whitespace-nowrap">
                {item.paso !== null && <div>paso {item.paso}</div>}
                <div>{item.ts.replace('T', ' ').slice(0, 16)}</div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The copy editor of a step: what the email will say. */
function EditorPaso({
  paso,
  onAprobar,
  onRechazar,
  onGuardado,
}: {
  paso: FrioPaso
  onAprobar: () => void
  onRechazar: () => void
  onGuardado: () => void
}) {
  const [cuerpo, setCuerpo] = useState(paso.cuerpo)
  const [asunto, setAsunto] = useState(paso.asunto)
  const [preview, setPreview] = useState<FrioPasoPreview | null>(null)

  useEffect(() => {
    setCuerpo(paso.cuerpo)
    setAsunto(paso.asunto)
  }, [paso.cuerpo, paso.asunto])

  const guardar = useMutation({
    mutationFn: () => updateFrioPaso(paso.id, { asunto, cuerpo }),
    onSuccess: () => {
      showToast('Copia guardada', 'success')
      onGuardado()
    },
    onError: (e: Error) => showToast(e.message, 'error'),
  })

  const verPreview = useMutation({
    mutationFn: () => previewFrioPaso(paso.id),
    onSuccess: (data) => setPreview(data),
    onError: (e: Error) => showToast(e.message, 'error'),
  })

  return (
    <div className="mt-4 space-y-4 border-t border-slate-700 pt-4">
      <div className="space-y-3">
        <label className="block">
          <span className="text-xs text-slate-400">Asunto</span>
          <input
            value={asunto}
            onChange={(e) => setAsunto(e.target.value)}
            className="w-full mt-1 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </label>

        <label className="block">
          <span className="text-xs text-slate-400">Cuerpo</span>
          <textarea
            value={cuerpo}
            onChange={(e) => setCuerpo(e.target.value)}
            rows={16}
            className="w-full mt-1 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-slate-100 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </label>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={() => guardar.mutate()}
          disabled={guardar.isPending}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-100 text-sm rounded-lg disabled:opacity-50"
        >
          <Save size={14} /> Guardar
        </button>
        <button
          onClick={() => verPreview.mutate()}
          disabled={verPreview.isPending}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-100 text-sm rounded-lg disabled:opacity-50"
        >
          <Eye size={14} /> Ver como se va a ver
        </button>
        {paso.estado === 'aprobado' ? (
          <button
            onClick={onRechazar}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-100 text-sm rounded-lg"
          >
            <X size={14} /> Devolver a borrador
          </button>
        ) : (
          <button
            onClick={onAprobar}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-500 text-white text-sm rounded-lg"
          >
            <Check size={14} /> Aprobar el paso
          </button>
        )}
      </div>

      {preview && (
        <div className="bg-slate-900 border border-slate-700 rounded-lg p-4 space-y-2">
          <p className="text-xs text-slate-400">
            {preview.muestra.real ? (
              <>
                Así le va a llegar a{' '}
                <span className="text-slate-200 font-medium">
                  {preview.muestra.nombre}
                </span>{' '}
                ({preview.muestra.email}
                {preview.muestra.calificacion != null && (
                  <> · autoevaluación {preview.muestra.calificacion}%</>
                )}
                {preview.muestra.semaforo && <> · {preview.muestra.semaforo}</>})
              </>
            ) : (
              <>Vista previa con datos de ejemplo (todavía no hay suscriptores a los que mostrar).</>
            )}
          </p>
          {preview.placeholders_vacios.length > 0 && (
            <div className="bg-red-950 border border-red-700 rounded p-2">
              <p className="text-xs text-red-300 font-semibold">
                Este mensaje no se puede enviar: faltan datos
              </p>
              <p className="text-xs text-red-200">
                {preview.placeholders_vacios.join(', ')}
              </p>
              <p className="text-xs text-red-400 mt-1">
                El motor lo bloquea y deja el evento registrado en vez de mandar
                un correo con un hueco.
              </p>
            </div>
          )}
          <p className="text-sm font-semibold text-slate-100">{preview.asunto}</p>
          {preview.asunto_b && preview.asunto_b !== preview.asunto && (
            <p className="text-xs text-slate-400">
              Variante B (la otra mitad de la audiencia):{' '}
              <span className="text-slate-300">{preview.asunto_b}</span>
            </p>
          )}
          {preview.preheader && (
            <p className="text-xs text-slate-400 italic">{preview.preheader}</p>
          )}
          <pre className="text-xs text-slate-300 whitespace-pre-wrap font-sans">
            {preview.cuerpo}
          </pre>
        </div>
      )}
    </div>
  )
}
