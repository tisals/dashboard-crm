import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from './AuthContext'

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
 * It is for the SUPER ADMINISTRATOR only. The other roles already work
 * their own brand: the server applies the scope of the tenant the user is
 * linked to. A remembered tenant would also EMPTY their screen, because
 * their brand and the remembered one have nothing in common.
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
  const { role } = useAuth()
  const esSuperAdmin = role?.slug === 'super_admin'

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

  // The tenant of somebody who is not the super administrator: the
  // server knows the scope of his brand, and the remembered one would
  // filter his screen down to nothing.
  useEffect(() => {
    if (!esSuperAdmin && tenantId !== null) {
      setTenantId(null)
      setTenantNombre(null)
    }
  }, [esSuperAdmin, tenantId])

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
      tenantId: esSuperAdmin ? tenantId : null,
      tenantNombre: esSuperAdmin ? tenantNombre : null,
      setTenant: (id, nombre) => {
        setTenantId(id)
        setTenantNombre(nombre ?? null)
      },
      limpiar: () => {
        setTenantId(null)
        setTenantNombre(null)
      },
    }),
    [tenantId, tenantNombre, esSuperAdmin],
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
