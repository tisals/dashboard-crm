import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { loginMercurio, LoginError, MERCURIO_JWT_STORAGE_KEY } from '../api/mercuryApi'

/**
 * What the screen shows when the login fails.
 *
 * The sentence is what the person can act on. The reference is what
 * support needs to find the request in the logs: it is there, but it does
 * not shout.
 */
interface ErrorDePantalla {
  mensaje: string
  referencia?: string
}

function errorDePantalla(err: unknown): ErrorDePantalla {
  if (err instanceof LoginError) {
    return {
      mensaje: err.message,
      referencia: err.requestId ? `Referencia: ${err.requestId}` : undefined,
    }
  }

  if (err instanceof Error) {
    return { mensaje: err.message }
  }

  return { mensaje: 'No pudimos iniciar la sesión. Inténtalo de nuevo.' }
}

export function LoginPage() {
  const navigate = useNavigate()
  const { login: authLogin } = useAuth()
  // El identificador: el correo O el telefono. La persona escribe en el
  // mismo campo el que recuerda, y aca se decide cual de los dos es.
  const [identificador, setIdentificador] = useState('')
  const [password, setPassword] = useState('')
  // El segundo factor: el CRM contesta `two_factor_required` y manda el
  // codigo por correo; la persona lo escribe y se reintenta.
  const [paso, setPaso] = useState<'credenciales' | 'codigo'>('credenciales')
  const [codigo, setCodigo] = useState('')
  const [aviso, setAviso] = useState<string | null>(null)
  const [error, setError] = useState<ErrorDePantalla | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      // El '@' decide: con '@' es un correo, sin '@' es un movil. El
      // movil viaja en su propio campo para que el CRM no tenga que
      // adivinar.
      const esCorreo = identificador.includes('@')
      const response = await loginMercurio({
        ...(esCorreo ? { email: identificador } : { telefono: identificador }),
        password,
        // El codigo solo viaja en el reintento.
        ...(paso === 'codigo' && codigo.trim() ? { code: codigo.trim() } : {}),
      })
      if (
        !response.success ||
        !response.data ||
        !response.data.access_token ||
        !response.data.user
      ) {
        throw new LoginError('BAD_RESPONSE', '', 200)
      }
      const { access_token, token: sanctumToken, user } = response.data

      // crm-laravel Sanctum for non-Mercurio endpoints (legacy, but
      // CRM pages still hit crm-laravel directly). Fallback to the
      // Mercurio JWT if Mercurio omits the legacy field.
      const sanctum = sanctumToken || access_token
      localStorage.setItem('auth_token', sanctum)
      localStorage.setItem(MERCURIO_JWT_STORAGE_KEY, access_token)
      localStorage.setItem('auth_user', JSON.stringify(user))

      await authLogin({
        id: user.id,
        email: user.email,
        nombre: user.name ?? user.nombre ?? user.email,
        rol_id: 1, // mapped later by AuthContext backfill (rol_slug defaults to super_admin on first paint)
        token: access_token,
      })

      navigate('/dashboard', { replace: true })
    } catch (err: unknown) {
      // El reto del segundo factor NO es un fallo: el codigo ya fue
      // enviado por correo y la persona lo tiene que escribir.
      if (err instanceof LoginError && err.code === 'two_factor_required' && paso === 'credenciales') {
        setPaso('codigo')
        setAviso('Te enviamos un código de verificación a tu correo. Escríbelo para entrar.')
        return
      }

      // En el paso del codigo, el mensaje del servidor es el que sabe
      // ("el codigo no es valido o vencio").
      if (err instanceof LoginError && err.detalle) {
        setError({ mensaje: err.detalle, referencia: err.requestId ? `Referencia: ${err.requestId}` : undefined })
        return
      }

      setError(errorDePantalla(err))
    } finally {
      setLoading(false)
    }
  }

  function volverA() {
    setPaso('credenciales')
    setCodigo('')
    setAviso(null)
    setError(null)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <img src="/minerva-logo.svg" alt="Minerva" className="w-16 h-16 mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-teal-500">Minerva</h1>
          <p className="text-slate-400 mt-2">Ingresa a tu cuenta</p>
        </div>

        {/* El aviso del segundo factor (no es un error: el codigo va en camino) */}
        {aviso && (
          <div
            role="status"
            aria-live="polite"
            className="mb-4 p-3 bg-teal-500/15 border border-teal-500/40 rounded-xl text-teal-200 text-sm"
          >
            <p>{aviso}</p>
          </div>
        )}

        {/* Error */}
        {error && (
          <div
            role="alert"
            aria-live="polite"
            className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-xl text-red-300 text-sm"
          >
            <p className="flex items-start gap-2">
              <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-400" aria-hidden />
              <span>{error.mensaje}</span>
            </p>
            {error.referencia && (
              <p className="mt-1.5 pl-6 text-[11px] text-red-300/50">{error.referencia}</p>
            )}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm text-slate-400 mb-2">
              Correo o teléfono
            </label>
            <input
              id="login-email"
              type="text"
              value={identificador}
              onChange={e => setIdentificador(e.target.value)}
              required
              autoComplete="username"
              name="email"
              className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500"
              placeholder="tu@email.com o tu móvil"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm text-slate-400 mb-2">
              Contraseña
            </label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="current-password"
              name="password"
              className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500"
              placeholder="••••••••"
            />
          </div>

          {paso === 'codigo' && (
            <div>
              <label htmlFor="login-codigo" className="block text-sm text-slate-400 mb-2">
                Código de verificación
              </label>
              <input
                id="login-codigo"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={codigo}
                onChange={e => setCodigo(e.target.value)}
                required
                autoFocus
                maxLength={8}
                placeholder="el código que te llegó por correo"
                className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-xl text-slate-200 focus:outline-none focus:border-teal-500"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-teal-600 hover:bg-teal-500 disabled:bg-teal-800 disabled:text-slate-500 text-white font-medium rounded-xl transition-colors"
          >
            {loading
              ? 'Conectando...'
              : paso === 'codigo'
                ? 'Verificar código'
                : 'Iniciar sesión'}
          </button>

          {paso === 'codigo' && (
            <button
              type="button"
              onClick={volverA}
              className="w-full text-sm text-slate-400 hover:text-slate-200 transition-colors"
            >
              Volver a escribir mi correo y contraseña
            </button>
          )}
        </form>

        {/* Links */}
        <div className="mt-6 flex items-center justify-between">
          <a href="/forgot-password" className="text-sm text-teal-500 hover:text-teal-400">
            ¿Olvidaste tu contraseña?
          </a>
          <a href="/register" className="text-sm text-teal-500 hover:text-teal-400">
            Crear cuenta
          </a>
        </div>
      </div>
    </div>
  )
}
