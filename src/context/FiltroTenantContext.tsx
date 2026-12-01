import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

/**
 * The TENANT the whole CRM is limited to.
 *
 * One thing is an ENTITY and another one is a TENANT, and mixing them is
 * the bug this file exists to avoid:
 *
 *   ENTITY  a company of the directory. There are eight thousand.
 *   TENANT  the entity that has the apps marked (app_entidad): the
 *           brands of the house, Deseguridad.net and Tecnoinnsoft SAS
 *           BIC. There are two.
 *
 * The filter of the header is by TENANT: "how is this brand's operation
 * going", not "what happened to this one company". Filtering by entity
 * is the filter of each screen (the one of the opportunity list, for
 * example), and it is a different thing.
 *
 * It is remembered: whoever works a whole week in one brand does not
 * want to choose it every morning.
 */
export interface FiltroTenantValue {
  /** The tenant chosen, or null when everything is in sight. */
  tenantId: number | null
  /** The name of the chosen tenant, for the label of the button. */
  tenantNombre: string | null
  setTenant: (id: number | null, nombre?: string | null) => void
  limpiar: () => void
}

const CLAVE = 'filtro_tenant'

const FiltroTenantContext = createContext<FiltroTenantValue | null>(null)

export function FiltroTenantProvider({ children }: { children: ReactNode }) {
  const [tenantId, setTenantId] = useState<number | null>(() => {
    const guardado = localStorage.getItem(CLAVE)

    if (!guardado) {
      return null
    }

    const id = Number(guardado)

    return Number.isFinite(id) && id > 0 ? id : null
  })

  const [tenantNombre, setTenantNombre] = useState<string | null>(() =>
    localStorage.getItem(CLAVE + '_nombre'),
  )

  useEffect(() => {
    if (tenantId === null) {
      localStorage.removeItem(CLAVE)
      localStorage.removeItem(CLAVE + '_nombre')

      return
    }

    localStorage.setItem(CLAVE, String(tenantId))

    if (tenantNombre) {
      localStorage.setItem(CLAVE + '_nombre', tenantNombre)
    }
  }, [tenantId, tenantNombre])

  const valor = useMemo<FiltroTenantValue>(
    () => ({
      tenantId,
      tenantNombre,
      setTenant: (id, nombre) => {
        setTenantId(id)
        setTenantNombre(nombre ?? null)
      },
      limpiar: () => {
        setTenantId(null)
        setTenantNombre(null)
      },
    }),
    [tenantId, tenantNombre],
  )

  return <FiltroTenantContext.Provider value={valor}>{children}</FiltroTenantContext.Provider>
}

/**
 * The filter, from anywhere.
 *
 * It is optional: a screen that cannot be limited just gets null.
 */
export function useFiltroTenant(): FiltroTenantValue {
  return useContext(FiltroTenantContext) ?? {
    tenantId: null,
    tenantNombre: null,
    setTenant: () => undefined,
    limpiar: () => undefined,
  }
}
