import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getFrioCuentas,
  createFrioCuenta,
  updateFrioCuenta,
  probarFrioCuenta,
} from '../api/crmApi'
import { showToast } from '../components/Toast'
import { KeyRound, Lock, Mail, Pencil, Plus, Plug, ShieldCheck, X } from 'lucide-react'
import type { FrioCuentaCorreo } from '../api/types'

/**
 * The sending accounts (SMTP).
 *
 * The password is WRITE-ONLY: it is encrypted with the APP_KEY and stored
 * in the database, and the screen can only rewrite it — never read it back.
 * That is why it is not in the `.env`: it is data, and it lives in a place
 * only the admin sees.
 */
export function FrioCuentasPage() {
  const queryClient = useQueryClient()
  const [editando, setEditando] = useState<FrioCuentaCorreo | null>(null)
  const [creando, setCreando] = useState(false)

  const { data: cuentas, isLoading } = useQuery({
    queryKey: ['frio', 'cuentas'],
    queryFn: getFrioCuentas,
  })

  const invalidar = () => queryClient.invalidateQueries({ queryKey: ['frio'] })

  const probar = useMutation({
    mutationFn: (id: number) => probarFrioCuenta(id),
    onSuccess: (d) => showToast(d.mensaje ?? 'Conexión correcta', 'success'),
    onError: (e: Error) => showToast(e.message, 'error'),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-50">Cuentas de envío</h1>
          <p className="text-slate-400">
            Las cuentas SMTP de las campañas. La clave va cifrada en la base de datos: no
            se puede volver a leer, sólo reescribir.
          </p>
        </div>
        <button
          onClick={() => {
            setEditando(null)
            setCreando(true)
          }}
          className="flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-500 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Nueva cuenta
        </button>
      </div>

      {isLoading && <p className="text-slate-400">Cargando cuentas…</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(cuentas ?? []).map((c) => (
          <div key={c.id} className="bg-slate-800 rounded-xl border border-slate-700 p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-medium text-slate-100 truncate">{c.nombre}</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {c.usuario}@{c.host}:{c.puerto}
                </p>
              </div>
              <span
                className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${
                  c.activa
                    ? 'bg-teal-900/60 text-teal-300 border border-teal-700'
                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                }`}
              >
                {c.activa ? 'Activa' : 'Inactiva'}
              </span>
            </div>

            <div className="space-y-1 text-sm">
              <p className="text-slate-300 flex items-center gap-2">
                <Mail size={14} className="text-slate-500" />
                {c.remitente_email}
              </p>
              {c.remitente_nombre && (
                <p className="text-slate-400 text-xs pl-6">
                  {c.remitente_nombre}
                  {c.remitente_titulo ? ` · ${c.remitente_titulo}` : ''}
                </p>
              )}
              <p className="text-slate-400 text-xs flex items-center gap-2">
                {c.clave_configurada ? (
                  <>
                    <ShieldCheck size={14} className="text-teal-500" />
                    clave guardada (cifrada)
                  </>
                ) : (
                  <>
                    <Lock size={14} className="text-amber-500" />
                    sin clave: no puede enviar
                  </>
                )}
              </p>
              <p className="text-slate-500 text-xs">
                {ritmo(c)}
              </p>
              {typeof c.campanias_count === 'number' && (
                <p className="text-slate-500 text-xs">
                  {c.campanias_count} campaña(s) la usan
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => probar.mutate(c.id)}
                disabled={probar.isPending}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-100 text-sm rounded-lg disabled:opacity-50"
              >
                <Plug size={14} /> Probar conexión
              </button>
              <button
                onClick={() => {
                  setCreando(false)
                  setEditando(c)
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-100 text-sm rounded-lg"
              >
                <Pencil size={14} /> Editar
              </button>
            </div>
          </div>
        ))}

        {!isLoading && (cuentas ?? []).length === 0 && (
          <p className="text-slate-500 text-sm">
            Todavía no hay cuentas. Agregá una con el remitente de la campaña (por
            ejemplo contacto@tecnoinnsoft.com).
          </p>
        )}
      </div>

      {(creando || editando) && (
        <FormularioCuenta
          cuenta={editando}
          onCerrar={() => {
            setCreando(false)
            setEditando(null)
          }}
          onGuardado={() => {
            setCreando(false)
            setEditando(null)
            invalidar()
          }}
        />
      )}
    </div>
  )
}

/**
 * The rhythm of the account, in plain words.
 *
 * The daily cap is not a batch: it is a rate that the working day
 * consumes. With a cap of 900 and an 8-hour window, that is one email
 * every ~32 seconds.
 */
export function ritmo(c: FrioCuentaCorreo): string {
  const tope = c.tope_diario ?? 900
  const inicioHora = c.jornada_inicio ?? 8
  const inicioMin = c.jornada_inicio_min ?? 0
  const finHora = c.jornada_fin ?? 16
  const finMin = c.jornada_fin_min ?? 0
  // The window can open at a quarter of an hour, so the length is counted
  // in minutes and not in hours.
  const minutos = Math.max(1, finHora * 60 + finMin - (inicioHora * 60 + inicioMin))
  const porHora = c.envios_por_hora ?? (tope / minutos) * 60
  const cada = porHora > 0 ? Math.round(3600 / porHora) : 0
  const hhmm = (hora: number, minuto: number) => `${hora}:${String(minuto).padStart(2, '0')}`

  return `tope ${tope}/día · jornada ${hhmm(inicioHora, inicioMin)}-${hhmm(finHora, finMin)} · ${Math.round(porHora)}/hora (1 cada ${cada} s)`
}

/** The form of an account (create or edit). */
function FormularioCuenta({
  cuenta,
  onCerrar,
  onGuardado,
}: {
  cuenta: FrioCuentaCorreo | null
  onCerrar: () => void
  onGuardado: () => void
}) {
  const [nombre, setNombre] = useState(cuenta?.nombre ?? '')
  const [host, setHost] = useState(cuenta?.host ?? 'smtp.hostinger.com')
  const [puerto, setPuerto] = useState(String(cuenta?.puerto ?? 465))
  const [usuario, setUsuario] = useState(cuenta?.usuario ?? '')
  const [clave, setClave] = useState('')
  const [remitenteEmail, setRemitenteEmail] = useState(cuenta?.remitente_email ?? '')
  const [remitenteNombre, setRemitenteNombre] = useState(cuenta?.remitente_nombre ?? '')
  const [remitenteTitulo, setRemitenteTitulo] = useState(cuenta?.remitente_titulo ?? '')
  const [replyTo, setReplyTo] = useState(cuenta?.reply_to ?? '')
  const [activa, setActiva] = useState(cuenta?.activa ?? true)
  const [topeDiario, setTopeDiario] = useState(String(cuenta?.tope_diario ?? 100))
  const [enviosPorHora, setEnviosPorHora] = useState(String(cuenta?.envios_por_hora ?? 12))
  const [rotacion, setRotacion] = useState(String(cuenta?.rotacion ?? 0))

  // La API exige nombre, usuario, remitente y clave (al crear). Sin esto el
  // boton dejaba enviar el formulario incompleto y la respuesta era un 422
  // que la pantalla no explicaba.
  const puedeGuardar =
    nombre.trim() !== '' &&
    host.trim() !== '' &&
    usuario.trim() !== '' &&
    remitenteEmail.trim() !== '' &&
    (cuenta !== null || clave.trim() !== '')

  const guardar = useMutation({
    mutationFn: () => {
      const payload = {
        nombre,
        host,
        puerto: Number(puerto) || 465,
        usuario,
        remitente_email: remitenteEmail,
        remitente_nombre: remitenteNombre || undefined,
        remitente_titulo: remitenteTitulo || undefined,
        // Where the answer goes. The provider only sends as the mailbox
        // itself, so this is how the replies reach the manual mailbox.
        reply_to: replyTo || undefined,
        activa,
        // The limit of the provider is 100/day PER MAILBOX: with several
        // mailboxes the day is spread among them, and the slot (rotacion)
        // is the order in which they are used.
        tope_diario: topeDiario === '' ? undefined : Number(topeDiario),
        envios_por_hora: enviosPorHora === '' ? undefined : Number(enviosPorHora),
        rotacion: rotacion === '' ? undefined : Number(rotacion),
      }
      return cuenta
        ? updateFrioCuenta(cuenta.id, { ...payload, ...(clave ? { clave } : {}) })
        : createFrioCuenta({ ...payload, clave })
    },
    onSuccess: () => {
      showToast(cuenta ? 'Cuenta actualizada' : 'Cuenta creada', 'success')
      onGuardado()
    },
    onError: (e: Error) => showToast(e.message, 'error'),
  })

  const campo =
    'w-full mt-1 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500'

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 p-4 overflow-y-auto">
      <div className="bg-slate-800 rounded-xl border border-slate-700 p-6 w-full max-w-lg space-y-4 my-8">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-100">
            {cuenta ? 'Editar cuenta' : 'Nueva cuenta de envío'}
          </h2>
          <button onClick={onCerrar} className="text-slate-400 hover:text-slate-200">
            <X size={18} />
          </button>
        </div>

        <label className="block">
          <span className="text-xs text-slate-400">Nombre</span>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} className={campo} />
        </label>

        <div className="grid grid-cols-3 gap-3">
          <label className="block col-span-2">
            <span className="text-xs text-slate-400">Servidor (host)</span>
            <input value={host} onChange={(e) => setHost(e.target.value)} className={campo} />
          </label>
          <label className="block">
            <span className="text-xs text-slate-400">Puerto</span>
            <input
              value={puerto}
              onChange={(e) => setPuerto(e.target.value)}
              inputMode="numeric"
              className={campo}
            />
          </label>
        </div>

        <label className="block">
          <span className="text-xs text-slate-400">Usuario (el correo de la cuenta)</span>
          <input value={usuario} onChange={(e) => setUsuario(e.target.value)} className={campo} />
        </label>

        <label className="block">
          <span className="text-xs text-slate-400 flex items-center gap-1.5">
            <KeyRound size={12} />
            Clave {cuenta ? '(dejala vacía para no cambiarla)' : ''}
          </span>
          <input
            type="password"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            placeholder="••••••••"
            className={campo}
          />
          <span className="text-[11px] text-slate-500 mt-1 block">
            Se guarda cifrada con la llave de la aplicación. No se puede volver a leer.
          </span>
        </label>

        <label className="block">
          <span className="text-xs text-slate-400">Remitente (.From:)</span>
          <input
            value={remitenteEmail}
            onChange={(e) => setRemitenteEmail(e.target.value)}
            placeholder="contacto@tecnoinnsoft.com"
            className={campo}
          />
          <span className="text-[11px] text-slate-500 mt-1 block">
            El proveedor sólo envía desde la dirección del buzón. Si es otro, poné esa en
            &quot;Responder a&quot;.
          </span>
        </label>

        <label className="block">
          <span className="text-xs text-slate-400">Responder a (.Reply-To:)</span>
          <input
            value={replyTo}
            onChange={(e) => setReplyTo(e.target.value)}
            placeholder="contacto@tecnoinnsoft.com"
            className={campo}
          />
          <span className="text-[11px] text-slate-500 mt-1 block">
            Acá llegan las respuestas, aunque el correo salga por el buzón automático.
          </span>
        </label>

        <div className="grid grid-cols-3 gap-3">
          <label className="block">
            <span className="text-xs text-slate-400">Tope por día</span>
            <input
              value={topeDiario}
              onChange={(e) => setTopeDiario(e.target.value)}
              inputMode="numeric"
              className={campo}
            />
            <span className="text-[11px] text-slate-500 mt-1 block">
              El límite del proveedor es 100 por buzón y por día.
            </span>
          </label>
          <label className="block">
            <span className="text-xs text-slate-400">Correos por hora</span>
            <input
              value={enviosPorHora}
              onChange={(e) => setEnviosPorHora(e.target.value)}
              inputMode="numeric"
              className={campo}
            />
            <span className="text-[11px] text-slate-500 mt-1 block">
              12 reparte los 100 del día en la jornada.
            </span>
          </label>
          <label className="block">
            <span className="text-xs text-slate-400">Ranura de rotación</span>
            <input
              value={rotacion}
              onChange={(e) => setRotacion(e.target.value)}
              inputMode="numeric"
              className={campo}
            />
            <span className="text-[11px] text-slate-500 mt-1 block">
              El orden en que se usan los buzones (0, 1, 2…).
            </span>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs text-slate-400">Nombre del remitente</span>
            <input
              value={remitenteNombre}
              onChange={(e) => setRemitenteNombre(e.target.value)}
              className={campo}
            />
          </label>
          <label className="block">
            <span className="text-xs text-slate-400">Título</span>
            <input
              value={remitenteTitulo}
              onChange={(e) => setRemitenteTitulo(e.target.value)}
              className={campo}
            />
          </label>
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={activa}
            onChange={(e) => setActiva(e.target.checked)}
            className="accent-teal-600"
          />
          Activa
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button
            onClick={onCerrar}
            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-100 text-sm rounded-lg"
          >
            Cancelar
          </button>
          <button
            onClick={() => guardar.mutate()}
            disabled={guardar.isPending || !puedeGuardar}
            title={puedeGuardar ? undefined : 'Falta el nombre, el usuario, la clave o el remitente'}
            className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white text-sm rounded-lg disabled:opacity-50"
          >
            {cuenta ? 'Guardar cambios' : 'Crear cuenta'}
          </button>
        </div>
      </div>
    </div>
  )
}
