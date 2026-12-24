import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

/**
 * The login screen, read the way a person reads it.
 *
 * The failure used to reach the screen as it came from the server:
 * `[3d36da26-...] CRM_AUTH_FAILED: Invalid email or password`. That
 * sentence tells nobody what to do. The screen now shows a sentence the
 * person can act on, and keeps the request id next to it for whoever has
 * to read the logs.
 */

const login = vi.fn()

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ login: vi.fn() }),
}))

vi.mock('../api/mercuryApi', async () => {
  const actual = await vi.importActual<typeof import('../api/mercuryApi')>(
    '../api/mercuryApi',
  )
  return {
    ...actual,
    loginMercurio: (...args: unknown[]) => login(...args),
  }
})

import { LoginPage } from './LoginPage'
import { LoginError } from '../api/mercuryApi'

describe('LoginPage: el error que se lee', () => {
  beforeEach(() => {
    login.mockReset()
  })

  function escribirYEnviar(email = 'alguien@empresa.com', password = 'la-clave-mia') {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    )
    fireEvent.change(screen.getByLabelText('Correo o teléfono'), { target: { value: email } })
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: password } })
    fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }))
  }

  it('muestra una frase que se puede seguir, no el codigo del servidor', async () => {
    login.mockRejectedValue(new LoginError('CRM_AUTH_FAILED', '3d36da26-3fe6-41f8', 401))

    escribirYEnviar()

    await waitFor(() =>
      expect(
        screen.getByText(/el correo o la contraseña no son correctos/i),
      ).toBeInTheDocument(),
    )

    // The technical text does NOT reach the screen.
    expect(screen.queryByText(/CRM_AUTH_FAILED/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Invalid email or password/)).not.toBeInTheDocument()
  })

  it('deja la referencia del pedido a la vista, pero pequena', async () => {
    login.mockRejectedValue(new LoginError('CRM_AUTH_FAILED', '3d36da26-3fe6-41f8', 401))

    escribirYEnviar()

    await waitFor(() => expect(screen.getByText(/Referencia: 3d36da26-3fe6-41f8/)).toBeInTheDocument())
  })

  it('una caida de la red no se disfraza de contraseña incorrecta', async () => {
    login.mockRejectedValue(new LoginError('NETWORK_ERROR', '', 0))

    escribirYEnviar()

    await waitFor(() =>
      expect(screen.getByText(/no pudimos conectarnos con el servidor/i)).toBeInTheDocument(),
    )
    expect(screen.queryByText(/contraseña no son correctos/i)).not.toBeInTheDocument()
  })

  it('un servidor que se cae no se disfraza de contraseña incorrecta', async () => {
    login.mockRejectedValue(new LoginError('LOGIN_FAILED', '', 503))

    escribirYEnviar()

    await waitFor(() =>
      expect(screen.getByText(/el servidor tuvo un problema/i)).toBeInTheDocument(),
    )
  })

  it('un usuario inactivo recibe el mensaje que corresponde', async () => {
    login.mockRejectedValue(new LoginError('USER_INACTIVE', '', 401))

    escribirYEnviar()

    await waitFor(() => expect(screen.getByText(/tu usuario está inactivo/i)).toBeInTheDocument())
  })
})

describe('LoginPage: el identificador', () => {
  beforeEach(() => {
    login.mockReset()
    login.mockResolvedValue({
      success: true,
      data: { access_token: 'jwt', token: 'sanctum', user: { id: 1, email: 'x@y.z', name: 'X' } },
    })
  })

  function escribir(identificador: string) {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    )
    fireEvent.change(screen.getByLabelText('Correo o teléfono'), { target: { value: identificador } })
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'la-clave-mia' } })
    fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }))
  }

  it('un correo viaja en su propio campo', async () => {
    escribir('alguien@empresa.com')

    await waitFor(() =>
      expect(login).toHaveBeenCalledWith({ email: 'alguien@empresa.com', password: 'la-clave-mia' }),
    )
  })

  it('un movil viaja en su propio campo, para que el CRM no adivine', async () => {
    escribir('313 494 1237')

    await waitFor(() =>
      expect(login).toHaveBeenCalledWith({ telefono: '313 494 1237', password: 'la-clave-mia' }),
    )
  })
})
