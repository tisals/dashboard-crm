import { describe, it, expect } from 'vitest'

import { ritmo } from './FrioCuentasPage'
import type { FrioCuentaCorreo } from '../api/types'

/**
 * The rhythm of the sending window, as the screen shows it.
 *
 * The window does not have to open on the hour: the pilot asked for 7:30.
 * The screen used to print "jornada 7:00-16:00" (it only knew hours) and
 * to compute the rate over 480 minutes instead of 510, so it promised
 * 113 emails per hour when the engine sends 106.
 */
describe('ritmo de la cuenta de correo', () => {
  const base: FrioCuentaCorreo = {
    id: 1,
    nombre: 'contacto tecnoinnsoft',
    host: 'smtp.hostinger.com',
    puerto: 465,
    usuario: 'contacto@tecnoinnsoft.com',
    remitente_email: 'contacto@tecnoinnsoft.com',
    remitente_nombre: 'Equipo TIS',
    remitente_titulo: 'Equipo',
    activa: true,
    clave_configurada: true,
    tope_diario: 900,
  }

  it('muestra la ventana con los minutos y calcula la tasa sobre la ventana real', () => {
    const texto = ritmo({
      ...base,
      jornada_inicio: 7,
      jornada_inicio_min: 30,
      jornada_fin: 16,
      jornada_fin_min: 0,
    })

    expect(texto).toContain('jornada 7:30-16:00')
    // 900 correos en 510 minutos: 105,88 por hora (no 112,5 de 8 horas).
    expect(texto).toContain('106/hora')
    expect(texto).not.toContain('113/hora')
  })

  it('una ventana en hora entera se ve igual que antes', () => {
    const texto = ritmo({
      ...base,
      jornada_inicio: 8,
      jornada_inicio_min: 0,
      jornada_fin: 16,
      jornada_fin_min: 0,
    })

    expect(texto).toContain('jornada 8:00-16:00')
    expect(texto).toContain('113/hora')
  })

  it('sin datos de ventana usa la de por defecto (8:00 a 16:00)', () => {
    const texto = ritmo(base)

    expect(texto).toContain('jornada 8:00-16:00')
  })
})
