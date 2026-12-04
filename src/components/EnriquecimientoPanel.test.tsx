import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

import { EnriquecimientoPanel } from './EnriquecimientoPanel'
import type { Entidad } from '../api/types'

function entidad(overrides: Partial<Entidad> = {}): Entidad {
  return {
    id: 1,
    nombre: 'ACME S.A.S.',
    identificacion: '900123456',
    tipo_persona: 'Juridica',
    estado: 'Cliente',
    created_at: '2026-01-01T00:00:00Z',
    enrichment_status: 'enriched',
    ...overrides,
  } as Entidad
}

const noop = () => {}

describe('EnriquecimientoPanel', () => {
  it('shows the public data of an enriched company', () => {
    render(
      <EnriquecimientoPanel
        entidad={entidad({
          nit: '901222067',
          ciiu_codigo: '6202',
          ciiu_codigos: ['6202', '8299'],
          sector_economico: 'Terciario',
          camara_comercio: 'BARRANQUILLA',
          matricula: '857999',
          tipo_sociedad: 'SOCIEDAD COMERCIAL',
          clase_riesgo_ul_num: 4,
          clase_riesgo_ul_desc: 'IV',
        })}
        canResolve
        onResolverHomonimia={noop}
        onBuscarEnRegistro={noop}
        onEnriquecer={noop}
      />,
    )

    expect(screen.getByText('901222067')).toBeInTheDocument()
    expect(screen.getByText('6202')).toBeInTheDocument()
    expect(screen.getByText('Terciario')).toBeInTheDocument()
    expect(screen.getByText('BARRANQUILLA')).toBeInTheDocument()
    expect(screen.getByText('IV')).toBeInTheDocument()
    // Todas las actividades registradas, no sólo la principal.
    expect(screen.getByText(/6202 · 8299/)).toBeInTheDocument()
  })

  it('offers to resolve a homonymy', () => {
    const onResolver = vi.fn()
    render(
      <EnriquecimientoPanel
        entidad={entidad({ enrichment_status: 'needs_selection' })}
        canResolve
        onResolverHomonimia={onResolver}
        onBuscarEnRegistro={noop}
        onEnriquecer={noop}
      />,
    )

    expect(screen.getByText(/varias empresas con este nombre/i)).toBeInTheDocument()
    screen.getByText('Elegir la empresa').click()
    expect(onResolver).toHaveBeenCalled()
  })

  it('offers to search the registry when the company is not there', () => {
    const onBuscar = vi.fn()
    render(
      <EnriquecimientoPanel
        entidad={entidad({ enrichment_status: 'failed' })}
        canResolve
        onResolverHomonimia={noop}
        onBuscarEnRegistro={onBuscar}
        onEnriquecer={noop}
      />,
    )

    expect(screen.getByText(/No encontramos esta empresa/i)).toBeInTheDocument()
    screen.getByText('Buscar en el registro').click()
    expect(onBuscar).toHaveBeenCalled()
  })

  it('hides the actions from the users who cannot resolve', () => {
    render(
      <EnriquecimientoPanel
        entidad={entidad({ enrichment_status: 'needs_selection' })}
        canResolve={false}
        onResolverHomonimia={noop}
        onBuscarEnRegistro={noop}
        onEnriquecer={noop}
      />,
    )

    expect(screen.queryByText('Elegir la empresa')).not.toBeInTheDocument()
  })

  it('does not show the data of a company that was not enriched', () => {
    render(
      <EnriquecimientoPanel
        entidad={entidad({ enrichment_status: 'pending', nit: '901222067' })}
        canResolve
        onResolverHomonimia={noop}
        onBuscarEnRegistro={noop}
        onEnriquecer={noop}
      />,
    )

    expect(screen.getByText('Todavía sin enriquecer')).toBeInTheDocument()
    expect(screen.queryByText('901222067')).not.toBeInTheDocument()
  })

  it('warns about a company that is not active in the registry', () => {
    const onDarDeBaja = vi.fn()
    render(
      <EnriquecimientoPanel
        entidad={entidad({ estado_registro: 'CANCELADA' })}
        canResolve
        onResolverHomonimia={noop}
        onBuscarEnRegistro={noop}
        onEnriquecer={noop}
        onDarDeBaja={onDarDeBaja}
      />,
    )

    expect(screen.getByText(/No está activa en el registro/i)).toBeInTheDocument()
    screen.getByText('Dar de baja en el CRM').click()
    expect(onDarDeBaja).toHaveBeenCalled()
  })

  it('does not offer to deactivate a company that is active', () => {
    render(
      <EnriquecimientoPanel
        entidad={entidad({ estado_registro: 'ACTIVA' })}
        canResolve
        onResolverHomonimia={noop}
        onBuscarEnRegistro={noop}
        onEnriquecer={noop}
        onDarDeBaja={noop}
      />,
    )

    expect(screen.queryByText('Dar de baja en el CRM')).not.toBeInTheDocument()
  })
})
